import type { ScaleConfig, SeriesOverride, StatSource, ValueFormat, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/income.ts` from the staged folder `sources/income/` (see its
 * SOURCE.md and CHECKS.md).
 *
 * One filter, the measure: gross national income per person at purchasing power parity
 * (the default), GDP per person at purchasing power parity, and gross national income per
 * person in US dollars at exchange rates (the World Bank's Atlas method). The three have
 * different units and price bases, so each has its own format; they share the class
 * boundaries, so the maps can be compared by eye.
 *
 * The numbers are written without a "$": the price-adjusted ones are international
 * dollars, not US dollars, and the legend ticks stay short ("10,000", not "$10,000").
 */

const MIRROR = {
  name: 'open-numbers/ddf--world_bank--world_development_indicators on GitHub (Gapminder’s open-numbers project), at commit 4252d91',
  url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
  what:
    'An automated conversion of the World Bank’s WDI bulk file of October 2026 into one table per indicator, with lower-case codes and every number printed with ten decimals. It fills no gaps and changes no values.',
} as const;

const PROCESSING =
  'Nothing is recalculated. For each country the World Bank’s figure for 2024 is taken, or its latest figure from 2020 on where 2024 is missing; a country’s detail names the year. Regions and income groups are left out; the world figure is the World Bank’s own world aggregate for 2024. The padding zeros of the mirror’s ten decimals are dropped, and the figures are shown rounded to whole dollars.';

const CITATION = (code: string) =>
  `World Bank, World Development Indicators (series ${code}), https://data.worldbank.org, CC BY 4.0. Accessed via the WDI bulk file of October 2026.`;

const wdi = (code: string, dataset: string): StatSource => ({
  publisher: 'World Bank',
  shortName: 'World Bank, World Development Indicators',
  dataset,
  url: `https://data.worldbank.org/indicator/${code}`,
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  retrievedVia: MIRROR,
  retrieved: '2026-12-07',
  citation: CITATION(code),
  processing: PROCESSING,
});

const PPP_DOLLARS = { one: 'international dollar', other: 'international dollars' } as const;

/** One set of class boundaries for the three measures, so their maps can be compared. */
const SCALE: ScaleConfig = { kind: 'sequential', type: 'linear', domain: [0, 250000], breaks: [2000, 5000, 10000, 20000, 50000] };

const GNI_PPP_FORMAT: ValueFormat = { decimals: 0, unit: PPP_DOLLARS, legendUnit: 'international dollars (PPP), current prices' };

const GDP_PPP: SeriesOverride = {
  question: 'How much does the economy produce per person?',
  measure:
    'Gross domestic product (GDP) per person, converted at purchasing power parity (PPP), in constant 2021 international dollars; 2024, or the latest year from 2020 on',
  format: { decimals: 0, unit: PPP_DOLLARS, legendUnit: 'international dollars (PPP) at 2021 prices' },
  inSentence: 'GDP per person is {value} at 2021 prices',
  sources: [
    wdi(
      'NY.GDP.PCAP.PP.KD',
      'World Development Indicators: GDP per capita, PPP (constant 2021 international $), series NY.GDP.PCAP.PP.KD, 2024 or the latest year from 2020 on',
    ),
  ],
  caveats: [
    'GDP per person counts what is produced in a country, including profits that flow out to owners abroad. In Ireland, Luxembourg, Singapore, Macao and Bermuda multinational profits and workers who live across the border make it far higher than the income of the people who live there; gross national income corrects part of this.',
    'These figures are at constant 2021 prices, the other two measures at the prices of each year. Between 2021 and 2024 prices rose, so the same economy reads lower here than it would at 2024 prices: compare countries within this measure, not with the other two.',
  ],
};

const GNI_ATLAS: SeriesOverride = {
  question: 'What is the average income per person in US dollars?',
  measure:
    'Gross national income (GNI) per person, converted to US dollars with the World Bank’s Atlas method (exchange rates averaged over three years), at current prices; 2024, or the latest year from 2020 on',
  format: { decimals: 0, unit: { one: 'US dollar', other: 'US dollars' }, legendUnit: 'US dollars, Atlas method' },
  inSentence: 'gross national income per person is {value} at exchange rates',
  sources: [
    wdi(
      'NY.GNP.PCAP.CD',
      'World Development Indicators: GNI per capita, Atlas method (current US$), series NY.GNP.PCAP.CD, 2024 or the latest year from 2020 on',
    ),
  ],
  caveats: [
    'This measure converts at exchange rates and does not adjust for prices. Where many things cost less, as in most poorer countries, it understates what an income buys. The World Bank uses it to sort countries into its income groups.',
  ],
};

export const income: ValueStatistic = {
  id: 'income',
  kind: 'value',
  title: 'Income per person',
  question: 'What is the average income per person?',
  hook: 'The average income in every country, adjusted for what money buys there.',
  category: 'economy',
  tags: ['income', 'gni', 'gdp', 'gross national income', 'gross domestic product', 'ppp', 'purchasing power', 'wealth', 'economy', 'dollars', 'world bank'],
  measure:
    'Gross national income (GNI) per person, converted at purchasing power parity (PPP), in current international dollars; 2024, or the latest year from 2020 on',
  period: 'Latest available, 2022–2024',
  added: '2026-12-07',
  format: GNI_PPP_FORMAT,
  inSentence: 'gross national income per person is {value}',
  // A higher average is not simply better for the people who live there: it says nothing
  // about how income is shared, and it includes the profits of companies and the income
  // of the government. The page should say "82nd highest", not "82nd of 197".
  direction: 'neutral',
  scale: SCALE,
  sources: [
    wdi(
      'NY.GNP.PCAP.PP.CD',
      'World Development Indicators: GNI per capita, PPP (current international $), series NY.GNP.PCAP.PP.CD, 2024 or the latest year from 2020 on; purchasing power parities from the International Comparison Program 2021, extrapolated by the World Bank',
    ),
  ],
  dimensions: [
    {
      id: 'measure',
      label: 'Measure',
      options: [
        { id: 'gni-ppp', label: 'Income (PPP)' },
        { id: 'gdp-ppp', label: 'GDP (PPP)' },
        { id: 'gni-usd', label: 'Income (US$)' },
      ],
      default: 'gni-ppp',
    },
  ],
  series: {
    'gdp-ppp': GDP_PPP,
    'gni-usd': GNI_ATLAS,
  },
  coverage:
    'Every country and territory the World Bank gives a figure for from 2020 on: 197 for income at purchasing power parity, 199 for GDP and 201 at exchange rates. Almost all figures are for 2024; a few are older (San Marino 2023 and Syria 2022, and in some measures Greenland, the Isle of Man and the US Virgin Islands). Cuba, Eritrea, Liechtenstein, Monaco, North Korea, South Sudan and Yemen have no figure from 2020 on in any of the three, and Venezuela has one only at exchange rates. The world figure is the World Bank’s own for 2024, not an average of the countries shown.',
  caveats: [
    'This is an average: a country’s total income divided by everyone who lives there. It says nothing about how that income is shared, and a typical person may live on much less.',
    'Gross national income is not what households take home. It is everything a country’s residents earn, at home and abroad, including the profits of companies and the income of the government: GDP, plus income received from abroad, minus income paid abroad.',
    'Purchasing power parity (PPP) converts each currency at what it buys rather than at the exchange rate: an international dollar buys about as much in any country as a US dollar buys in the United States. The price comparisons come from the International Comparison Program’s 2021 round; the World Bank extrapolates them to later years, and the figures will be revised when the next round is published.',
    'For very poor countries with high inflation or a collapsing exchange rate the figures are uncertain by tens of percent: for Burundi, the World Bank’s and the IMF’s estimates of GDP per person in 2024 differ by about a quarter.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
