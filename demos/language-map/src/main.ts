/**
 * Language Similarity Map: pick a language or a country, and the world is coloured by how
 * similar each country's language is to it.
 *
 * This file wires the page together. The decisions live in DOM-free modules under
 * `src/ui/` (tested) and the data and scoring in `src/core/`.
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
} from './core/index.ts';
import { lowConfidence, selectionNotes } from './ui/caveats.ts';
import { hasAnyData, metricAvailable, resolveMetric } from './ui/defaults.ts';
import { METRIC_LABELS, MODE_HELP, MODE_LABELS, comparisonLabel, metricHelp } from './ui/labels.ts';
import {
  type CountryShade,
  type RankingRow,
  countriesByLanguage,
  countryLanguageRows,
  rankLanguages,
  shadeCountries,
  summarizeNames,
} from './ui/ranking.ts';
import { MAP_PALETTES, type Shade, formatPercent, legendClasses } from './ui/scale.ts';
import { type PickerEntry, buildPickerIndex } from './ui/search.ts';
import {
  type StateContext,
  type ViewState,
  hasDetail,
  parseQuery,
  resolveState,
  sameState,
  toQuery,
} from './ui/state.ts';
import { DetailView, languageName, scoreBar, shadeVar } from './view/detail.ts';
import { byId, el, prefersReducedMotion } from './view/dom.ts';
import { MapView } from './view/map.ts';
import { Picker } from './view/picker.ts';

/** The wide layout of style.css: rail on the left, map pinned on the right. */
const WIDE_QUERY = '(min-width: 700px), (orientation: landscape) and (min-width: 540px) and (max-height: 500px)';
const wide = window.matchMedia(WIDE_QUERY);
const dark = window.matchMedia('(prefers-color-scheme: dark)');
const palette = () => MAP_PALETTES[dark.matches ? 'dark' : 'light'];

/** Rows of the ranking shown before "Show all". */
const RANKING_PREVIEW = 10;

const dom = {
  page: byId('page'),
  pickerButton: byId<HTMLButtonElement>('picker-button'),
  pickerName: byId('picker-name'),
  pickerSub: byId('picker-sub'),
  via: byId('via'),
  metricSeg: byId('metric-seg'),
  metricHelp: byId('metric-help'),
  modeSeg: byId('mode-seg'),
  modeHelp: byId('mode-help'),
  map: byId('map'),
  canvas: byId<HTMLCanvasElement>('map-canvas'),
  status: byId('map-status'),
  tip: byId('map-tip'),
  zoomIn: byId<HTMLButtonElement>('zoom-in'),
  zoomOut: byId<HTMLButtonElement>('zoom-out'),
  zoomReset: byId<HTMLButtonElement>('zoom-reset'),
  railBottom: byId('rail-bottom'),
  sheet: byId('sheet'),
  notes: byId('notes'),
  rankingTitle: byId('ranking-title'),
  rankingSub: byId('ranking-sub'),
  rankingList: byId('ranking-list'),
  rankingEmpty: byId('ranking-empty'),
  rankingMore: byId<HTMLButtonElement>('ranking-more'),
  picker: byId<HTMLDialogElement>('picker'),
};

interface App {
  readonly languages: readonly LanguageInfo[];
  readonly languageMap: ReadonlyMap<string, LanguageInfo>;
  readonly countries: CountriesData;
  readonly scores: ScoresData;
  readonly byLanguage: ReadonlyMap<string, readonly string[]>;
  readonly context: StateContext;
  readonly detail: DetailView;
}

const loader = new DataLoader(import.meta.env.BASE_URL + 'data/');
let app: App | null = null;
let state: ViewState;
let shades = new Map<string, CountryShade>();
let rankingExpanded = false;
let rankingKey = '';
let detailOpen = false;
/** What opened the detail, so that closing it can put the focus back. */
let opener: { kind: 'map' } | { kind: 'row'; lang: string } | null = null;
let scrollBeforeDetail = 0;

// ------------------------------------------------------------------- controls

interface Segment<T extends string> {
  update(value: T, enabled: (value: T) => boolean): void;
}

function buildSegment<T extends string>(
  host: HTMLElement,
  name: string,
  options: readonly { value: T; label: string }[],
  onChange: (value: T) => void,
): Segment<T> {
  const inputs = options.map(({ value, label }) => {
    const input = el('input', { attrs: { type: 'radio', name, value } });
    input.disabled = true;
    input.addEventListener('change', () => {
      if (input.checked) onChange(value);
    });
    host.append(el('label', {}, [input, el('span', { text: label })]));
    return input;
  });
  return {
    update(value, enabled) {
      inputs.forEach((input, i) => {
        input.checked = options[i]!.value === value;
        input.disabled = !enabled(options[i]!.value);
      });
    },
  };
}

const metricSegment = buildSegment<Metric>(
  dom.metricSeg,
  'metric',
  METRICS.map((value) => ({ value, label: METRIC_LABELS[value] })),
  (metric) => change({ metric }, 'replace'),
);
const modeSegment = buildSegment<ScriptMode>(
  dom.modeSeg,
  'mode',
  SCRIPT_MODES.map((value) => ({ value, label: MODE_LABELS[value] })),
  (mode) => change({ mode }, 'replace'),
);
dom.metricHelp.textContent = 'Loading…';

// ------------------------------------------------------------------------ map

let mapReady = false;

const map = new MapView(dom.canvas, dom.tip, palette(), {
  onPick(hit) {
    if (!app) return;
    if (!hit?.code || !app.countries[hit.code]) {
      if (hasDetail(state)) closeDetail();
      return;
    }
    opener = { kind: 'map' };
    openDetail({ country: hit.code, detail: null });
  },
  tipFor(code, name) {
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
    const rows = countryLanguageRows(country, state.lang, app.languageMap, app.scores, state.metric, state.mode);
    const otherScript = rows.some((row) => row.reason === 'different-script');
    return { title: country.name, value: null, text: otherScript ? 'different script: no score' : 'no data' };
  },
  wheelZooms: () => wide.matches,
});
map.onViewChange = ({ atHome, atMax }) => {
  dom.zoomOut.disabled = !mapReady || map.zoom <= 1.001;
  dom.zoomReset.disabled = !mapReady || atHome;
  dom.zoomIn.disabled = !mapReady || atMax;
};
dom.zoomIn.disabled = dom.zoomOut.disabled = dom.zoomReset.disabled = true;
dom.zoomIn.addEventListener('click', () => map.zoomBy(1.8));
dom.zoomOut.addEventListener('click', () => map.zoomBy(1 / 1.8));
dom.zoomReset.addEventListener('click', () => map.reset());
dark.addEventListener('change', () => map.setPalette(palette()));

function showStatus(text: string, retry?: () => void): void {
  const children: HTMLElement[] = [el('p', { text })];
  if (retry) {
    const button = el('button', { class: 'button', text: 'Try again', attrs: { type: 'button' } });
    button.addEventListener('click', retry);
    children.push(button);
  }
  dom.status.replaceChildren(...children);
  dom.status.classList.toggle('is-error', !!retry);
  dom.status.setAttribute('role', retry ? 'alert' : 'status');
  dom.status.hidden = false;
}

// --------------------------------------------------------------------- picker

const picker = new Picker(
  {
    dialog: dom.picker,
    input: byId<HTMLInputElement>('picker-input'),
    list: byId('picker-list'),
    empty: byId('picker-empty'),
    close: byId<HTMLButtonElement>('picker-close'),
  },
  (entry: PickerEntry) => {
    if (!entry.languageId) return;
    change({ lang: entry.languageId, via: entry.kind === 'country' ? entry.id : null }, 'push');
  },
);
dom.pickerButton.addEventListener('click', () => {
  if (app) picker.open(state.lang, state.via);
});

// ---------------------------------------------------------------------- state

/** Apply a change, keep the state valid, and record it in the URL. */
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
  const url = location.pathname + toQuery(next) + location.hash;
  if (how === 'push') {
    // Remember that this entry exists only to show a detail: closing it then goes back.
    history.pushState({ detailPushed: hasDetail(next) && !hasDetail(state) }, '', url);
  } else {
    history.replaceState(history.state, '', url);
  }
  state = next;
  render();
}

function openDetail(target: Pick<ViewState, 'country' | 'detail'>): void {
  if (!hasDetail(state)) scrollBeforeDetail = window.scrollY;
  change(target, hasDetail(state) ? 'replace' : 'push');
}

/** The view to keep when closing a detail by going back (see closeDetail). */
let afterBack: ViewState | null = null;

function closeDetail(): void {
  if (!hasDetail(state)) return;
  if ((history.state as { detailPushed?: boolean } | null)?.detailPushed) {
    // Going back makes the phone's Back button and the close button agree. The entry we
    // return to may predate a change of measure or script made while the detail was
    // open, so the current settings are carried over.
    afterBack = { ...state, country: null, detail: null };
    history.back();
  } else {
    change({ country: null, detail: null }, 'replace');
  }
}

window.addEventListener('popstate', () => {
  if (!app) return;
  if (afterBack) {
    state = afterBack;
    afterBack = null;
    history.replaceState(history.state, '', location.pathname + toQuery(state) + location.hash);
  } else {
    state = resolveState(parseQuery(location.search), app.context);
  }
  render();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || dom.picker.open || !app || !hasDetail(state)) return;
  event.preventDefault();
  closeDetail();
});

// A tap outside the bottom sheet closes it, unless it lands on something that acts
// (the map handles its own taps: another country switches, open sea closes).
document.addEventListener('click', (event) => {
  if (!app || !hasDetail(state) || wide.matches) return;
  const path = event.composedPath();
  const acts = path.some(
    (node) => node instanceof Element && node.matches('#sheet, #map, dialog, button, a, input, label, summary'),
  );
  if (!acts) closeDetail();
});

// --------------------------------------------------------------------- render

function render(): void {
  if (!app) return;
  const { languageMap, countries, scores, byLanguage } = app;
  const selected = languageMap.get(state.lang)!;
  const usable = hasAnyData(selected);

  document.title = `${selected.name} — Language Similarity Map`;

  // The question and the picker.
  dom.pickerButton.disabled = false;
  dom.pickerName.textContent = selected.name;
  dom.pickerButton.setAttribute('aria-label', `${selected.name}. Change the language or country`);
  const script = SCRIPTS[selected.script].name;
  dom.pickerSub.replaceChildren(
    ...(selected.nativeName === selected.name
      ? [`written in the ${script} script`]
      : [
          el('span', { class: 'native', text: selected.nativeName, attrs: { lang: selected.id } }),
          `, written in the ${script} script`,
        ]),
  );
  dom.pickerSub.title = dom.pickerSub.textContent ?? '';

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
      chip.addEventListener('click', () => change({ lang: id }, 'push'));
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

  // Controls.
  metricSegment.update(state.metric, (metric) => metricAvailable(metric, selected));
  dom.metricHelp.textContent = metricHelp(state.metric, selected);
  modeSegment.update(state.mode, () => usable);
  dom.modeHelp.textContent = MODE_HELP[state.mode];

  // Map.
  shades = shadeCountries(countries, state.lang, scores, state.metric, state.mode);
  const fills = new Map<string, Shade>();
  for (const [code, shade] of shades) fills.set(code, shade.shade);
  map.setShades(fills);
  map.setFocus(state.country ? [state.country] : state.detail ? (byLanguage.get(state.detail) ?? []) : []);
  dom.canvas.setAttribute(
    'aria-label',
    `World map coloured by similarity to ${selected.name} (${comparisonLabel(state.metric, state.mode)}).`,
  );

  renderLegend();

  // Caveats that belong to this selection.
  const notes = selectionNotes(selected, state.metric, state.mode);
  dom.notes.replaceChildren(...notes.map((note) => el('p', { class: 'note', text: note })));
  dom.notes.hidden = notes.length === 0;

  renderRanking(selected);

  // Detail.
  app.detail.render(state);
  const open = hasDetail(state);
  dom.page.classList.toggle('has-sheet', open);
  dom.railBottom.classList.toggle('has-detail', open);
  if (open && !detailOpen) detailOpened();
  if (!open && detailOpen) detailClosed();
  detailOpen = open;
}

let legendKey = '';
function renderLegend(): void {
  const key = `${state.metric}|${state.mode}`;
  if (key === legendKey) return;
  legendKey = key;
  byId('legend-ramp').replaceChildren(
    ...legendClasses(state.metric).map((item) => {
      const swatch = el('span', { class: 'swatch' });
      swatch.style.background = shadeVar({ kind: 'class', index: item.index });
      return el('li', {}, [
        swatch,
        el('span', { text: item.label, attrs: { 'aria-hidden': 'true' } }),
        el('span', { class: 'visually-hidden', text: item.longLabel }),
      ]);
    }),
  );
  byId('legend-keys').replaceChildren(
    el('li', {}, [el('span', { class: 'swatch swatch-self' }), 'your language']),
    el('li', {}, [
      el('span', { class: 'swatch swatch-none' }),
      state.mode === 'native' ? 'no data, or another script' : 'no data',
    ]),
  );
}

function rankingRow(row: RankingRow, position: number): HTMLElement {
  const names = row.countryCodes.map((code) => app!.countries[code]!.name);
  const flag = lowConfidence(row.language, state.metric);
  const button = el('button', { class: 'rank-row', attrs: { type: 'button', 'data-lang': row.language.id } }, [
    el('span', { class: 'rank-n', text: String(position + 1) }),
    el('span', { class: 'rank-main' }, [
      languageName(row.language),
      el('span', { class: 'rank-where', text: summarizeNames(names, 3, 'not a national language anywhere') }),
      flag ? el('span', { class: 'rank-flag', text: 'low confidence' }) : null,
    ]),
    el('span', { class: 'rank-value' }, [
      el('span', { class: 'rank-score', text: formatPercent(row.score) }),
      scoreBar(row.score, row.shade),
    ]),
  ]);
  button.addEventListener('click', () => {
    opener = { kind: 'row', lang: row.language.id };
    openDetail({ country: null, detail: row.language.id });
  });
  return el('li', {}, [button]);
}

function renderRanking(selected: LanguageInfo): void {
  const key = `${state.lang}|${state.metric}|${state.mode}|${rankingExpanded}`;
  if (key === rankingKey || !app) return;
  rankingKey = key;
  const rows = rankLanguages(app.languages, app.scores, state.lang, state.metric, state.mode, app.byLanguage);
  dom.rankingTitle.textContent = `Closest languages to ${selected.name}`;

  if (rows.length === 0) {
    dom.rankingSub.textContent = comparisonLabel(state.metric, state.mode);
    dom.rankingList.replaceChildren();
    dom.rankingMore.hidden = true;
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
      button.addEventListener('click', () => change({ mode: 'translit' }, 'replace'));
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
  const shown = rankingExpanded ? rows : rows.slice(0, RANKING_PREVIEW);
  dom.rankingList.replaceChildren(...shown.map(rankingRow));
  dom.rankingMore.hidden = rows.length <= RANKING_PREVIEW;
  dom.rankingMore.textContent = rankingExpanded ? `Show the top ${RANKING_PREVIEW} only` : `Show all ${rows.length} languages`;
  dom.rankingMore.setAttribute('aria-expanded', String(rankingExpanded));
}

dom.rankingMore.addEventListener('click', () => {
  rankingExpanded = !rankingExpanded;
  if (app) renderRanking(app.languageMap.get(state.lang)!);
});

const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? 'auto' : 'smooth');

function detailOpened(): void {
  const title = app?.detail.title;
  if (wide.matches) {
    // The detail replaces the list in the rail: bring its top into view.
    const top = dom.sheet.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.45) {
      window.scrollTo({ top: window.scrollY + top - 12, behavior: scrollBehavior() });
    }
  } else if (state.country) {
    // The sheet covers the lower part of the screen: keep the map above it.
    const rect = dom.map.getBoundingClientRect();
    const free = window.innerHeight - dom.sheet.getBoundingClientRect().height;
    if (rect.top < 0 || rect.bottom > free) {
      window.scrollTo({ top: window.scrollY + rect.top, behavior: scrollBehavior() });
    }
  }
  title?.focus({ preventScroll: true });
}

function detailClosed(): void {
  if (wide.matches) window.scrollTo({ top: scrollBeforeDetail });
  const row = opener?.kind === 'row' ? dom.rankingList.querySelector<HTMLElement>(`[data-lang="${CSS.escape(opener.lang)}"]`) : null;
  const target = row ?? (opener?.kind === 'map' ? dom.canvas : null);
  target?.focus({ preventScroll: true });
  opener = null;
}

// ---------------------------------------------------------------------- about

function fillAbout(): void {
  byId('alphabet-steps').replaceChildren(...SIMPLIFY_LATIN_STEPS.map((step) => el('li', { text: step })));
  const pairs = (rules: readonly (readonly [string, string])[]) => rules.map(([from, to]) => el('li', { text: `${from} → ${to}` }));
  byId('alphabet-folds').replaceChildren(...pairs(LATIN_LETTER_FOLDS));
  byId('alphabet-merges').replaceChildren(...pairs(SIMPLIFIED_ALPHABET_RULES));
  const rows = (Object.entries(FOLD_NATIVE_NOTES) as [ScriptCode, string][]).map(([code, note]) =>
    el('tr', {}, [el('th', { text: SCRIPTS[code].name, attrs: { scope: 'row' } }), el('td', { text: note })]),
  );
  rows.push(
    el('tr', {}, [
      el('th', { text: 'All other scripts', attrs: { scope: 'row' } }),
      el('td', { text: 'only upper and lower case; vowel signs are part of the spelling and stay' }),
    ]),
  );
  byId('native-rules').querySelector('tbody')!.replaceChildren(...rows);
}
fillAbout();

// ----------------------------------------------------------------------- start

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

async function loadMap(): Promise<void> {
  if (!app) return;
  showStatus('Drawing the map…');
  try {
    const { loadGeometry } = await import('./view/geometry.ts');
    map.setGeometry(await loadGeometry(app.countries));
  } catch {
    showStatus('The map could not be loaded. The list of closest languages still works.', () => void loadMap());
    return;
  }
  mapReady = true;
  dom.status.hidden = true;
  if (state.country) map.frameCountry(state.country, false);
  else map.reset();
}

async function start(): Promise<void> {
  showStatus('Loading the language data…');
  let languages: LanguageInfo[];
  let countries: CountriesData;
  let scores: ScoresData;
  try {
    [languages, countries, scores] = await Promise.all([loader.languages(), loader.countries(), loader.scores()]);
  } catch (error) {
    const reason = error instanceof Error && /HTTP \d+/.test(error.message) ? ` (${error.message})` : '';
    dom.metricHelp.textContent = '';
    showStatus(`The language data could not be loaded${reason}. Check your connection and try again.`, () => void start());
    return;
  }

  const languageMap = new Map(languages.map((language) => [language.id, language]));
  const byLanguage = countriesByLanguage(countries);
  const context: StateContext = { languages: languageMap, countries, preferred: navigator.languages ?? [] };
  const detail = new DetailView(
    dom.sheet,
    { languages: languageMap, countries, scores, byLanguage },
    { loader, concepts, examples: () => import('./view/examples.ts') },
    {
      close: closeDetail,
      showLanguage: (id) => change({ detail: id }, 'replace'),
      compareFrom(id, via) {
        const language = languageMap.get(id);
        change(
          { lang: id, metric: resolveMetric(state.metric, language), via, country: null, detail: null },
          'push',
        );
        window.scrollTo({ top: 0 });
      },
      setMode: (mode) => change({ mode }, 'replace'),
      setMetric: (metric) => change({ metric }, 'replace'),
    },
  );
  app = { languages, languageMap, countries, scores, byLanguage, context, detail };
  picker.setIndex(buildPickerIndex(languages, countries));

  // `?debug` exposes the map to the review scripts (where a country is on screen).
  if (new URLSearchParams(location.search).has('debug')) {
    (window as unknown as Record<string, unknown>).__languageMap = {
      pointFor: (code: string) => map.clientPointFor(code),
      frame: (code: string) => map.frameCountry(code, false),
      zoom: () => map.zoom,
      frameMs: () => map.lastFrameMs,
    };
  }

  state = resolveState(parseQuery(location.search), context);
  // The address always says what is on screen, so that copying it shares this view.
  history.replaceState(history.state, '', location.pathname + toQuery(state) + location.hash);
  render();
  void loadMap();
}

void start();
