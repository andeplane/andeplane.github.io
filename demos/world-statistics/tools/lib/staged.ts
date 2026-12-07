/**
 * Statistics prepared outside the build, as a "staged folder": cleaned tables in one fixed
 * format, with notes on where they came from and how they were checked.
 *
 *   sources/<id>/SOURCE.md        the primary source, the route, the licence, the citation
 *   sources/<id>/CHECKS.md        the checks that were run, with reference figures
 *   sources/<id>/fetch.py         the script that made the tables from the pinned downloads
 *   sources/<id>/aggregates.csv   series,region,value,year,source_code,note
 *   sources/<id>/data/<name>.csv  iso2,iso3,name,value,year,source_code   (one per series)
 *
 * The folder is committed as it was staged, so a reviewer sees the provenance next to the
 * numbers, and `build-stat --check` can reproduce the data files without the network.
 * A statistic built from one has a build tool of a few lines (`tools/stats/<id>.ts`):
 *
 *   export default stagedStatistic({
 *     series: { '': 'median-age' },                 // series key → data/<name>.csv
 *     references: [ … at least three, from CHECKS.md … ],
 *   });
 *
 * Everything here is strict: an unknown country code, a duplicate, a value that is not a
 * number or a year that is not a year stops the build with every problem listed.
 */
import type { AtlasCountries } from '../../src/stats/countries.ts';
import type { BuildResult, ReferencePoint, SeriesResult, StatBuilder } from './builder.ts';

/** The columns of a staged table, in this order. */
export const STAGED_COLUMNS = ['iso2', 'iso3', 'name', 'value', 'year', 'source_code'] as const;
/** The columns of `aggregates.csv`, in this order. */
export const AGGREGATE_COLUMNS = ['series', 'region', 'value', 'year', 'source_code', 'note'] as const;

/** Rows of a CSV file (RFC 4180: quoted fields, doubled quotes, CRLF or LF, an optional BOM). Blank lines are skipped. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const endRow = () => {
    row.push(field);
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
    field = '';
  };
  for (; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') endRow();
    else if (c === '\r') {
      if (text[i + 1] !== '\n') endRow();
    } else field += c;
  }
  if (quoted) throw new Error('the file ends inside a quoted field');
  if (field !== '' || row.length > 0) endRow();
  return rows;
}

function header(rows: string[][], columns: readonly string[], where: string): string[][] {
  const first = rows[0];
  if (!first || first.join(',') !== columns.join(',')) {
    throw new Error(`${where}: the header must be "${columns.join(',')}", not "${first?.join(',') ?? '(empty file)'}"`);
  }
  return rows.slice(1);
}

const NUMBER = /^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;

export interface StagedTable {
  /** alpha-2 code → value, exactly as written in the file. */
  readonly values: Record<string, number>;
  /** alpha-2 code → year. */
  readonly years: Record<string, number>;
  /** The codes of `drop` that were in the file and were skipped. */
  readonly dropped: readonly string[];
}

/**
 * One staged table. `drop` lists codes the statistic leaves out on purpose, with the
 * reason; they are skipped and reported in `dropped`.
 */
export function readStagedTable(text: string, countries: AtlasCountries, where: string, drop: Readonly<Record<string, string>> = {}): StagedTable {
  const problems: string[] = [];
  const values: Record<string, number> = {};
  const years: Record<string, number> = {};
  const dropped = new Set<string>();
  const rows = header(parseCsv(text), STAGED_COLUMNS, where);
  rows.forEach((cells, index) => {
    const line = `${where}, line ${index + 2}`;
    if (cells.length !== STAGED_COLUMNS.length) {
      problems.push(`${line}: ${cells.length} fields instead of ${STAGED_COLUMNS.length}`);
      return;
    }
    const [iso2, , name, valueText, yearText] = cells.map((cell) => cell.trim()) as [string, string, string, string, string];
    if (Object.hasOwn(drop, iso2)) {
      dropped.add(iso2);
      return;
    }
    if (!Object.hasOwn(countries, iso2)) {
      problems.push(`${line}: "${iso2}" (${name}) is not a code of countries.json; map it, or list it in drop with the reason`);
      return;
    }
    if (Object.hasOwn(values, iso2)) {
      problems.push(`${line}: ${iso2} appears twice`);
      return;
    }
    const value = NUMBER.test(valueText) ? Number(valueText) : NaN;
    if (!Number.isFinite(value)) problems.push(`${line}: ${iso2} has the value "${valueText}", which is not a number (leave a country without a figure out)`);
    const year = /^\d{4}$/.test(yearText) ? Number(yearText) : NaN;
    if (!(year >= 1900 && year <= 2100)) problems.push(`${line}: ${iso2} has the year "${yearText}"`);
    if (Number.isFinite(value) && Number.isFinite(year)) {
      values[iso2] = value;
      years[iso2] = year;
    }
  });
  if (rows.length === 0) problems.push(`${where}: no rows`);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return { values, years, dropped: [...dropped] };
}

/** The world figure of each table in `aggregates.csv` (rows whose region is "World"), by table name. */
export function readStagedWorld(text: string, where: string): Map<string, { readonly value: number; readonly year: number }> {
  const world = new Map<string, { value: number; year: number }>();
  const problems: string[] = [];
  header(parseCsv(text), AGGREGATE_COLUMNS, where).forEach((cells, index) => {
    const [series, region, valueText, yearText] = cells.map((cell) => cell.trim());
    if (region?.toLowerCase() !== 'world') return;
    const value = NUMBER.test(valueText ?? '') ? Number(valueText) : NaN;
    const year = Number(yearText);
    if (!series || !Number.isFinite(value) || !Number.isInteger(year)) problems.push(`${where}, line ${index + 2}: not a usable world figure`);
    else if (world.has(series)) problems.push(`${where}, line ${index + 2}: a second world figure for ${series}`);
    else world.set(series, { value, year });
  });
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return world;
}

/** The years to store: none when every value is of one year, all of them otherwise. */
export function yearsToStore(years: Readonly<Record<string, number>>): Record<string, number> | undefined {
  return new Set(Object.values(years)).size > 1 ? { ...years } : undefined;
}

export interface StagedSpec {
  /**
   * Every series of the statistic: its key (`''` without filters, else the option ids
   * joined by dots, as in the registry entry) → the name of its table in `data/`,
   * without `.csv`.
   */
  readonly series: Readonly<Record<string, string>>;
  /** At least three figures from an independent primary source (CHECKS.md lists them). */
  readonly references: readonly ReferencePoint[];
  /** Country codes to leave out, with the reason: `{ AQ: 'uninhabited' }`. */
  readonly drop?: Readonly<Record<string, string>>;
  /** Take no world figure from aggregates.csv, with the reason (when the source's world is not comparable). */
  readonly noWorld?: string;
}

/** The build tool of a statistic whose numbers come from a staged folder, `sources/<id>/`. */
export function stagedStatistic(spec: StagedSpec): StatBuilder {
  return async ({ readStaged, countries }): Promise<BuildResult> => {
    const world = readStagedWorld(readStaged('aggregates.csv').toString('utf8'), 'aggregates.csv');
    const series: Record<string, SeriesResult> = {};
    const notes: string[] = [];
    const dropped = new Set<string>();
    for (const [key, table] of Object.entries(spec.series)) {
      if (!/^[a-z0-9][a-z0-9-]*$/.test(table)) throw new Error(`"${table}" is not a table name (the file name in data/ without .csv)`);
      const path = `data/${table}.csv`;
      const { values, years, dropped: skipped } = readStagedTable(readStaged(path).toString('utf8'), countries, path, spec.drop);
      for (const code of skipped) dropped.add(code);
      const yearList = [...new Set(Object.values(years))].sort();
      const own = spec.noWorld ? undefined : world.get(table);
      series[key] = {
        values,
        ...(yearsToStore(years) ? { years: yearsToStore(years) } : {}),
        ...(own ? { aggregates: { world: own.value } } : {}),
      };
      const span = yearList.length === 1 ? `${yearList[0]}` : `${yearList[0]}–${yearList[yearList.length - 1]} (latest per country)`;
      notes.push(`${key ? `[${key}] ` : ''}${path}: ${Object.keys(values).length} values, year ${span}` +
        (own ? `, world ${own.value} (${own.year})` : spec.noWorld ? `, no world figure: ${spec.noWorld}` : ', no world figure in aggregates.csv'));
      if (own && yearList.length === 1 && own.year !== yearList[0]) notes.push(`  the world figure of ${table} is for ${own.year}, the countries for ${yearList[0]}`);
    }
    for (const [code, reason] of Object.entries(spec.drop ?? {})) {
      // A stale entry would hide a country that came back: every code left out must be in some table.
      if (!dropped.has(code)) throw new Error(`${code} is listed in drop but is in none of the tables`);
      notes.push(`left out: ${code}, ${reason}`);
    }
    return { series, references: spec.references, notes };
  };
}
