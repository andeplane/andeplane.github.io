/**
 * World Statistics: one world map, many statistics, each with its source.
 *
 * The page has two views. The gallery shows every statistic as a card with a small live
 * map. A statistic puts its numbers on the one large map, says where the visitor's own
 * country stands, ranks every country and names its source. Everything that decides what
 * is on screen is in the address, so any view can be shared.
 *
 * This file is the frame every statistic shares: the map, the address and the history,
 * the gallery and the switcher, the transitions between them, sharing, the opening of a
 * first visit, and the usage statistics. What a statistic shows is decided by its kind
 * (`src/kinds/`); what it says is built in DOM-free, tested modules (`src/stats/`,
 * `src/ui/`).
 */
import type { EnterOptions, PanelElements, Shell, StatController } from './kinds/controller.ts';
import { createValueController } from './kinds/value.ts';
import { categoryById } from './stats/categories.ts';
import type { AtlasCountries } from './stats/countries.ts';
import { AtlasData, type StatOverrides } from './stats/data.ts';
import { adjacentStatistics, galleryHasTools, newStatistic } from './stats/gallery.ts';
import { type AtlasMemory, readAtlasMemory, writeAtlasMemory } from './stats/memory.ts';
import { STATISTICS, findStatistic, newestFirst } from './stats/registry.ts';
import { type Series, selectionFromQuery, selectionLabel, seriesOf } from './stats/series.ts';
import { type Route, galleryQuery, parseAtlasQuery, resolveRoute, switchQuery } from './stats/state.ts';
import type { StatDataFile, Statistic } from './stats/types.ts';
import { timeZoneCountryProvider } from './ui/timezone.ts';
import type { KeyValueStore } from './ui/memory.ts';
import { MAP_PALETTES, type Shade } from './ui/scale.ts';
import { type OpenedHow, type UsageEvents, type UsageName, reportUsage } from './ui/usage.ts';
import { byId, el, prefersReducedMotion } from './view/dom.ts';
import { GalleryView } from './view/gallery.ts';
import type { MapGeometry } from './view/geometry.ts';
import { renderLegend } from './view/legend.ts';
import { MapView, type ShadeChange } from './view/map.ts';
import { fitWorld, paintWorld, shadeLookup } from './view/paint.ts';
import type { CardContent } from './view/share.ts';
import { SheetFrame } from './view/sheet.ts';
import { renderSource, renderSourceLine } from './view/source.ts';
import { ThumbPainter } from './view/thumbs.ts';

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

const PAGE_ADDRESS = 'andeplane.github.io/demos/world-statistics';
const SITE_TITLE = 'World Statistics';

const dom = {
  boot: byId('boot'),
  gallery: byId('gallery'),
  galleryStrip: byId('gallery-strip'),
  galleryNotice: byId('gallery-notice'),
  galleryAfter: byId('gallery-after'),
  app: byId('app'),
  panel: byId('panel'),
  panelAfter: byId('panel-after'),
  afterword: byId('afterword'),
  atlasBack: byId<HTMLAnchorElement>('atlas-back'),
  statPrev: byId<HTMLButtonElement>('stat-prev'),
  statNext: byId<HTMLButtonElement>('stat-next'),
  statSwitch: byId<HTMLButtonElement>('stat-switch'),
  statCount: byId('stat-count'),
  valueTitle: byId('value-title'),
  valueQuestion: byId('value-question'),
  valuePeriod: byId('value-period'),
  sourceLine: byId('source-line'),
  source: byId('source'),
  insight: byId('insight'),
  insightText: byId('insight-text'),
  insightMore: byId('insight-more'),
  pairs: byId('pairs'),
  insightCta: byId('insight-cta'),
  insightActions: byId('insight-actions'),
  highlights: byId('highlights'),
  filters: byId('filters'),
  notes: byId('notes'),
  map: byId('map'),
  canvas: byId<HTMLCanvasElement>('map-canvas'),
  status: byId('map-status'),
  tip: byId('map-tip'),
  legend: byId('legend'),
  zoomIn: byId<HTMLButtonElement>('zoom-in'),
  zoomOut: byId<HTMLButtonElement>('zoom-out'),
  zoomReset: byId<HTMLButtonElement>('zoom-reset'),
  sheet: byId('sheet'),
  rankingTitle: byId('ranking-title'),
  rankingSub: byId('ranking-sub'),
  rankingSearch: byId<HTMLInputElement>('ranking-search'),
  rankingList: byId('ranking-list'),
  rankingEmpty: byId('ranking-empty'),
  rankingMore: byId<HTMLButtonElement>('ranking-more'),
  shareLink: byId<HTMLButtonElement>('share-link'),
  shareView: byId<HTMLButtonElement>('share-view'),
  shareImage: byId<HTMLButtonElement>('share-image'),
  toast: byId('toast'),
  switcher: byId<HTMLDialogElement>('switcher'),
};

let store: KeyValueStore | null = null;
try {
  store = window.localStorage;
} catch {
  store = null;
}

/** The statistics of the atlas. Only `npm run dev` can add made-up ones, for reviewing a full gallery. */
let stats: readonly Statistic[] = STATISTICS;
let data = new AtlasData(import.meta.env.BASE_URL + 'data/');
/** Query parameters that are kept on every address (development only). */
let keptQuery = '';

let countries: AtlasCountries = {};
let memory: AtlasMemory = readAtlasMemory(store);
let zoneCountry: string | null = null;
let booted = false;

let view: 'gallery' | 'stat' | null = null;
let controller: StatController | null = null;
/** The statistic the page is showing or loading. */
let currentStat: Statistic | null = null;
const controllers = new Map<string, StatController>();
/** Counts the statistics opened, so that a slow load cannot overwrite a newer choice. */
let enterToken = 0;
let mapReady = false;
let detailOpen = false;
let detailCountry: string | null = null;
let introSeen = memory.introSeen;
let galleryCategory: string | null = null;
let galleryScroll = 0;
const today = () => new Date().toISOString().slice(0, 10);

/**
 * The first visit: the map lights up from the visitor's country or language, then the
 * first finding, then the invitation. Any touch, key or scroll ends it at once; nothing
 * waits for it. Later visits and shared views go straight to the finished view.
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
  toastTimer = window.setTimeout(() => dom.toast.classList.remove('is-shown'), 3200);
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

const home = (): string | null => memory.home ?? zoneCountry;

/** The path and query of an address of this page, with what development keeps on it. */
function address(query: string): string {
  const joined = keptQuery ? (query ? `${query}&${keptQuery}` : `?${keptQuery}`) : query;
  return location.pathname + joined + location.hash;
}

// ------------------------------------------------------------------------- map

const map = new MapView(dom.canvas, dom.tip, palette(), {
  onPick: (hit) => controller?.pick(hit),
  tipFor: (code, name) => controller?.tip(code, name) ?? { title: name, value: null, text: '' },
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

/**
 * Tell the map which parts of it are covered: the panel on its left (wide), the detail
 * on its right, the legend band at the bottom, the bottom sheet (stacked).
 */
function updateInsets(animate = false): void {
  if (view !== 'stat') return;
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

let geometryRequest: Promise<MapGeometry> | null = null;
/** The shapes of the map: loaded once, for the gallery's thumbnails and the large map alike. */
function geometry(): Promise<MapGeometry> {
  if (!geometryRequest) {
    const request = import('./view/geometry.ts').then(({ loadGeometry }) => loadGeometry(countries));
    geometryRequest = request;
    // A failure is not kept, so that "Try again" really tries again.
    request.catch(() => {
      if (geometryRequest === request) geometryRequest = null;
    });
  }
  return geometryRequest;
}

let loadedGeometry: MapGeometry | null = null;

/** Give the large map its shapes, once. The gallery's thumbnails and a statistic both ask for this. */
async function ensureMap(): Promise<MapGeometry> {
  const shapes = await geometry();
  if (!mapReady) {
    loadedGeometry = shapes;
    map.setGeometry(shapes);
    mapReady = true;
    dom.app.classList.add('has-map');
  }
  return shapes;
}

/** The statistic is in and the map has its shapes: show the country the address asks for, and start. */
function settleMap(fresh: boolean): void {
  if (!controller || !mapReady) return;
  dom.status.hidden = true;
  dom.shareImage.disabled = false;
  updateInsets();
  if (fresh) {
    const country = controller.country();
    if (country) map.focusOn(country, false);
    else map.reset(false);
  }
  controller.mapArrived();
  if (opening.active) playOpening();
}

/** Load the shapes for a statistic that is waiting for them. */
async function loadMap(): Promise<void> {
  const token = enterToken;
  if (!dom.status.classList.contains('is-error')) showStatus('Drawing the map…');
  try {
    await ensureMap();
  } catch {
    if (token !== enterToken) return;
    showStatus('The map could not be loaded. The list below still works.', () => void loadMap());
    track('Error Shown', { error: 'map-load' });
    skipOpening();
    return;
  }
  if (token === enterToken) settleMap(true);
}

// ---------------------------------------------------------------------- shell

const frame = new SheetFrame(dom.sheet, () => !wide.matches);

/** The view to restore when a detail is closed by going back (see `leaveDetailByBack`). */
let afterBack: (() => void) | null = null;

const panel: PanelElements = {
  app: dom.app,
  panel: dom.panel,
  canvas: dom.canvas,
  insight: dom.insight,
  insightText: dom.insightText,
  insightMore: dom.insightMore,
  pairs: dom.pairs,
  insightCta: dom.insightCta,
  insightActions: dom.insightActions,
  highlights: dom.highlights,
  filters: dom.filters,
  notes: dom.notes,
  rankingTitle: dom.rankingTitle,
  rankingSub: dom.rankingSub,
  rankingSearch: dom.rankingSearch,
  rankingList: dom.rankingList,
  rankingEmpty: dom.rankingEmpty,
  rankingMore: dom.rankingMore,
};

const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? 'auto' : 'smooth');

const shell: Shell = {
  dom: panel,
  map,
  frame,
  get data() {
    return data;
  },
  get countries() {
    return countries;
  },
  store,
  wide,
  coarse,
  address: PAGE_ADDRESS,
  palette,
  mapReady: () => mapReady,
  home,
  homeChosen: () => memory.home !== null,
  setHome(code) {
    memory = { ...memory, home: code };
    writeAtlasMemory(store, { home: code });
    controller?.homeChanged();
  },
  timeZoneCountry: () => zoneCountry,
  introSeen: () => introSeen,
  opening,
  skipOpening,
  toast,
  track,
  commit(how, detailPushed = false) {
    if (!controller) return;
    const url = address(controller.query());
    if (how === 'push') history.pushState({ detailPushed }, '', url);
    else history.replaceState(history.state, '', url);
    syncLinks();
  },
  leaveDetailByBack(apply) {
    if (!(history.state as { detailPushed?: boolean } | null)?.detailPushed) return false;
    // Going back makes the phone's Back button and the close button agree.
    afterBack = apply;
    history.back();
    return true;
  },
  detailChanged(open, focus) {
    dom.app.classList.toggle('has-sheet', open);
    if (open && !detailOpen) {
      detailOpen = true;
      if (!wide.matches && focus.country) {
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
          if (focus.travelTo && (wide.matches || focus.country)) map.focusOn(focus.travelTo);
        },
        wide.matches || prefersReducedMotion() ? 0 : 280,
      );
      frame.title?.focus({ preventScroll: true });
    } else if (!open && detailOpen) {
      detailOpen = false;
      updateInsets(true);
      focus.returnTo?.focus({ preventScroll: true });
    } else if (open && focus.country && focus.country !== detailCountry) {
      map.focusOn(focus.country);
    }
    detailCountry = open ? focus.country : null;
  },
  setLegend(content) {
    renderLegend(
      { title: byId('legend-title'), ramp: byId('legend-ramp'), ends: byId('legend-ends'), keys: byId('legend-keys') },
      content,
    );
    updateInsets();
  },
  showStatistic,
  setBar(has) {
    dom.app.classList.toggle('has-bar', has);
  },
  countTo,
};

async function controllerFor(stat: Statistic): Promise<StatController> {
  let found = controllers.get(stat.id);
  if (!found) {
    // The language map brings its own engine: it is fetched when that map is first opened.
    found =
      stat.kind === 'value'
        ? createValueController(shell, stat)
        : (await import('./kinds/language.ts')).createLanguageController(shell, stat);
    controllers.set(stat.id, found);
  }
  return found;
}

// ----------------------------------------------------------------------- views

function setView(next: 'gallery' | 'stat'): void {
  view = next;
  document.body.dataset.view = next;
  dom.boot.hidden = true;
  dom.gallery.hidden = next !== 'gallery';
  dom.app.hidden = next !== 'stat';
  // The credits and "More to explore" are one block that follows the visitor.
  (next === 'gallery' ? dom.galleryAfter : dom.panelAfter).append(dom.afterword);
}

/** The world's place on screen inside a gallery thumbnail, as the thumbnail painter fits it. */
function thumbWorldRect(canvas: HTMLCanvasElement): { x: number; y: number; width: number; height: number } | null {
  if (!loadedGeometry) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.bottom < 0 || rect.top > window.innerHeight) return null;
  const margin = 0.03;
  const fit = fitWorld(loadedGeometry, {
    x: rect.left + rect.width * margin,
    y: rect.top + rect.height * margin,
    width: rect.width * (1 - 2 * margin),
    height: rect.height * (1 - 2 * margin),
  });
  return { x: fit.x, y: fit.y, width: fit.width, height: fit.height };
}

type Box = { x: number; y: number; width: number; height: number };

/**
 * A map that flies between a gallery card and its place on the page: the card's map
 * grows into the full map, and shrinks back into its card. It is painted once, at the
 * larger of the two sizes, and only its transform changes. `to` may be a function: the
 * place the map lands in can still move while it flies (the legend arrives, the headline
 * wraps), and the flight follows it.
 */
function fly(from: Box, to: Box | (() => Box | null), shades: ReadonlyMap<string, Shade>): Promise<void> {
  const world = loadedGeometry;
  const landing = (): Box | null => (typeof to === 'function' ? to() : to);
  const first = landing();
  if (!world || !first || prefersReducedMotion()) return Promise.resolve();
  const large = from.width >= first.width ? from : first;
  // Room around the world for its rim of light.
  const pad = large.width * 0.06;
  const dpr = Math.min(window.devicePixelRatio || 1, 2, 2400 / (large.width + 2 * pad));
  const canvas = document.createElement('canvas');
  canvas.className = 'flyer';
  canvas.width = Math.round((large.width + 2 * pad) * dpr);
  canvas.height = Math.round((large.height + 2 * pad) * dpr);
  canvas.style.width = `${large.width + 2 * pad}px`;
  canvas.style.height = `${large.height + 2 * pad}px`;
  canvas.style.left = `${large.x - pad}px`;
  canvas.style.top = `${large.y - pad}px`;
  paintWorld(
    canvas.getContext('2d')!,
    world,
    { x: pad * dpr, y: pad * dpr, width: large.width * dpr, height: large.height * dpr },
    palette(),
    shadeLookup(shades),
  );
  const place = (box: Box) => {
    const scale = box.width / large.width;
    canvas.style.transform = `translate(${box.x - large.x + pad * (1 - scale)}px, ${box.y - large.y + pad * (1 - scale)}px) scale(${scale})`;
  };
  place(from);
  document.body.append(canvas);
  const FLIGHT = 560;
  const HOLD = 160;
  const FADE = 260;
  const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  return new Promise((resolve) => {
    const start = performance.now();
    let landed = false;
    const frame = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / FLIGHT);
      const target = landing() ?? first;
      const k = ease(t);
      place({
        x: from.x + (target.x - from.x) * k,
        y: from.y + (target.y - from.y) * k,
        width: from.width + (target.width - from.width) * k,
        height: from.height + (target.height - from.height) * k,
      });
      if (t >= 1 && !landed) {
        landed = true;
        resolve();
      }
      // It lands on the real thing, stays a moment, and dissolves into it.
      const fade = (elapsed - FLIGHT - HOLD) / FADE;
      if (fade > 0) canvas.style.opacity = String(Math.max(0, 1 - fade));
      if (fade < 1 && canvas.isConnected) requestAnimationFrame(frame);
      else canvas.remove();
    };
    requestAnimationFrame(frame);
  });
}

/** Keep the links and buttons that lead to other views in step with what is shown. */
function syncLinks(): void {
  dom.atlasBack.href = address(galleryQuery(galleryCategory));
  const stat = currentStat;
  const near = stat ? adjacentStatistics(stats, stat.id) : null;
  const ordered = newestFirst(stats);
  dom.statPrev.hidden = dom.statNext.hidden = !near;
  if (near) {
    dom.statPrev.setAttribute('aria-label', `Previous map: ${near.previous.title}`);
    dom.statPrev.title = near.previous.title;
    dom.statNext.setAttribute('aria-label', `Next map: ${near.next.title}`);
    dom.statNext.title = near.next.title;
  }
  if (stat) {
    dom.statCount.textContent = `${ordered.findIndex((entry) => entry.id === stat.id) + 1} of ${ordered.length}`;
    dom.statSwitch.setAttribute('aria-label', `Map ${dom.statCount.textContent}: ${stat.title}. Choose another map`);
  }
}

/**
 * Put a statistic's own words on the page: the headline, the period, the source. For a
 * statistic with filters this is the series on screen, so the words follow the filters.
 */
function showStatistic(shown: Statistic | Series, coverage: string | null): void {
  dom.app.dataset.kind = shown.kind;
  if (shown.kind === 'value') {
    const chosen = 'labels' in shown ? selectionLabel(shown) : '';
    dom.valueTitle.textContent = shown.title;
    dom.valueQuestion.textContent = shown.question;
    dom.valuePeriod.textContent = `${chosen ? `${chosen}. ` : ''}${shown.period}.`;
    document.title = `${shown.title}${chosen ? ` (${chosen.toLowerCase()})` : ''} — ${SITE_TITLE}`;
  } else {
    document.title = `${shown.title} — ${SITE_TITLE}`;
  }
  renderSourceLine(dom.sourceLine, shown, dom.source, () => track('Source Opened', { statistic: shown.id }));
  renderSource(dom.source, shown, coverage);
}

interface OpenOptions {
  /** The query string to open; default the statistic with the focused country kept. */
  readonly search?: string;
  readonly how: OpenedHow;
  /** Add a history entry (a visitor's choice) or use the current one (an address, Back). */
  readonly push: boolean;
  /** The gallery card's small map, for the map to grow out of. */
  readonly thumb?: HTMLCanvasElement | null;
  /** A second try after a failed load: it is not counted as another opening. */
  readonly retry?: boolean;
}

async function openStat(stat: Statistic, options: OpenOptions): Promise<void> {
  const token = ++enterToken;
  const previous = controller;
  const cameFrom = view;
  const keptCountry = cameFrom === 'stat' ? (previous?.country() ?? null) : null;
  const search = options.search ?? switchQuery(stat, keptCountry);
  // Where the card's map is now, before the gallery goes away.
  const thumbBox = cameFrom === 'gallery' && options.thumb ? thumbWorldRect(options.thumb) : null;
  const thumbShades = thumbs.shadesOf(stat.id);
  if (cameFrom === 'gallery') galleryScroll = window.scrollY;

  if (dom.switcher.open) dom.switcher.close();
  if (options.push) history.pushState({}, '', address(search));
  // The same country stays in focus across statistics, so its detail stays on screen.
  const wantsCountry = parseAtlasQuery(search).country;
  const keepDetail = !!previous && cameFrom === 'stat' && detailOpen && !!wantsCountry && wantsCountry === previous.country();
  previous?.leave(keepDetail);
  controller = null;
  currentStat = stat;
  afterBack = null;

  setView('stat');
  // The words of the statistic (of the series the address asks for) are there before its numbers.
  const shown = stat.kind === 'value' ? seriesOf(stat, selectionFromQuery(stat, search)) : stat;
  showStatistic(shown, null);
  dom.app.classList.toggle('has-bar', stat.kind !== 'value');
  syncLinks();
  dom.app.classList.remove('is-failed');
  dom.app.classList.add('is-switching');
  // Coming from elsewhere, the map stays out of sight until it has this statistic's colours.
  dom.app.classList.toggle('is-fresh', cameFrom !== 'stat');
  for (const button of [dom.shareLink, dom.shareView, dom.shareImage]) button.disabled = true;
  if (cameFrom !== 'stat') window.scrollTo(0, 0);
  else if (!keepDetail && !wide.matches) window.scrollTo({ top: 0, behavior: scrollBehavior() });
  else if (wide.matches) dom.panel.scrollTo({ top: 0, behavior: scrollBehavior() });

  memory = { ...memory, last: stat.id };
  writeAtlasMemory(store, { last: stat.id });
  if (!options.retry) {
    track('Statistic Opened', {
      statistic: stat.id,
      kind: stat.kind,
      category: stat.category,
      how: options.how,
      ...('key' in shown && shown.key ? { series: shown.key } : {}),
    });
  }

  // The map grows out of the card it was chosen from.
  let arrival: ShadeChange = cameFrom === 'stat' ? 'wave' : 'none';
  let flown = false;
  if (thumbBox && thumbShades && mapReady && !prefersReducedMotion()) {
    updateInsets();
    map.reset(false);
    if (map.restingWorldRect()) {
      flown = true;
      arrival = 'wave';
      map.setOutlined([]);
      map.setShades(thumbShades, 'none');
      dom.app.classList.add('is-arriving');
      void fly(thumbBox, () => map.restingWorldRect(), thumbShades).then(() => dom.app.classList.remove('is-arriving'));
    }
  }
  if (cameFrom === 'gallery' && !prefersReducedMotion()) {
    dom.app.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
  }

  // A first visit gets the opening, unless the address pins a particular view.
  const request = new URLSearchParams(search);
  const pinned = request.has('country') || request.has('lang');
  if (!introSeen && !prefersReducedMotion() && !pinned && options.how !== 'history') beginOpening(flown);
  else if (!opening.active) markIntroSeen();

  if (!mapReady) showStatus(`Loading ${stat.title.toLowerCase()}…`);
  let entered: StatController;
  try {
    entered = await controllerFor(stat);
    if (token !== enterToken) return;
    controller = entered;
    const enter: EnterOptions = { search, arrival, how: options.how };
    await entered.enter(enter);
  } catch (error) {
    if (token !== enterToken) return;
    controller = null;
    failToLoad(stat, error, () => void openStat(stat, { ...options, push: false, thumb: null, search, retry: true }));
    return;
  }
  if (token !== enterToken) return;
  dom.app.classList.remove('is-switching', 'is-fresh', 'is-loading');
  for (const button of [dom.shareLink, dom.shareView]) button.disabled = false;
  syncLinks();
  if (mapReady) settleMap(cameFrom !== 'stat' && !flown);
  else void loadMap();
}

/** The numbers of a statistic could not be loaded: say so where the map and the finding would be. */
function failToLoad(stat: Statistic, error: unknown, retry: () => void): void {
  const status = error instanceof Error ? /HTTP (\d+)/.exec(error.message) : null;
  const reason = status ? ` (HTTP ${status[1]})` : '';
  const message = `The numbers for ${stat.title.toLowerCase()} could not be loaded${reason}. Check your connection and try again.`;
  skipOpening();
  frame.dismiss(true);
  if (detailOpen) shell.detailChanged(false, { country: null });
  dom.app.classList.remove('is-switching', 'is-fresh');
  dom.app.classList.add('is-failed');
  dom.insightText.textContent = message;
  dom.insightMore.hidden = true;
  showStatus(message, retry);
  track('Error Shown', { error: 'data-load', http_status: status ? Number(status[1]) : null, statistic: stat.id });
}

interface GalleryOptions {
  readonly how: 'link' | 'back' | 'history';
  readonly push: boolean;
}

function showGallery(route: Extract<Route, { view: 'gallery' }>, options: GalleryOptions): void {
  const token = ++enterToken;
  const leaving = controller;
  const cameFrom = view;
  const leftStat = currentStat;
  // Where the world is on screen now, for it to shrink back into its card.
  const worldBox = cameFrom === 'stat' && mapReady && map.atRest ? map.restingWorldRect() : null;
  const worldShades = leaving ? leaving.fills() : null;

  skipOpening();
  if (dom.switcher.open) dom.switcher.close();
  leaving?.leave();
  controller = null;
  currentStat = null;
  afterBack = null;
  galleryCategory = route.category;
  if (options.push) history.pushState({}, '', address(galleryQuery(route.category)));
  else if (cameFrom === null) history.replaceState(history.state, '', address(galleryQuery(route.category)));

  setView('gallery');
  document.title = `${SITE_TITLE} — the world, one map at a time`;
  dom.galleryNotice.hidden = !route.missing;
  if (route.missing) {
    // What the address asked for is shown as text, shortened: it is not ours.
    dom.galleryNotice.textContent = `There is no map called “${route.missing.slice(0, 40)}” here (any more). These are the maps there are.`;
  }
  renderStrip();
  gallery.render({
    category: route.category,
    query: (history.state as { q?: string } | null)?.q ?? '',
    today: today(),
  });
  track('Gallery Shown', { how: options.how, statistics: stats.length });

  if (cameFrom === 'stat') {
    window.scrollTo(0, galleryScroll);
    if (!prefersReducedMotion()) dom.gallery.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
    const card = leftStat ? gallery.thumbFor(leftStat.id) : null;
    const target = card ? thumbWorldRect(card) : null;
    if (worldBox && worldShades && target && token === enterToken) void fly(worldBox, target, worldShades);
  }
}

/** The line above the cards: where the visitor left off, and the newest map once the gallery is long. */
function renderStrip(): void {
  const pills: HTMLElement[] = [];
  const pill = (lead: string, stat: Statistic, how: 'continue' | 'newest') => {
    const link = el('a', { class: 'strip-pill', attrs: { href: address(switchQuery(stat, null)) } }, [
      el('span', { text: lead }),
      el('b', { text: stat.title }),
    ]);
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      void openStat(stat, { how, push: true, thumb: gallery.thumbFor(stat.id) });
    });
    pills.push(link);
  };
  const last = findStatistic(memory.last, stats);
  if (last) pill('Continue with ', last, 'continue');
  const fresh = newStatistic(stats, today());
  if (fresh && fresh !== last && galleryHasTools(stats)) pill('New: ', fresh, 'newest');
  dom.galleryStrip.replaceChildren(...pills);
  dom.galleryStrip.hidden = pills.length === 0;
}

// --------------------------------------------------------------------- gallery

const thumbs = new ThumbPainter({ preview: (stat) => data.preview(stat) }, ensureMap, palette);
let thumbErrorReported = false;
thumbs.onError = (stat) => {
  if (thumbErrorReported) return;
  thumbErrorReported = true;
  track('Error Shown', { error: 'gallery-map', statistic: stat.id });
};

let gallerySearchReported = false;
let switcherSearchReported = false;

let gallery: GalleryView;
let switcherList: GalleryView;
let switcherCategory: string | null = null;

function buildGalleries(): void {
  gallery = new GalleryView(
    {
      tools: byId('gallery-tools'),
      categories: byId('gallery-categories'),
      search: byId<HTMLInputElement>('gallery-search'),
      sections: byId('gallery-sections'),
      empty: byId('gallery-empty'),
    },
    stats,
    thumbs,
    {
      compact: false,
      hrefFor: (stat) => address(switchQuery(stat, null)),
      open: (stat, thumb) => void openStat(stat, { how: 'gallery', push: true, thumb }),
      filterChanged(filter, what) {
        if (what === 'category') {
          galleryCategory = categoryById(filter.category)?.id ?? null;
          // The category is part of the address; what is typed is kept in the history entry only.
          history.replaceState(history.state, '', address(galleryQuery(galleryCategory)));
          track('Gallery Filtered', { filter: 'category', category: galleryCategory, where: 'gallery' });
        } else {
          history.replaceState({ ...(history.state as object | null), q: filter.query }, '');
          if (filter.query.trim() !== '' && !gallerySearchReported) {
            gallerySearchReported = true;
            track('Gallery Filtered', { filter: 'search', category: galleryCategory, where: 'gallery' });
          }
        }
      },
    },
  );
  switcherList = new GalleryView(
    {
      tools: byId('switcher-tools'),
      categories: byId('switcher-categories'),
      search: byId<HTMLInputElement>('switcher-search'),
      sections: byId('switcher-sections'),
      empty: byId('switcher-empty'),
    },
    stats,
    thumbs,
    {
      compact: true,
      hrefFor: (stat) => address(switchQuery(stat, controller?.country() ?? null)),
      open: (stat) => {
        dom.switcher.close();
        if (stat.id !== currentStat?.id) void openStat(stat, { how: 'switcher', push: true });
      },
      filterChanged(filter, what) {
        if (what === 'category') {
          switcherCategory = filter.category;
          track('Gallery Filtered', { filter: 'category', category: categoryById(filter.category)?.id ?? null, where: 'switcher' });
        } else if (filter.query.trim() !== '' && !switcherSearchReported) {
          switcherSearchReported = true;
          track('Gallery Filtered', { filter: 'search', category: categoryById(switcherCategory)?.id ?? null, where: 'switcher' });
        }
      },
    },
  );
}

dom.statSwitch.addEventListener('click', () => {
  if (!currentStat) return;
  skipOpening();
  switcherList.render({ category: switcherCategory, query: '', today: today(), current: currentStat.id });
  dom.switcher.showModal();
  track('Switcher Opened', { statistic: currentStat.id });
});
byId('switcher-close').addEventListener('click', () => dom.switcher.close());
// A click on the backdrop lands on the dialog element itself.
dom.switcher.addEventListener('click', (event) => {
  if (event.target === dom.switcher) dom.switcher.close();
});
byId('switcher-gallery').addEventListener('click', (event) => {
  const mouse = event as MouseEvent;
  if (mouse.button !== 0 || mouse.metaKey || mouse.ctrlKey || mouse.shiftKey || mouse.altKey) return;
  event.preventDefault();
  showGallery({ view: 'gallery', category: galleryCategory, missing: null }, { how: 'back', push: true });
});

dom.atlasBack.addEventListener('click', (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  showGallery({ view: 'gallery', category: galleryCategory, missing: null }, { how: 'back', push: true });
});

function step(direction: 'next' | 'previous'): void {
  const near = currentStat ? adjacentStatistics(stats, currentStat.id) : null;
  if (!near) return;
  skipOpening();
  void openStat(near[direction], { how: direction, push: true });
}
dom.statPrev.addEventListener('click', () => step('previous'));
dom.statNext.addEventListener('click', () => step('next'));

// --------------------------------------------------------------------- history

function showRoute(route: Route, how: 'link' | 'history'): void {
  if (route.view === 'stat') {
    if (view === 'stat' && controller && controller.stat.id === route.stat.id) {
      controller.update(location.search);
      syncLinks();
      return;
    }
    void openStat(route.stat, {
      search: location.search,
      how,
      push: false,
      thumb: view === 'gallery' ? gallery.thumbFor(route.stat.id) : null,
    });
  } else {
    showGallery(route, { how, push: false });
  }
}

window.addEventListener('popstate', () => {
  if (!booted) return;
  if (afterBack) {
    const apply = afterBack;
    afterBack = null;
    apply();
    // The entry we came back to may predate a change made while the detail was open.
    shell.commit('replace');
    return;
  }
  showRoute(resolveRoute(parseAtlasQuery(location.search), stats), 'history');
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]') || !controller?.hasDetail()) return;
  event.preventDefault();
  controller.closeDetail();
});

// A tap outside the bottom sheet closes it, unless it lands on something that acts
// (the map handles its own taps: another country switches, open sea closes).
document.addEventListener('click', (event) => {
  if (!controller?.hasDetail() || wide.matches) return;
  const path = event.composedPath();
  const acts = path.some(
    (node) => node instanceof Element && node.matches('#sheet, #map, dialog, button, a, input, label, summary'),
  );
  if (!acts) controller.closeDetail();
});

dark.addEventListener('change', () => {
  map.setPalette(palette());
  thumbs.repaint();
});

// ----------------------------------------------------------------------- share

async function shareThisMap(from: UsageEvents['Share Link Used']['from']): Promise<void> {
  if (!controller) return;
  const statistic = controller.stat.id;
  const series = controller.series();
  const { shareLink } = await import('./view/share.ts');
  const outcome = await shareLink(controller.share());
  if (outcome === 'shared' || outcome === 'copied') {
    track('Share Link Used', { from, outcome, statistic, ...(series ? { series } : {}) });
  }
  if (outcome === 'copied') toast('Link copied');
  else if (outcome === 'failed') {
    toast('Copy the address from the address bar');
    track('Error Shown', { error: 'share-link' });
  }
}

/** The picture of the current map: the title, the map, the top of the list, the legend, the source. */
async function buildCard(width: number, height: number, words?: Partial<CardContent>): Promise<HTMLCanvasElement> {
  const { renderCard } = await import('./view/share.ts');
  return renderCard(map, { ...controller!.card(), ...words }, width, height);
}

async function sharePictureOfMap(): Promise<void> {
  if (!controller || !mapReady) return;
  const statistic = controller.stat.id;
  const series = controller.series();
  dom.shareImage.disabled = true;
  try {
    const { canvasBlob, sharePicture } = await import('./view/share.ts');
    const blob = await canvasBlob(await buildCard(1080, 1350));
    const outcome = await sharePicture(blob, `world-statistics-${controller.pictureName()}.png`, controller.share());
    if (outcome === 'shared' || outcome === 'saved') track('Picture Saved', { outcome, statistic, ...(series ? { series } : {}) });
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

// --------------------------------------------------------------------- opening

const REVEALED = [dom.insight, dom.highlights];

function markIntroSeen(): void {
  if (introSeen) return;
  introSeen = true;
  writeAtlasMemory(store, { introSeen: true });
}

/** `flown`: the map arrives from a gallery card already in its colours, so only the words are revealed. */
function beginOpening(flown: boolean): void {
  opening.startedAt = performance.now();
  opening.active = true;
  opening.waiting = !flown;
  dom.app.classList.remove('intro-bar');
  dom.app.classList.add('is-intro');
  for (const element of REVEALED) {
    element.classList.remove('is-in');
    element.classList.add('reveal');
  }
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) {
    window.addEventListener(type, skipOpening, { once: true, passive: true, capture: true });
  }
  window.addEventListener('scroll', skipOpening, { once: true, passive: true });
}

/** The map is on screen and the numbers are in: start the wave, then let the rest follow. */
function playOpening(): void {
  if (!opening.active || !controller || opening.timers.length > 0) return;
  const at = (ms: number, run: () => void) => opening.timers.push(window.setTimeout(run, ms));
  const lead = opening.waiting ? 0 : -500;
  if (opening.waiting) {
    map.prime();
    at(420, () => {
      opening.waiting = false;
      if (controller) map.setShades(controller.fills(), 'wave', controller.origins());
    });
  }
  at(1150 + lead, () => dom.insight.classList.add('is-in'));
  at(1600 + lead, () => dom.highlights.classList.add('is-in'));
  at(1900 + lead, () => dom.app.classList.add('intro-bar'));
  at(2700 + lead, () => endOpening('completed'));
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
  markIntroSeen();
}

function skipOpening(): void {
  if (!opening.active) return;
  // Whatever the wave was waiting for, show the finished map now.
  if (opening.waiting && controller) map.setShades(controller.fills(), 'none');
  map.finishTransitions();
  endOpening('skipped');
}

// ----------------------------------------------------------------------- start

/** `npm run dev` only: `?fixtures=40` fills the gallery with made-up statistics, to review it full. */
async function useFixtures(): Promise<void> {
  if (!import.meta.env.DEV) return;
  const wanted = Number(new URLSearchParams(location.search).get('fixtures'));
  if (!Number.isFinite(wanted) || wanted <= STATISTICS.length) return;
  const fixtures = await import('../tests/stats-fixtures.ts');
  const made = fixtures.fixtureStatistics(wanted - STATISTICS.length);
  const numbers = new Map<string, StatDataFile>(made.flatMap((stat) => [...fixtures.fixtureFiles(stat, countries)]));
  stats = [...STATISTICS, ...made];
  data = new AtlasData(import.meta.env.BASE_URL + 'data/', numbers as StatOverrides);
  keptQuery = `fixtures=${wanted}`;
}

async function boot(): Promise<void> {
  dom.boot.hidden = false;
  dom.boot.classList.remove('is-error');
  dom.boot.replaceChildren(el('p', { text: 'Opening the atlas…' }));
  try {
    countries = await data.countries();
  } catch (error) {
    const status = error instanceof Error ? /HTTP (\d+)/.exec(error.message) : null;
    const retry = el('button', { class: 'button', text: 'Try again', attrs: { type: 'button' } });
    retry.addEventListener('click', () => void boot());
    dom.boot.classList.add('is-error');
    dom.boot.setAttribute('role', 'alert');
    dom.boot.replaceChildren(
      el('p', { text: `The atlas could not be loaded${status ? ` (HTTP ${status[1]})` : ''}. Check your connection and try again.` }),
      retry,
    );
    track('Error Shown', { error: 'data-load', http_status: status ? Number(status[1]) : null });
    return;
  }
  await useFixtures();

  // Where the visitor is: the country of the browser's time zone. Worked out here; nobody is asked.
  const located = await timeZoneCountryProvider(() => Intl.DateTimeFormat().resolvedOptions().timeZone)();
  zoneCountry = located && Object.hasOwn(countries, located) ? located : null;
  if (memory.home && !Object.hasOwn(countries, memory.home)) memory = { ...memory, home: null };

  buildGalleries();

  // `?debug` exposes the page to the review scripts (where a country is on screen, the picture).
  if (new URLSearchParams(location.search).has('debug')) {
    (window as unknown as Record<string, unknown>).__worldStatistics = {
      pointFor: (code: string) => map.clientPointFor(code),
      frame: (code: string) => map.focusOn(code, false),
      zoom: () => map.zoom,
      busy: () => map.busy,
      frameMs: () => map.lastFrameMs,
      ready: () => mapReady && !!controller && !dom.app.classList.contains('is-switching'),
      card: async (width: number, height: number, words?: Partial<CardContent>) =>
        (await buildCard(width, height, words)).toDataURL('image/png'),
    };
  }

  booted = true;
  showRoute(resolveRoute(parseAtlasQuery(location.search), stats), 'link');
}

void boot();
