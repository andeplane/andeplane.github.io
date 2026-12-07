/**
 * What a statistic's build tool (`tools/stats/<id>.ts`) is given and what it returns.
 * `tools/build-stat.ts` does the rest: validation, the report, writing the file.
 */
import type { AtlasCountries } from '../../src/stats/countries.ts';
import type { PinnedFile } from './github.ts';

export interface BuildContext {
  /** The bytes of a file of a public GitHub repository at a pinned commit (cached in `data-cache/`). */
  fetch(file: PinnedFile): Promise<Buffer>;
  /** `countries.json`: the codes a value may be given for. */
  readonly countries: AtlasCountries;
  /** UN location code (M49) → alpha-2 code, or null. */
  isoForM49(code: number | string): string | null;
}

/** A figure known from somewhere else, to catch a wrong column, year or unit. */
export interface ReferencePoint {
  /** A country code, or `world` for the world aggregate. */
  readonly where: string;
  readonly expected: number;
  /** How far the built value may be from it. */
  readonly tolerance: number;
  /** Where the figure is from. */
  readonly from: string;
}

export interface BuildResult {
  /** alpha-2 code → value, unrounded or rounded as the statistic wants it stored. */
  readonly values: Readonly<Record<string, number>>;
  readonly aggregates?: { readonly world?: number };
  /** Independent figures the result is compared with. At least three. */
  readonly references: readonly ReferencePoint[];
  /** Anything worth a line in the report: areas the source lists without a figure, codes left unmatched. */
  readonly notes?: readonly string[];
}

export type StatBuilder = (context: BuildContext) => Promise<BuildResult>;
