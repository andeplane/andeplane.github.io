/**
 * Build the data file of one value statistic:
 *
 *   npm run build-stat -- life-expectancy            fetch (or reuse the cache), build, check, write
 *   npm run build-stat -- life-expectancy --force    download the sources again
 *   npm run build-stat -- life-expectancy --check    build and compare with the committed file, write nothing
 *
 * It runs `tools/stats/<id>.ts`, checks every series of the result with the same rules as
 * the tests (`src/stats/validate.ts`) and against the tool's reference figures, prints a
 * report to read before committing, and writes `public/data/stats/<id>.json` (or, for a
 * statistic with filters, one file per series in `public/data/stats/<id>/`).
 *
 * A tool reads its numbers either from pinned GitHub files (`fetch`) or from a staged
 * folder committed under `sources/<id>/` (`readStaged`, see `tools/lib/staged.ts`).
 * Pinned files need network access to raw.githubusercontent.com unless `data-cache/`
 * already has them; behind an HTTPS proxy run it as `NODE_USE_ENV_PROXY=1 npm run build-stat -- <id>`.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { coverageOf, coverageSentence } from '../src/stats/countries.ts';
import { formatNumber, formatValue } from '../src/stats/format.ts';
import { rankValues } from '../src/stats/ranking.ts';
import { STATISTICS } from '../src/stats/registry.ts';
import { breaksFor, classCounts, legendFor } from '../src/stats/scale.ts';
import { allSelections, defaultSeries, seriesFile, seriesOf } from '../src/stats/series.ts';
import type { DataOrigin, StatDataFile } from '../src/stats/types.ts';
import { dataProblems, namesForbiddenSource, registryProblems } from '../src/stats/validate.ts';
import type { BuildContext, StatBuilder } from './lib/builder.ts';
import { fetchPinned } from './lib/github.ts';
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
const origins: DataOrigin[] = [];
const demoDir = join(import.meta.dirname, '..');
const stagedDir = join('sources', id);
const context: BuildContext = {
  countries,
  isoForM49: m49Lookup(countries),
  async fetch(file) {
    const result = await fetchPinned(file, { force });
    origins.push({ repo: file.repo, commit: file.commit, path: file.path, sha256: result.sha256 });
    console.log(`${result.fromCache ? 'cached    ' : 'downloaded'} ${file.repo}@${file.commit.slice(0, 7)} ${file.path}`);
    return result.bytes;
  },
  readStaged(path) {
    if (path.startsWith('/') || path.split('/').includes('..')) fail(`"${path}" is not a path inside ${stagedDir}/`);
    const file = join(stagedDir, path).split('\\').join('/');
    if (!existsSync(join(demoDir, file))) fail(`${file} does not exist: copy the staged folder to ${stagedDir}/ first`);
    const bytes = readFileSync(join(demoDir, file));
    if (!origins.some((origin) => 'file' in origin && origin.file === file)) {
      origins.push({ file, sha256: createHash('sha256').update(bytes).digest('hex') });
      console.log(`read       ${file}`);
    }
    return bytes;
  },
};

const result = await build(context);
if (origins.length === 0) fail('the tool read no pinned or staged file, so the numbers have no recorded origin');
if (origins.some((origin) => 'file' in origin) && !existsSync(join(demoDir, stagedDir, 'SOURCE.md'))) {
  fail(`${stagedDir}/SOURCE.md is missing: a staged folder is committed with its notes`);
}

const builtFrom = origins;
const allSeries = allSelections(stat).map((selection) => seriesOf(stat, selection));
const expectedKeys = allSeries.map((series) => series.key).sort();
const builtKeys = Object.keys(result.series).sort();
if (expectedKeys.join('|') !== builtKeys.join('|')) {
  fail(`the tool built the series [${builtKeys.join(', ')}], but the registry entry has [${expectedKeys.join(', ')}]`);
}

// ---------------------------------------------------------------------------- report

const problems: string[] = [];
const files = new Map<string, StatDataFile>();
console.log(`\n${stat.title}`);
console.log(`coverage note: ${stat.coverage}`);
for (const series of allSeries) {
  const built = result.series[series.key]!;
  const file: StatDataFile = {
    id: stat.id,
    ...(series.key ? { series: series.key } : {}),
    values: built.values,
    ...(built.years ? { years: built.years } : {}),
    ...(built.aggregates ? { aggregates: built.aggregates } : {}),
    builtFrom,
  };
  files.set(seriesFile(stat, series.key), file);

  const { format } = series;
  const ranked = rankValues(file.values, countries, format.decimals);
  const values = ranked.map((entry) => entry.value);
  const coverage = coverageOf(Object.keys(file.values));
  const breaks = breaksFor(series.scale, values, format.decimals);
  const legend = legendFor(breaks, format, values.length > 0 ? { min: values[values.length - 1]!, max: values[0]! } : null);
  const counts = classCounts(values, breaks);
  const line = (entry: (typeof ranked)[number]) => `  ${String(entry.rank).padStart(3)}  ${entry.name.padEnd(34)} ${formatValue(format, entry.value)}`;

  console.log(`\n— ${series.key ? `series "${series.key}" (${series.labels.join(', ')})` : 'the statistic'}: ${series.measure}`);
  console.log(`period: ${series.period}`);
  console.log(`coverage: ${coverageSentence(coverage)}`);
  if (coverage.missingMembers.length > 0) {
    console.log(`  UN members without a value: ${coverage.missingMembers.map((code) => countries[code]?.name ?? code).join(', ')}`);
  }
  if (file.aggregates?.world !== undefined) console.log(`world (the source's own figure): ${formatValue(format, file.aggregates.world)}`);
  if (values.length > 0) console.log(`range: ${formatValue(format, values[values.length - 1]!)} to ${formatValue(format, values[0]!)}`);
  console.log(`classes: ${legend.items.map((item, i) => `${item.longLabel}: ${counts[i]}`).join(' | ')}`);
  console.log('highest:');
  for (const entry of ranked.slice(0, 5)) console.log(line(entry));
  console.log('lowest:');
  for (const entry of ranked.slice(-5)) console.log(line(entry));
  problems.push(...dataProblems(series, file, countries));
}
for (const note of result.notes ?? []) console.log(`note: ${note}`);

console.log('\nreference figures:');
let referenceFailures = 0;
const defaultKey = defaultSeries(stat).key;
for (const reference of result.references) {
  const key = reference.series ?? defaultKey;
  const built = result.series[key];
  const format = seriesOf(stat, allSelections(stat).find((selection) => seriesOf(stat, selection).key === key) ?? {}).format;
  const value = reference.where === 'world' ? built?.aggregates?.world : built?.values[reference.where];
  const name = reference.where === 'world' ? 'World' : (countries[reference.where]?.name ?? reference.where);
  const off = value === undefined ? Infinity : Math.abs(value - reference.expected);
  const ok = off <= reference.tolerance + 1e-9;
  if (!ok) referenceFailures++;
  console.log(
    `  ${ok ? 'ok  ' : 'FAIL'} ${(key ? `[${key}] ` : '') + name.padEnd(16)} built ${value === undefined ? 'nothing' : formatNumber({ ...format, decimals: format.decimals + 1 }, value)}` +
      `, expected ${reference.expected} ± ${reference.tolerance} (${reference.from})`,
  );
}

if (result.references.length < 3) problems.push('give at least three reference figures to compare with');
if (result.references.some((reference) => namesForbiddenSource(reference.from))) {
  problems.push('a reference figure is from Wikipedia or a sister project: check against a primary source instead');
}
if (referenceFailures > 0) problems.push(`${referenceFailures} reference figure(s) are off: wrong column, year or unit?`);
if (problems.length > 0) fail(`not written:\n  ${problems.join('\n  ')}`);

if (checkOnly) {
  for (const [name, file] of files) {
    const target = join(statsDir, name);
    const committed = existsSync(target) ? readFileSync(target, 'utf8') : null;
    if (committed !== statFileText(file)) fail(`public/data/stats/${name} differs from what the sources give now`);
  }
  console.log(`\n${files.size} file(s) under public/data/stats/ are exactly what the sources give`);
} else {
  // Files of series that no longer exist must not stay behind.
  rmSync(join(statsDir, `${stat.id}.json`), { force: true });
  rmSync(join(statsDir, stat.id), { recursive: true, force: true });
  for (const [name, file] of files) {
    writeStatFile(name, file);
    console.log(`wrote public/data/stats/${name} (${Object.keys(file.values).length} values)`);
  }
  console.log('Read the report above, then run `npm test`.');
}
