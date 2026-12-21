import type { ScaleConfig, SeriesOverride, StatSource, ValueFormat, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/income.ts` from the staged folder `sources/income/` (see its
 * SOURCE.md and CHECKS.md).
 *
 * One filter, the measure, with three series from the World Bank's World Development
 * Indicators: gross national income (GNI) per person at purchasing power parity (the
 * default, as SOURCE.md recommends: it is income, not output, and it is adjusted for
 * prices), gross domestic product (GDP) per person at purchasing power parity, and GNI
 * per person in US dollars at exchange rates (the World Bank's Atlas method).
 *
 * All three are averages: the page says so in its title line, its sentences and its
 * first caveat. A median income would say more about a typical person, but no open
 * source with a recent figure for most countries was reachable (SOURCE.md).
 *
 * The two price-adjusted series are in the same international dollars and share one
 * scale, so the maps can be compared by eye (Ireland and Luxembourg change class). The
 * figures at exchange rates are in another unit and run much lower in poor countries,
 * so that series has a scale of its own.
 */

const MIRROR = {
  name: 'open-numbers, ddf--world_bank--world_development_indicators on GitHub (the World Bank’s bulk file of October 2026), at commit 4252d91',
  url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
  what:
    'Its script downloads the World Bank’s bulk file of the World Development Indicators and converts it mechanically into one table per series, writing every number with ten decimals. The values are otherwise unchanged and no gaps are filled.',
} as const;

const source = (code: string, name: string, retrieved: string, processing: string): StatSource => ({
  publisher: 'World Bank',
  shortName: 'World Bank, World Development Indicators',
  dataset: `World Development Indicators, series ${code}: ${name}. Purchasing power parities are those of the International Comparison Program 2021, carried forward by the World Bank to later years`,
  url: `https://data.worldbank.org/indicator/${code}`,
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  retrievedVia: MIRROR,
  retrieved,
  citation: `World Bank, World Development Indicators (series ${code}), https://data.worldbank.org, CC BY 4.0. Accessed via the bulk file of October 2026.`,
  processing,
});

// 2024 for 195 of 197, 195 of 199 and 198 of 201 economies; a country's detail names its year.
const PERIOD = 'Latest available, 2022–2024: 2024 for nearly all countries';

const LATEST =
  'Each country’s figure is for 2024, or for its latest year from 2020 on when the World Bank has none for 2024.';
const AS_PUBLISHED =
  'Nothing is recalculated. Regions and income groups, the Channel Islands (which have no country code) and countries that no longer exist are left out. The world figure is the World Bank’s own, for 2024.';

const GNI_PPP_SOURCE = source(
  'NY.GNP.PCAP.PP.CD',
  'GNI per capita, PPP (current international $)',
  '2026-12-07',
  `The figures are shown as the World Bank publishes them, rounded to the nearest ten dollars. ${LATEST} ${AS_PUBLISHED}`,
);
const GDP_PPP_SOURCE = source(
  'NY.GDP.PCAP.PP.CD',
  'GDP per capita, PPP (current international $)',
  '2026-12-14',
  `The figures are shown as the World Bank publishes them, rounded here to whole dollars. ${LATEST} ${AS_PUBLISHED}`,
);
const GNI_ATLAS_SOURCE = source(
  'NY.GNP.PCAP.CD',
  'GNI per capita, Atlas method (current US$)',
  '2026-12-07',
  `The figures are shown as the World Bank publishes them, rounded to the nearest ten dollars. ${LATEST} ${AS_PUBLISHED}`,
);

const INTERNATIONAL_DOLLARS: ValueFormat = {
  decimals: 0,
  prefix: '$',
  unit: null,
  legendUnit: 'international dollars a year',
};
const US_DOLLARS: ValueFormat = { decimals: 0, prefix: '$', unit: null, legendUnit: 'US dollars a year' };

// The range is a factor of 100, so the classes widen by 2 to 2.5 times each.
const PPP_SCALE: ScaleConfig = { kind: 'sequential', type: 'linear', domain: [0, 200000], breaks: [3000, 7500, 15000, 30000, 60000] };
// At exchange rates the poorer half of the world sits far lower: classes of its own.
const ATLAS_SCALE: ScaleConfig = { kind: 'sequential', type: 'linear', domain: [0, 200000], breaks: [1000, 2500, 5000, 15000, 40000] };

const PPP_CAVEATS = [
  'An international dollar buys what a US dollar buys in the United States. The conversion rests on a worldwide price survey of 2021 (the International Comparison Program), which the World Bank carries forward to later years; the figures will be revised when the next survey is in.',
  'For very poor countries with high inflation the price adjustment is uncertain by tens of percent: for Burundi, the World Bank and the International Monetary Fund differ by about a quarter on output per person in 2024.',
];

const GNI_PPP: SeriesOverride = {
  question: 'What is the average income per person?',
  measure:
    'Gross national income (GNI) per person, adjusted for differences in prices between countries (purchasing power parity), in current international dollars a year',
  period: PERIOD,
  format: INTERNATIONAL_DOLLARS,
  inSentence: 'the average income per person is {value} a year, adjusted for prices',
  scale: PPP_SCALE,
  sources: [GNI_PPP_SOURCE],
  coverage:
    'The 197 countries and territories the World Bank publishes a figure for, for 2020 or later; 185 of the 193 UN member states are among them. It has no such figure for Cuba, Eritrea, Liechtenstein, Monaco, North Korea, South Sudan, Venezuela and Yemen, and its data does not list Taiwan. The world figure, $24,335, is the World Bank’s own for 2024.',
  caveats: PPP_CAVEATS,
};

const GDP_PPP: SeriesOverride = {
  question: 'How much does each country produce per person?',
  measure:
    'Gross domestic product (GDP) per person, adjusted for differences in prices between countries (purchasing power parity), in current international dollars a year',
  period: PERIOD,
  format: INTERNATIONAL_DOLLARS,
  inSentence: 'economic output per person is {value} a year, adjusted for prices',
  scale: PPP_SCALE,
  sources: [GDP_PPP_SOURCE],
  coverage:
    'The 199 countries and territories the World Bank publishes a figure for, for 2020 or later; 185 of the 193 UN member states are among them. It has no such figure for Cuba, Eritrea, Liechtenstein, Monaco, North Korea, South Sudan, Venezuela and Yemen, and its data does not list Taiwan. The world figure, $24,544, is the World Bank’s own for 2024.',
  caveats: [
    'Output is not income. Where foreign companies book large profits or many workers commute in from abroad, output per person is far above what residents earn: Luxembourg $156,079 against an income of $102,080, Ireland $140,779 against $105,770. Singapore, Macao and Bermuda are raised in the same way.',
    ...PPP_CAVEATS,
  ],
};

const GNI_ATLAS: SeriesOverride = {
  question: 'What is the average income per person, in US dollars?',
  measure:
    'Gross national income (GNI) per person in current US dollars a year, converted at exchange rates averaged over three years (the World Bank’s Atlas method), not adjusted for prices',
  period: PERIOD,
  format: US_DOLLARS,
  inSentence: 'the average income per person is {value} a year at exchange rates',
  scale: ATLAS_SCALE,
  sources: [GNI_ATLAS_SOURCE],
  coverage:
    'The 201 countries and territories the World Bank publishes a figure for, for 2020 or later; 186 of the 193 UN member states are among them. It has no such figure for Cuba, Eritrea, Liechtenstein, Monaco, North Korea, South Sudan and Yemen, and its data does not list Taiwan. The world figure, $13,433, is the World Bank’s own for 2024.',
  caveats: [
    'These figures are not adjusted for prices. A dollar buys much more in a poor country than in a rich one, so poor countries look poorer here than they are to live in: India’s $2,550 at exchange rates is $10,580 once prices are taken into account.',
    'Exchange rates move for reasons that have little to do with incomes. The World Bank averages them over three years to steady the figures, which does not remove the effect.',
  ],
};

export const income: ValueStatistic = {
  id: 'income',
  kind: 'value',
  title: 'Income per person',
  question: GNI_PPP.question!,
  hook: 'The average income per person in each country, adjusted for what money buys there.',
  category: 'economy',
  tags: ['income', 'gni', 'gdp', 'gross national income', 'gross domestic product', 'per capita', 'ppp', 'purchasing power', 'wealth', 'rich', 'poor', 'economy', 'world bank'],
  measure: GNI_PPP.measure!,
  period: GNI_PPP.period!,
  added: '2026-12-14',
  format: INTERNATIONAL_DOLLARS,
  inSentence: GNI_PPP.inSentence!,
  // A higher average income reads as a league table ("4th of 197"); the page never says
  // "best" or "worst".
  direction: 'higher-better',
  scale: PPP_SCALE,
  sources: [GNI_PPP_SOURCE],
  dimensions: [
    {
      id: 'measure',
      label: 'Measure',
      options: [
        { id: 'income', label: 'Income' },
        { id: 'output', label: 'Output' },
        { id: 'income-usd', label: 'Income, US$' },
      ],
      default: 'income',
    },
  ],
  series: {
    income: GNI_PPP,
    output: GDP_PPP,
    'income-usd': GNI_ATLAS,
  },
  coverage: GNI_PPP.coverage!,
  caveats: [
    'These are averages: a country’s whole income or output divided by its population. They say nothing about how it is shared, and an average is pulled up by the highest incomes. Income here is national income, which includes what companies and the state earn; it is not what households are paid.',
    'A few figures are older than 2024, and a country’s detail says which: San Marino’s is for 2023 and Syria’s for 2022; so are Greenland’s (2023) and the US Virgin Islands’ (2022) for output, and the Isle of Man’s (2023) in US dollars.',
    'The figures are in the dollars of their own year, so they are for comparing countries, not for comparing with other years.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
