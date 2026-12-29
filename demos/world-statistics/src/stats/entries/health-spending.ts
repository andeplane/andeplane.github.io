import type { SeriesOverride, StatSource, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/health-spending.ts` from the staged folder `sources/health-spending/`
 * (see its SOURCE.md and CHECKS.md).
 *
 * Current health expenditure from the World Health Organization's Global Health Expenditure
 * Database (update of December 2025), read from the World Bank's copy in the World Development
 * Indicators. One filter, the measure: per person in international dollars (default) or as a
 * share of GDP. The GHED portal states no licence of its own; the licence named is the World
 * Bank's for its copy, as for the other WHO series of the atlas (SOURCE.md, "Licence").
 */

const SOURCE: StatSource = {
  publisher: 'World Health Organization',
  shortName: 'WHO Global Health Expenditure Database',
  dataset:
    'Global Health Expenditure Database (update of 12 December 2025): current health expenditure per person in current international dollars (PPP) and in percent of GDP, as republished in the World Bank’s World Development Indicators, series SH.XPD.CHEX.PP.CD and SH.XPD.CHEX.GD.ZS',
  url: 'https://apps.who.int/nha/database',
  licence: {
    name: 'CC BY 4.0, as the World Bank labels its copy of the series',
    url: 'https://creativecommons.org/licenses/by/4.0/',
  },
  retrievedVia: {
    name: 'World Bank, World Development Indicators, from the copy kept by open-numbers (ddf--world_bank--world_development_indicators on GitHub, the World Bank’s bulk file of October 2026, at commit 4252d91)',
    url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
    what:
      'The World Bank republishes the WHO’s figure for each country and year and adds world averages it computes itself. The open-numbers script converts the World Bank’s bulk file mechanically into one table per series. The values are otherwise unchanged and no gaps are filled.',
  },
  retrieved: '2026-12-29',
  citation:
    'World Health Organization, Global Health Expenditure Database (December 2025), apps.who.int/nha/database. Via World Bank, World Development Indicators (SH.XPD.CHEX.PP.CD, SH.XPD.CHEX.GD.ZS), CC BY 4.0.',
  processing:
    'Nothing is recalculated. Every figure is for 2023, the latest year in the source, except Ukraine’s, which is for 2021. Amounts are shown in whole international dollars, shares with one decimal. Regions and income groups are left out.',
};

const MISSING =
  'Every UN member state but North Korea has a figure, and so does Palestine. Ukraine’s is for 2021, the last year the WHO has for it.';

const PER_PERSON: SeriesOverride = {
  question: 'How much is spent on health care per person?',
  measure:
    'Current spending on health care from all sources (government, insurance, households and donors) per person in 2023, in international dollars at purchasing power parity, which allow for price differences between countries',
  inSentence: '{value} per person was spent on health care in a year',
  coverage: `${MISSING} The world figure, $1,891, is the World Bank’s average.`,
};

const SHARE: SeriesOverride = {
  question: 'How much of the economy goes to health care?',
  measure:
    'Current spending on health care from all sources (government, insurance, households and donors) in 2023, in percent of gross domestic product (GDP)',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of GDP' },
  inSentence: 'health care took {value} of GDP',
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [3, 5, 7, 9, 11] },
  coverage: `${MISSING} The world figure, 10.1% of GDP, is the World Bank’s average; the WHO puts the world’s health spending at US$ 10.6 trillion in 2023, 10% of world GDP.`,
  caveats: [
    'A share of GDP depends on the size of the economy as much as on spending. Norway’s 9.4% is low because oil and gas make its GDP large: Statistics Norway puts health spending at 11.8% of the GDP of mainland Norway. The highest shares are in small economies: Tuvalu’s 27.1% and Nauru’s 18.2%.',
  ],
};

export const healthSpending: ValueStatistic = {
  id: 'health-spending',
  kind: 'value',
  title: 'Health spending',
  question: PER_PERSON.question!,
  hook: 'Spending on health care per person, or as a share of the economy.',
  category: 'health',
  tags: ['health spending', 'health expenditure', 'health care', 'healthcare costs', 'hospitals', 'medicine', 'gdp', 'who', 'sdg 3.8'],
  measure: PER_PERSON.measure!,
  period: '2023, WHO Global Health Expenditure Database',
  added: '2026-12-29',
  format: { decimals: 0, prefix: '$', unit: null, legendUnit: 'dollars per person' },
  inSentence: PER_PERSON.inSentence!,
  // More spending is not better or worse in itself: it buys care, but also reflects prices.
  direction: 'neutral',
  extremes: { highest: 'Highest spending', lowest: 'Lowest spending' },
  scale: { kind: 'sequential', type: 'log', domain: [10, 50000], breaks: [150, 500, 1500, 3000, 6000] },
  sources: [SOURCE],
  dimensions: [
    {
      id: 'measure',
      label: 'Measure',
      options: [
        { id: 'per-person', label: 'Per person' },
        { id: 'share', label: 'Share of GDP' },
      ],
      default: 'per-person',
    },
  ],
  series: { 'per-person': PER_PERSON, share: SHARE },
  coverage: PER_PERSON.coverage!,
  caveats: [
    'Current spending is what is spent on care, medicines and running the system in the year, whoever pays. Buildings, equipment and other investment are not counted.',
    'International dollars buy the same amount in every country, so the amounts are comparable, but they are not the dollars a country actually spends. The prices behind them are estimates too.',
    'National health accounts agree where they follow the same rules: the UK’s Office for National Statistics put 2023 spending at 11.0% of GDP and Statistics Sweden at 11.2%, against 11.0% and 11.2% here. The US’s own figure, 17.6% of GDP, is higher than the 16.7% here because it includes investment and research.',
    'Spending more does not by itself mean better health: prices, wages and how care is organised differ between countries. The United States spends the most per person, $13,473.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, follow Cyprus and Somalia.',
  ],
};
