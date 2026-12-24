/** Formatting, colour classes and legends, ranking and ties, and the sentences built from them. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type AtlasCountries, coverageOf, coverageSentence } from '../src/stats/countries.ts';
import { formatNumber, formatValue, inSentence, ordinal } from '../src/stats/format.ts';
import { buildValueView, callout, countryFacts, searchRanking, shareSentence, valueClasses, valueHighlights } from '../src/stats/insight.ts';
import { compare, comparisonPhrase, extremes, neighbours, rankPhrase, rankValues } from '../src/stats/ranking.ts';
import { breaksFor, classCounts, classIndex, legendFor } from '../src/stats/scale.ts';
import type { StatDataFile, ValueFormat } from '../src/stats/types.ts';
import { countries as allCountries } from './ui-fixtures.ts';
import { sampleStatistic } from './stats-fixtures.ts';

const countries = allCountries as unknown as AtlasCountries;
const years: ValueFormat = { decimals: 1, unit: { one: 'year', other: 'years' }, legendUnit: 'years' };
const percent: ValueFormat = { decimals: 0, suffix: '%', unit: null, legendUnit: 'percent' };
const dollars: ValueFormat = { decimals: 0, prefix: '$', unit: null, legendUnit: 'US dollars' };

test('numbers are written with their decimals, grouping, prefix, suffix and unit', () => {
  assert.equal(formatNumber(years, 75.449), '75.4');
  assert.equal(formatNumber(years, 85), '85.0');
  assert.equal(formatValue(years, 75.449), '75.4 years');
  assert.equal(formatValue(years, 1), '1.0 year');
  assert.equal(formatValue(years, 0.96), '1.0 year');
  assert.equal(formatValue(percent, 38.4), '38%');
  assert.equal(formatValue(dollars, 12400.2), '$12,400');
  assert.equal(formatNumber(years, -0.04), '0.0');
  assert.equal(inSentence('life expectancy at birth is {value}', '75.4 years'), 'life expectancy at birth is 75.4 years');
});

test('ordinals', () => {
  const cases: [number, string][] = [[1, '1st'], [2, '2nd'], [3, '3rd'], [4, '4th'], [11, '11th'], [12, '12th'], [13, '13th'], [21, '21st'], [82, '82nd'], [103, '103rd'], [111, '111th'], [236, '236th']];
  for (const [n, text] of cases) assert.equal(ordinal(n), text);
});

test('class boundaries: given breaks, and equal steps on linear, sqrt and log scales', () => {
  assert.deepEqual(breaksFor({ kind: 'sequential', type: 'linear', domain: [40, 95], breaks: [60, 65, 70, 75, 80] }, [], 1), [60, 65, 70, 75, 80]);
  assert.deepEqual(breaksFor({ kind: 'sequential', type: 'linear', domain: [0, 60] }, [], 0), [10, 20, 30, 40, 50]);
  assert.deepEqual(breaksFor({ kind: 'sequential', type: 'linear', domain: [0, 1] }, [], 2), [0.17, 0.33, 0.5, 0.67, 0.83]);
  assert.deepEqual(breaksFor({ kind: 'sequential', type: 'sqrt', domain: [0, 36] }, [], 0), [1, 4, 9, 16, 25]);
  assert.deepEqual(breaksFor({ kind: 'sequential', type: 'log', domain: [1, 1_000_000] }, [], 0), [10, 100, 1000, 10_000, 100_000]);
});

test('class boundaries: a quantile scale puts about the same number of countries in each class', () => {
  const values = Array.from({ length: 120 }, (_, i) => (i + 1) ** 2);
  const breaks = breaksFor({ kind: 'sequential', type: 'quantile', domain: [0, 20_000] }, values, 0);
  assert.equal(breaks.length, 5);
  assert.deepEqual(classCounts(values, breaks), [20, 20, 20, 20, 20, 20]);
});

test('a value on a boundary belongs to the upper class', () => {
  const breaks = [60, 65, 70, 75, 80];
  const cases: [number, number][] = [[54.8, 0], [59.99, 0], [60, 1], [64.9, 1], [65, 2], [73.5, 3], [75, 4], [79.99, 4], [80, 5], [86.6, 5]];
  for (const [value, index] of cases) assert.equal(classIndex(value, breaks), index, String(value));
  assert.deepEqual(classCounts([54.8, 60, 61, 86.6], breaks), [1, 2, 0, 0, 0, 1]);
});

test('the legend shows the real boundaries and the real ends of an evenly spread statistic', () => {
  const legend = legendFor([60, 65, 70, 75, 80], years, { min: 54.78, max: 86.61 });
  assert.deepEqual(legend.items.map((item) => item.tick), ['', '60', '65', '70', '75', '80']);
  assert.deepEqual(legend.ends, { low: '54.8', high: '86.6' });
  assert.deepEqual(legend.items.map((item) => item.longLabel), [
    'under 60 years', '60 to 65 years', '65 to 70 years', '70 to 75 years', '75 to 80 years', '80 years or more',
  ]);
  // Derived boundaries with decimals keep them. A suffix is left off the ticks (the title
  // names the unit; "25%37.5%" would run together) but kept in the ends and spoken labels.
  const shares = legendFor([12.5, 25, 37.5, 50, 62.5], { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent' }, { min: 0.4, max: 71 });
  assert.deepEqual(shares.items.map((item) => item.tick), ['', '12.5', '25', '37.5', '50', '62.5']);
  assert.deepEqual(shares.ends, { low: '0.4%', high: '71.0%' });
  assert.deepEqual(shares.items.map((item) => item.longLabel).slice(0, 2), ['under 12.5%', '12.5% to 25%']);
  assert.equal(legendFor([1, 2, 3, 4, 5], years, null).ends, null);
  // The unit agrees with the number it follows.
  const tonnes = { decimals: 1, unit: { one: 'tonne', other: 'tonnes' }, legendUnit: 'tonnes per person' };
  assert.deepEqual(legendFor([0.5, 1, 2, 4, 8], tonnes, null).items.map((item) => item.longLabel).slice(0, 3), ['under 0.5 tonnes', '0.5 to 1 tonne', '1 to 2 tonnes']);
  assert.equal(legendFor([1, 2, 3, 4, 5], tonnes, null).items[0]!.longLabel, 'under 1 tonne');
  // Boundaries finer than the values keep their own decimals, so no two ticks read the same.
  assert.deepEqual(legendFor([0.02, 0.05, 0.1, 0.2, 0.4], tonnes, null).items.map((item) => item.tick), ['', '0.02', '0.05', '0.1', '0.2', '0.4']);
  // …and no more than their own: 0.1 on a scale of two decimals is "0.1", not "0.10".
  const twoDecimals = { ...tonnes, decimals: 2 };
  assert.deepEqual(legendFor([0.1, 0.5, 1, 2, 5], twoDecimals, null).items.map((item) => item.tick), ['', '0.1', '0.5', '1', '2', '5']);
  // Once a boundary reaches a million the ticks are shortened; the spoken labels are not.
  const people = { decimals: 0, unit: { one: 'person', other: 'people' }, legendUnit: 'number of people' };
  const totals = legendFor([500, 30000, 1000000, 2500000, 10000000], people, { min: 246, max: 52375047 });
  assert.deepEqual(totals.items.map((item) => item.tick), ['', '500', '30k', '1M', '2.5M', '10M']);
  assert.equal(totals.items[3]!.longLabel, '1,000,000 to 2,500,000 people');
  assert.deepEqual(totals.ends, { low: '246', high: '52,375,047' });
});

const sample: Record<string, number> = { NO: 83.61, SE: 83.64, JP: 85.0, NG: 54.78, MX: 75.45, US: 79.61, FR: 83.58, ZZ: 99 };

test('ranking: highest first, shared places for values that read the same, unknown codes left out', () => {
  const ranked = rankValues(sample, countries, 1);
  assert.deepEqual(ranked.map((entry) => [entry.code, entry.rank, entry.tied]), [
    ['JP', 1, false],
    // 83.58, 83.61 and 83.64 all read 83.6: joint second, by name.
    ['FR', 2, true],
    ['NO', 2, true],
    ['SE', 2, true],
    ['US', 5, false],
    ['MX', 6, false],
    ['NG', 7, false],
  ]);
  // With every decimal they are apart.
  assert.deepEqual(rankValues(sample, countries, 2).map((entry) => entry.code), ['JP', 'SE', 'NO', 'FR', 'US', 'MX', 'NG']);
  assert.deepEqual(rankValues({}, countries), []);
  assert.deepEqual(rankValues({ NO: Number.NaN }, countries), []);
});

test('ranking: neighbours, extremes and the place in words', () => {
  const ranked = rankValues(sample, countries, 1);
  assert.deepEqual(neighbours(ranked, 'US').above.map((entry) => entry.code), ['SE', 'NO']);
  assert.deepEqual(neighbours(ranked, 'US').below.map((entry) => entry.code), ['MX', 'NG']);
  assert.deepEqual(neighbours(ranked, 'JP'), { above: [], below: [ranked[1], ranked[2]] });
  assert.deepEqual(neighbours(ranked, 'NG', 1).below, []);
  assert.deepEqual(neighbours(ranked, 'XX'), { above: [], below: [] });
  assert.equal(extremes(ranked)!.highest.code, 'JP');
  assert.equal(extremes(ranked)!.lowest.code, 'NG');
  assert.equal(extremes([]), null);
  assert.equal(rankPhrase('higher-better', { rank: 82, tied: false }, 236), '82nd of 236');
  assert.equal(rankPhrase('neutral', { rank: 82, tied: false }, 236), '82nd highest of 236');
  assert.equal(rankPhrase('higher-worse', { rank: 3, tied: true }, 236), 'joint 3rd highest of 236');
  assert.equal(rankPhrase('neutral', { rank: 1, tied: false }, 236), 'highest of 236');
  assert.equal(rankPhrase('neutral', { rank: 1, tied: true }, 236), 'joint highest of 236');
  assert.equal(rankPhrase('higher-better', { rank: 1, tied: false }, 236), '1st of 236');
});

test('comparisons use the numbers as shown and never judge', () => {
  assert.deepEqual(compare(years, 75.44, 73.52), { side: 'above', amount: '1.9 years' });
  // 75.45 reads 75.5 and 73.52 reads 73.5: the distance a reader sees is 2.0.
  assert.deepEqual(compare(years, 75.45, 73.52), { side: 'above', amount: '2.0 years' });
  assert.deepEqual(compare(years, 54.78, 73.52), { side: 'below', amount: '18.7 years' });
  assert.deepEqual(compare(years, 73.54, 73.52), { side: 'same', amount: '' });
  assert.deepEqual(compare(years, 74.5, 73.5), { side: 'above', amount: '1.0 year' });
  assert.equal(comparisonPhrase(compare(years, 75.44, 73.52), 'the world average'), '1.9 years above the world average');
  assert.equal(comparisonPhrase(compare(years, 73.54, 73.52), 'the world average'), 'the same as the world average');
});

test('the difference of two percentages is in percentage points', () => {
  const percent = { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent' } as const;
  assert.deepEqual(compare(percent, 74.04, 71.2), { side: 'above', amount: '2.8 percentage points' });
  assert.deepEqual(compare(percent, 70.2, 71.2), { side: 'below', amount: '1.0 percentage point' });
  assert.deepEqual(compare(percent, 71.24, 71.2), { side: 'same', amount: '' });
});

const stat = sampleStatistic({ format: years, inSentence: 'life expectancy at birth is {value}', direction: 'higher-better', scale: { kind: 'sequential', type: 'linear', domain: [40, 95], breaks: [60, 65, 70, 75, 80] }, extremes: { highest: 'Longest', lowest: 'Shortest' } });
const file: StatDataFile = { id: 'sample', values: sample, aggregates: { world: 73.52 }, builtFrom: [] };
const view = buildValueView(stat, file, countries);

test('the callout names the visitor’s country with value, rank and distance from the world', () => {
  assert.deepEqual(callout(view, 'MX'), {
    lead: 'Mexico: 75.5 years, 6th of 7.',
    more: 'That is 2.0 years above the world average of 73.5 years.',
    figure: { value: 75.45, text: '75.5 years' },
  });
  assert.equal(callout(view, 'NO').lead, 'Norway: 83.6 years, joint 2nd of 7.');
  // Unknown country: the world and the range.
  assert.deepEqual(callout(view, null), {
    lead: 'Worldwide, life expectancy at birth is 73.5 years.',
    more: 'It ranges from 54.8 years in Nigeria to 85.0 years in Japan.',
    figure: { value: 73.52, text: '73.5 years' },
  });
  // A country without a figure says so, then falls back to the world.
  assert.match(callout(view, 'VA').lead, /^This source has no figure for Vatican City\. Worldwide, /);
  // No world aggregate: the range alone.
  const noWorld = buildValueView(stat, { ...file, aggregates: {} }, countries);
  assert.equal(callout(noWorld, null).lead, 'It ranges from 54.8 years in Nigeria to 85.0 years in Japan.');
  assert.equal(callout(noWorld, 'MX').more, null);
});

test('highlights: the two ends, the visitor’s country and the world, with the statistic’s own words', () => {
  const cards = valueHighlights(view, 'MX');
  assert.deepEqual(cards.map((card) => [card.kind, card.label, card.name, card.value, card.code]), [
    ['highest', 'Longest', 'Japan', '85.0 years', 'JP'],
    ['lowest', 'Shortest', 'Nigeria', '54.8 years', 'NG'],
    ['home', 'Your country', 'Mexico', '75.5 years', 'MX'],
    ['world', 'World average', 'The world', '73.5 years', null],
  ]);
  assert.equal(cards[3]!.text, '6 of 7 countries and areas are above it');
  assert.deepEqual(cards.map((card) => card.classIndex), [5, 0, 4, 3]);
  // The visitor's country is not repeated when it is one of the ends, and is left out when unknown.
  assert.deepEqual(valueHighlights(view, 'JP').map((card) => card.kind), ['highest', 'lowest', 'world']);
  assert.deepEqual(valueHighlights(view, null).map((card) => card.kind), ['highest', 'lowest', 'world']);
  assert.deepEqual(valueHighlights(buildValueView(sampleStatistic(), { ...file, values: {} }, countries), 'NO'), []);
  assert.deepEqual(valueHighlights(buildValueView(sampleStatistic(), { ...file, aggregates: {} }, countries), null).map((card) => card.label), ['Highest', 'Lowest']);
});

test('a neutral statistic is never described with a judgement', () => {
  const neutral = buildValueView(sampleStatistic(), { ...file, values: { NO: 10, SE: 20, MX: 30 }, aggregates: { world: 18 } }, countries);
  const text = [callout(neutral, 'MX').lead, callout(neutral, 'MX').more, ...valueHighlights(neutral, 'SE').flatMap((card) => [card.label, card.text]), JSON.stringify(countryFacts(neutral, 'NO', 'MX'))].join(' ');
  assert.doesNotMatch(text, /\b(best|worst|better|worse|good|bad)\b/i);
  assert.match(callout(neutral, 'MX').lead, /Mexico: 30\.0 units, highest of 3\./);
});

test('the detail of a country: value, rank, both comparisons, neighbours, and an explained gap', () => {
  const facts = countryFacts(view, 'US', 'NO')!;
  assert.equal(facts.value, '79.6 years');
  assert.equal(facts.rank, '5th of 7');
  assert.equal(facts.classIndex, 4);
  assert.equal(facts.versusWorld, '6.1 years above the world average of 73.5 years');
  assert.equal(facts.versusHome, '4.0 years below Norway, your country');
  assert.deepEqual(facts.above.map((entry) => entry.code), ['SE', 'NO']);
  assert.deepEqual(facts.below.map((entry) => entry.code), ['MX', 'NG']);
  assert.equal(countryFacts(view, 'NO', 'NO')!.versusHome, null);
  assert.equal(countryFacts(view, 'US', null)!.versusHome, null);
  assert.equal(countryFacts(view, 'US', 'VA')!.versusHome, null, 'a home country without a figure');
  assert.equal(facts.year, null, 'figures of one year need no year');
  const mixed = buildValueView(stat, { ...file, years: Object.fromEntries(Object.keys(sample).map((code) => [code, code === 'US' ? 2022 : 2024])) }, countries);
  assert.equal(countryFacts(mixed, 'US', 'NO')!.year, 'The figure is for 2022, the latest the source has for United States.');
  assert.equal(countryFacts(mixed, 'NO', 'NO')!.year, 'The figure is for 2024.', 'the newest year on the map: the source may hold a later figure the map does not use');
  assert.equal(countryFacts(mixed, 'VA', 'NO')!.year, null);
  const gap = countryFacts(view, 'VA', 'NO')!;
  assert.equal(gap.value, null);
  assert.match(gap.missing!, /Sample data has no figure for Vatican City/);
  assert.equal(countryFacts(view, 'QQ', null), null);
  // A country the map leaves out on purpose says why, not that the source has no figure.
  const without = buildValueView({ ...stat, leftOut: { VA: 'Vatican City is left out: a sample reason.' } }, file, countries);
  assert.equal(countryFacts(without, 'VA', 'NO')!.missing, 'Vatican City is left out: a sample reason.');
  assert.match(callout(without, 'VA').lead, /^Vatican City is left out of this map\. Worldwide, /);
});

test('colour classes, the share sentence and the search of the ranking', () => {
  assert.deepEqual([...valueClasses(view)].sort(), [['FR', 5], ['JP', 5], ['MX', 4], ['NG', 0], ['NO', 5], ['SE', 5], ['US', 4]]);
  assert.equal(shareSentence(view, 'MX'), 'In Mexico, life expectancy at birth is 75.5 years (6th of 7).');
  assert.equal(shareSentence(view, null), 'Worldwide, life expectancy at birth is 73.5 years.');
  assert.deepEqual(searchRanking(view.ranked, 'nor').map((entry) => entry.code), ['NO']);
  assert.deepEqual(searchRanking(view.ranked, 'MEXICO').map((entry) => entry.code), ['MX']);
  assert.deepEqual(searchRanking(view.ranked, 'us').map((entry) => entry.code), ['US']);
  assert.equal(searchRanking(view.ranked, '  ').length, 7);
  assert.deepEqual(searchRanking(view.ranked, 'atlantis'), []);
  assert.deepEqual(searchRanking(rankValues({ CI: 1, CW: 2 }, countries), 'cote').map((entry) => entry.code), ['CI']);
});

test('coverage in words', () => {
  assert.equal(coverageSentence(coverageOf(['NO', 'SE', 'GL'])), '3 countries and areas: 2 of the 193 UN member states and 1 other.');
  const all = coverageOf([...Object.keys(countries)]);
  assert.equal(all.members, 193);
  assert.match(coverageSentence(all), /all 193 UN member states and \d+ others\.$/);
  assert.equal(coverageOf(['NO']).missingMembers.length, 192);
});
