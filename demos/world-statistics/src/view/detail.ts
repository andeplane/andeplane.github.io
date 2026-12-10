/**
 * The detail of a country or of a language: scores, concrete examples, and the way to
 * make that language the one everything is compared with. A bottom sheet on a phone;
 * on wide screens it takes the place of the list in the rail (see style.css).
 */
import {
  type ConceptExample,
  type ConceptsData,
  type CountriesData,
  type DataLoader,
  type LanguageInfo,
  type Metric,
  type ScoresData,
  type ScriptMode,
  type SharedWordExample,
  pairScore,
} from '../core/index.ts';
import { SUBTITLE_NOTE, lowConfidence, pairNotes } from '../ui/caveats.ts';
import { hasAnyData, metricAvailable } from '../ui/defaults.ts';
import { METRIC_LABELS, comparisonLabel, dataNoun } from '../ui/labels.ts';
import {
  type CountryLanguageRow,
  type LanguageMap,
  countryLanguageRows,
  detailLanguage,
  noScoreReason,
  noScoreText,
  spokenIn,
} from '../ui/ranking.ts';
import { type Shade, formatPercent, shadeForScore } from '../ui/scale.ts';
import { type ViewState, hasDetail } from '../ui/state.ts';
import { reportUsage } from '../ui/usage.ts';
import { el } from './dom.ts';
import type { SheetFrame } from './sheet.ts';

export interface DetailData {
  readonly languages: LanguageMap;
  readonly countries: CountriesData;
  readonly scores: ScoresData;
  readonly byLanguage: ReadonlyMap<string, readonly string[]>;
}

export interface DetailActions {
  close(): void;
  /** Show another of the country's languages. */
  showLanguage(id: string): void;
  /** Make a language the selected one; `via` is the country it was reached through. */
  compareFrom(id: string, via: string | null): void;
  setMode(mode: ScriptMode): void;
  setMetric(metric: Metric): void;
}

export interface DetailSources {
  readonly loader: DataLoader;
  concepts(): Promise<ConceptsData>;
  examples(): Promise<typeof import('./examples.ts')>;
}

/** The CSS colour of a shade (the custom properties of style.css). */
export function shadeVar(shade: Shade): string {
  if (shade.kind === 'class') return `var(--shade-${shade.index})`;
  return shade.kind === 'self' ? 'var(--shade-self)' : 'var(--shade-none)';
}

/** A small horizontal bar: length is the score, colour is its class on the map. */
export function scoreBar(score: number, shade: Shade): HTMLElement {
  const fill = el('i');
  fill.style.width = `${Math.max(0, Math.min(1, score)) * 100}%`;
  fill.style.background = shadeVar(shade);
  return el('span', { class: 'bar', attrs: { 'aria-hidden': 'true' } }, [fill]);
}

export function languageName(language: LanguageInfo): HTMLElement {
  const differs = language.nativeName !== language.name;
  return el('span', { class: 'rank-name' }, [
    el('b', { text: language.name }),
    differs ? ' ' : null,
    differs ? el('span', { class: 'rank-native', text: language.nativeName, attrs: { lang: language.id } }) : null,
  ]);
}

export class DetailView {
  private readonly frame: SheetFrame;
  private readonly data: DetailData;
  private readonly sources: DetailSources;
  private readonly actions: DetailActions;
  /** Identifies the examples on screen, so an unchanged pair is not loaded again. */
  private examplesKey = '';
  private examplesBox: HTMLElement | null = null;
  private request = 0;

  constructor(frame: SheetFrame, data: DetailData, sources: DetailSources, actions: DetailActions) {
    this.frame = frame;
    this.data = data;
    this.sources = sources;
    this.actions = actions;
  }

  get title(): HTMLElement | null {
    return this.frame.title;
  }

  /** Forget the examples on screen: another statistic is about to use the sheet. */
  reset(): void {
    this.examplesKey = '';
    this.examplesBox = null;
    this.request++;
  }

  render(state: ViewState): void {
    if (!hasDetail(state)) {
      this.reset();
      this.frame.dismiss();
      return;
    }
    this.frame.onClose = () => this.actions.close();
    const { languages, countries, scores, byLanguage } = this.data;
    const selected = languages.get(state.lang)!;
    const context = `compared with ${selected.name}: ${comparisonLabel(state.metric, state.mode)}`;
    const body: (HTMLElement | null)[] = [];
    let title: string;
    let native: HTMLElement | null = null;
    let target: LanguageInfo | null;
    let via: string | null = null;

    if (state.country) {
      const country = countries[state.country]!;
      title = country.name;
      via = state.country;
      const rows = countryLanguageRows(country, state.lang, languages, scores, state.metric, state.mode);
      const shown = detailLanguage(rows, state.detail);
      target = shown?.language ?? null;
      if (rows.length === 0) {
        body.push(el('p', { text: `No national language is listed for ${country.name}, so there is nothing to compare.` }));
      } else {
        if (rows.length > 1) {
          body.push(el('p', { class: 'hint', text: 'National languages. Choose one to see its words.' }));
        }
        body.push(this.languageRows(rows, target, selected, state.metric));
      }
    } else {
      target = languages.get(state.detail!)!;
      title = target.name;
      if (target.nativeName !== target.name) {
        native = el('p', { class: 'sheet-native', text: target.nativeName, attrs: { lang: target.id } });
      }
      const score = pairScore(scores, state.metric, state.mode, selected.id, target.id);
      if (score !== null) {
        body.push(
          el('p', { class: 'summary-line' }, [
            el('span', { class: 'big', text: formatPercent(score) }),
            scoreBar(score, shadeForScore(score, state.metric)),
            el('span', { text: METRIC_LABELS[state.metric].toLowerCase() }),
          ]),
        );
      }
      const names = (byLanguage.get(target.id) ?? []).map((code) => countries[code]!.name);
      const where = spokenIn(target.id, names, 6);
      body.push(
        el('p', {
          class: 'hint',
          text: names.length ? `National language of ${where}.` : `${where[0]!.toUpperCase()}${where.slice(1)}.`,
        }),
      );
    }

    if (target) {
      body.push(this.examples(selected, target, state));
      const notes = [
        ...pairNotes(selected.id, target.id, state.metric, state.mode),
        target.id === selected.id ? null : lowConfidence(target, state.metric),
      ].filter((note): note is string => !!note);
      for (const note of notes) body.push(el('p', { class: 'note', text: note }));
      if (target.id !== selected.id && hasAnyData(target)) {
        const targetId = target.id;
        const button = el('button', { class: 'button', text: `Compare from ${target.name}`, attrs: { type: 'button' } });
        button.addEventListener('click', () => this.actions.compareFrom(targetId, via));
        // The other way of measuring, one tap away (on a phone the measure bar is under the sheet).
        const other: Metric = state.metric === 'concepts' ? 'words-fuzzy' : 'concepts';
        let nudge: HTMLElement | null = null;
        if (metricAvailable(other, selected) && metricAvailable(other, target)) {
          nudge = el('button', { class: 'button secondary', attrs: { type: 'button', 'data-metric': other } }, [
            `Now try: ${METRIC_LABELS[other]}`,
          ]);
          nudge.addEventListener('click', () => this.actions.setMetric(other));
        }
        body.push(el('div', { class: 'sheet-actions' }, [button, nudge]));
      }
    }

    this.frame.show({
      title,
      native,
      context,
      body,
      refocus: (sheet, previous) => {
        const language = previous?.dataset?.lang;
        return language ? sheet.querySelector<HTMLElement>(`.lang-row[data-lang="${CSS.escape(language)}"]`) : null;
      },
    });
  }

  private languageRows(
    rows: readonly CountryLanguageRow[],
    target: LanguageInfo | null,
    selected: LanguageInfo,
    metric: Metric,
  ): HTMLElement {
    const list = el('ul', { class: 'lang-rows' });
    for (const row of rows) {
      const tag = row.isSelected
        ? 'the language you selected'
        : row.isBest
          ? rows.length > 1
            ? 'closest match: this gives the country its colour'
            : ''
          : '';
      const value =
        row.score !== null && !row.isSelected
          ? el('span', { class: 'rank-value' }, [
              el('span', { class: 'rank-score', text: formatPercent(row.score) }),
              scoreBar(row.score, row.shade),
            ])
          : row.reason
            ? el('span', { class: 'missing', text: noScoreText(row.reason, metric, selected.name) })
            : null;
      const button = el(
        'button',
        {
          class: 'lang-row',
          attrs: {
            type: 'button',
            'data-lang': row.language.id,
            'aria-pressed': String(row.language.id === target?.id),
          },
        },
        [el('span', {}, [languageName(row.language), tag ? el('span', { class: 'tag', text: tag }) : null]), value],
      );
      button.addEventListener('click', () => this.actions.showLanguage(row.language.id));
      list.append(el('li', {}, [button]));
    }
    return list;
  }

  /** The examples block; reuses what is on screen when the pair and settings are unchanged. */
  private examples(selected: LanguageInfo, target: LanguageInfo, state: ViewState): HTMLElement {
    const key = [selected.id, target.id, state.metric, state.mode].join('|');
    if (key === this.examplesKey && this.examplesBox) return this.examplesBox;
    this.examplesKey = key;
    const box = el('div', { class: 'examples-box' });
    this.examplesBox = box;
    const request = ++this.request;
    const { metric, mode } = state;

    if (target.id === selected.id) {
      box.append(el('p', { text: `${target.name} is the language you are comparing from, so there is nothing to set it against.` }));
      return box;
    }
    const score = pairScore(this.data.scores, metric, mode, selected.id, target.id);
    if (score === null) {
      this.noScore(box, selected, target, metric, mode);
      return box;
    }

    const heading =
      metric === 'concepts'
        ? `Words for the same meaning in ${selected.name} and ${target.name}`
        : `Words ${target.name} shares with ${selected.name}`;
    box.append(el('h3', { text: heading }));
    const load = () => {
      const skeleton = el('div', { class: 'skeleton', attrs: { role: 'status' } }, [
        el('p', { text: metric === 'concepts' ? 'Loading the word lists for basic meanings…' : 'Loading the two word lists…' }),
        ...Array.from({ length: 6 }, () => el('span', { class: 'shimmer' })),
      ]);
      box.replaceChildren(box.firstElementChild!, skeleton);
      this.fetchExamples(selected, target, metric, mode).then(
        (content) => {
          if (request !== this.request) return;
          box.replaceChildren(box.firstElementChild!, ...content);
        },
        () => {
          if (request !== this.request) return;
          reportUsage(window.siteTrack, 'Error Shown', { error: 'word-lists' });
          const retry = el('button', { class: 'button secondary', text: 'Try again', attrs: { type: 'button' } });
          retry.addEventListener('click', load);
          box.replaceChildren(
            box.firstElementChild!,
            el('p', { attrs: { role: 'alert' }, text: 'The word lists could not be loaded. Check your connection.' }),
            el('div', { class: 'sheet-actions' }, [retry]),
          );
        },
      );
    };
    load();
    return box;
  }

  private noScore(box: HTMLElement, selected: LanguageInfo, target: LanguageInfo, metric: Metric, mode: ScriptMode): void {
    const reason = noScoreReason(selected, target, metric, mode);
    const actions = el('div', { class: 'sheet-actions' });
    const otherMetric: Metric = metric === 'concepts' ? 'words-fuzzy' : 'concepts';
    const offerOther = () => {
      if (!metricAvailable(otherMetric, selected) || !metricAvailable(otherMetric, target)) return;
      const button = el('button', {
        class: 'button secondary',
        text: `Show “${METRIC_LABELS[otherMetric]}” instead`,
        attrs: { type: 'button' },
      });
      button.addEventListener('click', () => this.actions.setMetric(otherMetric));
      actions.append(button);
    };
    let text: string;
    switch (reason) {
      case 'no-data':
        text = hasAnyData(target)
          ? `There is no ${dataNoun(metric)} for ${target.name}, so it has no score for “${METRIC_LABELS[metric]}”.`
          : `There is no data for ${target.name}: neither a word list nor a basic-meaning list.`;
        offerOther();
        break;
      case 'no-data-selected':
        text = hasAnyData(selected)
          ? `There is no ${dataNoun(metric)} for ${selected.name}, so nothing can be compared with it on “${METRIC_LABELS[metric]}”.`
          : `There is no data for ${selected.name}, so nothing can be compared with it.`;
        offerOther();
        break;
      case 'different-script': {
        text = `${selected.name} and ${target.name} are written in different scripts, so “Own script only” has nothing to compare.`;
        const button = el('button', { class: 'button secondary', text: 'Switch to Romanized', attrs: { type: 'button' } });
        button.addEventListener('click', () => this.actions.setMode('translit'));
        actions.append(button);
        break;
      }
      case 'too-few-concepts':
        text = `The lists of ${selected.name} and ${target.name} have fewer than 100 meanings in common, too few for a score.`;
        offerOther();
        break;
    }
    box.append(el('p', { text }));
    if (actions.childElementCount > 0) box.append(actions);
  }

  private async fetchExamples(selected: LanguageInfo, target: LanguageInfo, metric: Metric, mode: ScriptMode): Promise<HTMLElement[]> {
    const examples = await this.sources.examples();
    if (metric === 'concepts') {
      const data = await this.sources.concepts();
      const { examples: pairs, shared } = examples.buildConceptExamples(data, selected, target, mode, 12);
      if (pairs.length === 0) return [el('p', { text: 'The two lists have no meaning in common.' })];
      return [
        conceptTable(pairs, selected, target, `The ${pairs.length} closest of ${shared} meanings both lists have`),
        el('p', {
          class: 'hint',
          text: `The percentage is how alike the two spellings are once simplified. ${KEY_HINT} The lists are collected from many dictionaries and contain some odd entries.`,
        }),
      ];
    }
    const fuzzy = metric === 'words-fuzzy';
    const { near, exact } = await examples.loadWordExamples(this.sources.loader, selected.id, target.id, mode, fuzzy);
    const out: HTMLElement[] = [];
    if (near.length > 0) out.push(wordTable(near, selected, target, 'Nearly the same spelling, most common first'));
    if (exact.length > 0) {
      out.push(wordTable(exact, selected, target, 'The same spelling once simplified, most common first'));
    }
    if (out.length === 0) out.push(el('p', { text: 'None of the common words of the two languages match.' }));
    out.push(el('p', { class: 'hint', text: `${KEY_HINT} ${SUBTITLE_NOTE}` }));
    return out;
  }
}

const KEY_HINT = 'An arrow under a word shows the simplified spelling that was compared.';

/** A word with, underneath, the spelling that was compared when it differs from the word. */
function wordCell(word: string, key: string, language: LanguageInfo): HTMLElement {
  const showKey = key !== word.toLowerCase().normalize('NFC');
  return el('td', {}, [
    el('span', { class: 'word', text: word, attrs: { lang: language.id } }),
    showKey ? el('span', { class: 'key', text: `→ ${key}` }) : null,
  ]);
}

/** Give an element its place in a staggered entrance (`--row` in style.css). */
export function staggered<T extends HTMLElement>(element: T, row: number): T {
  element.style.setProperty('--row', String(row));
  return element;
}

function tableHead(caption: string, columns: readonly (string | null)[]): HTMLElement[] {
  return [
    el('caption', { text: caption }),
    el('thead', {}, [
      el(
        'tr',
        {},
        columns.map((column) =>
          column === null ? el('td') : el('th', { text: column, attrs: { scope: 'col' } }),
        ),
      ),
    ]),
  ];
}

function wordTable(examples: readonly SharedWordExample[], a: LanguageInfo, b: LanguageInfo, caption: string): HTMLElement {
  return el('table', { class: 'examples' }, [
    ...tableHead(caption, [a.name, b.name]),
    el(
      'tbody',
      {},
      examples.map((example, row) =>
        staggered(el('tr', {}, [wordCell(example.wordA, example.keyA, a), wordCell(example.wordB, example.keyB, b)]), row),
      ),
    ),
  ]);
}

function conceptTable(examples: readonly ConceptExample[], a: LanguageInfo, b: LanguageInfo, caption: string): HTMLElement {
  const head = tableHead(caption, ['Meaning', a.name, b.name, 'Alike']);
  head[1]!.querySelector('th')!.className = 'gloss';
  head[1]!.querySelector('th:last-child')!.className = 'sim';
  return el('table', { class: 'examples' }, [
    ...head,
    el(
      'tbody',
      {},
      examples.map((example, row) =>
        staggered(
          el('tr', {}, [
            el('th', { class: 'gloss', text: example.gloss, attrs: { scope: 'row' } }),
            wordCell(example.wordA, example.keyA, a),
            wordCell(example.wordB, example.keyB, b),
            el('td', { class: 'sim', text: `${Math.round(example.similarity * 100)}%` }),
          ]),
          row,
        ),
      ),
    ),
  ]);
}
