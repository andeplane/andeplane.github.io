/**
 * Made-up statistics for the tests and for reviewing the gallery with many maps
 * (`npm run dev`, then `?fixtures=40`). They are never part of a build: nothing under
 * `src/` imports this file except behind `import.meta.env.DEV`.
 *
 * The numbers are noise shaped by latitude-free arithmetic on the country codes; they
 * mean nothing, and every title says "Sample".
 */
import { CATEGORIES } from '../src/stats/categories.ts';
import type { AtlasCountries } from '../src/stats/countries.ts';
import { allSelections, seriesFile, seriesOf } from '../src/stats/series.ts';
import type { StatDataFile, StatSource, ValueStatistic } from '../src/stats/types.ts';

export const FIXTURE_SOURCE: StatSource = {
  publisher: 'Nobody (made-up numbers)',
  shortName: 'Sample data',
  dataset: 'Made-up numbers for testing the gallery',
  url: 'https://example.org/sample',
  licence: { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  retrieved: '2026-01-01',
  citation: 'None: these numbers are made up.',
  processing: 'Generated from the country codes.',
};

const TOPICS = [
  'Median age', 'Fertility rate', 'Internet users', 'Forest area', 'Electricity from renewables', 'School years',
  'Income per person', 'City dwellers', 'Child mortality', 'Mobile subscriptions', 'Coffee per person', 'Road deaths',
  'Women in parliament', 'Population density', 'Rainfall', 'Working hours', 'Doctors per person', 'CO₂ per person',
  'Tourist arrivals', 'Literacy',
];

/** A valid value statistic with the given overrides. */
export function sampleStatistic(overrides: Partial<ValueStatistic> = {}): ValueStatistic {
  return {
    id: 'sample',
    kind: 'value',
    title: 'Sample statistic',
    question: 'How much sample is there?',
    hook: 'A made-up number per country.',
    category: 'society',
    tags: ['sample'],
    measure: 'A made-up number, in units',
    period: '2020',
    added: '2026-01-01',
    format: { decimals: 1, unit: { one: 'unit', other: 'units' }, legendUnit: 'units' },
    inSentence: 'the sample is {value}',
    direction: 'neutral',
    scale: { kind: 'sequential', type: 'linear', domain: [0, 100] },
    sources: [FIXTURE_SOURCE],
    coverage: 'Every country in the country table.',
    caveats: ['These numbers are made up.'],
    ...overrides,
  };
}

/**
 * A made-up statistic with two filters: one with seven options (a menu) and one with two
 * (a segmented control). Its series differ in unit, decimals and scale.
 */
export function filteredStatistic(overrides: Partial<ValueStatistic> = {}): ValueStatistic {
  const fuels = ['All', 'Coal', 'Oil', 'Gas', 'Hydro', 'Wind', 'Solar'];
  const perPerson = {
    measure: 'A made-up amount per person, in kilograms',
    format: { decimals: 2, unit: { one: 'kilogram', other: 'kilograms' }, legendUnit: 'kilograms per person' },
    inSentence: 'the sample per person is {value}',
    scale: { kind: 'sequential', type: 'sqrt', domain: [0, 100] },
    caveats: ['Per person figures are made up twice over.'],
  } as const;
  return sampleStatistic({
    id: 'sample-energy',
    title: 'Sample: Energy',
    question: 'Where does the sample power come from?',
    hook: 'Made-up numbers with two filters.',
    category: 'environment-energy',
    tags: ['sample', 'energy'],
    dimensions: [
      { id: 'fuel', label: 'Fuel', options: fuels.map((label) => ({ id: label.toLowerCase(), label })), default: 'all' },
      { id: 'measure', label: 'Measure', options: [{ id: 'total', label: 'Total' }, { id: 'per-person', label: 'Per person' }], default: 'total' },
    ],
    series: Object.fromEntries(fuels.map((label) => [`${label.toLowerCase()}.per-person`, perPerson])),
    ...overrides,
  });
}

/** `count` made-up statistics spread over all categories, the first one the newest; the second has filters. */
export function fixtureStatistics(count: number): ValueStatistic[] {
  return Array.from({ length: count }, (_, i) => {
    if (i === 1) return filteredStatistic({ added: new Date(Date.UTC(2026, 10, 30) - 7 * 86_400_000).toISOString().slice(0, 10) });
    const topic = TOPICS[i % TOPICS.length]!;
    const round = Math.floor(i / TOPICS.length);
    const day = new Date(Date.UTC(2026, 10, 30) - i * 7 * 86_400_000).toISOString().slice(0, 10);
    return sampleStatistic({
      id: `sample-${i + 1}`,
      title: `Sample: ${topic}${round ? ` ${round + 1}` : ''}`,
      question: `Where is ${topic.toLowerCase()} highest?`,
      hook: `Made-up numbers standing in for ${topic.toLowerCase()}.`,
      category: CATEGORIES[(i * 3) % CATEGORIES.length]!.id,
      tags: ['sample', topic.toLowerCase()],
      added: day,
      scale: { kind: 'sequential', type: i % 3 === 0 ? 'sqrt' : i % 3 === 1 ? 'linear' : 'quantile', domain: [0, 100] },
    });
  });
}

/** The made-up data files of a statistic, by file name below `public/data/stats/`: one per series. */
export function fixtureFiles(stat: ValueStatistic, countries: AtlasCountries): Map<string, StatDataFile> {
  const files = new Map<string, StatDataFile>();
  for (const selection of allSelections(stat)) {
    const series = seriesOf(stat, selection);
    files.set(seriesFile(stat, series.key), fixtureData(stat, countries, series.key));
  }
  return files;
}

/** Deterministic made-up numbers for one series of a statistic: all but a few countries get one. */
export function fixtureData(stat: ValueStatistic, countries: AtlasCountries, key = ''): StatDataFile {
  let seed = [...`${stat.id}/${key}`].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const values: Record<string, number> = {};
  for (const code of Object.keys(countries).sort()) {
    const roll = random();
    const value = random();
    if (roll < 0.04) continue;
    values[code] = Math.round(value ** 1.6 * 1000) / 10;
  }
  return {
    id: stat.id,
    ...(key ? { series: key } : {}),
    values,
    aggregates: { world: 41.5 },
    builtFrom: [{ repo: 'example/sample', commit: '0'.repeat(40), path: 'sample.csv', sha256: '0'.repeat(64) }],
  };
}
