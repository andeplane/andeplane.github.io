/**
 * Build the data file of one value statistic:
 *
 *   npm run build-stat -- life-expectancy            fetch (or reuse the cache), build, check, write
 *   npm run build-stat -- life-expectancy --force    download the sources again
 *   npm run build-stat -- life-expectancy --check    build and compare with the committed file, write nothing
 *
 * It runs `tools/stats/<id>.ts`, checks the result with the same rules as the tests
 * (`src/stats/validate.ts`) and against the tool's reference figures, prints a report to
 * read before committing, and writes `public/data/stats/<id>.json`.
 *
 * Needs network access to raw.githubusercontent.com unless `data-cache/` already has the
 * files; behind an HTTPS proxy run it as `NODE_USE_ENV_PROXY=1 npm run build-stat -- <id>`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { coverageOf, coverageSentence } from '../src/stats/countries.ts';
import { formatNumber, formatValue } from '../src/stats/format.ts';
import { rankValues } from '../src/stats/ranking.ts';
import { STATISTICS } from '../src/stats/registry.ts';
import { breaksFor, classCounts, legendFor } from '../src/stats/scale.ts';
import type { StatDataFile } from '../src/stats/types.ts';
import { dataProblems, registryProblems } from '../src/stats/validate.ts';
import type { BuildContext, StatBuilder } from './lib/builder.ts';
import { type FetchedFile, type PinnedFile, fetchPinned } from './lib/github.ts';
import { m49Lookup } from './lib/m49.ts';
import { readCountries, statFileText, statsDir, writeStatFile } from './lib/stat-file.ts';

const args = process.argv.slice(2);
const id = args.find((arg) => !arg.startsWith('--'));
const force = args.includes('--force');
const checkOnly = args.includes('--check');

function fail(message: string): never {
  console.error(`\nbuild-stat: ${message}`);
  process.exit(1);
}

if (!id) fail(`name a statistic: ${STATISTICS.filter((s) => s.kind === 'value').map((s) => s.id).join(', ')}`);
const stat = STATISTICS.find((entry) => entry.id === id);
if (!stat) fail(`"${id}" is not in src/stats/registry.ts; add its entry first`);
if (stat.kind !== 'value') fail(`"${id}" is not a value statistic; it has its own build (see the README)`);

const today = new Date().toISOString().slice(0, 10);
const entryProblems = registryProblems([stat], today);
if (entryProblems.length > 0) fail(`the registry entry has problems:\n  ${entryProblems.join('\n  ')}`);

const builderPath = join(import.meta.dirname, 'stats', `${id}.ts`);
if (!existsSync(builderPath)) fail(`tools/stats/${id}.ts does not exist`);
const { default: build } = (await import(builderPath)) as { default: StatBuilder };

const countries = readCountries();
const fetched: (PinnedFile & FetchedFile)[] = [];
const context: BuildContext = {
  countries,
  isoForM49: m49Lookup(countries),
  async fetch(file) {
    const result = await fetchPinned(file, { force });
    fetched.push({ ...file, ...result });
    console.log(`${result.fromCache ? 'cached    ' : 'downloaded'} ${file.repo}@${file.commit.slice(0, 7)} ${file.path}`);
    return result.bytes;
  },
};

const result = await build(context);
if (fetched.length === 0) fail('the tool fetched no pinned file, so the numbers have no recorded origin');

const file: StatDataFile = {
  id: stat.id,
  values: result.values,
  ...(result.aggregates ? { aggregates: result.aggregates } : {}),
  builtFrom: fetched.map(({ repo, commit, path, sha256 }) => ({ repo, commit, path, sha256 })),
};

// ---------------------------------------------------------------------------- report

const { format } = stat;
const ranked = rankValues(file.values, countries, format.decimals);
const values = ranked.map((entry) => entry.value);
const coverage = coverageOf(Object.keys(file.values));
const breaks = breaksFor(stat.scale, values, format.decimals);
const legend = legendFor(breaks, format, { min: values[values.length - 1]!, max: values[0]! });
const line = (entry: (typeof ranked)[number]) => `  ${String(entry.rank).padStart(3)}  ${entry.name.padEnd(34)} ${formatValue(format, entry.value)}`;

console.log(`\n${stat.title} — ${stat.measure}`);
console.log(`period: ${stat.period}`);
console.log(`coverage: ${coverageSentence(coverage)}`);
if (coverage.missingMembers.length > 0) {
  console.log(`  UN members without a value: ${coverage.missingMembers.map((code) => countries[code]?.name ?? code).join(', ')}`);
}
if (file.aggregates?.world !== undefined) console.log(`world (the source's own figure): ${formatValue(format, file.aggregates.world)}`);
console.log(`range: ${formatValue(format, values[values.length - 1]!)} to ${formatValue(format, values[0]!)}`);
console.log(`classes: ${legend.items.map((item, i) => `${item.longLabel}: ${classCounts(values, breaks)[i]}`).join(' | ')}`);
console.log('highest:');
for (const entry of ranked.slice(0, 5)) console.log(line(entry));
console.log('lowest:');
for (const entry of ranked.slice(-5)) console.log(line(entry));
for (const note of result.notes ?? []) console.log(`note: ${note}`);

console.log('reference figures:');
let referenceFailures = 0;
for (const reference of result.references) {
  const built = reference.where === 'world' ? file.aggregates?.world : file.values[reference.where];
  const name = reference.where === 'world' ? 'World' : (countries[reference.where]?.name ?? reference.where);
  const off = built === undefined ? Infinity : Math.abs(built - reference.expected);
  const ok = off <= reference.tolerance + 1e-9;
  if (!ok) referenceFailures++;
  console.log(
    `  ${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(16)} built ${built === undefined ? 'nothing' : formatNumber({ ...format, decimals: format.decimals + 1 }, built)}` +
      `, expected ${reference.expected} ± ${reference.tolerance} (${reference.from})`,
  );
}

const problems = dataProblems(stat, file, countries);
if (result.references.length < 3) problems.push('give at least three reference figures to compare with');
if (referenceFailures > 0) problems.push(`${referenceFailures} reference figure(s) are off: wrong column, year or unit?`);
if (problems.length > 0) fail(`not written:\n  ${problems.join('\n  ')}`);

const text = statFileText(file);
const target = join(statsDir, `${stat.id}.json`);
if (checkOnly) {
  const committed = existsSync(target) ? readFileSync(target, 'utf8') : null;
  if (committed !== text) fail(`public/data/stats/${stat.id}.json differs from what the sources give now`);
  console.log(`\npublic/data/stats/${stat.id}.json is exactly what the pinned sources give`);
} else {
  writeStatFile(file);
  console.log(`\nwrote public/data/stats/${stat.id}.json (${Object.keys(file.values).length} values, ${text.length} bytes)`);
  console.log('Read the report above, then run `npm test`.');
}
