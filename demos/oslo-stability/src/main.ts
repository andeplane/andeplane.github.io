/**
 * How stable is a street? The page: it loads the one data file, keeps the selection in
 * the address, and puts the map, the legend, the words, the ranking and the detail on
 * screen for it. What the numbers are is in src/core; how things look in src/view.
 */
import { type Dataset, DataError, LEVELS, type Level, MIN_HOMES, type TypeFilter, type Unit, findUnit, readDataset, tallyFor } from './core/data.ts';
import { type PointGrid, type Projected, buildGrid, projectPoints, streetCentres } from './core/geo.ts';
import { homes, reading } from './core/measure.ts';
import { type End, LOW_MIN, MINS, type Sort, ends, fold, leftOut, mostlyNew } from './core/ranking.ts';
import { MAP_PALETTES, type ThemeName, classColor, legendClasses } from './core/scale.ts';
import { DEFAULT_STATE, type ViewState, parseQuery, resolveState, sameState, toQuery } from './core/state.ts';
import {
  LEVEL_LABEL,
  TYPE_LABEL,
  formatCount,
  formatDate,
  formatShare,
  headline,
  homesNoun,
  lastYears,
  areaNoun,
  levelNoun,
  setAreaKind,
  medianSentence,
  scopeText,
  unitTitle,
} from './core/text.ts';
import { type UsageEvents, type UsageName, type ViewProperties, reportUsage } from './core/usage.ts';
import { type Derived, derive, unitClass, unitReading } from './core/view.ts';
import { buildDetail } from './view/detail.ts';
import { byId, el, prefersReducedMotion } from './view/dom.ts';
import { type AreaLabel, type Hit, MapView } from './view/map.ts';
import { renderMethod } from './view/method.ts';
import { unitRow } from './view/rows.ts';
import { type Segment, buildSegment } from './view/segment.ts';
import { SheetFrame } from './view/sheet.ts';

/** The wide layout of style.css: the map fills the window and the panel floats on it. */
const WIDE_QUERY = '(min-width: 700px), (orientation: landscape) and (min-width: 540px) and (max-height: 500px)';
/** Wide but not roomy: the detail takes the panel's place instead of the map's right edge. */
const CRAMPED_QUERY = '(min-width: 700px) and (max-width: 999px), (orientation: landscape) and (min-width: 540px) and (max-height: 500px)';

/** How many rows the ranking shows before "Show all". */
const RANKING_SHORT = 10;
/** How many rows a search or the full ranking puts on the page at most. */
const RANKING_LONG = 300;

const dom = {
  app: byId('app'),
  panel: byId('panel'),
  panelHead: byId('panel-head'),
  shareLink: byId<HTMLButtonElement>('share-link'),
  shareView: byId<HTMLButtonElement>('share-view'),
  lead: byId('lead'),
  levelSeg: byId('level-seg'),
  years: byId<HTMLInputElement>('years'),
  yearsValue: byId<HTMLOutputElement>('years-value'),
  insightText: byId('insight-text'),
  insightMore: byId('insight-more'),
  typeControl: byId('type-control'),
  typeChips: byId('type-chips'),
  typeHelp: byId('type-help'),
  highlights: byId('highlights'),
  rankingSub: byId('ranking-sub'),
  sortSeg: byId('sort-seg'),
  finder: byId<HTMLInputElement>('finder'),
  finderList: byId('finder-list'),
  finderEmpty: byId('finder-empty'),
  rankingTypes: byId('ranking-types'),
  rankingNote: byId('ranking-note'),
  rankingMins: byId('ranking-mins'),
  rankingNew: byId<HTMLButtonElement>('ranking-new'),
  rankingList: byId('ranking-list'),
  rankingEmpty: byId('ranking-empty'),
  rankingMore: byId<HTMLButtonElement>('ranking-more'),
  methodBody: byId('method-body'),
  sourcePeriod: byId('source-period'),
  map: byId('map'),
  mapView: byId('map-view'),
  mapStatus: byId('map-status'),
  mapTip: byId('map-tip'),
  legend: byId('legend'),
  legendTitle: byId('legend-title'),
  legendUnit: byId('legend-unit'),
  legendRamp: byId('legend-ramp'),
  legendKeys: byId('legend-keys'),
  zoomIn: byId<HTMLButtonElement>('zoom-in'),
  zoomOut: byId<HTMLButtonElement>('zoom-out'),
  zoomReset: byId<HTMLButtonElement>('zoom-reset'),
  sheet: byId('sheet'),
  toast: byId('toast'),
};

const wide = window.matchMedia(WIDE_QUERY);
const cramped = window.matchMedia(CRAMPED_QUERY);
const dark = window.matchMedia('(prefers-color-scheme: dark)');
const themeName = (): ThemeName => (dark.matches ? 'dark' : 'light');
const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? 'auto' : 'smooth');

/** Everything that exists once the data has arrived. */
interface Loaded {
  readonly data: Dataset;
  readonly projected: Projected;
  readonly grid: PointGrid;
  readonly centres: Float64Array;
  readonly map: MapView;
  /** What the finder looks through: every street and every postcode, by its folded name. */
  readonly finderIndex: readonly { readonly level: Level; readonly unit: Unit; readonly words: string }[];
  readonly areaLabels: readonly { readonly id: string; readonly ux: number; readonly uy: number }[];
}

let loaded: Loaded | null = null;
let state: ViewState = DEFAULT_STATE;
let derived: Derived | null = null;
let rankingExpanded = false;
let searchReported = false;
let detailOpen = false;
/** What had the focus when the detail opened, to give it back on closing. */
let opener: HTMLElement | null = null;

const sheet = new SheetFrame(dom.sheet, () => !wide.matches);
sheet.onClose = () => closeDetail();

// ---------------------------------------------------------------- usage

function viewProperties(): ViewProperties {
  return { level: state.level, years: state.years, type: state.type };
}

function track<Name extends UsageName>(name: Name, properties: UsageEvents[Name]): void {
  reportUsage(window.siteTrack, name, properties);
}

// ---------------------------------------------------------------- toast

let toastTimer = 0;
function toast(text: string): void {
  dom.toast.textContent = text;
  dom.toast.classList.add('is-shown');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => dom.toast.classList.remove('is-shown'), 2600);
}

// -------------------------------------------------------------- controls

let levelSegment: Segment<Level> | null = null;
let sortSegment: Segment<Sort> | null = null;

function buildControls(data: Dataset): void {
  levelSegment = buildSegment(
    dom.levelSeg,
    'level',
    LEVELS.map((value) => ({ value, label: LEVEL_LABEL[value] })),
    (level) => {
      if (level === state.level) return;
      commit({ ...state, level, sel: null }, 'push');
      track('Level Changed', viewProperties());
    },
  );
  sortSegment = buildSegment(
    dom.sortSeg,
    'sort',
    [
      { value: 'stable', label: 'Most stable first' },
      { value: 'turnover', label: 'Most turnover first' },
    ],
    (sort) => {
      if (sort === state.sort) return;
      commit({ ...state, sort }, 'replace');
      track('Ranking Changed', viewProperties());
    },
  );

  dom.years.disabled = false;
  dom.years.addEventListener('input', () => {
    const years = Number(dom.years.value);
    if (years !== state.years) commit({ ...state, years }, 'later');
  });
  dom.years.addEventListener('change', () => track('Years Changed', viewProperties()));

  const types: TypeFilter[] = ['all', ...data.types];
  dom.typeControl.hidden = data.types.length < 2;
  dom.rankingTypes.hidden = data.types.length < 2;
  // The same filter in two places: by the map, and where the ranking is read.
  for (const host of [dom.typeChips, dom.rankingTypes]) {
    host.replaceChildren(
      ...types.map((type) => {
        const tally = tallyFor(data.all, type);
        const chip = el('button', { class: 'chip', attrs: { type: 'button', 'data-type': type, 'aria-pressed': 'false' } }, [
          TYPE_LABEL[type],
          ' ',
          el('small', { text: formatCount(tally ? homes(tally.h) + tally.o : 0) }),
        ]);
        chip.addEventListener('click', () => setType(type));
        return chip;
      }),
    );
  }
  dom.rankingMins.replaceChildren(
    el('span', { class: 'mins-label', text: 'At least' }),
    ...MINS.map((min) => {
      const chip = el('button', { class: 'chip', text: `${min} homes`, attrs: { type: 'button', 'data-min': String(min), 'aria-pressed': 'false' } });
      chip.addEventListener('click', () => {
        if (min === state.min) return;
        commit({ ...state, min }, 'replace');
        track('Ranking Changed', viewProperties());
      });
      return chip;
    }),
  );

  dom.rankingNew.addEventListener('click', () => {
    commit({ ...state, fresh: state.fresh === 'out' ? 'in' : 'out' }, 'replace');
    track('Ranking Changed', viewProperties());
  });

  dom.finder.disabled = false;
  dom.finder.addEventListener('input', () => {
    renderFinder();
    if (!searchReported && dom.finder.value.trim() !== '') {
      searchReported = true;
      track('Ranking Searched', viewProperties());
    }
  });
  dom.rankingMore.addEventListener('click', () => {
    rankingExpanded = !rankingExpanded;
    renderRanking();
    track('Ranking Changed', viewProperties());
  });
}

function setType(type: TypeFilter): void {
  if (type === state.type) return;
  commit({ ...state, type }, 'replace');
  track('Type Changed', viewProperties());
}

// ---------------------------------------------------------------- render

function renderDial(): void {
  levelSegment?.update(state.level);
  sortSegment?.update(state.sort);
  if (Number(dom.years.value) !== state.years) dom.years.value = String(state.years);
  const span = Number(dom.years.max) - Number(dom.years.min);
  dom.years.style.setProperty('--fill', `${((state.years - Number(dom.years.min)) / span) * 100}%`);
  dom.yearsValue.textContent = state.years === 1 ? '1 year' : `${state.years} years`;
  dom.years.setAttribute('aria-valuetext', state.years === 1 ? 'the last year' : `the last ${state.years} years`);
  for (const chip of document.querySelectorAll<HTMLElement>('.chip[data-type]')) {
    chip.setAttribute('aria-pressed', String(chip.dataset.type === state.type));
  }
  for (const chip of dom.rankingMins.querySelectorAll<HTMLElement>('.chip')) {
    chip.setAttribute('aria-pressed', String(chip.dataset.min === String(state.min)));
  }
}

function renderLegend(): void {
  if (!derived) return;
  const palette = MAP_PALETTES[themeName()];
  dom.legendTitle.replaceChildren('Changed hands in ', el('b', { text: lastYears(state.years) }));
  dom.legendUnit.textContent = `% of ${homesNoun(state.type)}`;
  dom.legendRamp.replaceChildren(
    ...legendClasses(derived.bounds).map((item) => {
      const swatch = el('span', { class: 'swatch' });
      swatch.style.background = classColor(item.index, palette);
      return el('li', { attrs: { 'aria-label': item.longLabel } }, [swatch, el('span', { class: 'tick', text: item.tick })]);
    }),
  );
  const keys: HTMLElement[] = [
    el('li', {}, [el('span', { class: 'swatch swatch-none' }), el('span', {}, ['no figure', el('span', { class: 'more', text: ` (under ${MIN_HOMES} homes)` })])]),
  ];
  dom.legendKeys.replaceChildren(...keys);
}

function renderInsight(): void {
  if (!loaded || !derived) return;
  const { data } = loaded;
  const { overall, overallMedian } = derived;
  const num = (text: string) => el('span', { class: 'num', text });
  if (!overall) {
    dom.insightText.textContent = `There are no ${homesNoun(state.type)} among the homes counted.`;
    dom.insightMore.textContent = '';
    return;
  }
  dom.insightText.replaceChildren(
    'Of ',
    num(formatCount(overall.n)),
    ` ${homesNoun(state.type, overall.n)} counted in ${scopeText(data.coverage)}, `,
    num(formatCount(overall.changed)),
    ` changed hands in ${lastYears(state.years)}: `,
    num(formatShare(overall.share)),
    '.',
  );
  const lines: string[] = [];
  if (overallMedian) lines.push(medianSentence(overallMedian, state.type));
  lines.push('Few transfers mean few homes for sale: hard to move in, and hard to stay nearby when one household becomes two.');
  dom.insightMore.textContent = lines.join(' ');
}

function renderTypeHelp(): void {
  if (!loaded) return;
  const { data } = loaded;
  const typed = data.types.reduce((sum, type) => sum + homes(data.all.t[type] ?? []) + (data.all.ot[type] ?? 0), 0);
  const rest = data.all.n - typed;
  const lines: string[] = [];
  if (state.type !== 'all') lines.push(`Only ${levelNoun(state.level)} with at least ${MIN_HOMES} ${homesNoun(state.type)} have a figure.`);
  if (rest > 0) lines.push(`${formatCount(rest)} ${homesNoun('all', rest)} of other types ${rest === 1 ? 'is' : 'are'} in “All” only.`);
  dom.typeHelp.textContent = lines.join(' ');
  dom.typeHelp.hidden = lines.length === 0 || dom.typeControl.hidden;
}

function renderHighlights(): void {
  if (!loaded || !derived) return;
  const palette = MAP_PALETTES[themeName()];
  const one = levelNoun(state.level, 1);
  const card = (label: string, end: End) => {
    const { row, sharedBy } = end;
    const swatch = el('i');
    swatch.style.background = classColor(unitClass(row.unit, state, derived!.bounds), palette);
    const button = el('button', { class: 'highlight', attrs: { type: 'button' } }, [
      el('span', { class: 'highlight-label' }, [swatch, label]),
      el('span', { class: 'highlight-name', text: unitTitle(state.level, row.unit) }),
      el('span', { class: 'highlight-text' }, [
        el('span', { class: 'highlight-figure', text: formatShare(row.reading.share) }),
        ` ${headline(row.reading, state.years, state.type)}.`,
        sharedBy > 1 ? ` ${formatCount(sharedBy)} ${levelNoun(state.level, sharedBy)} share this figure; this is the one with most homes.` : '',
      ]),
      el('span', { class: 'highlight-more', text: 'See it →' }),
    ]);
    button.addEventListener('click', () => openDetail(state.level, row.unit.id, button));
    return button;
  };
  const both = ends(derived.rows, state.sort);
  if (!both) {
    dom.highlights.hidden = true;
    dom.highlights.replaceChildren();
    return;
  }
  dom.highlights.hidden = false;
  dom.highlights.replaceChildren(card(`Most stable ${one}`, both.stable), card('Most turnover', both.turnover));
}

/**
 * The finder: a street or a postcode by name, wherever the map and the ranking stand.
 * What is typed stays in the field: it is not put in the address and not reported.
 */
function renderFinder(): void {
  if (!loaded || !derived) return;
  const words = fold(dom.finder.value).split(' ').filter(Boolean);
  if (words.length === 0) {
    dom.finderList.replaceChildren();
    dom.finderEmpty.hidden = true;
    return;
  }
  const palette = MAP_PALETTES[themeName()];
  const found: { level: Level; unit: Unit; starts: boolean }[] = [];
  for (const entry of loaded.finderIndex) {
    if (!words.every((word) => entry.words.includes(word))) continue;
    found.push({ level: entry.level, unit: entry.unit, starts: entry.words.startsWith(words[0]!) });
    if (found.length > 400) break;
  }
  // Names that begin with what was typed come first.
  found.sort((a, b) => Number(b.starts) - Number(a.starts));
  const shown = found.slice(0, 8);
  dom.finderList.replaceChildren(
    ...shown.map(({ level, unit }) =>
      unitRow({
        level,
        unit,
        reading: unitReading(unit, state),
        type: state.type,
        color: classColor(unitClass(unit, state, derived!.bounds), palette),
        mostlyNew: mostlyNew(unit),
        where: whereOf(level, unit),
        compact: true,
        open: () => {
          dom.finderList.replaceChildren();
          openDetail(level, unit.id, dom.finder);
        },
      }),
    ),
  );
  if (found.length > shown.length) {
    dom.finderList.append(el('li', { class: 'finder-more', text: `${formatCount(found.length - shown.length)}${found.length > 400 ? ' or more' : ''} more: type more of the name.` }));
  }
  dom.finderEmpty.hidden = found.length > 0;
  if (found.length === 0) {
    dom.finderEmpty.textContent = `No street or ${areaNoun()} matches “${dom.finder.value.trim().slice(0, 60)}” among the ${formatCount(loaded.data.coverage.streets)} streets covered.`;
  }
}

function whereOf(level: Level, unit: Unit): string | undefined {
  if (level === 'streets' && 'areaNames' in unit) return unit.areaNames.join(', ');
  if (level === 'areas' && 'around' in unit) return unit.around.join(', ');
  if (level === 'blocks' && 'streets' in unit) return unit.streets.slice(1).join(', ') || undefined;
  return undefined;
}

function renderRanking(): void {
  if (!loaded || !derived) return;
  const { data } = loaded;
  const { level, type, min, sort } = state;
  const palette = MAP_PALETTES[themeName()];
  const rows = derived.rows;
  const many = levelNoun(level, rows.length);
  const out = leftOut(data, level, type, min);
  const order = sort === 'stable' ? 'most stable first' : 'most turnover first';
  const notes: string[] = [`${formatCount(rows.length)} ${many} with at least ${min} ${homesNoun(type)}, ${order}.`];
  if (out.tooSmall > 0) notes.push(`${formatCount(out.tooSmall)} with fewer ${out.tooSmall === 1 ? 'is' : 'are'} not ranked.`);
  if (out.mostlyNew > 0 && state.fresh === 'out') notes.push(`${formatCount(out.mostlyNew)} where most homes are in new buildings ${out.mostlyNew === 1 ? 'is' : 'are'} left out.`);
  dom.rankingNew.hidden = out.mostlyNew === 0;
  dom.rankingNew.setAttribute('aria-pressed', String(state.fresh === 'out'));
  dom.rankingNew.textContent = `Leave out mostly new buildings (${formatCount(out.mostlyNew)})`;
  if (out.noFigure > 0) notes.push(`${formatCount(out.noFigure)} ${out.noFigure === 1 ? 'has' : 'have'} no figure.`);
  dom.rankingSub.textContent = notes.join(' ');

  const shown = rows.slice(0, rankingExpanded ? RANKING_LONG : RANKING_SHORT);
  const items: HTMLElement[] = shown.map((row) =>
    unitRow({
      level,
      unit: row.unit,
      reading: row.reading,
      type,
      color: classColor(unitClass(row.unit, state, derived!.bounds), palette),
      place: row.place,
      mostlyNew: mostlyNew(row.unit),
      where: whereOf(level, row.unit),
      current: row.unit.id === state.sel,
      open: () => openDetail(level, row.unit.id, document.activeElement as HTMLElement | null),
    }),
  );
  dom.rankingList.replaceChildren(...items);

  const nothing = items.length === 0;
  dom.rankingEmpty.hidden = !nothing;
  if (nothing) dom.rankingEmpty.replaceChildren(el('p', { text: `No ${levelNoun(level, 1)} has at least ${min} ${homesNoun(type)}.` }));

  dom.rankingMore.hidden = rows.length <= RANKING_SHORT;
  dom.rankingMore.textContent = rankingExpanded
    ? `Show the first ${RANKING_SHORT}`
    : rows.length > RANKING_LONG
      ? `Show the first ${RANKING_LONG} of ${formatCount(rows.length)}`
      : `Show all ${formatCount(rows.length)}`;

  // Flats change hands far more than houses: say how far apart the types are, from the data.
  const rates = data.types
    .map((kind) => ({ kind, value: reading(tallyFor(data.all, kind), state.years) }))
    .filter((entry) => entry.value !== null)
    .sort((a, b) => b.value!.share - a.value!.share);
  const top = rates[0];
  const bottom = rates[rates.length - 1];
  dom.rankingNote.hidden = !(type === 'all' && top && bottom && top !== bottom);
  if (type === 'all' && top && bottom && top !== bottom) {
    dom.rankingNote.textContent = `Across everything covered, ${formatShare(top.value!.share)} of ${homesNoun(top.kind)} changed hands in ${lastYears(state.years)} against ${formatShare(bottom.value!.share)} of ${homesNoun(bottom.kind)}. So a ranking of all homes largely sorts ${levelNoun(level)} by the kind of homes they have. Pick a type to compare like with like.`;
  }
}

function paintMap(): void {
  if (!loaded || !derived) return;
  const { data, map, areaLabels } = loaded;
  let selectedRuns: Set<number> | null = null;
  let selectedStreet = -1;
  let selectedBlock = -1;
  if (state.sel) {
    if (state.level === 'streets') {
      selectedStreet = data.streets.findIndex((street) => street.id === state.sel);
      const street = data.streets[selectedStreet];
      if (street) selectedRuns = new Set(Array.from({ length: street.runCount }, (_, k) => street.firstRun + k));
    } else if (state.level === 'areas') {
      selectedRuns = new Set();
      for (const [r, run] of data.runs.entries()) if (run.area === state.sel) selectedRuns.add(r);
    } else {
      selectedBlock = data.blocks.findIndex((block) => block.id === state.sel);
    }
  }
  const labels: AreaLabel[] =
    state.level === 'areas'
      ? areaLabels.map((label) => ({
          text: data.areas.find((area) => area.id === label.id)?.name ?? label.id,
          ux: label.ux,
          uy: label.uy,
          weight: data.areas.find((area) => area.id === label.id)?.addr ?? 0,
          selected: label.id === state.sel,
        }))
      : [];
  map.setPaint({
    level: state.level,
    runClass: derived.runClass,
    blockClass: derived.blockClass,
    selectedRuns,
    selectedStreet,
    selectedBlock,
    areaLabels: labels,
  });
}

function renderDetail(): void {
  if (!loaded || !derived) return;
  const unit = findUnit(loaded.data, state.level, state.sel);
  if (!unit) {
    if (detailOpen) {
      detailOpen = false;
      sheet.dismiss();
      dom.app.classList.remove('has-sheet');
      updateInsets();
    }
    return;
  }
  const arriving = !detailOpen;
  sheet.show(
    buildDetail(unit, {
      data: loaded.data,
      state,
      derived,
      palette: MAP_PALETTES[themeName()],
      centres: loaded.centres,
      open: (level, id) => openDetail(level, id, null),
      setType,
      widenRanking: () => commit({ ...state, min: LOW_MIN }, 'replace'),
      showOnMap: () => focusSelection(true, true),
      share: () => void shareView(),
    }),
  );
  detailOpen = true;
  dom.app.classList.add('has-sheet');
  if (arriving) dom.sheet.querySelector('.sheet-body')?.scrollTo(0, 0);
}

function renderAll(): void {
  renderDial();
  renderLegend();
  renderInsight();
  renderTypeHelp();
  renderHighlights();
  renderRanking();
  renderFinder();
  paintMap();
  renderDetail();
}

// ----------------------------------------------------------------- state

let urlTimer = 0;

/**
 * Take a new selection and show it. `how` says what happens to the address: a new entry
 * in the history, the current one rewritten at once or a moment later (while the years
 * are dragged), or nothing (the address is where the selection came from).
 */
function commit(next: ViewState, how: 'push' | 'replace' | 'later' | 'none'): void {
  if (!loaded) return;
  const previous = state;
  if (sameState(previous, next) && how !== 'none') return;
  state = next;
  derived = derive(loaded.data, state);
  if (previous.level !== next.level) {
    rankingExpanded = false;
  }
  renderAll();
  window.clearTimeout(urlTimer);
  const url = `${location.pathname}${toQuery(state)}`;
  if (how === 'push') history.pushState({ pushed: true }, '', url);
  else if (how === 'replace') history.replaceState(history.state, '', url);
  else if (how === 'later') urlTimer = window.setTimeout(() => history.replaceState(history.state, '', url), 250);
}

function openDetail(level: Level, id: string, from: HTMLElement | null): void {
  if (!loaded || !findUnit(loaded.data, level, id)) return;
  if (!detailOpen) opener = from;
  const wasOpen = detailOpen;
  commit({ ...state, level, sel: id }, wasOpen && level === state.level ? 'replace' : 'push');
  track('Detail Opened', viewProperties());
  if (level !== state.level) return;
  focusSelection(!wasOpen, true);
  if (from) sheet.title?.focus({ preventScroll: true });
}

function closeDetail(): void {
  if (!state.sel) return;
  // Going back makes the phone's Back button and the close button agree.
  if ((history.state as { pushed?: boolean } | null)?.pushed) {
    history.back();
    return;
  }
  commit({ ...state, sel: null }, 'replace');
  afterClose();
}

function afterClose(): void {
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  opener = null;
}

// ------------------------------------------------------------------- map

/** The parts of the map that something lies over: the panel, the detail, the legend, the sheet. */
function insets(): { top: number; right: number; bottom: number; left: number } {
  const box = dom.map.getBoundingClientRect();
  let left = 0;
  let right = 56;
  // Wide, the legend floats over the foot of the map; stacked, it is the caption under it.
  let bottom = wide.matches ? dom.legend.offsetHeight + 28 : 12;
  let cover = 0;
  if (wide.matches) {
    left = Math.max(0, dom.panel.getBoundingClientRect().right + 10 - box.left);
    if (detailOpen && !cramped.matches) right = dom.sheet.offsetWidth + 22;
    if (detailOpen && cramped.matches) left = Math.max(left, dom.sheet.getBoundingClientRect().right + 10 - box.left);
  } else if (detailOpen) {
    const sheetTop = window.innerHeight - dom.sheet.offsetHeight;
    // What the sheet hides of the map's foot, as the map stands on screen now.
    cover = Math.max(0, Math.min(box.height - 170, box.bottom - sheetTop));
    bottom = cover + 10;
  }
  dom.map.style.setProperty('--cover', `${cover}px`);
  return { top: wide.matches ? 30 : 24, right, bottom, left };
}

function updateInsets(): void {
  insets();
}

/** The height of a notch at the top of the screen, as the page's own padding there shows it. */
function safeTop(): number {
  const padding = parseFloat(getComputedStyle(dom.panelHead).paddingTop) || 0;
  return padding > 8 ? padding : 0;
}

/** Bring the selection into the free part of the map; on a phone, bring the map into view first. */
function focusSelection(scroll: boolean, animate: boolean): void {
  if (!loaded) return;
  const unit = findUnit(loaded.data, state.level, state.sel);
  if (!unit) return;
  if (!wide.matches && scroll) {
    const top = dom.map.getBoundingClientRect().top - safeTop();
    if (Math.abs(top) > 4) window.scrollTo({ top: window.scrollY + top, behavior: scrollBehavior() });
  }
  const { map } = loaded;
  window.setTimeout(
    () => {
      if (!loaded || state.sel !== unit.id) return;
      map.focus(state.level, unit, insets(), animate && !prefersReducedMotion());
    },
    wide.matches || prefersReducedMotion() || !scroll ? 0 : 280,
  );
}

function describeHit(hit: Hit): { title: string; line: string } | null {
  if (!loaded) return null;
  const unit = unitForHit(hit);
  if (!unit) return null;
  const value = unitReading(unit, state);
  return {
    title: unitTitle(state.level, unit),
    line: value ? `${formatShare(value.share)} · ${headline(value, state.years, state.type)}` : `No figure · ${formatCount(unit.n)} counted ${homesNoun('all', unit.n)}`,
  };
}

function unitForHit(hit: Hit): Unit | null {
  if (!loaded) return null;
  const { data } = loaded;
  if (hit.kind === 'block') return data.blocks[hit.block] ?? null;
  const street = data.streets[hit.street];
  if (!street) return null;
  if (state.level === 'areas') return data.areas.find((area) => area.id === data.runs[hit.run]?.area) ?? null;
  return state.level === 'streets' ? street : null;
}

function pick(hit: Hit | null): void {
  const unit = hit ? unitForHit(hit) : null;
  if (!unit) {
    // A tap on open ground closes the detail.
    if (state.sel) closeDetail();
    return;
  }
  if (unit.id === state.sel) return;
  openDetail(state.level, unit.id, null);
}

// ----------------------------------------------------------------- share

async function shareView(): Promise<void> {
  const { shareLink } = await import('./view/share.ts');
  const unit = loaded ? findUnit(loaded.data, state.level, state.sel) : null;
  const outcome = await shareLink({
    // The tab's title stays the same for every view: the site's tracker reports it, and a street's name is not for it.
    title: unit ? `${unitTitle(state.level, unit)} · ${document.title}` : document.title,
    text: unit ? `${unitTitle(state.level, unit)}: how often homes change hands` : 'How often homes change hands in Oslo, street by street',
    url: location.href,
  });
  if (outcome === 'copied') toast('Link copied');
  else if (outcome === 'failed') {
    toast('The link could not be copied. It is in the address bar.');
    track('Error Shown', { error: 'share-link' });
  }
  if (outcome === 'shared' || outcome === 'copied') track('Share Link Used', viewProperties());
}

dom.shareLink.addEventListener('click', () => void shareView());
dom.shareView.addEventListener('click', () => void shareView());

// ------------------------------------------------------------------ boot

function showStatus(text: string, retry?: () => void): void {
  const children: HTMLElement[] = [el('p', { text })];
  if (retry) {
    const button = el('button', { class: 'button', text: 'Try again', attrs: { type: 'button' } });
    button.addEventListener('click', retry);
    children.push(button);
  }
  dom.mapStatus.replaceChildren(...children);
  dom.mapStatus.classList.toggle('is-error', retry !== undefined);
  dom.mapStatus.hidden = false;
}

function showFailure(message: string): void {
  showStatus(message, () => void load());
  dom.insightText.textContent = 'The figures could not be loaded, so there is nothing to show yet.';
  dom.insightMore.textContent = '';
  dom.methodBody.replaceChildren(el('p', { text: 'What is counted, what is left out and how much of Oslo is covered are read from the same file, which did not load.' }));
}

async function load(): Promise<void> {
  showStatus('Loading the streets…');
  let raw: unknown;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/oslo.json`);
    if (!response.ok) {
      track('Error Shown', { error: 'data-load', http_status: response.status });
      showFailure(`The data could not be loaded (the server answered ${response.status}).`);
      return;
    }
    raw = await response.json();
  } catch {
    track('Error Shown', { error: 'data-load', http_status: null });
    showFailure('The data could not be loaded. Check your connection.');
    return;
  }
  let data: Dataset;
  try {
    data = readDataset(raw);
  } catch (error) {
    track('Error Shown', { error: 'data-load', http_status: null });
    showFailure(error instanceof DataError ? 'The data file is not in the form this page expects.' : 'The data could not be read.');
    return;
  }
  start(data);
}

function start(data: Dataset): void {
  setAreaKind(data.areas);
  dom.finder.placeholder = `Find a street or a ${areaNoun()}`;
  dom.finder.setAttribute('aria-label', dom.finder.placeholder);
  const projected = projectPoints(data);
  // Cells of about 60 metres: a tap looks at a handful of them.
  const grid = buildGrid(projected, 3e-6);
  state = resolveState(parseQuery(location.search), data);
  derived = derive(data, state);

  // Where each postcode's name goes: the middle of its addresses.
  const sums = new Map<string, { x: number; y: number; n: number }>();
  for (const run of data.runs) {
    const sum = sums.get(run.area) ?? { x: 0, y: 0, n: 0 };
    for (let i = run.first; i < run.first + run.count; i++) {
      sum.x += data.points[2 * i]!;
      sum.y += data.points[2 * i + 1]!;
      sum.n++;
    }
    sums.set(run.area, sum);
  }
  const areaLabels = [...sums].filter(([, sum]) => sum.n > 0).map(([id, sum]) => ({ id, ux: sum.x / sum.n, uy: sum.y / sum.n }));

  const finderIndex = [
    ...data.streets.map((unit) => ({ level: 'streets' as Level, unit: unit as Unit, words: fold(`${unit.name} ${unit.areaNames.join(' ')}`) })),
    ...data.areas.map((unit) => ({ level: 'areas' as Level, unit: unit as Unit, words: fold(`${unit.name} ${areaNoun()} ${unit.around.join(' ')}`) })),
  ];
  const map = new MapView(dom.mapView, dom.mapTip, data, projected, grid, themeName(), { pick, describe: describeHit });
  loaded = { data, projected, grid, centres: streetCentres(data), map, finderIndex, areaLabels };

  buildControls(data);
  renderMethod(dom.methodBody, data);
  dom.sourcePeriod.textContent = `Latest registered transfers as of ${formatDate(data.asOf)}, for ${scopeText(data.coverage)}.`;
  dom.lead.textContent = `How often homes change hands in Oslo, by area, street and block. Data for ${scopeText(data.coverage)}.`;
  dom.mapStatus.hidden = true;
  dom.app.classList.remove('is-loading');
  dom.app.classList.add('has-map');
  dom.shareLink.disabled = dom.shareView.disabled = false;

  history.replaceState(history.state, '', `${location.pathname}${toQuery(state)}`);
  renderAll();
  map.resized();
  const unit = findUnit(data, state.level, state.sel);
  if (unit && !wide.matches) {
    // A link that opens a detail on a phone: the sheet covers the lower part of the screen,
    // so the map starts at the top of it.
    window.scrollTo(0, window.scrollY + dom.map.getBoundingClientRect().top - safeTop());
  }
  if (unit) map.focus(state.level, unit, insets(), false);
  else map.showAll(insets());

  dom.zoomIn.addEventListener('click', () => map.zoomBy(1));
  dom.zoomOut.addEventListener('click', () => map.zoomBy(-1));
  dom.zoomReset.addEventListener('click', () => map.showAll(insets(), !prefersReducedMotion()));

  new ResizeObserver(() => {
    map.resized();
    updateInsets();
  }).observe(dom.map);
  dark.addEventListener('change', () => {
    map.setTheme(themeName());
    renderAll();
  });
  track('Map Shown', viewProperties());
}

window.addEventListener('popstate', () => {
  if (!loaded) return;
  const hadDetail = state.sel !== null;
  commit(resolveState(parseQuery(location.search), loaded.data), 'none');
  if (state.sel) focusSelection(false, true);
  else if (hadDetail) afterClose();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !state.sel) return;
  event.preventDefault();
  closeDetail();
});

// A tap outside the bottom sheet closes it, unless it lands on something that acts
// (the map handles its own taps: another street switches, open ground closes).
document.addEventListener('click', (event) => {
  if (!state.sel || wide.matches) return;
  const path = event.composedPath();
  const acts = path.some(
    (node) => node instanceof HTMLElement && (node === dom.sheet || node === dom.map || node.matches('a, button, input, label, summary, select, textarea')),
  );
  if (!acts) closeDetail();
});

void load();
