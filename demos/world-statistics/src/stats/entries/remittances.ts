import type { SeriesOverride, StatSource, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/remittances.ts` from the staged folder `sources/remittances/` (see its
 * SOURCE.md and CHECKS.md).
 *
 * Personal remittances received, from the World Bank's own estimates (based on IMF balance of
 * payments data) in the World Development Indicators. One filter, the measure: the share of
 * GDP (default) or the amount in US dollars. The amount is staged in millions of dollars (the
 * decimal point moved six places, nothing rounded), so it reads "$67,908 million" instead of a
 * twelve-digit number.
 *
 * Latest available, 2022–2024: 2024 for nearly every country.
 */

const SOURCE: StatSource = {
  publisher: 'World Bank',
  shortName: 'World Bank, personal remittances',
  dataset:
    'World Development Indicators: personal remittances received, in percent of GDP (BX.TRF.PWKR.DT.GD.ZS) and in current US dollars (BX.TRF.PWKR.CD.DT); World Bank staff estimates based on IMF balance of payments data',
  url: 'https://data.worldbank.org/indicator/BX.TRF.PWKR.DT.GD.ZS',
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  retrievedVia: {
    name: 'open-numbers, ddf--world_bank--world_development_indicators on GitHub (the World Bank’s bulk file of October 2026), at commit 4252d91',
    url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
    what:
      'open-numbers’ script downloads the World Bank’s bulk file and converts it mechanically into one table per series. The values are otherwise unchanged and no gaps are filled.',
  },
  retrieved: '2026-12-29',
  citation:
    'World Bank, World Development Indicators: Personal remittances, received (BX.TRF.PWKR.DT.GD.ZS, BX.TRF.PWKR.CD.DT). World Bank staff estimates based on IMF balance of payments data. CC BY 4.0.',
  processing:
    'Nothing is recalculated. Each country’s figure is for 2024, or for 2023 or 2022 where the World Bank has no later one (the detail says which year). The shares are shown with two decimals; the amounts in millions of US dollars at the prices of the year. Regions and income groups are left out.',
};

const MISSING =
  'The World Bank has no recent figure for 27 UN member states, among them the United Arab Emirates, Singapore, Bahrain, Iran, Cuba, North Korea, Vietnam, Myanmar, Afghanistan, Syria, Yemen, Libya and Somalia. Kosovo, Palestine, Hong Kong, Macao, Aruba, Bermuda, the Cayman Islands, Curaçao and Sint Maarten have one.';

const SHARE: SeriesOverride = {
  question: 'How much money do migrants send home?',
  measure:
    'Personal remittances received: money and goods that people living abroad send to households at home, plus the pay of people who work abroad for less than a year, in percent of gross domestic product (GDP)',
  inSentence: 'money sent home from abroad comes to {value} of GDP',
  coverage: `${MISSING} The world figure, 0.8% of the world’s GDP, is the World Bank’s.`,
};

const TOTAL: SeriesOverride = {
  question: 'How much money do migrants send home, in dollars?',
  measure:
    'Personal remittances received: money and goods that people living abroad send to households at home, plus the pay of people who work abroad for less than a year, in millions of US dollars at the prices of the year',
  // "million" is the unit word, not a suffix: the legend's end labels and the ranking then read
  // "$137,675" under "millions of US dollars", and sentences still say "$67,908 million".
  format: { decimals: 0, prefix: '$', unit: { one: 'million', other: 'million' }, legendUnit: 'millions of US dollars' },
  inSentence: 'money sent home from abroad comes to {value}',
  period: 'Latest available, 2022–2024 (2024 for 163 of 176 countries and areas)',
  extremes: { highest: 'Most received', lowest: 'Least received' },
  scale: { kind: 'sequential', type: 'log', domain: [1, 1000000], breaks: [50, 250, 1000, 5000, 20000] },
  coverage: `${MISSING} The World Bank’s sum for the countries and areas it covers, $870 billion, is not set beside the countries.`,
  caveats: [
    'Large countries receive large amounts. India receives the most, $138 billion in 2024, but it is 3.7% of India’s GDP; Tajikistan’s $6.8 billion is 47%.',
  ],
};

export const remittances: ValueStatistic = {
  id: 'remittances',
  kind: 'value',
  title: 'Remittances',
  question: SHARE.question!,
  hook: 'Money sent home by people working abroad, as a share of the economy or in dollars.',
  category: 'economy',
  tags: ['remittances', 'money sent home', 'migrants', 'migration', 'diaspora', 'transfers', 'workers abroad', 'balance of payments', 'world bank'],
  measure: SHARE.measure!,
  period: 'Latest available, 2022–2024 (2024 for 162 of 175 countries and areas)',
  added: '2026-12-29',
  // Two decimals: a dozen countries receive under 0.05% of GDP, which one decimal would show as 0.0%.
  format: { decimals: 2, suffix: '%', unit: null, legendUnit: 'percent of GDP' },
  inSentence: SHARE.inSentence!,
  // Remittances are a lifeline for families and a sign that many people had to leave.
  direction: 'neutral',
  extremes: { highest: 'Largest share', lowest: 'Smallest share' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [0.5, 2, 5, 10, 20] },
  sources: [SOURCE],
  dimensions: [
    {
      id: 'measure',
      label: 'Measure',
      options: [
        { id: 'share', label: 'Share of GDP' },
        { id: 'total', label: 'US dollars' },
      ],
      default: 'share',
    },
  ],
  series: { share: SHARE, total: TOTAL },
  coverage: SHARE.coverage!,
  lowCoverageNote:
    'Remittances are recorded in each country’s balance of payments, and the World Bank has no recent figure for 27 UN member states, so fewer than 90% have one.',
  caveats: [
    'Only recorded flows count: transfers through banks, money transfer companies and the like. Cash carried home by hand or sent through informal channels is not in the figures, so the real amounts are larger.',
    'The pay of people who work in one country and live in another counts too. That is why France, Germany, Belgium and Luxembourg receive billions: many of their residents work across the border, in Switzerland and Luxembourg above all.',
    'National figures differ, because they count only money sent by families or use fiscal years. The Bank of Mexico counted $64.7 billion of remittances in 2024, against $67.9 billion here; Nepal’s central bank put remittances at 25.3% of GDP in the year to mid-July 2024, against 26.0% here for 2024.',
    'Sudan’s recorded remittances fell from $798 million in 2023 to $23 million in 2024 in the World Bank’s data, during the war there. The source does not say why; the figure is shown as published.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, follow Cyprus and Somalia; Somalia has no figure.',
  ],
};
