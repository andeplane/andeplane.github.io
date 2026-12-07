/**
 * The seam between the atlas and a kind of statistic.
 *
 * The page (`main.ts`) owns what every statistic shares: the map, the address and the
 * history, the gallery and the switcher, the detail's frame, sharing, the opening, the
 * usage statistics. A kind owns what is its own: its data, the headline, the finding, the
 * highlights, the ranking, the content of a country's detail, the legend.
 *
 * Two kinds exist: `value` (one number per country, `kinds/value.ts`) and
 * `language-similarity` (`kinds/language.ts`). A new kind is a new controller that
 * implements `StatController`, created in `main.ts` next to the two.
 */
import type { AtlasData } from '../stats/data.ts';
import type { AtlasCountries } from '../stats/countries.ts';
import type { Series } from '../stats/series.ts';
import type { Statistic } from '../stats/types.ts';
import type { KeyValueStore } from '../ui/memory.ts';
import type { MapPalette, Shade } from '../ui/scale.ts';
import type { OpenedHow, UsageEvents, UsageName } from '../ui/usage.ts';
import type { LegendContent } from '../view/legend.ts';
import type { MapTip, MapView, ShadeChange } from '../view/map.ts';
import type { CardContent } from '../view/share.ts';
import type { SheetFrame } from '../view/sheet.ts';

/** The elements of the page that both kinds write into. */
export interface PanelElements {
  readonly app: HTMLElement;
  readonly panel: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly insight: HTMLElement;
  readonly insightText: HTMLElement;
  readonly insightMore: HTMLElement;
  readonly pairs: HTMLElement;
  readonly insightCta: HTMLElement;
  readonly insightActions: HTMLElement;
  readonly highlights: HTMLElement;
  /** Where a value statistic puts the controls of its filters. */
  readonly filters: HTMLElement;
  readonly notes: HTMLElement;
  readonly rankingTitle: HTMLElement;
  readonly rankingSub: HTMLElement;
  readonly rankingSearch: HTMLInputElement;
  readonly rankingList: HTMLElement;
  readonly rankingEmpty: HTMLElement;
  readonly rankingMore: HTMLButtonElement;
}

/** What the page offers a kind. */
export interface Shell {
  readonly dom: PanelElements;
  readonly map: MapView;
  readonly frame: SheetFrame;
  readonly data: AtlasData;
  readonly countries: AtlasCountries;
  readonly store: KeyValueStore | null;
  /** The wide layout: the map fills the window and the panel floats on it. */
  readonly wide: MediaQueryList;
  readonly coarse: MediaQueryList;
  /** Where the page lives, without the scheme: for the saved picture. */
  readonly address: string;
  palette(): MapPalette;
  /** True once the map has its shapes. */
  mapReady(): boolean;
  /** The country the visitor is in (their own choice, else the time zone's), or null when unknown. */
  home(): string | null;
  /** True when the visitor chose the country themselves. */
  homeChosen(): boolean;
  /** The visitor says where they are; null goes back to the time zone. */
  setHome(code: string | null): void;
  /** The country of the browser's time zone, or null. */
  timeZoneCountry(): string | null;
  /** True once the opening has played in this browser. */
  introSeen(): boolean;
  /** The opening of a first visit: `active` while it runs, `waiting` while the map still waits for its colours. */
  readonly opening: { readonly active: boolean; readonly waiting: boolean };
  skipOpening(): void;
  toast(message: string): void;
  track<Name extends UsageName>(name: Name, properties: UsageEvents[Name]): void;
  /** Write what is shown into the address: a new history entry, or the current one replaced. */
  commit(how: 'push' | 'replace', detailPushed?: boolean): void;
  /**
   * Close a detail the way the Back button would, when the history entry exists only to
   * show it. Returns false when it does not: then the caller replaces the entry itself.
   */
  leaveDetailByBack(apply: () => void): boolean;
  /**
   * The detail opened or closed, or moved on: fit the map into what the detail leaves
   * free, travel to `travelTo`, and move the keyboard focus (to the detail's title when it
   * opens, to `returnTo` when it closes). `country` is the country the detail is about.
   */
  detailChanged(
    open: boolean,
    focus: { readonly country: string | null; readonly travelTo?: string | null; readonly returnTo?: HTMLElement | null },
  ): void;
  setLegend(content: LegendContent): void;
  /**
   * Put a statistic's own words on the page: the headline, the period, the line that
   * names the source and the source section. For a statistic with filters, pass the
   * series on screen. `coverage` is what the data covers, in a sentence, when it is known.
   */
  showStatistic(shown: Statistic | Series, coverage: string | null): void;
  /** Whether a control sits in the bar at the thumb on a phone: the page then keeps room for it. */
  setBar(has: boolean): void;
  /** Count a number up (or down) to its new value. */
  countTo(target: HTMLElement, from: number, to: number, format: (value: number) => string, ms?: number): void;
}

export interface EnterOptions {
  /** `location.search` of the address to show. */
  readonly search: string;
  /** How the colours arrive on the map. */
  readonly arrival: ShadeChange;
  /** How the visitor got here. */
  readonly how: OpenedHow;
}

export interface StatController {
  readonly stat: Statistic;
  /** Load what the statistic needs (rejects when it cannot be loaded) and show it. */
  enter(options: EnterOptions): Promise<void>;
  /** Back or Forward moved to another address of this statistic. */
  update(search: string): void;
  /**
   * Another statistic or the gallery takes over: let go of the shared elements. With
   * `keepDetail` the detail's frame stays on screen, because the next statistic will
   * fill it with the same country.
   */
  leave(keepDetail?: boolean): void;
  /** The query string of what is shown, starting with `?stat=`. */
  query(): string;
  hasDetail(): boolean;
  closeDetail(): void;
  /** The focused country, to carry over to another statistic. */
  country(): string | null;
  /** The map has its shapes now: what waited for it can be done. */
  mapArrived(): void;
  /** A tap on the map: a country code, a shape without one, or open sea. */
  pick(hit: { code: string | null; name: string } | null): void;
  tip(code: string | null, name: string): MapTip;
  /** The colours of the map as they should be now. */
  fills(): Map<string, Shade>;
  /** The countries a wave of colour starts from. */
  origins(): readonly string[];
  /** The visitor's country changed. */
  homeChanged(): void;
  share(): { readonly title: string; readonly text: string; readonly url: string };
  /** The words and numbers of the saved picture. */
  card(): CardContent;
  /** File name of the saved picture, without the extension. */
  pictureName(): string;
  /** The key of the series on screen (`women`, `coal.per-person`); empty without filters. */
  series(): string;
}
