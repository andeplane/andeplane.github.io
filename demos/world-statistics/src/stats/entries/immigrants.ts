import type { SeriesOverride, StatSource, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/immigrants.ts` from the staged folder `sources/immigrants/` (see its
 * SOURCE.md and CHECKS.md).
 *
 * The UN Population Division's international migrant stock for 2024, read from the World
 * Bank's copy in the World Development Indicators. One filter, the measure: the share of
 * the population (default) or the number of people. The two have different units and
 * spreads, so each has its own format and scale.
 *
 * The number is written in full ("1,012,404 people") rather than in thousands or millions:
 * it runs from 246 people in Tuvalu to 52 million in the United States, and most countries
 * would read as a fraction of a million. The boundaries roughly triple, as on a log scale.
 */

const SOURCE: StatSource = {
  publisher: 'United Nations, Department of Economic and Social Affairs, Population Division',
  shortName: 'UN International Migrant Stock 2024',
  dataset:
    'International Migrant Stock 2024, as republished in the World Bank’s World Development Indicators, series SM.POP.TOTL.ZS (percent of the population) and SM.POP.TOTL (number of people)',
  url: 'https://www.un.org/development/desa/pd/content/international-migrant-stock',
  licence: {
    name: 'CC BY 4.0, as the World Bank labels its copy of the series',
    url: 'https://creativecommons.org/licenses/by/4.0/',
  },
  retrievedVia: {
    name: 'World Bank, World Development Indicators, from the copy kept by open-numbers (ddf--world_bank--world_development_indicators on GitHub, the World Bank’s bulk file of October 2026, at commit 4252d91)',
    url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
    what:
      'The World Bank republishes the UN’s figure for each country and adds world figures it computes itself. The open-numbers script converts the World Bank’s bulk file mechanically into one table per series. The values are otherwise unchanged and no gaps are filled.',
  },
  retrieved: '2026-12-23',
  citation:
    'United Nations, Department of Economic and Social Affairs, Population Division (2024). International Migrant Stock 2024. Via World Bank, World Development Indicators (SM.POP.TOTL.ZS, SM.POP.TOTL), CC BY 4.0.',
  processing:
    'Nothing is recalculated. Every figure is for the middle of 2024, the latest year in the source, and is shown as published: the shares with one decimal, the numbers in full. Regions and income groups, the Channel Islands (which have no country code) and countries that no longer exist are left out. So is St. Martin (the French part), where the World Bank has a share of zero in every year since 1990 but no number of people: a gap, not a measurement.',
};

const MISSING =
  'Taiwan, Kosovo and Mayotte have no figure, nor do territories the World Bank does not list, such as Guadeloupe and Réunion. St. Martin (the French part) is left out because its zero is a gap in the source.';

const SHARE: SeriesOverride = {
  question: 'How many people were born in another country?',
  measure:
    'People who live in a country other than the one they were born in, refugees included, as a share of the population in mid-2024, in percent',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of the population' },
  inSentence: '{value} of people were born in another country',
  extremes: { highest: 'Highest share', lowest: 'Lowest share' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [1, 3, 7, 15, 30] },
  coverage: `All UN member states and 21 other countries and areas. ${MISSING} The world figure, 3.7%, is the World Bank’s calculation from the UN’s data; the UN’s own is also 3.7%.`,
  caveats: [
    'The highest shares are in Gulf states and in small places such as Monaco, Sint Maarten and Liechtenstein. In the Gulf most workers come from abroad: in 2020 they were 76% of the workforce in Saudi Arabia and 95% in Qatar, according to the International Labour Organization.',
    'A share of 0.0% is a rounded figure, not zero: for Cuba the UN counts 2,144 people. A low share can still be many people: India’s 0.3% is 4.8 million, more than the 3.3 million in Kuwait, where the share is 67.3%.',
  ],
};

const TOTAL: SeriesOverride = {
  question: 'How many immigrants live in each country?',
  measure: 'Number of people who live in a country other than the one they were born in, refugees included, in mid-2024',
  format: { decimals: 0, unit: { one: 'person', other: 'people' }, legendUnit: 'number of people' },
  inSentence: '{value} were born in another country',
  extremes: { highest: 'Most immigrants', lowest: 'Fewest immigrants' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100000000], breaks: [30000, 100000, 300000, 1000000, 3000000] },
  coverage: `All UN member states and 21 other countries and areas. ${MISSING} The world’s total is not shown on the map: the UN puts it at 304 million people in 2024, and the World Bank’s sum for the countries and areas it covers is 303.4 million.`,
  caveats: [
    'The numbers are estimates, written in full only so that large and small countries can be read alike. The last digits mean little.',
    'Large countries have large numbers. The United States has the most, 52.4 million, but 54 countries and areas have a higher share.',
  ],
};

export const immigrants: ValueStatistic = {
  id: 'immigrants',
  kind: 'value',
  title: 'Immigrants',
  question: SHARE.question!,
  hook: 'People living in a country other than the one they were born in, as a share or a number.',
  category: 'people',
  tags: ['immigrants', 'immigration', 'migrants', 'migration', 'foreign-born', 'born abroad', 'refugees', 'migrant stock', 'population', 'united nations'],
  measure: SHARE.measure!,
  period: 'Mid-2024, UN estimate',
  added: '2026-12-23',
  format: SHARE.format!,
  inSentence: SHARE.inSentence!,
  // Neither a high nor a low figure is good or bad in itself.
  direction: 'neutral',
  extremes: SHARE.extremes!,
  scale: SHARE.scale!,
  sources: [SOURCE],
  leftOut: {
    MF: 'St. Martin (the French part) is left out of this map. The source gives a share of zero in every year since 1990 and no number of people: a gap, not a measurement.',
  },
  dimensions: [
    {
      id: 'measure',
      label: 'Measure',
      options: [
        { id: 'share', label: 'Share' },
        { id: 'total', label: 'Total' },
      ],
      default: 'share',
    },
  ],
  series: { share: SHARE, total: TOTAL },
  coverage: SHARE.coverage!,
  caveats: [
    'This counts everyone living in a country who was born elsewhere, however long ago they came. It does not say how many people moved in 2024, why they moved or what citizenship they have. Children born in the country to immigrant parents are not counted where place of birth is recorded.',
    'Not every country records where people were born. Where it is missing the UN counts foreign citizens instead, which leaves out immigrants who have become citizens and can include people born in the country. Where there is no information at all, the UN estimates the figure. The data do not say which countries these are.',
    'Refugees are included, so a figure can change quickly: Colombia’s went from 145,504 people in 2015 to 3.1 million in 2024.',
    'Borders move too. When a country breaks up, as the Soviet Union and Yugoslavia did, people who had moved within it become born in another country without moving again.',
    'Areas such as Hong Kong, Macao, Guam and Aruba are counted on their own, so a move within the same state can count. Most of the people born outside Hong Kong were born in mainland China, Macao or Taiwan, according to its 2021 census.',
    'National statistics can differ by about a percentage point, because of dates, definitions and later revisions: Australia’s own figure for 2024 is 31.5%, against 30.4% here, and the United States’ is 14.8%, against 15.2%. Some offices use a narrower definition: Statistics Norway counts only people whose parents and grandparents were all born abroad.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
