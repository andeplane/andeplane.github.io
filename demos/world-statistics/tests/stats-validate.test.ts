/** The validation rules catch what they are there to catch. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AtlasCountries } from '../src/stats/countries.ts';
import type { StatDataFile, Statistic, ValueStatistic } from '../src/stats/types.ts';
import { dataProblems, registryProblems } from '../src/stats/validate.ts';
import { countries as allCountries } from './ui-fixtures.ts';
import { FIXTURE_SOURCE, fixtureData, fixtureStatistics, sampleStatistic } from './stats-fixtures.ts';

const countries = allCountries as unknown as AtlasCountries;
const TODAY = '2026-12-07';
const problemsOf = (overrides: Partial<ValueStatistic>) => registryProblems([sampleStatistic(overrides)], TODAY);
const has = (problems: string[], pattern: RegExp) => assert.ok(problems.some((p) => pattern.test(p)), `${pattern} not in ${JSON.stringify(problems)}`);

test('a complete entry and the fixtures pass', () => {
  assert.deepEqual(problemsOf({}), []);
  assert.deepEqual(registryProblems(fixtureStatistics(40), TODAY), []);
});

test('missing or empty source and licence fields are reported', () => {
  has(problemsOf({ sources: [] }), /at least one source/);
  for (const field of ['publisher', 'shortName', 'dataset', 'citation', 'processing'] as const) {
    has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, [field]: '  ' }] }), new RegExp(field));
  }
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, url: 'ftp://example.org' }] }), /url must be an https address/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, licence: { name: '', url: FIXTURE_SOURCE.licence.url } }] }), /licence name/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, licence: { name: 'CC BY 4.0', url: '' } }] }), /licence url/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, retrieved: '7 Dec 2026' }] }), /retrieved must be a date/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, retrieved: '2027-01-01' }] }), /retrieved .* is in the future/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, obtainedFrom: { name: 'somewhere', url: 'nope' } }] }), /obtainedFrom url/);
});

test('ids, dates, categories, text and caveats are checked', () => {
  has(problemsOf({ id: 'Life Expectancy' }), /lower-case words joined by hyphens/);
  has(registryProblems([sampleStatistic(), sampleStatistic()], TODAY), /used twice/);
  has(problemsOf({ added: '2026-12-08' }), /added \(2026-12-08\) is in the future/);
  has(problemsOf({ added: '2026-02-30' }), /added must be a date/);
  has(problemsOf({ category: 'sports' as never }), /unknown category "sports"/);
  has(problemsOf({ category: '' as never }), /category is missing/);
  for (const field of ['title', 'question', 'hook', 'period', 'coverage'] as const) has(problemsOf({ [field]: '' }), new RegExp(`${field} is missing`));
  has(problemsOf({ caveats: [] }), /at least one caveat/);
  has(problemsOf({ tags: ['Health'] }), /lower-case/);
  has(registryProblems([{ ...sampleStatistic(), kind: 'pie' } as unknown as Statistic], TODAY), /unknown kind/);
});

test('format, sentence, direction and scale are checked', () => {
  has(problemsOf({ format: { decimals: 1.5, unit: null, legendUnit: 'x' } }), /decimals/);
  has(problemsOf({ format: { decimals: 1, unit: { one: 'year', other: '' }, legendUnit: 'years' } }), /format\.unit/);
  has(problemsOf({ format: { decimals: 1, unit: null, legendUnit: '' } }), /legendUnit/);
  has(problemsOf({ inSentence: 'no placeholder here' }), /\{value\}/);
  has(problemsOf({ direction: 'good' as never }), /direction/);
  has(problemsOf({ scale: { kind: 'sequential', type: 'linear', domain: [10, 10] } }), /low < high/);
  has(problemsOf({ scale: { kind: 'sequential', type: 'log', domain: [0, 10] } }), /log scale/);
  has(problemsOf({ scale: { kind: 'sequential', type: 'sqrt', domain: [-1, 10] } }), /sqrt scale/);
  has(problemsOf({ scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [10, 20, 30] } }), /must have 5 numbers/);
  has(problemsOf({ scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [10, 20, 20, 40, 50] } }), /must rise/);
  has(problemsOf({ scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [10, 20, 30, 40, 100] } }), /outside the domain/);
  has(problemsOf({ scale: { kind: 'diverging' } as never }), /scale must be sequential/);
  has(problemsOf({ extremes: { highest: 'Most', lowest: '' } }), /extremes/);
});

test('data: unknown codes, non-finite values, values outside the domain and a wrong id are reported', () => {
  const stat = sampleStatistic();
  const good = fixtureData(stat, countries);
  assert.deepEqual(dataProblems(stat, good, countries), []);
  const withValues = (values: Record<string, unknown>): StatDataFile => ({ ...good, values: { ...good.values, ...values } as Record<string, number> });
  has(dataProblems(stat, withValues({ ZZ: 5 }), countries), /unknown country code "ZZ"/);
  has(dataProblems(stat, withValues({ NO: Number.NaN }), countries), /NO is not a finite number/);
  has(dataProblems(stat, withValues({ NO: Infinity }), countries), /NO is not a finite number/);
  has(dataProblems(stat, withValues({ NO: '12' }), countries), /NO is not a finite number/);
  has(dataProblems(stat, withValues({ NO: 100.1 }), countries), /NO = 100\.1 is outside the declared domain 0…100/);
  has(dataProblems(stat, withValues({ NO: -1 }), countries), /outside the declared domain/);
  has(dataProblems(stat, { ...good, id: 'other' }, countries), /the file says id "other"/);
  has(dataProblems(stat, { ...good, values: {} }, countries), /no values/);
  has(dataProblems(stat, { ...good, aggregates: { world: 400 } }, countries), /world aggregate 400 is outside/);
  has(dataProblems(stat, { ...good, builtFrom: [] }, countries), /builtFrom/);
  has(dataProblems(stat, { ...good, builtFrom: [{ repo: 'a/b', commit: 'main', path: 'x', sha256: '0'.repeat(64) }] }, countries), /full commit hash/);
});

test('data: thin coverage needs an explicit note', () => {
  const stat = sampleStatistic();
  const few: StatDataFile = { ...fixtureData(stat, countries), values: { NO: 1, SE: 20, DK: 40, FI: 60, IS: 80, DE: 90 } };
  has(dataProblems(stat, few, countries), /covers 6 of 193 UN member states, below 90%; say why in lowCoverageNote/);
  assert.deepEqual(dataProblems({ ...stat, lowCoverageNote: 'Only the Nordic countries and Germany report this.' }, few, countries), []);
  has(registryProblems([{ ...stat, lowCoverageNote: ' ' }], TODAY), /lowCoverageNote is empty/);
});

test('data: a quantile scale whose boundaries collapse is reported', () => {
  const stat = sampleStatistic({ scale: { kind: 'sequential', type: 'quantile', domain: [0, 100] }, lowCoverageNote: 'A test.' });
  const flat: StatDataFile = { ...fixtureData(stat, countries), values: { NO: 5, SE: 5, DK: 5, FI: 5, IS: 5, DE: 5, FR: 9 } };
  has(dataProblems(stat, flat, countries), /class boundaries .* do not rise/);
});
