/**
 * What a statistic's build tool (`tools/stats/<id>.ts`) is given and what it returns.
 * `tools/build-stat.ts` does the rest: validation, the report, writing the file.
 */
import type { AtlasCountries } from '../../src/stats/countries.ts';
import type { PinnedFile } from './github.ts';

export interface BuildContext {
  /** The bytes of a file of a public GitHub repository at a pinned commit (cached in `data-cache/`). */
  fetch(file: PinnedFile): Promise<Buffer>;
  /**
   * The bytes of a file committed under `sources/<id>/` of this demo (`data/median-age.csv`,
   * `aggregates.csv`): a table prepared outside the build, kept with its notes. See
   * `tools/lib/staged.ts` and "From a staged folder" in the README.
   */
  readStaged(path: string): Buffer;
  /** `countries.json`: the codes a value may be given for. */
  readonly countries: AtlasCountries;
  /** UN location code (M49) → alpha-2 code, or null. */
  isoForM49(code: number | string): string | null;
}

/** A figure known from somewhere else, to catch a wrong column, year or unit. */
export interface ReferencePoint {
  /** The series the figure belongs to; the default series when left out. */
  readonly series?: string;
  /** A country code, or `world` for the world aggregate. */
  readonly where: string;
  readonly expected: number;
  /** How far the built value may be from it. */
  readonly tolerance: number;
  /** Where the figure is from. */
  readonly from: string;
}

/** The numbers of one series. */
export interface SeriesResult {
  /** alpha-2 code → value, as the source gives it: no rounding here, the page rounds once when it shows a number. */
  readonly values: Readonly<Record<string, number>>;
  /** The year of each value, when they are not all of one year; left out otherwise. */
  readonly years?: Readonly<Record<string, number>>;
  /** Aggregates the source itself publishes; never computed from the countries. */
  readonly aggregates?: { readonly world?: number };
}

export interface BuildResult {
  /**
   * The numbers of every series, by series key (`women`, `coal.per-person`): one entry
   * for each combination of the statistic's filters. A statistic without filters has one
   * series, with the empty key `''`.
   */
  readonly series: Readonly<Record<string, SeriesResult>>;
  /** Independent figures the result is compared with. At least three. */
  readonly references: readonly ReferencePoint[];
  /** Anything worth a line in the report: areas the source lists without a figure, codes left unmatched. */
  readonly notes?: readonly string[];
}

export type StatBuilder = (context: BuildContext) => Promise<BuildResult>;
