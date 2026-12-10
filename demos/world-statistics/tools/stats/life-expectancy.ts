/**
 * Life expectancy at birth in 2025, for both sexes combined, for women and for men: UN
 * World Population Prospects 2024, medium-variant projection.
 *
 * The UN publishes WPP as spreadsheets on population.un.org and as the R package
 * `wpp2024`, kept on GitHub by the UN's own collaborators (Hana Ševčíková, University of
 * Washington; DESCRIPTION names the UN Population Division as author). The package is the
 * source here because a commit of it can be pinned.
 *
 * Tables used, both from `data/` of the package:
 *   e0proj1dt.rda    projections 2024–2100, one row per location and year; the columns
 *                    `e0B`, `e0F` and `e0M` are life expectancy at birth for both sexes
 *                    combined, for females and for males: the median of the UN's
 *                    probabilistic projection, which is what the UN calls the medium
 *                    variant. `e0B` is the UN's own combined figure, not an average of
 *                    the other two. (The other columns are the bounds of the projection.)
 *   UNlocations.txt  the UN's list of locations; `location_type` 4 marks countries and
 *                    areas, the rest are regions and other aggregates. Location 900 is
 *                    the world.
 * (The estimates for 1950–2023 are in `e01dt.rda`; 2025 lies in the projection.)
 */
import { numbers, readRTable } from '../lib/rdata.ts';
import type { PinnedFile } from '../lib/github.ts';
import type { StatBuilder } from '../lib/builder.ts';

/** PPgp/wpp2024, branch main, resolved 2026-12-07: package version 1.1-3 of 2024-11-26. */
const WPP2024 = { repo: 'PPgp/wpp2024', commit: '2da7768ae64fc74105d3f9e98f9a74d37b62f99a' };
const PROJECTIONS: PinnedFile = { ...WPP2024, path: 'data/e0proj1dt.rda' };
const LOCATIONS: PinnedFile = { ...WPP2024, path: 'data/UNlocations.txt' };

const YEAR = 2025;
const WORLD = 900;
const COUNTRY_OR_AREA = '4';

/** Series key (the option of the `sex` filter) → column of the table. */
const COLUMNS = { both: 'e0B', women: 'e0F', men: 'e0M' } as const;
type SeriesKey = keyof typeof COLUMNS;
const KEYS = Object.keys(COLUMNS) as SeriesKey[];

const build: StatBuilder = async ({ fetch, isoForM49 }) => {
  const table = readRTable(await fetch(PROJECTIONS), 'e0proj1dt');
  const location = numbers(table, 'country_code');
  const year = numbers(table, 'year');
  const columns = Object.fromEntries(KEYS.map((key) => [key, numbers(table, COLUMNS[key])])) as Record<SeriesKey, (number | null)[]>;
  /** UN location code → row of the table for 2025. */
  const rowOf = new Map<number, number>();
  for (let row = 0; row < table.rows; row++) {
    if (year[row] !== YEAR) continue;
    const code = location[row];
    if (code === null || code === undefined) continue;
    if (rowOf.has(code)) throw new Error(`location ${code} has two rows for ${YEAR}`);
    rowOf.set(code, row);
  }

  // UNlocations.txt is tab-separated with a header line.
  const lines = (await fetch(LOCATIONS)).toString('utf8').split(/\r?\n/).filter((line) => line.trim() !== '');
  const header = lines[0]!.split('\t');
  const column = (name: string) => {
    const index = header.indexOf(name);
    if (index < 0) throw new Error(`UNlocations.txt has no column "${name}"`);
    return index;
  };
  const [nameAt, codeAt, typeAt] = [column('name'), column('country_code'), column('location_type')];

  const values = Object.fromEntries(KEYS.map((key) => [key, {} as Record<string, number>])) as Record<SeriesKey, Record<string, number>>;
  const notes: string[] = [];
  let areas = 0;
  for (const line of lines.slice(1)) {
    const cells = line.split('\t');
    if (cells[typeAt] !== COUNTRY_OR_AREA) continue;
    areas++;
    const code = Number(cells[codeAt]);
    const name = cells[nameAt]!;
    const row = rowOf.get(code);
    if (row === undefined || KEYS.some((key) => columns[key][row] === null)) {
      notes.push(`the UN lists ${name} (${code}) but publishes no life expectancy for it`);
      continue;
    }
    const iso = isoForM49(code);
    if (!iso) throw new Error(`no country code for UN location ${code} (${name})`);
    if (iso in values.both) throw new Error(`${iso} is given twice (${name})`);
    for (const key of KEYS) values[key][iso] = columns[key][row]!;
    // The combined figure lies between the two it combines: a cheap check that the columns are what they say.
    const [low, high] = [Math.min(values.men[iso]!, values.women[iso]!), Math.max(values.men[iso]!, values.women[iso]!)];
    if (values.both[iso]! < low || values.both[iso]! > high) throw new Error(`${name}: the combined figure is not between men's and women's`);
  }
  notes.push(`${areas} countries and areas in the UN's list, ${Object.keys(values.both).length} with a figure`);

  const worldRow = rowOf.get(WORLD);
  if (worldRow === undefined) throw new Error('no world figure');

  return {
    series: Object.fromEntries(
      KEYS.map((key) => [key, { values: values[key], aggregates: { world: columns[key][worldRow]! } }]),
    ),
    notes,
    // Cross-checks, all from the UN itself. The world figure for both sexes is the one the
    // UN's own summary of the 2024 revision gives for 2024 (73.3 years); the country
    // figures are the UN's estimates for 2023 (table e01dt.rda of the same package, read
    // separately), two years before the projection, hence the tolerance of 0.6 years; the
    // world figures for women and men are the UN's for 2024. A wrong column, year or unit
    // would be off by years. (The figures of the infographic this statistic was asked
    // for were compared by hand as well: they are the UN's values for 2024, 0.1 to 0.2
    // years below the 2025 projection.)
    references: [
      { where: 'world', expected: 73.3, tolerance: 0.3, from: 'UN WPP 2024, Summary of Results: world, 2024' },
      { where: 'NG', expected: 54.46, tolerance: 0.6, from: 'UN WPP 2024, estimate for 2023' },
      { where: 'MC', expected: 86.37, tolerance: 0.6, from: 'UN WPP 2024, estimate for 2023' },
      { where: 'US', expected: 79.3, tolerance: 0.6, from: 'UN WPP 2024, estimate for 2023' },
      { where: 'JP', expected: 84.71, tolerance: 0.6, from: 'UN WPP 2024, estimate for 2023' },
      { where: 'AU', expected: 83.92, tolerance: 0.6, from: 'UN WPP 2024, estimate for 2023' },
      { series: 'women', where: 'world', expected: 76.0, tolerance: 0.4, from: 'UN WPP 2024: world, females, 2024' },
      { series: 'men', where: 'world', expected: 70.7, tolerance: 0.4, from: 'UN WPP 2024: world, males, 2024' },
    ],
  };
};

export default build;
