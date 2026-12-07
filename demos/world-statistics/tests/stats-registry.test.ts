/**
 * The registry and its data, as shipped: every statistic complete, sourced and licensed,
 * every data file plausible, and nothing in `public/data/stats/` that the registry does
 * not know. These are the checks a new statistic has to pass.
 */
import assert from 'node:assert/strict';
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
const fileOf = (stat: ValueStatistic) => read<StatDataFile>(join(statsDir, `${stat.id}.json`));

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

test('every value statistic has a data file that passes the rules, and every data file a statistic', () => {
  for (const stat of valueStats) {
    assert.ok(existsSync(join(statsDir, `${stat.id}.json`)), `public/data/stats/${stat.id}.json is missing: npm run build-stat -- ${stat.id}`);
    assert.deepEqual(dataProblems(stat, fileOf(stat), countries), []);
  }
  const files = readdirSync(statsDir).sort();
  assert.deepEqual(files, valueStats.map((stat) => `${stat.id}.json`).sort(), 'files in public/data/stats/ and value statistics in the registry');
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

test('every value statistic uses its colour classes and states its coverage', () => {
  for (const stat of valueStats) {
    const view = buildValueView(stat, fileOf(stat), countries);
    const counts = classCounts(view.ranked.map((entry) => entry.value), view.breaks);
    // A scale that leaves classes empty wastes colours: look at it again.
    assert.ok(counts.filter((count) => count > 0).length >= 5, `${stat.id}: classes ${counts.join('/')}`);
    assert.ok(view.coverage.memberShare >= MIN_MEMBER_COVERAGE || !!stat.lowCoverageNote, stat.id);
    assert.ok(callout(view, null).lead.length > 20, stat.id);
  }
});

test('the list of UN member states has 193 countries the country table knows', () => {
  assert.equal(UN_MEMBERS.length, 193);
  assert.equal(new Set(UN_MEMBERS).size, 193);
  for (const code of UN_MEMBERS) assert.ok(countries[code], code);
});

test('life expectancy: the UN figures for 2025, with the world aggregate', () => {
  const stat = valueStats.find((entry) => entry.id === 'life-expectancy')!;
  const file = fileOf(stat);
  const coverage = coverageOf(Object.keys(file.values));
  assert.equal(coverage.total, 236);
  assert.equal(coverage.members, 193);
  // Spot checks against the UN's published 2025 medium-variant figures.
  assert.equal(file.aggregates?.world, 73.52);
  assert.equal(file.values.NG, 54.78);
  assert.equal(file.values.MC, 86.61);
  assert.equal(file.values.JP, 85);
  assert.equal(file.values.US, 79.61);
  assert.equal(file.values.XK !== undefined, true, 'Kosovo, matched without an ISO number');
  assert.equal(file.values.VA, undefined, 'the UN publishes no figure for the Holy See');
  const view = buildValueView(stat, file, countries);
  assert.equal(view.ranked[0]!.code, 'MC');
  assert.equal(view.ranked[view.ranked.length - 1]!.code, 'NG');
  assert.match(stat.period, /projection/);
  assert.equal(file.builtFrom.every((part) => part.repo === 'PPgp/wpp2024'), true);
});

test('the language map preview is what the committed scores give', () => {
  const scores = read<ScoresData>(join(dataDir, 'language-similarity', 'scores.json'));
  const expected = languagePreviewText(languagePreview(countries as unknown as CountriesData, scores));
  assert.equal(readFileSync(join(dataDir, 'language-similarity', 'preview.json'), 'utf8'), expected, 'run npm run build-preview');
});
