/** The validation rules catch what they are there to catch. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AtlasCountries } from '../src/stats/countries.ts';
import type { StatDataFile, Statistic, ValueStatistic } from '../src/stats/types.ts';
import { dataProblems, isForbiddenSource, namesForbiddenSource, registryProblems } from '../src/stats/validate.ts';
import { countries as allCountries } from './ui-fixtures.ts';
import { allSelections, seriesOf } from '../src/stats/series.ts';
import { FIXTURE_SOURCE, filteredStatistic, fixtureData, fixtureStatistics, sampleStatistic } from './stats-fixtures.ts';

const countries = allCountries as unknown as AtlasCountries;
const TODAY = '2026-12-07';
const problemsOf = (overrides: Partial<ValueStatistic>) => registryProblems([sampleStatistic(overrides)], TODAY);
const has = (problems: string[], pattern: RegExp) => assert.ok(problems.some((p) => pattern.test(p)), `${pattern} not in ${JSON.stringify(problems)}`);

test('a complete entry and the fixtures pass', () => {
  assert.deepEqual(problemsOf({}), []);
  assert.deepEqual(registryProblems(fixtureStatistics(40), TODAY), []);
});

test('missing or empty source and licence fields are reported', () => {
  has(problemsOf({ sources: [] }), /at least one primary source/);
  for (const field of ['publisher', 'shortName', 'dataset', 'citation', 'processing'] as const) {
    has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, [field]: '  ' }] }), new RegExp(field));
  }
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, url: 'ftp://example.org' }] }), /url must be an https address/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, licence: { name: '', url: FIXTURE_SOURCE.licence.url } }] }), /licence name/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, licence: { name: 'CC BY 4.0', url: '' } }] }), /licence url/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, retrieved: '7 Dec 2026' }] }), /retrieved must be a date/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, retrieved: '2027-01-01' }] }), /retrieved .* is in the future/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, retrievedVia: { name: 'somewhere', url: 'nope', what: 'A copy.' } }] }), /retrievedVia url/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, retrievedVia: { name: 'A mirror', url: 'https://example.org/m', what: '' } }] }), /retrievedVia what/);
  assert.deepEqual(problemsOf({ sources: [{ ...FIXTURE_SOURCE, retrievedVia: { name: 'A mirror', url: 'https://example.org/m', what: 'An unchanged copy.' } }] }), []);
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
  has(dataProblems({ ...stat, leftOut: { NO: 'A reason.' } }, good, countries), /NO is in leftOut but has a value/);
  has(dataProblems({ ...stat, leftOut: { ZZ: 'A reason.' } }, good, countries), /leftOut has an unknown country code "ZZ"/);
  has(dataProblems(stat, { ...good, id: 'other' }, countries), /the file says id "other"/);
  has(dataProblems(stat, { ...good, values: {} }, countries), /no values/);
  has(dataProblems(stat, { ...good, aggregates: { world: 400 } }, countries), /world aggregate 400 is outside/);
  has(dataProblems(stat, { ...good, builtFrom: [] }, countries), /builtFrom/);
  has(dataProblems(stat, { ...good, builtFrom: [{ repo: 'a/b', commit: 'main', path: 'x', sha256: '0'.repeat(64) }] }, countries), /full commit hash/);
  has(dataProblems(stat, { ...good, builtFrom: [{ repo: 'a/b', commit: '0'.repeat(40), path: 'x', sha256: 'nope' }] }, countries), /sha256/);
});

test('data: a staged origin lies in the statistic\'s own folder under sources/', () => {
  const stat = sampleStatistic();
  const good = fixtureData(stat, countries);
  const staged = (file: string) => ({ ...good, builtFrom: [{ file, sha256: 'f'.repeat(64) }] });
  assert.deepEqual(dataProblems(stat, staged(`sources/${stat.id}/data/x.csv`), countries), []);
  has(dataProblems(stat, staged('sources/other/data/x.csv'), countries), new RegExp(`must be under sources/${stat.id}/`));
  has(dataProblems(stat, staged(`sources/${stat.id}/../other/x.csv`), countries), /must be under/);
  has(dataProblems(stat, { ...good, builtFrom: [{ file: `sources/${stat.id}/x.csv`, sha256: '' }] }, countries), /sha256/);
});

test('data: years, when given, cover every value with a real year and differ', () => {
  const stat = sampleStatistic();
  const good = fixtureData(stat, countries);
  const codes = Object.keys(good.values);
  const years = Object.fromEntries(codes.map((code, i) => [code, i === 0 ? 2023 : 2024]));
  assert.deepEqual(dataProblems(stat, { ...good, years }, countries), []);
  has(dataProblems(stat, { ...good, years: { ...years, [codes[0]!]: 24 } }, countries), new RegExp(`${codes[0]} has no year, or not a year \\(24\\)`));
  const { [codes[1]!]: _gone, ...short } = years;
  has(dataProblems(stat, { ...good, years: short }, countries), new RegExp(`${codes[1]} has no year`));
  has(dataProblems(stat, { ...good, years: { ...years, ZZ: 2024 } }, countries), /a year for ZZ, which has no value/);
  has(dataProblems(stat, { ...good, years: Object.fromEntries(codes.map((code) => [code, 2024])) }, countries), /all the same; leave them out/);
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

test('filters: names, options and defaults are checked, and every series is validated', () => {
  assert.deepEqual(registryProblems([filteredStatistic()], TODAY), []);
  const sex = { id: 'sex', label: 'Sex', options: [{ id: 'both', label: 'Both sexes' }, { id: 'women', label: 'Women' }], default: 'both' };
  assert.deepEqual(problemsOf({ dimensions: [sex] }), []);
  has(problemsOf({ dimensions: [{ ...sex, id: 'country' }] }), /"country" is a name the address already uses/);
  has(problemsOf({ dimensions: [{ ...sex, id: 'stat' }] }), /already uses/);
  has(problemsOf({ dimensions: [{ ...sex, id: 'Sex' }] }), /lower-case words/);
  has(problemsOf({ dimensions: [sex, sex] }), /the id is used twice/);
  has(problemsOf({ dimensions: [{ ...sex, label: '' }] }), /label is missing/);
  has(problemsOf({ dimensions: [{ ...sex, options: [sex.options[0]!] }] }), /at least two options/);
  has(problemsOf({ dimensions: [{ ...sex, options: [sex.options[0]!, sex.options[0]!] }] }), /listed twice/);
  has(problemsOf({ dimensions: [{ ...sex, options: [sex.options[0]!, { id: 'Women', label: 'Women' }] }] }), /option id "Women"/);
  has(problemsOf({ dimensions: [{ ...sex, options: [sex.options[0]!, { id: 'women', label: ' ' }] }] }), /has no label/);
  has(problemsOf({ dimensions: [{ ...sex, default: 'men' }] }), /the default "men" is not one of its options/);
  has(problemsOf({ dimensions: [sex], series: { men: { measure: 'x' } } }), /series "men" matches no combination/);
  has(problemsOf({ series: { women: {} } }), /series "women" matches no combination/);
  // What a series overrides is checked like the statistic itself.
  has(problemsOf({ dimensions: [sex], series: { women: { inSentence: 'no placeholder' } } }), /series "women": inSentence must contain \{value\}/);
  has(problemsOf({ dimensions: [sex], series: { women: { scale: { kind: 'sequential', type: 'log', domain: [0, 5] } } } }), /series "women": a log scale/);
  has(problemsOf({ dimensions: [sex], series: { women: { sources: [{ ...FIXTURE_SOURCE, licence: { name: '', url: 'https://example.org' } }] } } }), /series "women", source 1: licence name/);
  has(problemsOf({ dimensions: [sex], series: { women: { caveats: [''] } } }), /series "women": a caveat is empty/);
});

test('data of a series: checked against that series, and labelled with its key', () => {
  const stat = filteredStatistic();
  for (const selection of allSelections(stat)) {
    const series = seriesOf(stat, selection);
    assert.deepEqual(dataProblems(series, fixtureData(stat, countries, series.key), countries), [], series.key);
  }
  const coal = seriesOf(stat, { fuel: 'coal', measure: 'per-person' });
  has(dataProblems(coal, fixtureData(stat, countries, 'coal.total'), countries), /the file says series "coal\.total"/);
  has(dataProblems(coal, fixtureData(stat, countries), countries), /the file says series ""/);
  has(dataProblems(sampleStatistic(), fixtureData(sampleStatistic(), countries, 'women'), countries), /the file says series "women"/);
  // The domain that counts is the series' own.
  const narrow = seriesOf(filteredStatistic({ series: { 'coal.per-person': { scale: { kind: 'sequential', type: 'linear', domain: [0, 1] } } } }), { fuel: 'coal', measure: 'per-person' });
  has(dataProblems(narrow, fixtureData(stat, countries, 'coal.per-person'), countries), /outside the declared domain 0…1/);
});

test('Wikipedia and its sister projects are never a source, a route to one, or a licence page', () => {
  for (const address of ['https://en.wikipedia.org/wiki/List_of_countries_by_life_expectancy', 'https://commons.wikimedia.org/x', 'https://www.wikidata.org/wiki/Q30', 'https://WIKIPEDIA.org/']) {
    assert.equal(isForbiddenSource(address), true, address);
    has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, url: address }] }), /is Wikipedia or a sister project/);
    has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, licence: { name: 'CC BY-SA 4.0', url: address } }] }), /is Wikipedia or a sister project/);
    has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, retrievedVia: { name: 'A copy', url: address, what: 'A copy.' } }] }), /is Wikipedia or a sister project/);
  }
  for (const address of ['https://population.un.org/wpp/', 'https://github.com/owid/co2-data', 'https://example.org/wikipedia', 'not an address']) {
    assert.equal(isForbiddenSource(address), false, address);
  }
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, publisher: 'Wikipedia contributors' }] }), /names Wikipedia/);
  has(problemsOf({ sources: [{ ...FIXTURE_SOURCE, citation: 'List of countries, Wikidata, 2026' }] }), /names Wikipedia/);
  has(problemsOf({ dimensions: [{ id: 'sex', label: 'Sex', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], default: 'a' }], series: { b: { sources: [{ ...FIXTURE_SOURCE, url: 'https://de.wikipedia.org/wiki/X' }] } } }), /series "b", source 1: .* is Wikipedia/);
  assert.equal(namesForbiddenSource('UN World Population Prospects 2024, Summary of Results'), false);
  assert.equal(namesForbiddenSource('Wikipedia, List of countries by life expectancy'), true);
});
