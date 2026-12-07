/**
 * The registry and its data, as shipped: every statistic complete, sourced and licensed,
 * every data file plausible, and nothing in `public/data/stats/` that the registry does
 * not know. These are the checks a new statistic has to pass.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CATEGORIES } from '../src/stats/categories.ts';
import { type AtlasCountries, UN_MEMBERS, coverageOf } from '../src/stats/countries.ts';
import { populatedCategories } from '../src/stats/gallery.ts';
import { buildValueView, callout } from '../src/stats/insight.ts';
import { LANGUAGE_SIMILARITY_ID, RENAMED, STATISTICS, findStatistic } from '../src/stats/registry.ts';
import { classCounts } from '../src/stats/scale.ts';
import { type Series, allSelections, defaultSeries, seriesFile, seriesOf } from '../src/stats/series.ts';
import type { StatDataFile, ValueStatistic } from '../src/stats/types.ts';
import { MIN_MEMBER_COVERAGE, dataProblems, registryProblems } from '../src/stats/validate.ts';
import { languagePreview, languagePreviewText } from '../tools/lib/language-preview.ts';
import type { CountriesData, ScoresData } from '../src/core/index.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'public', 'data');
const statsDir = join(dataDir, 'stats');
const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const countries = read<AtlasCountries>(join(dataDir, 'countries.json'));
const today = new Date().toISOString().slice(0, 10);
const valueStats = STATISTICS.filter((stat): stat is ValueStatistic => stat.kind === 'value');
/** Every series of every value statistic: the checks below run on each. */
const everySeries: Series[] = valueStats.flatMap((stat) => allSelections(stat).map((selection) => seriesOf(stat, selection)));
const fileName = (series: Series) => seriesFile(series, series.key);
const fileOf = (series: Series) => read<StatDataFile>(join(statsDir, fileName(series)));
/** Every file below `public/data/stats/`, as a path relative to it. */
const filesOnDisk = (readdirSync(statsDir, { recursive: true, withFileTypes: true }) as import('node:fs').Dirent[])
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(statsDir.length + 1).split('\\').join('/'))
  .sort();

test('every statistic in the registry is complete: source, licence, category, period, caveats', () => {
  assert.deepEqual(registryProblems(STATISTICS, today), []);
  assert.ok(STATISTICS.length >= 2);
});

test('ids are unique and no renamed id is still in use', () => {
  const ids = STATISTICS.map((stat) => stat.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const [old, current] of Object.entries(RENAMED)) {
    assert.ok(!ids.includes(old), `${old} is renamed but still an id`);
    assert.ok(findStatistic(old), `${old} is renamed to ${current}, which does not exist`);
  }
  assert.equal(findStatistic(LANGUAGE_SIMILARITY_ID)?.kind, 'language-similarity');
});

test('every statistic is in one of the categories, and the categories are well formed', () => {
  const ids = CATEGORIES.map((category) => category.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const category of CATEGORIES) {
    assert.match(category.id, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(category.label.trim() && category.description.trim(), category.id);
  }
  for (const stat of STATISTICS) assert.ok(ids.includes(stat.category), `${stat.id}: ${stat.category}`);
  assert.deepEqual(
    populatedCategories(STATISTICS).map((entry) => entry.category.id),
    ids.filter((id) => STATISTICS.some((stat) => stat.category === id)),
  );
});

test('every series of every value statistic has a data file that passes the rules, and every data file a series', () => {
  assert.ok(everySeries.length >= valueStats.length);
  for (const series of everySeries) {
    const name = fileName(series);
    assert.ok(existsSync(join(statsDir, name)), `public/data/stats/${name} is missing: npm run build-stat -- ${series.id}`);
    assert.deepEqual(dataProblems(series, fileOf(series), countries), []);
  }
  assert.deepEqual(filesOnDisk, everySeries.map(fileName).sort(), 'files in public/data/stats/ and the series of the registry');
});

test('the series of a statistic come from the same pinned sources', () => {
  for (const stat of valueStats) {
    const origins = new Set(allSelections(stat).map((selection) => JSON.stringify(fileOf(seriesOf(stat, selection)).builtFrom)));
    assert.equal(origins.size, 1, `${stat.id}: its series were built at different times; run npm run build-stat -- ${stat.id}`);
  }
});

// A statistic built from a staged folder keeps it under sources/<id>/: the tables the
// numbers were read from, unchanged since (the hash), and the notes on their origin.
test('staged tables are committed, unchanged, with their notes, and no staged folder is left over', () => {
  const used = new Set<string>();
  for (const series of everySeries) {
    for (const origin of fileOf(series).builtFrom) {
      if (!('file' in origin)) continue;
      used.add(series.id);
      const path = join(root, origin.file);
      assert.ok(existsSync(path), `${origin.file} is missing`);
      assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), origin.sha256, `${origin.file} changed: npm run build-stat -- ${series.id}`);
    }
  }
  for (const id of used) {
    for (const note of ['SOURCE.md', 'CHECKS.md']) assert.ok(existsSync(join(root, 'sources', id, note)), `sources/${id}/${note} is missing`);
  }
  const folders = existsSync(join(root, 'sources')) ? readdirSync(join(root, 'sources')).sort() : [];
  assert.deepEqual(folders, [...used].sort(), 'folders in sources/ and the statistics built from them');
});

test('every entry file is in the registry, and every value statistic has a build tool', () => {
  const entries = readdirSync(join(root, 'src', 'stats', 'entries')).map((name) => name.replace(/\.ts$/, '')).sort();
  assert.deepEqual(entries, STATISTICS.map((stat) => stat.id).sort(), 'src/stats/entries/ and the registry');
  for (const stat of valueStats) {
    assert.ok(existsSync(join(root, 'tools', 'stats', `${stat.id}.ts`)), `tools/stats/${stat.id}.ts is missing`);
  }
  const tools = readdirSync(join(root, 'tools', 'stats')).map((name) => name.replace(/\.ts$/, '')).sort();
  assert.deepEqual(tools, valueStats.map((stat) => stat.id).sort(), 'tools/stats/ and the value statistics');
});

test('every series uses its colour classes and states its coverage', () => {
  for (const series of everySeries) {
    const where = `${series.id} ${series.key}`;
    const view = buildValueView(series, fileOf(series), countries);
    const counts = classCounts(view.ranked.map((entry) => entry.value), view.breaks);
    // A scale that leaves classes empty wastes colours: look at it again.
    assert.ok(counts.filter((count) => count > 0).length >= 5, `${where}: classes ${counts.join('/')}`);
    assert.ok(view.coverage.memberShare >= MIN_MEMBER_COVERAGE || !!series.lowCoverageNote, where);
    assert.ok(callout(view, null).lead.length > 20, where);
  }
});

test('the list of UN member states has 193 countries the country table knows', () => {
  assert.equal(UN_MEMBERS.length, 193);
  assert.equal(new Set(UN_MEMBERS).size, 193);
  for (const code of UN_MEMBERS) assert.ok(countries[code], code);
});

test('life expectancy: the UN figures for 2025 as published, for both sexes, women and men', () => {
  const stat = valueStats.find((entry) => entry.id === 'life-expectancy')!;
  assert.deepEqual(allSelections(stat).map((selection) => seriesOf(stat, selection).key), ['both', 'women', 'men']);
  const both = fileOf(defaultSeries(stat));
  const women = fileOf(seriesOf(stat, { sex: 'women' }));
  const men = fileOf(seriesOf(stat, { sex: 'men' }));
  const coverage = coverageOf(Object.keys(both.values));
  assert.equal(coverage.total, 236);
  assert.equal(coverage.members, 193);
  // The UN's 2025 medium-variant figures, with every decimal it publishes (columns e0B, e0F, e0M).
  assert.equal(both.aggregates?.world, 73.5179);
  assert.equal(women.aggregates?.world, 76.2099);
  assert.equal(men.aggregates?.world, 70.9131);
  assert.equal(both.values.NG, 54.784);
  assert.equal(both.values.MC, 86.6107);
  assert.equal(both.values.JP, 85.0012);
  assert.equal(both.values.US, 79.6135);
  assert.equal(women.values.JP, 88.0249);
  assert.equal(men.values.JP, 81.9892);
  assert.equal(both.values.XK !== undefined, true, 'Kosovo, matched without an ISO number');
  assert.equal(both.values.VA, undefined, 'the UN publishes no figure for the Holy See');
  // The same places in all three, and the combined figure between the two it combines.
  assert.deepEqual(Object.keys(women.values), Object.keys(both.values));
  assert.deepEqual(Object.keys(men.values), Object.keys(both.values));
  for (const [code, value] of Object.entries(both.values)) {
    const [low, high] = [Math.min(men.values[code]!, women.values[code]!), Math.max(men.values[code]!, women.values[code]!)];
    assert.ok(value >= low && value <= high, code);
  }
  const view = buildValueView(defaultSeries(stat), both, countries);
  assert.equal(view.ranked[0]!.code, 'MC');
  assert.equal(view.ranked[view.ranked.length - 1]!.code, 'NG');
  // Shown with one decimal, rounded once from the published figure: Mexico is 75.4456.
  assert.equal(callout(view, 'MX').lead, 'Mexico: 75.4 years, 121st of 236.');
  assert.match(stat.period, /projection/);
  assert.equal(both.builtFrom.every((part) => 'repo' in part && part.repo === 'PPgp/wpp2024'), true);
});

test('the language map preview is what the committed scores give', () => {
  const scores = read<ScoresData>(join(dataDir, 'language-similarity', 'scores.json'));
  const expected = languagePreviewText(languagePreview(countries as unknown as CountriesData, scores));
  assert.equal(readFileSync(join(dataDir, 'language-similarity', 'preview.json'), 'utf8'), expected, 'run npm run build-preview');
});

test('no statistic, and no build tool, leans on Wikipedia: figures are traceable to their primary source', () => {
  for (const stat of STATISTICS) {
    assert.ok(stat.sources.length >= 1, `${stat.id} has no primary source`);
    for (const source of stat.sources) {
      for (const address of [source.url, source.licence.url, source.retrievedVia?.url]) {
        assert.ok(!address || !/wiki(pedia|media|data)/i.test(address), `${stat.id}: ${address}`);
      }
    }
  }
  // The build tools name where every figure and every cross-check comes from.
  for (const name of readdirSync(join(root, 'tools', 'stats'))) {
    const text = readFileSync(join(root, 'tools', 'stats', name), 'utf8');
    assert.doesNotMatch(text, /wiki(pedia|media|data)/i, `tools/stats/${name} mentions Wikipedia`);
  }
});

// The map's shapes are Natural Earth's; each is joined to a country code by its ISO
// numeric id, a few by name. Every statistic is drawn through this join.
test('the map shapes join to country codes, including the shapes without an ISO id', async () => {
  const { NAMED_FEATURES, LEFT_OUT, featureCode, numericIndex } = await import('../src/stats/join.ts');
  const atlas = read<{ objects: { countries: { geometries: { id?: string; properties: { name: string } }[] } } }>(
    join(root, 'node_modules', 'world-atlas', 'countries-50m.json'),
  );
  const byNumeric = numericIndex(countries);
  const shapes = atlas.objects.countries.geometries.map((shape) => ({ id: shape.id, name: shape.properties.name }));
  const codes = shapes.map((shape) => featureCode(shape, byNumeric));

  // Five shapes have no ISO id. Four are matched by name; the Siachen Glacier, which
  // Natural Earth draws as nobody's, belongs to no country and stays "no data".
  const withoutId = shapes.filter((shape) => shape.id === undefined).map((shape) => shape.name).sort();
  assert.deepEqual(withoutId, ['Indian Ocean Ter.', 'Kosovo', 'N. Cyprus', 'Siachen Glacier', 'Somaliland']);
  assert.equal(featureCode({ name: 'Indian Ocean Ter.' }, byNumeric), 'IO');
  assert.equal(featureCode({ name: 'Kosovo' }, byNumeric), 'XK');
  assert.equal(featureCode({ name: 'N. Cyprus' }, byNumeric), 'CY');
  assert.equal(featureCode({ name: 'Somaliland' }, byNumeric), 'SO');
  assert.equal(featureCode({ name: 'Atlantis' }, byNumeric), null);
  assert.equal(featureCode({ id: 578, name: 'Norway' }, byNumeric), 'NO');
  assert.equal(featureCode({ id: '004', name: 'Afghanistan' }, byNumeric), 'AF');
  assert.equal(featureCode({ id: 4, name: 'Afghanistan' }, byNumeric), 'AF');
  for (const name of Object.keys(NAMED_FEATURES)) assert.ok(countries[NAMED_FEATURES[name]!], name);
  const unmatched = shapes.filter((_, i) => codes[i] === null).map((shape) => shape.name);
  assert.deepEqual(unmatched, ['Siachen Glacier'], 'shapes that belong to no country in countries.json');
  assert.ok(codes.includes(LEFT_OUT), 'Antarctica is in the atlas (and is not drawn)');

  // Life expectancy on the map: which shapes stay grey, and which figures have no shape.
  const stat = valueStats.find((entry) => entry.id === 'life-expectancy')!;
  const values = fileOf(defaultSeries(stat)).values;
  const drawn = new Set(codes.filter((code): code is string => code !== null && code !== LEFT_OUT));
  const byName = (a: string, b: string) => a.localeCompare(b, 'en');
  const grey = [...drawn].filter((code) => values[code] === undefined).map((code) => countries[code]!.name).sort(byName);
  assert.deepEqual(grey, [
    'Åland Islands', 'British Indian Ocean Territory', 'French Southern and Antarctic Lands', 'Heard Island & McDonald Islands',
    'Norfolk Island', 'Pitcairn Islands', 'South Georgia & South Sandwich Islands', 'Vatican City',
  ]);
  // Places with a figure that the atlas does not draw as shapes of their own (the French
  // overseas departments are part of France's shape): they are in the ranking only.
  const unseen = Object.keys(values).filter((code) => !drawn.has(code)).map((code) => countries[code]!.name).sort(byName);
  assert.deepEqual(unseen, [
    'Caribbean Netherlands', 'French Guiana', 'Gibraltar', 'Guadeloupe', 'Martinique', 'Mayotte', 'Réunion', 'Tokelau', 'Tuvalu',
  ]);
});
