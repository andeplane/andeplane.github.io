/**
 * The language similarity map on the page: the world coloured by how similar each
 * country's language is to yours, or to any language you pick.
 *
 * It starts from the visitor's own language (guessed locally), lets the map light up from
 * there, says the first finding in a sentence with real words, and then invites a tap.
 * This file wires that together; the decisions live in DOM-free modules under `src/ui/`
 * (tested), the data and scoring in `src/core/`. It is loaded only when the language map
 * is opened.
 */
import {
  type ConceptsData,
  type CountriesData,
  DataLoader,
  FOLD_NATIVE_NOTES,
  LATIN_LETTER_FOLDS,
  type LanguageInfo,
  METRICS,
  type Metric,
  SCRIPTS,
  SCRIPT_MODES,
  SIMPLIFIED_ALPHABET_RULES,
  SIMPLIFY_LATIN_STEPS,
  type ScoresData,
  type ScriptCode,
  type ScriptMode,
} from '../core/index.ts';
import { sourceSummary } from '../stats/registry.ts';
import { withStatistic } from '../stats/state.ts';
import type { LanguageSimilarityStatistic } from '../stats/types.ts';
import { lowConfidence, selectionNotes } from '../ui/caveats.ts';
import { hasAnyData, metricAvailable, resolveMetric } from '../ui/defaults.ts';
import { type Highlight, greatCircleKm, highlightsFor, insightSentence } from '../ui/highlights.ts';
import { METRIC_LABELS, MODE_HELP, MODE_LABELS, comparisonLabel, metricHelp } from '../ui/labels.ts';
import { type StartGuess, guessStart, mainLanguageOf } from '../ui/locate.ts';
import { readRemembered, remember, startRequest } from '../ui/memory.ts';
import {
  type CountryShade,
  type RankingRow,
  countriesByLanguage,
  countryLanguageRows,
  homeCountry,
  rankLanguages,
  shadeCountries,
  spokenIn,
} from '../ui/ranking.ts';
import { CLASS_BOUNDS, MAP_PALETTES, type Shade, formatPercent, legendClasses } from '../ui/scale.ts';
import { type PickerEntry, buildPickerIndex } from '../ui/search.ts';
import { type StateContext, type ViewState, hasDetail, parseQuery, resolveState, sameState, toQuery } from '../ui/state.ts';
import type { LanguageSource, UsageEvents } from '../ui/usage.ts';
import { DetailView, languageName, scoreBar, shadeVar, staggered } from '../view/detail.ts';
import { byId, el, prefersReducedMotion } from '../view/dom.ts';
import type { ShadeChange } from '../view/map.ts';
import { Picker, type QuickGroup } from '../view/picker.ts';
import { buildSegment } from '../view/segment.ts';
import type { EnterOptions, Shell, StatController } from './controller.ts';

/** Rows of the ranking shown before "Show all". */
const RANKING_PREVIEW = 8;

/** Languages offered in the picker before anything is typed. */
const WIDELY_SPOKEN = ['en', 'es', 'zh-Hans', 'hi', 'ar', 'fr', 'pt', 'ru', 'ja', 'de'];
const WORTH_A_LOOK = ['mt', 'is', 'fi', 'eu', 'sw', 'tr', 'ko', 'el'];

/** From this class up a country glows on the dark map: the two classes closest to a language. */
const BLOOM_FROM = 4;

interface App {
  readonly languages: readonly LanguageInfo[];
  readonly languageMap: ReadonlyMap<string, LanguageInfo>;
  readonly countries: CountriesData;
  readonly scores: ScoresData;
  readonly byLanguage: ReadonlyMap<string, readonly string[]>;
  readonly context: StateContext;
  readonly detail: DetailView;
  readonly pickerIndex: readonly PickerEntry[];
  /** What was guessed about the visitor. */
  readonly guess: StartGuess;
  /** The visitor's own language: the last one they chose, else the guess. */
  home: string;
}

export function createLanguageController(shell: Shell, stat: LanguageSimilarityStatistic): StatController {
  const { map } = shell;
  const dom = {
    ...shell.dom,
    pickerButton: byId<HTMLButtonElement>('picker-button'),
    pickerName: byId('picker-name'),
    pickerSub: byId('picker-sub'),
    assumed: byId('assumed'),
    offers: byId('offers'),
    via: byId('via'),
    metricSeg: byId('metric-seg'),
    metricHelp: byId('metric-help'),
    modeSeg: byId('mode-seg'),
    modeHelp: byId('mode-help'),
    picker: byId<HTMLDialogElement>('picker'),
  };

  const loader = new DataLoader(import.meta.env.BASE_URL + 'data/language-similarity/');

  let app: App | null = null;
  let state: ViewState;
  let active = false;
  let shades = new Map<string, CountryShade>();
  let rows: RankingRow[] = [];
  let rankingExpanded = false;
  let detailOpen = false;
  /** True until the visitor picks a language themselves: the assumption is then shown. */
  let untouched = true;
  /** Where the view on screen came from. */
  let source: 'url' | 'memory' | 'guess' = 'guess';
  /** What opened the detail, so that closing it can put the focus back. */
  let opener: { kind: 'map' } | { kind: 'row'; lang: string } | null = null;

  const track = shell.track;

  function currentFills(): Map<string, Shade> {
    const fills = new Map<string, Shade>();
    for (const [code, shade] of shades) fills.set(code, shade.shade);
    return fills;
  }

  // ------------------------------------------------------------------ controls

  const metricSegment = buildSegment<Metric>(
    dom.metricSeg,
    'metric',
    METRICS.map((value) => ({ value, label: METRIC_LABELS[value] })),
    (metric) => setMetric(metric, 'control'),
  );
  const modeSegment = buildSegment<ScriptMode>(
    dom.modeSeg,
    'mode',
    SCRIPT_MODES.map((value) => ({ value, label: MODE_LABELS[value] })),
    (mode) => setMode(mode, 'control'),
  );

  // -------------------------------------------------------------------- picker

  const picker = new Picker(
    {
      dialog: dom.picker,
      input: byId<HTMLInputElement>('picker-input'),
      scroll: byId('picker-scroll'),
      quick: byId('picker-quick'),
      list: byId('picker-list'),
      empty: byId('picker-empty'),
      close: byId<HTMLButtonElement>('picker-close'),
    },
    (entry: PickerEntry) => {
      if (!entry.languageId) return;
      // Whether the visitor searched is reported, never what they typed.
      const searched = byId<HTMLInputElement>('picker-input').value.trim() !== '';
      chooseLanguage(entry.languageId, entry.kind === 'country' ? entry.id : null, 'picker', { picked: entry.kind, searched });
    },
  );

  function openPicker(): void {
    if (!app || !active) return;
    shell.skipOpening();
    picker.open(state.lang, state.via);
  }
  dom.pickerButton.addEventListener('click', openPicker);

  /** The suggestions at the top of the picker: the visitor's own, then well-known ones. */
  function quickPicks(current: App): QuickGroup[] {
    const language = (id: string) =>
      current.pickerIndex.find((entry) => entry.kind === 'language' && entry.id === id && !entry.disabled);
    const picks = (ids: readonly string[]) =>
      ids
        .map(language)
        .filter((entry): entry is PickerEntry => !!entry)
        .map((entry) => ({ entry }));
    const yours: { entry: PickerEntry; hint?: string }[] = [];
    const add = (id: string | null | undefined, hint: string) => {
      const entry = id ? language(id) : undefined;
      if (entry && !yours.some((pick) => pick.entry === entry)) yours.push({ entry, hint });
    };
    if (current.guess.basis === 'browser') add(current.guess.lang, 'your browser');
    const there = current.guess.country ? current.countries[current.guess.country] : undefined;
    if (there) add(mainLanguageOf(current.guess.country, current.countries, current.languageMap), there.name);
    if (current.home !== current.guess.lang) add(current.home, 'last time');
    return [
      { title: 'For you', picks: yours },
      { title: 'Widely spoken', picks: picks(WIDELY_SPOKEN) },
      { title: 'Worth a look', picks: picks(WORTH_A_LOOK) },
    ];
  }

  // --------------------------------------------------------------------- state

  function query(): string {
    return withStatistic(stat.id, toQuery(state));
  }

  /** Apply a change, keep the state valid, and record it in the address and in memory. */
  function change(patch: Partial<ViewState>, how: 'push' | 'replace'): void {
    if (!app) return;
    const wanted = { ...state, ...patch };
    const next = resolveState(
      {
        lang: wanted.lang,
        metric: wanted.metric,
        mode: wanted.mode,
        ...(wanted.via ? { via: wanted.via } : {}),
        ...(wanted.country ? { country: wanted.country } : {}),
        ...(wanted.detail ? { detail: wanted.detail } : {}),
      },
      app.context,
    );
    if (sameState(next, state)) {
      render();
      return;
    }
    // Remember that an entry exists only to show a detail: closing it then goes back.
    const detailPushed = how === 'push' && hasDetail(next) && !hasDetail(state);
    state = next;
    shell.commit(how, detailPushed);
    remember(shell.store, state, shell.introSeen());
    render();
  }

  /** Report which language the map now shows and how it came to. */
  function trackLanguage(
    how: LanguageSource,
    extra: Pick<UsageEvents['Language Selected'], 'basis' | 'picked' | 'searched'> = {},
  ): void {
    track('Language Selected', {
      language: state.lang,
      how,
      via_country: state.via,
      metric: state.metric,
      mode: state.mode,
      ...extra,
    });
  }

  /** The visitor picks a language (from the picker, a chip or an offer). */
  function chooseLanguage(
    lang: string,
    via: string | null,
    how: LanguageSource,
    extra: Pick<UsageEvents['Language Selected'], 'picked' | 'searched'> = {},
  ): void {
    if (!app) return;
    untouched = false;
    shell.skipOpening();
    change({ lang, via, metric: resolveMetric(state.metric, app.languageMap.get(lang)) }, 'push');
    trackLanguage(how, extra);
  }

  /** The visitor changes what is measured. */
  function setMetric(metric: Metric, from: UsageEvents['Measure Changed']['from']): void {
    if (!app || !active) return;
    if (metric !== state.metric) track('Measure Changed', { metric, from, language: state.lang });
    change({ metric }, 'replace');
  }

  /** The visitor changes how words are spelled before they are compared. */
  function setMode(mode: ScriptMode, from: UsageEvents['Script Mode Changed']['from']): void {
    if (!app || !active) return;
    if (mode !== state.mode) track('Script Mode Changed', { mode, from, language: state.lang });
    change({ mode }, 'replace');
  }

  /** The visitor opens the words shared with another language. */
  function trackComparison(compared: string, from: UsageEvents['Comparison Opened']['from'], rank?: number): void {
    if (compared === state.detail) return;
    track('Comparison Opened', {
      language: state.lang,
      compared_language: compared,
      from,
      ...(rank === undefined ? {} : { rank }),
    });
  }

  function openDetail(target: Pick<ViewState, 'country' | 'detail'>): void {
    shell.skipOpening();
    change(target, hasDetail(state) ? 'replace' : 'push');
  }

  function closeDetail(): void {
    if (!app || !hasDetail(state)) return;
    // Going back makes the phone's Back button and the close button agree. The entry we
    // return to may predate a change of measure or script made while the detail was
    // open, so the current settings are carried over.
    const after: ViewState = { ...state, country: null, detail: null };
    const apply = () => {
      state = after;
      remember(shell.store, state, shell.introSeen());
      render();
    };
    if (!shell.leaveDetailByBack(apply)) change({ country: null, detail: null }, 'replace');
  }

  // -------------------------------------------------------------------- render

  /** What the map shows right now, to tell a new language from a new measure. */
  let shown: { lang: string; metric: Metric; mode: ScriptMode } | null = null;

  function render(arrival?: ShadeChange): void {
    if (!app || !active) return;
    const { languageMap, countries, scores, byLanguage } = app;
    const selected = languageMap.get(state.lang)!;
    const usable = hasAnyData(selected);
    const languageChanged = shown?.lang !== state.lang;
    const measureChanged = !!shown && (shown.metric !== state.metric || shown.mode !== state.mode);

    document.title = `${selected.name} — Language similarity — World Statistics`;
    rows = rankLanguages(app.languages, scores, state.lang, state.metric, state.mode, byLanguage);

    renderChooser(selected);

    // Controls.
    metricSegment.update(state.metric, (metric) => metricAvailable(metric, selected));
    dom.metricHelp.textContent = metricHelp(state.metric, selected);
    modeSegment.update(state.mode, () => usable);
    dom.modeHelp.textContent = MODE_HELP[state.mode];

    // Map: a new language arrives as a wave from its countries, a new measure as a fade.
    shades = shadeCountries(countries, state.lang, scores, state.metric, state.mode);
    if (!shown || languageChanged || measureChanged) {
      const how: ShadeChange = shell.opening.waiting ? 'none' : !shown ? (arrival ?? 'none') : languageChanged ? 'wave' : 'fade';
      map.setBloomFrom(BLOOM_FROM);
      map.setOutlined([]);
      map.setShades(currentFills(), how, byLanguage.get(state.lang) ?? []);
      if (shell.opening.waiting && shell.mapReady()) map.prime();
    }
    if (shown && languageChanged && !hasDetail(state)) map.reset();
    map.setFocus(state.country ? [state.country] : state.detail ? (byLanguage.get(state.detail) ?? []) : []);
    dom.canvas.setAttribute(
      'aria-label',
      `World map coloured by similarity to ${selected.name} (${comparisonLabel(state.metric, state.mode)}).`,
    );

    renderLegend();
    renderInsight(selected, languageChanged || measureChanged || !shown);

    // Caveats that belong to this selection.
    const notes = selectionNotes(selected, state.metric, state.mode);
    dom.notes.replaceChildren(...notes.map((note) => el('p', { class: 'note', text: note })));
    dom.notes.hidden = notes.length === 0;

    renderRanking(selected, !!shown && !languageChanged && measureChanged);
    shown = { lang: state.lang, metric: state.metric, mode: state.mode };

    // Detail.
    app.detail.render(state);
    const open = hasDetail(state);
    if (open || detailOpen) {
      const target = state.country ?? (state.detail ? homeCountry(state.detail, byLanguage) : null);
      let returnTo: HTMLElement | null = null;
      if (!open) {
        const row =
          opener?.kind === 'row' ? dom.rankingList.querySelector<HTMLElement>(`[data-lang="${CSS.escape(opener.lang)}"]`) : null;
        returnTo = row ?? (opener?.kind === 'map' ? dom.canvas : null);
        opener = null;
      }
      detailOpen = open;
      shell.detailChanged(open, { country: state.country, travelTo: target, returnTo });
    }
  }

  function renderChooser(selected: LanguageInfo): void {
    if (!app) return;
    const { countries, languageMap, guess } = app;
    dom.pickerButton.disabled = false;
    if (dom.pickerName.textContent !== selected.name) {
      dom.pickerName.replaceChildren(el('span', { text: selected.name }));
    }
    dom.pickerButton.setAttribute(
      'aria-label',
      `How close is the world to ${selected.name}? Choose another language or country`,
    );
    if (dom.pickerSub.dataset.for !== selected.id) {
      dom.pickerSub.dataset.for = selected.id;
      const script = SCRIPTS[selected.script].name;
      const sameName = selected.nativeName === selected.name;
      dom.pickerSub.replaceChildren(
        el('span', {}, [
          sameName ? null : el('span', { class: 'native', text: selected.nativeName, attrs: { lang: selected.id } }),
          sameName ? `Written in the ${script} script.` : `, written in the ${script} script.`,
        ]),
      );
    }

    // What was assumed, while the visitor has not chosen anything themselves.
    const assumed: (HTMLElement | string)[] = [];
    if (untouched && source === 'guess' && state.lang === guess.lang) {
      const there = guess.country ? countries[guess.country]?.name : undefined;
      if (guess.basis === 'browser') assumed.push('Starting from your browser’s language. ');
      else if (guess.basis === 'country' && there) assumed.push(`You seem to be in ${there}, so the map starts from ${selected.name}. `);
      else assumed.push('We could not tell your language, so the map starts from English. ');
      const link = el('button', {
        class: 'link-button',
        text: 'Not you? Choose a language or country',
        attrs: { type: 'button' },
      });
      link.addEventListener('click', openPicker);
      assumed.push(link);
    }
    dom.assumed.replaceChildren(...assumed);
    dom.assumed.hidden = assumed.length === 0;

    // One-tap alternatives: the language of the country the visitor is in, or their own.
    const offers: HTMLElement[] = [];
    const offer = (lead: string, lang: string, via: string | null) => {
      const language = languageMap.get(lang);
      if (!language) return;
      const button = el('button', { class: 'offer', attrs: { type: 'button' } }, [
        el('span', {}, [lead, el('b', { text: language.name })]),
      ]);
      button.addEventListener('click', () => chooseLanguage(lang, via, 'offer'));
      offers.push(button);
    };
    if (untouched && guess.alternative && state.lang === guess.lang) {
      const there = countries[guess.alternative.country]?.name ?? '';
      offer(`You seem to be in ${there}. See it from `, guess.alternative.lang, guess.alternative.country);
    }
    if (untouched && source === 'url' && state.lang !== app.home) {
      offer(app.home === guess.lang ? 'See it from your language: ' : 'Back to where you left off: ', app.home, null);
    }
    dom.offers.replaceChildren(...offers);
    dom.offers.hidden = offers.length === 0;

    // Languages of the country the language was picked through.
    const viaCountry = state.via ? countries[state.via] : undefined;
    if (state.via && viaCountry && viaCountry.languages.length > 1) {
      const chips = viaCountry.languages.map((id) => {
        const language = languageMap.get(id)!;
        const chip = el('button', { class: 'chip', attrs: { type: 'button', 'aria-pressed': String(id === state.lang) } }, [
          language.name,
          hasAnyData(language) ? null : el('small', { text: ' (no data)' }),
        ]);
        chip.disabled = !hasAnyData(language);
        chip.addEventListener('click', () => chooseLanguage(id, state.via, 'country-language'));
        return chip;
      });
      dom.via.replaceChildren(
        el('span', { class: 'via-label', text: `National languages of ${viaCountry.name}` }),
        el('div', { class: 'chips' }, chips),
      );
      dom.via.hidden = false;
    } else {
      dom.via.hidden = true;
      dom.via.replaceChildren();
    }
  }

  let legendKey = '';
  function renderLegend(): void {
    const key = `${state.metric}|${state.mode}`;
    if (key === legendKey) return;
    legendKey = key;
    shell.setLegend({
      title: 'Similarity, in percent',
      classes: legendClasses(state.metric),
      ends: null,
      keys: [
        { kind: 'self', label: 'your language' },
        { kind: 'none', label: state.mode === 'native' ? 'no data or other script' : 'no data' },
      ],
    });
  }

  // ------------------------------------------------------------------- insight

  let lastInsightNumber = 0;
  let pairsKey = '';
  const pairsCache = new Map<string, HTMLElement[]>();

  /** The sentence, with its percentage wrapped so that it can count up. */
  function insightNodes(sentence: string): (HTMLElement | string)[] {
    const match = /(\d+(?:\.\d+)?)%/.exec(sentence);
    if (!match) return [sentence];
    const value = Number(match[1]);
    const decimals = match[1]!.includes('.') ? 1 : 0;
    const number = el('span', { class: 'num', text: match[0] });
    const opening = shell.opening.active;
    shell.countTo(number, opening ? 0 : lastInsightNumber, value, (v) => `${v.toFixed(decimals)}%`, opening ? 1500 : 650);
    lastInsightNumber = value;
    return [sentence.slice(0, match.index), number, sentence.slice(match.index + match[0].length)];
  }

  function renderInsight(selected: LanguageInfo, changed: boolean): void {
    if (!app) return;
    const yours = state.lang === app.home;
    if (changed) {
      dom.insightText.replaceChildren(...insightNodes(insightSentence(selected, rows, state.metric, state.mode, yours)));
    }
    dom.insightMore.hidden = true;
    dom.insightMore.textContent = '';
    const top = rows[0];
    const measurable = !!top && top.score >= CLASS_BOUNDS[state.metric][0]!;

    dom.insightCta.textContent = hasAnyData(selected)
      ? `${shell.coarse.matches ? 'Tap' : 'Click'} any country to see the words ${yours ? 'you' : 'they'} share.`
      : 'Pick another language to light up the map.';

    // A gentle next step: the other way of measuring.
    const next: Metric = state.metric === 'concepts' ? 'words-fuzzy' : 'concepts';
    const actions: HTMLElement[] = [];
    if (metricAvailable(next, selected)) {
      const nudge = el('button', { class: 'nudge', attrs: { type: 'button' } }, ['Now try: ', el('b', { text: METRIC_LABELS[next] })]);
      nudge.addEventListener('click', () => setMetric(next, 'nudge'));
      actions.push(nudge);
    }
    dom.insightActions.replaceChildren(...actions);

    renderHighlights(selected);

    // Two or three real word pairs, so "similar words" needs no explaining.
    const key = measurable ? [state.lang, top!.language.id, state.metric, state.mode].join('|') : '';
    if (key === pairsKey) return;
    pairsKey = key;
    if (!key) {
      dom.pairs.replaceChildren();
      return;
    }
    const cached = pairsCache.get(key);
    if (cached) {
      dom.pairs.replaceChildren(...cached);
      return;
    }
    dom.pairs.replaceChildren(...Array.from({ length: 3 }, () => el('span', { class: 'shimmer' })));
    void loadPairs(selected, top!.language, state.metric, state.mode).then(
      (pairs) => {
        pairsCache.set(key, pairs);
        if (pairsKey === key && active) dom.pairs.replaceChildren(...pairs);
      },
      () => {
        if (pairsKey === key && active) dom.pairs.replaceChildren();
      },
    );
  }

  async function loadPairs(a: LanguageInfo, b: LanguageInfo, metric: Metric, mode: ScriptMode): Promise<HTMLElement[]> {
    const examples = await import('../view/examples.ts');
    const pair = (wordA: string, wordB: string, gloss: string | null, row: number) =>
      staggered(
        el(
          'span',
          { class: 'pair' },
          wordA === wordB
            ? // The same word on both sides needs no arrow.
              [el('small', { text: gloss ?? 'in both' }), el('span', { text: wordA, attrs: { lang: a.id } })]
            : [
                gloss ? el('small', { text: gloss }) : null,
                el('span', { text: wordA, attrs: { lang: a.id } }),
                el('span', { class: 'arrow', text: '→', attrs: { 'aria-hidden': 'true' } }),
                el('span', { class: 'visually-hidden', text: ' and ' }),
                el('span', { text: wordB, attrs: { lang: b.id } }),
              ],
        ),
        row,
      );
    if (metric === 'concepts') {
      const { examples: all } = examples.buildConceptExamples(await concepts(), a, b, mode, 60);
      // Close but not identical pairs show the kinship best; identical ones are the fallback.
      const close = all.filter((e) => e.similarity < 1 && e.similarity >= 0.5 && e.wordA.length > 2);
      return (close.length >= 3 ? close : all).slice(0, 3).map((e, i) => pair(e.wordA, e.wordB, e.gloss, i));
    }
    const chosen = await examples.loadShowcasePairs(loader, a.id, b.id, mode, metric === 'words-fuzzy', 3);
    return chosen.map((e, i) => pair(e.wordA, e.wordB, null, i));
  }

  let highlightsKey = '';
  function renderHighlights(selected: LanguageInfo): void {
    if (!app) return;
    const { byLanguage } = app;
    const key = [state.lang, state.metric, state.mode, shell.mapReady()].join('|');
    if (key === highlightsKey) return;
    highlightsKey = key;
    // Distances between the homes of languages come from the map, once it has loaded.
    const distance = shell.mapReady()
      ? (a: string, b: string) => {
          const from = homeCountry(a, byLanguage);
          const to = homeCountry(b, byLanguage);
          const p = from ? map.lonLatOf(from) : null;
          const q = to ? map.lonLatOf(to) : null;
          return p && q ? greatCircleKm(p, q) : null;
        }
      : null;
    const highlights = highlightsFor(selected, rows, state.metric, distance);
    dom.highlights.replaceChildren(...highlights.map(highlightCard));
    dom.highlights.hidden = highlights.length === 0;
  }

  function highlightCard(highlight: Highlight, index: number): HTMLElement {
    const swatch = el('i');
    swatch.style.background = shadeVar(highlight.row.shade);
    const card = el('button', { class: 'highlight', attrs: { type: 'button' } }, [
      el('span', { class: 'highlight-label' }, [swatch, highlight.label]),
      el('span', { class: 'highlight-name', text: highlight.row.language.name }),
      el('span', { class: 'highlight-text', text: highlight.text }),
      el('span', { class: 'highlight-more', text: 'See the words' }),
    ]);
    card.addEventListener('click', () => {
      opener = null;
      trackComparison(highlight.row.language.id, 'highlight');
      openDetail({ country: null, detail: highlight.row.language.id });
    });
    return staggered(card, index);
  }

  // ------------------------------------------------------------------- ranking

  /** Scores on screen per language, to count from and to grow the bars from. */
  let rankedScores = new Map<string, number>();
  let rankingKey = '';

  function rankingRow(row: RankingRow, position: number): HTMLElement {
    const names = row.countryCodes.map((code) => app!.countries[code]!.name);
    const flag = lowConfidence(row.language, state.metric);
    const button = el('button', { class: 'rank-row', attrs: { type: 'button', 'data-lang': row.language.id } }, [
      el('span', { class: 'rank-n', text: String(position + 1) }),
      el('span', { class: 'rank-main' }, [
        languageName(row.language),
        el('span', { class: 'rank-where', text: spokenIn(row.language.id, names, 3) }),
        flag ? el('span', { class: 'rank-flag', text: 'low confidence' }) : null,
      ]),
      el('span', { class: 'rank-value' }, [
        el('span', { class: 'rank-score', text: formatPercent(row.score) }),
        scoreBar(row.score, row.shade),
      ]),
    ]);
    button.addEventListener('click', () => {
      opener = { kind: 'row', lang: row.language.id };
      trackComparison(row.language.id, 'ranking', position + 1);
      openDetail({ country: null, detail: row.language.id });
    });
    return el('li', {}, [button]);
  }

  function renderRanking(selected: LanguageInfo, reorder: boolean): void {
    const key = `${state.lang}|${state.metric}|${state.mode}|${rankingExpanded}`;
    if (key === rankingKey || !app) return;
    rankingKey = key;
    dom.rankingTitle.textContent = `Closest languages to ${selected.name}`;
    dom.rankingSearch.hidden = true;

    if (rows.length === 0) {
      dom.rankingSub.textContent = comparisonLabel(state.metric, state.mode);
      dom.rankingList.replaceChildren();
      dom.rankingMore.hidden = true;
      rankedScores = new Map();
      const children: (HTMLElement | string)[] = [];
      if (!hasAnyData(selected)) {
        children.push(`There is no data for ${selected.name}, so there is nothing to compare. Pick another language above.`);
      } else if (state.mode === 'native') {
        children.push(
          el('p', {
            text: `No other language on this map is written in the ${SCRIPTS[selected.script].name} script, so “Own script only” has nothing to compare.`,
          }),
        );
        const button = el('button', { class: 'button secondary', text: 'Switch to Romanized', attrs: { type: 'button' } });
        button.addEventListener('click', () => setMode('translit', 'ranking'));
        children.push(el('div', { class: 'sheet-actions' }, [button]));
      } else {
        children.push(`There are no scores for ${selected.name} on this measure.`);
      }
      dom.rankingEmpty.replaceChildren(...children);
      dom.rankingEmpty.hidden = false;
      return;
    }

    dom.rankingEmpty.hidden = true;
    dom.rankingSub.textContent = `${comparisonLabel(state.metric, state.mode)}. Choose a language to see the words.`;
    const visible = rankingExpanded ? rows : rows.slice(0, RANKING_PREVIEW);

    // Where every row is now, so that rows can travel to their new places (FLIP).
    const before = new Map<string, number>();
    if (reorder && !prefersReducedMotion()) {
      for (const item of dom.rankingList.children) {
        const lang = item.querySelector<HTMLElement>('[data-lang]')?.dataset.lang;
        if (lang) before.set(lang, (item as HTMLElement).offsetTop);
      }
    }
    const items = visible.map(rankingRow);
    dom.rankingList.replaceChildren(...items);
    if (before.size > 0) {
      const timing = { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
      items.forEach((item, i) => {
        const row = visible[i]!;
        const was = before.get(row.language.id);
        if (was === undefined) {
          item.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], timing);
        } else if (was !== item.offsetTop) {
          item.animate([{ transform: `translateY(${was - item.offsetTop}px)` }, { transform: 'none' }], timing);
        }
        const old = rankedScores.get(row.language.id);
        if (old !== undefined && old !== row.score) {
          shell.countTo(item.querySelector<HTMLElement>('.rank-score')!, old, row.score, formatPercent, 520);
          if (row.score > 0) {
            item.querySelector<HTMLElement>('.bar i')!.animate([{ transform: `scaleX(${old / row.score})` }, { transform: 'none' }], timing);
          }
        }
      });
    }
    rankedScores = new Map(rows.map((row) => [row.language.id, row.score]));
    dom.rankingMore.hidden = rows.length <= RANKING_PREVIEW;
    dom.rankingMore.textContent = rankingExpanded ? `Show the top ${RANKING_PREVIEW} only` : `Show all ${rows.length} languages`;
    dom.rankingMore.setAttribute('aria-expanded', String(rankingExpanded));
  }

  dom.rankingMore.addEventListener('click', () => {
    if (!app || !active) return;
    rankingExpanded = !rankingExpanded;
    track('Ranking Expanded', { expanded: rankingExpanded, statistic: stat.id, language: state.lang });
    renderRanking(app.languageMap.get(state.lang)!, false);
  });

  // --------------------------------------------------------------------- about

  function fillAbout(): void {
    byId('alphabet-steps').replaceChildren(...SIMPLIFY_LATIN_STEPS.map((step) => el('li', { text: step })));
    const pairs = (rules: readonly (readonly [string, string])[]) => rules.map(([from, to]) => el('li', { text: `${from} → ${to}` }));
    byId('alphabet-folds').replaceChildren(...pairs(LATIN_LETTER_FOLDS));
    byId('alphabet-merges').replaceChildren(...pairs(SIMPLIFIED_ALPHABET_RULES));
    const tableRows = (Object.entries(FOLD_NATIVE_NOTES) as [ScriptCode, string][]).map(([code, note]) =>
      el('tr', {}, [el('th', { text: SCRIPTS[code].name, attrs: { scope: 'row' } }), el('td', { text: note })]),
    );
    tableRows.push(
      el('tr', {}, [
        el('th', { text: 'All other scripts', attrs: { scope: 'row' } }),
        el('td', { text: 'only upper and lower case; vowel signs are part of the spelling and stay' }),
      ]),
    );
    byId('native-rules').querySelector('tbody')!.replaceChildren(...tableRows);
  }
  fillAbout();
  byId<HTMLDetailsElement>('about').addEventListener('toggle', (event) => {
    if ((event.currentTarget as HTMLDetailsElement).open) track('How It Works Opened', {});
  });

  // ---------------------------------------------------------------------- data

  let conceptsRequest: Promise<ConceptsData> | null = null;
  function concepts(): Promise<ConceptsData> {
    if (!conceptsRequest) {
      const request = loader.concepts();
      conceptsRequest = request;
      // A failure is not kept, so that "Try again" really tries again.
      request.catch(() => {
        if (conceptsRequest === request) conceptsRequest = null;
      });
    }
    return conceptsRequest;
  }

  /** Load the language data once; a failure is not kept. */
  async function load(): Promise<App> {
    if (app) return app;
    const [languages, scores] = await Promise.all([loader.languages(), loader.scores()]);
    // The country table is the atlas's; for this statistic it also lists each country's languages.
    const countries = shell.countries as unknown as CountriesData;
    const languageMap = new Map(languages.map((language) => [language.id, language]));
    const byLanguage = countriesByLanguage(countries);
    const context: StateContext = { languages: languageMap, countries, preferred: navigator.languages ?? [] };

    // Who is visiting: language from the browser, country from the time zone. Both local.
    const guess = guessStart(context.preferred, shell.timeZoneCountry(), languageMap, countries);
    const rememberedHome = readRemembered(shell.store).view?.lang;
    const home = rememberedHome && hasAnyData(languageMap.get(rememberedHome)) ? rememberedHome : guess.lang;

    const detail = new DetailView(
      shell.frame,
      { languages: languageMap, countries, scores, byLanguage },
      { loader, concepts, examples: () => import('../view/examples.ts') },
      {
        close: closeDetail,
        showLanguage(id) {
          trackComparison(id, 'detail');
          change({ detail: id }, 'replace');
        },
        compareFrom(id, via) {
          // The map re-centres on a new origin: back to the whole world, colours as a wave.
          untouched = false;
          change({ lang: id, metric: resolveMetric(state.metric, languageMap.get(id)), via, country: null, detail: null }, 'push');
          trackLanguage('compare-from');
          const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
          if (shell.wide.matches) dom.panel.scrollTo({ top: 0, behavior });
          else window.scrollTo({ top: 0, behavior });
        },
        setMode: (mode) => setMode(mode, 'detail'),
        setMetric: (metric) => setMetric(metric, 'detail'),
      },
    );
    const pickerIndex = buildPickerIndex(languages, countries);
    app = { languages, languageMap, countries, scores, byLanguage, context, detail, pickerIndex, guess, home };
    picker.setIndex(pickerIndex);
    picker.setQuick(quickPicks(app));
    return app;
  }

  return {
    stat,
    async enter(options: EnterOptions) {
      active = true;
      dom.rankingSearch.hidden = true;
      // The measure rides in a bar at the thumb on a phone.
      shell.setBar(true);
      const current = await load();
      if (!active) return;
      const remembered = readRemembered(shell.store);
      const start = startRequest(parseQuery(options.search), remembered, current.guess);
      source = start.source;
      untouched = true;
      // Everything that is cached per view is stale after another statistic used the page.
      shown = null;
      legendKey = '';
      rankingKey = '';
      highlightsKey = '';
      pairsKey = '';
      rankingExpanded = false;
      current.detail.reset();
      state = resolveState(start.request, current.context);
      // The address always says what is on screen, so that copying it shares this view.
      shell.commit('replace');
      // A view opened from somebody's link is not the visitor's own choice until they change it.
      remember(shell.store, source === 'url' ? null : state, shell.introSeen());
      // Which language the map starts from, and why (never the country that was guessed).
      if (source === 'guess') trackLanguage('detected', { basis: current.guess.basis });
      else trackLanguage(source === 'url' ? 'link' : 'remembered');
      render(options.arrival);
    },
    update(search) {
      if (!app) return;
      state = resolveState(parseQuery(search), app.context);
      remember(shell.store, state, shell.introSeen());
      render();
    },
    leave(keepDetail = false) {
      active = false;
      if (dom.picker.open) dom.picker.close();
      if (detailOpen) {
        detailOpen = false;
        if (!keepDetail) {
          shell.frame.dismiss(true);
          shell.detailChanged(false, { country: null });
        }
      }
      app?.detail.reset();
      opener = null;
      shown = null;
      dom.pairs.replaceChildren();
      dom.notes.replaceChildren();
      dom.notes.hidden = true;
    },
    query,
    hasDetail: () => !!app && active && hasDetail(state),
    closeDetail,
    country: () => (app && active ? state.country : null),
    mapArrived() {
      if (app && active) renderHighlights(app.languageMap.get(state.lang)!);
    },
    pick(hit) {
      if (!app) return;
      if (!hit?.code || !app.countries[hit.code]) {
        if (hasDetail(state)) closeDetail();
        return;
      }
      opener = { kind: 'map' };
      if (hit.code !== state.country) {
        track('Country Opened', { country: hit.code, from: 'map', statistic: stat.id, language: state.lang });
      }
      openDetail({ country: hit.code, detail: null });
    },
    tip(code, name) {
      const country = code ? app?.countries[code] : undefined;
      if (!app || !code || !country) return { title: name, value: null, text: 'no data' };
      const shade = shades.get(code);
      const selected = app.languageMap.get(state.lang)!;
      if (shade?.shade.kind === 'self') {
        return { title: country.name, value: null, text: `speaks ${selected.name}, the language you selected` };
      }
      if (shade?.best) {
        const best = app.languageMap.get(shade.best.languageId);
        return { title: country.name, value: formatPercent(shade.best.score), text: `closest: ${best?.name ?? ''}` };
      }
      const langRows = countryLanguageRows(country, state.lang, app.languageMap, app.scores, state.metric, state.mode);
      const otherScript = langRows.some((row) => row.reason === 'different-script');
      return { title: country.name, value: null, text: otherScript ? 'different script: no score' : 'no data' };
    },
    fills: currentFills,
    origins: () => (app ? (app.byLanguage.get(state.lang) ?? []) : []),
    homeChanged() {
      // The language map starts from a language, not from a country: nothing to redraw.
    },
    share() {
      const selected = app!.languageMap.get(state.lang)!;
      return {
        title: `How close is the world to ${selected.name}?`,
        text: insightSentence(selected, rows, state.metric, state.mode, false),
        url: location.origin + location.pathname + query(),
      };
    },
    card() {
      const selected = app!.languageMap.get(state.lang)!;
      const colours = MAP_PALETTES.dark;
      return {
        lead: 'The world seen from',
        title: selected.name,
        caption: `Closest languages (${METRIC_LABELS[state.metric].toLowerCase()})`,
        rows: rows.slice(0, 3).map((row) => ({
          name: row.language.name,
          value: formatPercent(row.score),
          ratio: row.score,
          color: row.shade.kind === 'class' ? colours.classes[row.shade.index]! : colours.self,
        })),
        ticks: legendClasses(state.metric).map((item) => item.tick),
        legendEnds: null,
        legendLabel: 'percent similar',
        source: `Sources: ${sourceSummary(stat, 2)}`,
        address: shell.address,
      };
    },
    pictureName: () => `language-similarity-${state.lang}`,
    series: () => '',
  };
}
