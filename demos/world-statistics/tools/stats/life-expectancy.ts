/**
 * Life expectancy at birth, both sexes combined, 2025: UN World Population Prospects 2024,
 * medium-variant projection.
 *
 * The UN publishes WPP as spreadsheets on population.un.org and as the R package
 * `wpp2024`, kept on GitHub by the UN's own collaborators (Hana Ševčíková, University of
 * Washington; DESCRIPTION names the UN Population Division as author). The package is the
 * source here because a commit of it can be pinned.
 *
 * Tables used, both from `data/` of the package:
 *   e0proj1dt.rda    projections 2024–2100, one row per location and year; column `e0B`
 *                    is life expectancy at birth for both sexes combined, the median of
 *                    the UN's probabilistic projection, which is what the UN calls the
 *                    medium variant. (`e0M` and `e0F` are the figures for men and women;
 *                    they are not used, and `e0B` is not their average.)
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

const build: StatBuilder = async ({ fetch, isoForM49 }) => {
  const table = readRTable(await fetch(PROJECTIONS), 'e0proj1dt');
  const location = numbers(table, 'country_code');
  const year = numbers(table, 'year');
  const both = numbers(table, 'e0B');
  const byLocation = new Map<number, number>();
  for (let row = 0; row < table.rows; row++) {
    if (year[row] !== YEAR) continue;
    const code = location[row];
    const value = both[row];
    if (code === null || code === undefined || value === null || value === undefined) continue;
    if (byLocation.has(code)) throw new Error(`location ${code} has two rows for ${YEAR}`);
    byLocation.set(code, value);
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

  const round = (value: number) => Math.round(value * 100) / 100;
  const values: Record<string, number> = {};
  const notes: string[] = [];
  let areas = 0;
  for (const line of lines.slice(1)) {
    const cells = line.split('\t');
    if (cells[typeAt] !== COUNTRY_OR_AREA) continue;
    areas++;
    const code = Number(cells[codeAt]);
    const name = cells[nameAt]!;
    const value = byLocation.get(code);
    if (value === undefined) {
      notes.push(`the UN lists ${name} (${code}) but publishes no life expectancy for it`);
      continue;
    }
    const iso = isoForM49(code);
    if (!iso) throw new Error(`no country code for UN location ${code} (${name})`);
    if (iso in values) throw new Error(`${iso} is given twice (${name})`);
    values[iso] = round(value);
  }
  notes.push(`${areas} countries and areas in the UN's list, ${Object.keys(values).length} with a figure`);

  const world = byLocation.get(WORLD);
  if (world === undefined) throw new Error('no world figure');

  return {
    values,
    aggregates: { world: round(world) },
    notes,
    // The infographic this statistic was asked for ("Life expectancy around the world in
    // 2025", crediting UN World Population Prospects 2024). Its figures are 0.1 to 0.2
    // years below the 2025 projection and agree with the UN's figures for 2024 instead
    // (Nigeria 54.63, Monaco 86.50, United States 79.46, Japan 84.85, Australia 84.07),
    // so the tolerance is a quarter of a year: enough to catch a wrong column or unit,
    // which would be off by years.
    references: [
      { where: 'NG', expected: 54.6, tolerance: 0.25, from: 'infographic, lowest' },
      { where: 'MC', expected: 86.5, tolerance: 0.25, from: 'infographic, highest' },
      { where: 'world', expected: 73.4, tolerance: 0.25, from: 'infographic, global average' },
      { where: 'US', expected: 79.5, tolerance: 0.25, from: 'infographic' },
      { where: 'JP', expected: 84.8, tolerance: 0.25, from: 'infographic' },
      { where: 'AU', expected: 84.1, tolerance: 0.25, from: 'infographic' },
    ],
  };
};

export default build;
