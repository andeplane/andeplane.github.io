/**
 * Language Similarity Map: the world coloured by how similar each country's language is
 * to yours, or to any language you pick.
 *
 * The page is a short journey: it starts from the visitor's own language (guessed
 * locally), lets the map light up from there, says the first finding in a sentence with
 * real words, and then invites a tap. This file wires that together; the decisions live
 * in DOM-free modules under `src/ui/` (tested), the data and scoring in `src/core/`.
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
import { type Highlight, greatCircleKm, highlightsFor, insightSentence } from './ui/highlights.ts';
import { METRIC_LABELS, MODE_HELP, MODE_LABELS, comparisonLabel, metricHelp } from './ui/labels.ts';
import { type StartGuess, guessStart, mainLanguageOf, timeZoneCountryProvider } from './ui/locate.ts';
import { type KeyValueStore, readRemembered, remember, startRequest } from './ui/memory.ts';
import {
  type CountryShade,
  type RankingRow,
  countriesByLanguage,
  countryLanguageRows,
  homeCountry,
  rankLanguages,
  shadeCountries,
  spokenIn,
} from './ui/ranking.ts';
import { CLASS_BOUNDS, MAP_PALETTES, type Shade, formatPercent, legendClasses } from './ui/scale.ts';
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
import { type LanguageSource, type UsageEvents, type UsageName, reportUsage } from './ui/usage.ts';
import { DetailView, languageName, scoreBar, shadeVar, staggered } from './view/detail.ts';
import { byId, el, prefersReducedMotion } from './view/dom.ts';
import { MapView, type ShadeChange } from './view/map.ts';
import { Picker, type QuickGroup } from './view/picker.ts';

/** The wide layout of style.css: the map fills the window, the panel floats on its left. */
const WIDE_QUERY = '(min-width: 700px), (orientation: landscape) and (min-width: 540px) and (max-height: 500px)';
/** Wide but not roomy: the detail takes the panel's place instead of the right edge. */
const CRAMPED_QUERY =
  '(min-width: 700px) and (max-width: 999px), (orientation: landscape) and (min-width: 540px) and (max-height: 500px)';
const wide = window.matchMedia(WIDE_QUERY);
const cramped = window.matchMedia(CRAMPED_QUERY);
const dark = window.matchMedia('(prefers-color-scheme: dark)');
const coarse = window.matchMedia('(pointer: coarse)');
const palette = () => MAP_PALETTES[dark.matches ? 'dark' : 'light'];

/** Rows of the ranking shown before "Show all". */
const RANKING_PREVIEW = 8;
const PAGE_ADDRESS = 'andeplane.github.io/demos/language-map';

/** Languages offered in the picker before anything is typed. */
const WIDELY_SPOKEN = ['en', 'es', 'zh-Hans', 'hi', 'ar', 'fr', 'pt', 'ru', 'ja', 'de'];
const WORTH_A_LOOK = ['mt', 'is', 'fi', 'eu', 'sw', 'tr', 'ko', 'el'];

const dom = {
  app: byId('app'),
  panel: byId('panel'),
  pickerButton: byId<HTMLButtonElement>('picker-button'),
  pickerName: byId('picker-name'),
  pickerSub: byId('picker-sub'),
  assumed: byId('assumed'),
  offers: byId('offers'),
  via: byId('via'),
  insight: byId('insight'),
  insightText: byId('insight-text'),
  pairs: byId('pairs'),
  insightCta: byId('insight-cta'),
  insightActions: byId('insight-actions'),
  highlights: byId('highlights'),
  metricSeg: byId('metric-seg'),
  metricHelp: byId('metric-help'),
  modeSeg: byId('mode-seg'),
  modeHelp: byId('mode-help'),
  map: byId('map'),
  canvas: byId<HTMLCanvasElement>('map-canvas'),
  status: byId('map-status'),
  tip: byId('map-tip'),
  legend: byId('legend'),
  zoomIn: byId<HTMLButtonElement>('zoom-in'),
  zoomOut: byId<HTMLButtonElement>('zoom-out'),
  zoomReset: byId<HTMLButtonElement>('zoom-reset'),
  sheet: byId('sheet'),
  notes: byId('notes'),
  rankingTitle: byId('ranking-title'),
  rankingSub: byId('ranking-sub'),
  rankingList: byId('ranking-list'),
  rankingEmpty: byId('ranking-empty'),
  rankingMore: byId<HTMLButtonElement>('ranking-more'),
  shareLink: byId<HTMLButtonElement>('share-link'),
  shareView: byId<HTMLButtonElement>('share-view'),
  shareImage: byId<HTMLButtonElement>('share-image'),
  toast: byId('toast'),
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
  readonly pickerIndex: readonly PickerEntry[];
  /** What was guessed about the visitor. */
  readonly guess: StartGuess;
  /** The visitor's own language: the last one they chose, else the guess. */
  readonly home: string;
  /** Where the first view came from. */
  readonly source: 'url' | 'memory' | 'guess';
}

const loader = new DataLoader(import.meta.env.BASE_URL + 'data/language-similarity/');
let store: KeyValueStore | null = null;
try {
  store = window.localStorage;
} catch {
  store = null;
}

let app: App | null = null;
let state: ViewState;
let shades = new Map<string, CountryShade>();
let rows: RankingRow[] = [];
let rankingExpanded = false;
let detailOpen = false;
let mapReady = false;
/** True until the visitor picks a language themselves: the assumption is then shown. */
let untouched = true;
let introSeen = false;
/** What opened the detail, so that closing it can put the focus back. */
let opener: { kind: 'map' } | { kind: 'row'; lang: string } | null = null;

/**
 * The first visit: the map lights up from the visitor's language, then the first
 * finding, then the invitation. Any touch, key or scroll ends it at once; nothing waits
 * for it. Later visits and shared links go straight to the finished view.
 */
const opening = {
  /** True from the start of the opening to its end or skip. */
  active: false,
  /** True while the map still waits for its wave. */
  waiting: false,
  timers: [] as number[],
  startedAt: 0,
};

// --------------------------------------------------------------------- helpers

/**
 * Anonymous usage statistics (see src/ui/usage.ts for every event). `window.siteTrack`
 * is put there by the site when the page is packaged; it is read at each call because
 * the tracker replaces it once it has loaded.
 */
function track<Name extends UsageName>(name: Name, properties: UsageEvents[Name]): void {
  reportUsage(window.siteTrack, name, properties);
}

let toastTimer = 0;
function toast(message: string): void {
  dom.toast.textContent = message;
  dom.toast.classList.add('is-shown');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => dom.toast.classList.remove('is-shown'), 2600);
}

/** Count a number up (or down) to its new value. */
function countTo(target: HTMLElement, from: number, to: number, format: (value: number) => string, ms = 650): void {
  if (prefersReducedMotion() || from === to) {
    target.textContent = format(to);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    target.textContent = format(from + (to - from) * (1 - (1 - t) ** 3));
    if (t < 1 && target.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function currentFills(): Map<string, Shade> {
  const fills = new Map<string, Shade>();
  for (const [code, shade] of shades) fills.set(code, shade.shade);
  return fills;
}

// -------------------------------------------------------------------- controls

interface Segment<T extends string> {
  update(value: T, enabled: (value: T) => boolean): void;
}

function buildSegment<T extends string>(
  host: HTMLElement,
  name: string,
  options: readonly { value: T; label: string }[],
  onChange: (value: T) => void,
): Segment<T> {
  host.style.setProperty('--n', String(options.length));
  host.toggleAttribute('data-none', true);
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
      let index = -1;
      inputs.forEach((input, i) => {
        input.checked = options[i]!.value === value;
        input.disabled = !enabled(options[i]!.value);
        if (input.checked && !input.disabled) index = i;
      });
      // The thumb slides to the chosen option, or hides when nothing can be chosen.
      host.toggleAttribute('data-none', index < 0);
      if (index >= 0) host.style.setProperty('--i', String(index));
    },
  };
}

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

// ------------------------------------------------------------------------- map

const map = new MapView(dom.canvas, dom.tip, palette(), {
  onPick(hit) {
    if (!app) return;
    if (!hit?.code || !app.countries[hit.code]) {
      if (hasDetail(state)) closeDetail();
      return;
    }
    opener = { kind: 'map' };
    if (hit.code !== state.country) track('Country Opened', { country: hit.code, from: 'map', language: state.lang });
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
    const langRows = countryLanguageRows(country, state.lang, app.languageMap, app.scores, state.metric, state.mode);
    const otherScript = langRows.some((row) => row.reason === 'different-script');
    return { title: country.name, value: null, text: otherScript ? 'different script: no score' : 'no data' };
  },
  wheelZooms: () => wide.matches,
  onInteract: () => skipOpening(),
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

/**
 * Tell the map which parts of it are covered: the panel on its left (wide), the detail
 * on its right, the legend band at the bottom, the bottom sheet (stacked).
 */
function updateInsets(animate = false): void {
  const box = dom.map.getBoundingClientRect();
  const band = dom.legend.offsetHeight + 22;
  let left = 0;
  let right = 0;
  let bottom = band;
  if (wide.matches) {
    left = Math.max(0, dom.panel.getBoundingClientRect().right + 10 - box.left);
    // The detail's resting place, not where its slide has it right now.
    if (detailOpen && !cramped.matches) right = dom.sheet.offsetWidth + 22;
  }
  // Stacked: the open sheet hides the foot of the map; the legend and the zoom buttons
  // ride up above it, and the map is fitted into what is left.
  let cover = 0;
  if (!wide.matches && detailOpen) {
    const sheetTop = window.innerHeight - dom.sheet.offsetHeight;
    // The legend steps aside while the sheet is open; only the zoom buttons stay.
    const zoomBand = dom.zoomIn.offsetHeight + 22;
    cover = Math.max(0, Math.min(box.height - zoomBand - 70, box.bottom - sheetTop));
    bottom = zoomBand + cover;
  }
  dom.map.style.setProperty('--cover', `${cover}px`);
  map.setInsets({ top: wide.matches ? 12 : 6, right, bottom, left }, animate);
}
new ResizeObserver(() => updateInsets()).observe(dom.map);
wide.addEventListener('change', () => updateInsets());
cramped.addEventListener('change', () => updateInsets());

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

// ---------------------------------------------------------------------- picker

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
  if (!app) return;
  skipOpening();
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

// ----------------------------------------------------------------------- state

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
  const url = location.pathname + toQuery(next) + location.hash;
  if (how === 'push') {
    // Remember that this entry exists only to show a detail: closing it then goes back.
    history.pushState({ detailPushed: hasDetail(next) && !hasDetail(state) }, '', url);
  } else {
    history.replaceState(history.state, '', url);
  }
  state = next;
  remember(store, state, introSeen);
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
  skipOpening();
  change({ lang, via, metric: resolveMetric(state.metric, app.languageMap.get(lang)) }, 'push');
  trackLanguage(how, extra);
}

/** The visitor changes what is measured. */
function setMetric(metric: Metric, from: UsageEvents['Measure Changed']['from']): void {
  if (!app) return;
  if (metric !== state.metric) track('Measure Changed', { metric, from, language: state.lang });
  change({ metric }, 'replace');
}

/** The visitor changes how words are spelled before they are compared. */
function setMode(mode: ScriptMode, from: UsageEvents['Script Mode Changed']['from']): void {
  if (!app) return;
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
  skipOpening();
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
  remember(store, state, introSeen);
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

// ---------------------------------------------------------------------- render

/** What the map shows right now, to tell a new language from a new measure. */
let shown: { lang: string; metric: Metric; mode: ScriptMode } | null = null;
let detailCountry: string | null = null;

function render(): void {
  if (!app) return;
  const { languageMap, countries, scores, byLanguage } = app;
  const selected = languageMap.get(state.lang)!;
  const usable = hasAnyData(selected);
  const languageChanged = shown?.lang !== state.lang;
  const measureChanged = !!shown && (shown.metric !== state.metric || shown.mode !== state.mode);

  document.title = `${selected.name} — Language Similarity Map`;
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
    const how: ShadeChange = !shown || opening.waiting ? 'none' : languageChanged ? 'wave' : 'fade';
    map.setShades(currentFills(), how, byLanguage.get(state.lang) ?? []);
    if (opening.waiting && mapReady) map.prime();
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

  for (const button of [dom.shareLink, dom.shareView]) button.disabled = false;
  dom.shareImage.disabled = !mapReady;

  // Detail.
  const previousCountry = detailCountry;
  detailCountry = state.country;
  app.detail.render(state);
  const open = hasDetail(state);
  dom.app.classList.toggle('has-sheet', open);
  if (open && !detailOpen) {
    detailOpen = true;
    detailOpened();
  } else if (!open && detailOpen) {
    detailOpen = false;
    detailClosed();
  } else if (open && state.country && state.country !== previousCountry) {
    map.focusOn(state.country);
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
  if (untouched && app.source === 'guess' && state.lang === guess.lang) {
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
  if (untouched && app.source === 'url' && state.lang !== app.home) {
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
  byId('legend-ramp').replaceChildren(
    ...legendClasses(state.metric).map((item) => {
      const swatch = el('span', { class: 'swatch' });
      swatch.style.background = shadeVar({ kind: 'class', index: item.index });
      return el('li', {}, [
        swatch,
        el('span', { class: 'tick', text: item.tick, attrs: { 'aria-hidden': 'true' } }),
        el('span', { class: 'visually-hidden', text: item.longLabel }),
      ]);
    }),
  );
  byId('legend-keys').replaceChildren(
    el('li', {}, [el('span', { class: 'swatch swatch-self' }), 'your language']),
    el('li', {}, [
      el('span', { class: 'swatch swatch-none' }),
      state.mode === 'native' ? 'no data or other script' : 'no data',
    ]),
  );
  updateInsets();
}

// --------------------------------------------------------------------- insight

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
  countTo(number, opening.active ? 0 : lastInsightNumber, value, (v) => `${v.toFixed(decimals)}%`, opening.active ? 1500 : 650);
  lastInsightNumber = value;
  return [sentence.slice(0, match.index), number, sentence.slice(match.index + match[0].length)];
}

function renderInsight(selected: LanguageInfo, changed: boolean): void {
  if (!app) return;
  const yours = state.lang === app.home;
  if (changed) {
    dom.insightText.replaceChildren(...insightNodes(insightSentence(selected, rows, state.metric, state.mode, yours)));
  }
  const top = rows[0];
  const measurable = !!top && top.score >= CLASS_BOUNDS[state.metric][0]!;

  dom.insightCta.textContent = hasAnyData(selected)
    ? `${coarse.matches ? 'Tap' : 'Click'} any country to see the words ${yours ? 'you' : 'they'} share.`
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
      if (pairsKey === key) dom.pairs.replaceChildren(...pairs);
    },
    () => {
      if (pairsKey === key) dom.pairs.replaceChildren();
    },
  );
}

async function loadPairs(a: LanguageInfo, b: LanguageInfo, metric: Metric, mode: ScriptMode): Promise<HTMLElement[]> {
  const examples = await import('./view/examples.ts');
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
  const key = [state.lang, state.metric, state.mode, mapReady].join('|');
  if (key === highlightsKey) return;
  highlightsKey = key;
  // Distances between the homes of languages come from the map, once it has loaded.
  const distance = mapReady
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

// --------------------------------------------------------------------- ranking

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
        countTo(item.querySelector<HTMLElement>('.rank-score')!, old, row.score, formatPercent, 520);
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
  rankingExpanded = !rankingExpanded;
  if (!app) return;
  track('Ranking Expanded', { expanded: rankingExpanded, language: state.lang });
  renderRanking(app.languageMap.get(state.lang)!, false);
});

// ---------------------------------------------------------------------- detail

const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? 'auto' : 'smooth');

function detailOpened(): void {
  if (!wide.matches && state.country) {
    // The sheet covers the lower part of the screen: bring the map to the top of it.
    const rect = dom.map.getBoundingClientRect();
    const free = window.innerHeight - dom.sheet.offsetHeight;
    if (rect.top < 0 || rect.top > Math.max(0, free - 160)) {
      window.scrollTo({ top: window.scrollY + rect.top, behavior: scrollBehavior() });
    }
  }
  // Fit the map into what the detail leaves free, then travel to the country.
  window.setTimeout(
    () => {
      if (!detailOpen) return;
      updateInsets(true);
      const target = state.country ?? (state.detail && app ? homeCountry(state.detail, app.byLanguage) : null);
      if (target && (wide.matches || state.country)) map.focusOn(target);
    },
    wide.matches || prefersReducedMotion() ? 0 : 280,
  );
  app?.detail.title?.focus({ preventScroll: true });
}

function detailClosed(): void {
  updateInsets(true);
  const row =
    opener?.kind === 'row' ? dom.rankingList.querySelector<HTMLElement>(`[data-lang="${CSS.escape(opener.lang)}"]`) : null;
  const target = row ?? (opener?.kind === 'map' ? dom.canvas : null);
  target?.focus({ preventScroll: true });
  opener = null;
}

// ----------------------------------------------------------------------- share

function shareData(): { title: string; text: string; url: string } {
  const selected = app!.languageMap.get(state.lang)!;
  const view: ViewState = { ...state, country: null, detail: null };
  return {
    title: `How close is the world to ${selected.name}?`,
    text: insightSentence(selected, rows, state.metric, state.mode, false),
    url: location.origin + location.pathname + toQuery(view),
  };
}

async function shareThisMap(from: UsageEvents['Share Link Used']['from']): Promise<void> {
  if (!app) return;
  const { shareLink } = await import('./view/share.ts');
  const outcome = await shareLink(shareData());
  if (outcome === 'shared' || outcome === 'copied') track('Share Link Used', { from, outcome, language: state.lang });
  if (outcome === 'copied') toast('Link copied');
  else if (outcome === 'failed') {
    toast('Copy the address from the address bar');
    track('Error Shown', { error: 'share-link' });
  }
}

/** The picture of the current map: the language, the map, the three closest languages. */
async function buildCard(
  width: number,
  height: number,
  content?: { lead: string; title: string; caption: string },
): Promise<HTMLCanvasElement> {
  const { renderCard } = await import('./view/share.ts');
  const selected = app!.languageMap.get(state.lang)!;
  const colours = MAP_PALETTES.dark;
  return renderCard(
    map,
    {
      lead: content?.lead ?? 'The world seen from',
      title: content?.title ?? selected.name,
      caption: content?.caption ?? `Closest languages (${METRIC_LABELS[state.metric].toLowerCase()})`,
      rows: rows.slice(0, 3).map((row) => ({
        name: row.language.name,
        value: formatPercent(row.score),
        ratio: row.score,
        color: row.shade.kind === 'class' ? colours.classes[row.shade.index]! : colours.self,
      })),
      ticks: legendClasses(state.metric).map((item) => item.tick),
      address: PAGE_ADDRESS,
    },
    width,
    height,
  );
}

async function sharePictureOfMap(): Promise<void> {
  if (!app || !mapReady) return;
  dom.shareImage.disabled = true;
  try {
    const { canvasBlob, sharePicture } = await import('./view/share.ts');
    const blob = await canvasBlob(await buildCard(1080, 1350));
    const outcome = await sharePicture(blob, `language-map-${state.lang}.png`, shareData());
    if (outcome === 'shared' || outcome === 'saved') track('Picture Saved', { outcome, language: state.lang });
    if (outcome === 'saved') toast('Picture saved');
  } catch {
    toast('The picture could not be made');
    track('Error Shown', { error: 'picture' });
  } finally {
    dom.shareImage.disabled = false;
  }
}

dom.shareLink.addEventListener('click', () => void shareThisMap('masthead'));
dom.shareView.addEventListener('click', () => void shareThisMap('share-section'));
dom.shareImage.addEventListener('click', () => void sharePictureOfMap());

// ----------------------------------------------------------------------- about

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

// --------------------------------------------------------------------- opening

const REVEALED = [dom.insight, dom.highlights];

function beginOpening(): void {
  opening.startedAt = performance.now();
  opening.active = true;
  opening.waiting = true;
  dom.app.classList.add('is-intro');
  for (const element of REVEALED) element.classList.add('reveal');
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) {
    window.addEventListener(type, skipOpening, { once: true, passive: true, capture: true });
  }
  window.addEventListener('scroll', skipOpening, { once: true, passive: true });
}

/** The map is on screen: start the wave, then let the rest follow. */
function playOpening(): void {
  if (!opening.active || !app) return;
  const at = (ms: number, step: () => void) => opening.timers.push(window.setTimeout(step, ms));
  map.prime();
  at(420, () => {
    opening.waiting = false;
    map.setShades(currentFills(), 'wave', app!.byLanguage.get(state.lang) ?? []);
  });
  at(1150, () => dom.insight.classList.add('is-in'));
  at(1600, () => dom.highlights.classList.add('is-in'));
  at(1900, () => dom.app.classList.add('intro-bar'));
  at(2700, () => endOpening('completed'));
}

function endOpening(outcome: UsageEvents['Intro Finished']['outcome']): void {
  if (!opening.active) return;
  track('Intro Finished', { outcome, seconds: Math.round((performance.now() - opening.startedAt) / 100) / 10 });
  opening.active = false;
  opening.waiting = false;
  for (const timer of opening.timers) window.clearTimeout(timer);
  opening.timers = [];
  for (const element of REVEALED) element.classList.add('is-in');
  dom.app.classList.add('intro-bar');
  dom.app.classList.remove('is-intro');
  introSeen = true;
  if (app) remember(store, state, introSeen);
}

function skipOpening(): void {
  if (!opening.active) return;
  // Whatever the wave was waiting for, show the finished map now.
  if (opening.waiting && app) map.setShades(currentFills(), 'none');
  map.finishTransitions();
  endOpening('skipped');
}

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
    track('Error Shown', { error: 'map-load' });
    skipOpening();
    return;
  }
  mapReady = true;
  dom.status.hidden = true;
  dom.app.classList.add('has-map');
  dom.shareImage.disabled = false;
  updateInsets();
  if (state.country) map.focusOn(state.country, false);
  else map.reset(false);
  renderHighlights(app.languageMap.get(state.lang)!);
  if (opening.active) playOpening();
}

async function start(): Promise<void> {
  showStatus('Loading the language data…');
  let languages: LanguageInfo[];
  let countries: CountriesData;
  let scores: ScoresData;
  try {
    [languages, countries, scores] = await Promise.all([loader.languages(), loader.countries(), loader.scores()]);
  } catch (error) {
    const status = error instanceof Error ? /HTTP (\d+)/.exec(error.message) : null;
    const reason = status && error instanceof Error ? ` (${error.message})` : '';
    showStatus(`The language data could not be loaded${reason}. Check your connection and try again.`, () => void start());
    track('Error Shown', { error: 'data-load', http_status: status ? Number(status[1]) : null });
    return;
  }

  const languageMap = new Map(languages.map((language) => [language.id, language]));
  const byLanguage = countriesByLanguage(countries);
  const context: StateContext = { languages: languageMap, countries, preferred: navigator.languages ?? [] };

  // Who is visiting: language from the browser, country from the time zone. Both local.
  const locate = timeZoneCountryProvider(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const guess = guessStart(context.preferred, await locate(), languageMap, countries);
  const remembered = readRemembered(store);
  const { request, source } = startRequest(parseQuery(location.search), remembered, guess);
  const rememberedHome = remembered.view?.lang;
  const home = rememberedHome && hasAnyData(languageMap.get(rememberedHome)) ? rememberedHome : guess.lang;
  introSeen = remembered.introSeen;

  const detail = new DetailView(
    dom.sheet,
    { languages: languageMap, countries, scores, byLanguage },
    { loader, concepts, examples: () => import('./view/examples.ts') },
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
        if (wide.matches) dom.panel.scrollTo({ top: 0, behavior: scrollBehavior() });
        else window.scrollTo({ top: 0, behavior: scrollBehavior() });
      },
      setMode: (mode) => setMode(mode, 'detail'),
      setMetric: (metric) => setMetric(metric, 'detail'),
    },
    () => !wide.matches,
  );
  const pickerIndex = buildPickerIndex(languages, countries);
  app = { languages, languageMap, countries, scores, byLanguage, context, detail, pickerIndex, guess, home, source };
  picker.setIndex(pickerIndex);
  picker.setQuick(quickPicks(app));

  // `?debug` exposes the map to the review scripts (where a country is on screen).
  if (new URLSearchParams(location.search).has('debug')) {
    (window as unknown as Record<string, unknown>).__languageMap = {
      pointFor: (code: string) => map.clientPointFor(code),
      frame: (code: string) => map.focusOn(code, false),
      zoom: () => map.zoom,
      busy: () => map.busy,
      frameMs: () => map.lastFrameMs,
      card: async (width: number, height: number, content?: { lead: string; title: string; caption: string }) =>
        (await buildCard(width, height, content)).toDataURL('image/png'),
    };
  }

  state = resolveState(request, context);
  // The address always says what is on screen, so that copying it shares this view.
  history.replaceState(history.state, '', location.pathname + toQuery(state) + location.hash);
  if (source === 'guess' && !introSeen && !prefersReducedMotion()) beginOpening();
  else introSeen = true;
  dom.app.classList.remove('is-loading');
  // A view opened from somebody's link is not the visitor's own choice until they change it.
  remember(store, source === 'url' ? null : state, introSeen);
  // Which language the map starts from, and why (never the country that was guessed).
  if (source === 'guess') trackLanguage('detected', { basis: guess.basis });
  else trackLanguage(source === 'url' ? 'link' : 'remembered');
  render();
  void loadMap();
}

void start();
