/**
 * The model of the atlas: what a statistic is, where it comes from, how its numbers are
 * written and coloured. DOM-free and data-free: the numbers themselves are in
 * `public/data/stats/<id>.json` and are loaded only when a statistic is looked at.
 *
 * One entry per statistic lives in `src/stats/entries/`, and `registry.ts` lists them.
 * `validate.ts` holds the rules every entry and every data file must meet; the tests run
 * them over the whole registry, so a statistic that breaks one cannot be merged.
 */
import type { CategoryId } from './categories.ts';

/**
 * Where a statistic's numbers come from. Shown in full on the page: a source is part of
 * the statistic.
 *
 * The source is always the primary one: the publisher that produced the numbers (an
 * official statistics body, or an established scientific dataset). A mirror or an
 * aggregator may be the route the files were fetched by, never the source: it goes into
 * `retrievedVia`, and the primary publisher is still the one named, cited and linked.
 * Wikipedia and its sister projects are never a source, a route or a cross-check.
 */
export interface StatSource {
  /** Who produced the numbers: "United Nations, Department of Economic and Social Affairs, Population Division". */
  readonly publisher: string;
  /** The short name used on gallery cards and in the saved picture: "UN World Population Prospects 2024". */
  readonly shortName: string;
  /** The dataset and its edition, in full. */
  readonly dataset: string;
  /** The publisher's own page for the dataset. */
  readonly url: string;
  /** The licence the data is published under; it must allow redistribution. */
  readonly licence: { readonly name: string; readonly url: string };
  /**
   * The route the files were fetched by, when that is not the publisher's own site: a
   * mirror, a data package, an aggregator. `what` says what the route did to the data
   * ("an unchanged copy", "reshaped into one table per indicator").
   */
  readonly retrievedVia?: { readonly name: string; readonly url: string; readonly what: string };
  /** The day the data was fetched, `YYYY-MM-DD`. */
  readonly retrieved: string;
  /** How the publisher asks to be cited. */
  readonly citation: string;
  /** What was done to the numbers between the source and the map, in plain words. */
  readonly processing: string;
}

/** How a value is written. */
export interface ValueFormat {
  /** Decimals shown. */
  readonly decimals: number;
  /** Attached in front of the number, such as "$". */
  readonly prefix?: string;
  /** Attached after the number without a space, such as "%". */
  readonly suffix?: string;
  /** The unit as a word after the number ("year" / "years"), or null when the suffix says it all. */
  readonly unit: { readonly one: string; readonly other: string } | null;
  /** The unit as the legend names it: "years", "percent", "US dollars per person". */
  readonly legendUnit: string;
}

/**
 * What a high value means. It only steers wording: "82nd of 236" reads as a league table
 * and is used when higher is better; otherwise the page says "82nd highest", and it never
 * says "best" or "worst" at all.
 */
export type Direction = 'higher-better' | 'higher-worse' | 'neutral';

/**
 * A sequential scale: six classes from low to high, drawn in magma. `domain` is the range
 * every value must fall into (a value outside it fails validation, which catches unit
 * mix-ups). The five class boundaries are either given (`breaks`, for round numbers a
 * reader can remember) or derived from `type` over the domain: equal steps (`linear`),
 * equal steps of the square root or the logarithm (`sqrt`, `log`, for skewed data), or
 * equal numbers of countries per class (`quantile`).
 */
export interface SequentialScale {
  readonly kind: 'sequential';
  readonly type: 'linear' | 'sqrt' | 'log' | 'quantile';
  readonly domain: readonly [number, number];
  readonly breaks?: readonly number[];
}

/**
 * The colour scale of a statistic. Only sequential scales exist today. A diverging scale
 * (two hues around a neutral midpoint, for change or deviation) would be a second member
 * of this union with its own palette in `src/ui/scale.ts`; `breaksFor` and the legend are
 * the two places that would learn about it.
 */
export type ScaleConfig = SequentialScale;

interface StatisticBase {
  /** The URL slug: lower-case letters, digits and hyphens. Never reuse a retired id. */
  readonly id: string;
  /** The name: "Life expectancy". */
  readonly title: string;
  /** The headline of the map, as a question: "How long do people live?". */
  readonly question: string;
  /** One line for the gallery card. */
  readonly hook: string;
  /** Exactly one category (see categories.ts). */
  readonly category: CategoryId;
  /** Free-form words for search, lower-case. */
  readonly tags: readonly string[];
  /** What time the numbers describe, honestly: "2025, UN medium projection". */
  readonly period: string;
  /** The day the statistic joined the atlas, `YYYY-MM-DD`. The newest is marked "New". */
  readonly added: string;
  /** At least one source. */
  readonly sources: readonly StatSource[];
  /** What is and is not covered, beyond the count the page works out itself. */
  readonly coverage: string;
  /** What a reader should keep in mind. Shown with the source. */
  readonly caveats: readonly string[];
}

/** One choice of a filter: "Women", "Coal", "Per person". */
export interface DimensionOption {
  /** The value in the address (`?sex=women`): lower-case letters, digits and hyphens. */
  readonly id: string;
  readonly label: string;
}

/**
 * A filter of a statistic: a named dimension with a few options. Every combination of
 * options of all dimensions is a series of its own, with its own data file.
 */
export interface Dimension {
  /** The name of the address parameter (`sex`, `type`, `measure`). Must not be a name the page already uses. */
  readonly id: string;
  /** What the control is called: "Sex", "Fuel", "Measure". */
  readonly label: string;
  /** At least two. Up to four are shown as a segmented control, more as a menu. */
  readonly options: readonly DimensionOption[];
  /** The option shown when the address names none: the series of the gallery card. */
  readonly default: string;
}

/**
 * What a series may say differently from its statistic: the unit and how numbers are
 * written, the scale, the period, the sentence, the sources. `caveats` are added to the
 * statistic's own; everything else replaces it.
 */
export interface SeriesOverride {
  readonly question?: string;
  readonly measure?: string;
  readonly period?: string;
  readonly format?: ValueFormat;
  readonly inSentence?: string;
  readonly direction?: Direction;
  readonly scale?: ScaleConfig;
  readonly extremes?: { readonly highest: string; readonly lowest: string };
  readonly sources?: readonly StatSource[];
  readonly coverage?: string;
  readonly lowCoverageNote?: string;
  readonly leftOut?: Readonly<Record<string, string>>;
  readonly caveats?: readonly string[];
}

/** One number per country: the general case. */
export interface ValueStatistic extends StatisticBase {
  readonly kind: 'value';
  /** What the number is, in full: "Life expectancy at birth, both sexes, in years". */
  readonly measure: string;
  readonly format: ValueFormat;
  /** A sentence around a value with `{value}` in it: "people are expected to live {value}". Follows "In Mexico, ". */
  readonly inSentence: string;
  readonly direction: Direction;
  readonly scale: ScaleConfig;
  /** Names of the two ends, when "Highest" and "Lowest" can be said better: "Longest", "Shortest". */
  readonly extremes?: { readonly highest: string; readonly lowest: string };
  /**
   * Required when the data covers fewer than 90% of the UN member states: says why, in
   * words for the page. Without it such a statistic fails validation.
   */
  readonly lowCoverageNote?: string;
  /**
   * Countries the source has a figure for but this map leaves out: code → why, as one or
   * two full sentences for the country's detail. Without it the detail says that the
   * source has no figure, which would not be true.
   */
  readonly leftOut?: Readonly<Record<string, string>>;
  /**
   * Filters: each combination of their options is a series with its own numbers
   * (`src/stats/series.ts`). Without dimensions the statistic is one series.
   */
  readonly dimensions?: readonly Dimension[];
  /**
   * What differs per series, by series key: the option ids in the order of `dimensions`,
   * joined by dots (`women`, `coal.per-person`). A series without an entry is the
   * statistic as written above.
   */
  readonly series?: Readonly<Record<string, SeriesOverride>>;
}

/**
 * The language similarity map: a relation, not a number per country. It needs a selected
 * language, a measure and a script mode, and has its own engine (`src/core/`), data
 * (`public/data/language-similarity/`) and page logic (`src/ui/`, `src/kinds/language.ts`).
 */
export interface LanguageSimilarityStatistic extends StatisticBase {
  readonly kind: 'language-similarity';
}

/**
 * Every kind of statistic. To add a kind: a member here, a controller in `src/kinds/`
 * (see `kinds/controller.ts`), its URL parameters in `stats/state.ts`, and a preview for
 * the gallery in `stats/preview.ts`.
 */
export type Statistic = ValueStatistic | LanguageSimilarityStatistic;
export type StatKind = Statistic['kind'];

/** A file of a public GitHub repository at a pinned commit, as `tools/lib/github.ts` fetched it. */
export interface PinnedOrigin {
  readonly repo: string;
  readonly commit: string;
  readonly path: string;
  readonly sha256: string;
}

/**
 * A file committed in this demo under `sources/<id>/`: a cleaned table prepared outside
 * the build (see "From a staged folder" in the README), kept with the notes that say where
 * it came from (`SOURCE.md`), how it was checked (`CHECKS.md`) and the script that made it.
 */
export interface StagedOrigin {
  /** Path relative to the demo folder: `sources/median-age/data/median-age.csv`. */
  readonly file: string;
  readonly sha256: string;
}

export type DataOrigin = PinnedOrigin | StagedOrigin;

/**
 * The numbers of one series of a value statistic, written by `npm run build-stat`:
 * `public/data/stats/<id>.json`, or `public/data/stats/<id>/<series key>.json` for a
 * statistic with filters.
 */
export interface StatDataFile {
  readonly id: string;
  /** The series key, for a statistic with filters. */
  readonly series?: string;
  /** ISO 3166-1 alpha-2 code (as in `countries.json`) → value. Countries without a figure are left out. */
  readonly values: Readonly<Record<string, number>>;
  /**
   * The year of each value, only when they are not all of one year (the latest figure a
   * source has for each country): every country with a value has one. The detail of a
   * country then says which year its figure is from.
   */
  readonly years?: Readonly<Record<string, number>>;
  /** Aggregates the source itself publishes. Never computed here: an average of countries is not a world average. */
  readonly aggregates?: { readonly world?: number };
  /** The files the numbers were built from: pinned downloads, or tables committed under `sources/<id>/`. */
  readonly builtFrom: readonly DataOrigin[];
}
