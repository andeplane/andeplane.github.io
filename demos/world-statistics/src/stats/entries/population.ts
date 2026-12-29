import type { SeriesOverride, StatSource, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/population.ts` from the staged folder `sources/population/` (see its
 * SOURCE.md and CHECKS.md).
 *
 * UN World Population Prospects 2024, medium projection for 1 July 2025, with the January 2026
 * interim update for Togo. One filter, the measure: the number of people (default) or people
 * per square kilometre. The UN publishes the number in thousands with three decimals; it is
 * staged in people (the decimal point moved three places, which is exact).
 */

const SOURCE: StatSource = {
  publisher: 'United Nations, Department of Economic and Social Affairs, Population Division',
  shortName: 'UN World Population Prospects 2024',
  dataset:
    'World Population Prospects 2024: total population on 1 July (indicator TPopulation1July) and population density (PopDensity), medium variant, for 2025, with the January 2026 interim update for Togo',
  url: 'https://population.un.org/wpp/',
  licence: { name: 'CC BY 3.0 IGO', url: 'https://creativecommons.org/licenses/by/3.0/igo/' },
  retrievedVia: {
    name: 'DataHub, World Population Prospects data package (datasets/world-population-prospects on GitHub, archive/ at commit 1e906c9)',
    url: 'https://github.com/datasets/world-population-prospects/tree/1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514/archive',
    what:
      'It keeps byte-identical copies of the UN’s own files (WPP2024_Demographic_Indicators_Medium.csv.gz and the update WPP2024_CSV_files_update.zip), with their checksums. The UN files themselves are read, not DataHub’s derived tables.',
  },
  retrieved: '2026-12-29',
  citation:
    'United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition. With the January 2026 interim update for Togo.',
  processing:
    'Nothing is recalculated. The UN gives the number of people in thousands with three decimals; it is written here in people, which changes no digit. Density is shown with one decimal. The UN’s regions and other groups are left out; Togo’s figures are those of the interim update.',
};

const COVERAGE =
  'All 193 UN member states and 44 other countries and areas, from the Holy See to Taiwan, have a figure.';

const TOTAL: SeriesOverride = {
  question: 'How many people live in each country?',
  measure: 'Number of people living in the country on 1 July 2025, UN medium projection',
  inSentence: '{value} live there',
  coverage: `${COVERAGE} The world’s total, 8.23 billion people in mid-2025 by the UN’s estimate, is not set beside the countries.`,
  caveats: [
    'The numbers are estimates, written in full only so that large and small countries can be read alike. The last digits mean little.',
  ],
};

const DENSITY: SeriesOverride = {
  question: 'How crowded is each country?',
  measure: 'People per square kilometre of the country’s area on 1 July 2025, UN medium projection',
  format: { decimals: 1, unit: null, legendUnit: 'people per km²' },
  inSentence: 'there are {value} people per square kilometre',
  extremes: { highest: 'Most crowded', lowest: 'Least crowded' },
  scale: { kind: 'sequential', type: 'log', domain: [0.1, 100000], breaks: [10, 30, 100, 300, 1000] },
  coverage: `${COVERAGE} The world figure is the UN’s: 63 people per square kilometre.`,
  caveats: [
    'A country’s average says nothing about where in it people live: a large country with a few crowded cities and much empty land comes out low. City-states and small territories, such as Monaco, Singapore and Gibraltar, are at the top.',
  ],
};

export const population: ValueStatistic = {
  id: 'population',
  kind: 'value',
  title: 'Population',
  question: TOTAL.question!,
  hook: 'How many people live in each country, or how tightly they are packed.',
  category: 'people',
  tags: ['population', 'people', 'inhabitants', 'density', 'crowded', 'demography', 'census', 'united nations'],
  measure: TOTAL.measure!,
  period: '2025, UN medium projection',
  added: '2026-12-29',
  format: { decimals: 0, unit: { one: 'person', other: 'people' }, legendUnit: 'people' },
  inSentence: TOTAL.inSentence!,
  direction: 'neutral',
  extremes: { highest: 'Most people', lowest: 'Fewest people' },
  scale: { kind: 'sequential', type: 'log', domain: [100, 10000000000], breaks: [100000, 1000000, 10000000, 30000000, 100000000] },
  sources: [SOURCE],
  dimensions: [
    {
      id: 'measure',
      label: 'Measure',
      options: [
        { id: 'total', label: 'People' },
        { id: 'density', label: 'Per km²' },
      ],
      default: 'total',
    },
  ],
  series: { total: TOTAL, density: DENSITY },
  coverage: TOTAL.coverage!,
  caveats: [
    'The UN’s estimates end in 2023; 2025 is part of its projection, made in 2024 from censuses, registers and surveys. It is not a count.',
    'National statistics offices count differently and more recently, so their figures differ. Statistics Norway counted 5,606,944 people on 1 July 2025, against 5,623,071 here; Japan’s 2025 census about 122,973,000, against 123,103,479. The US Census Bureau estimates 341.8 million for July 2025, against 347.3 million here; its estimate of net immigration fell from 2.7 million in 2024 to 1.3 million in 2025, after the UN’s projection was made. Germany’s statistics office counted 83.5 million in mid-2025, against 84.1 million; its 2022 census, published two weeks before the UN’s figures, found 1.4 million fewer people than had been assumed. China’s National Bureau of Statistics counted 1,408 million at the end of 2024, against 1,416 million.',
    'Some countries have not counted their people for a long time. Nigeria’s last census was in 2006, so its 238 million is an estimate.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, follow Cyprus and Somalia.',
  ],
};
