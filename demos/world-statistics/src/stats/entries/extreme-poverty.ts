import type { ScaleConfig, SeriesOverride, StatSource, ValueFormat, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/extreme-poverty.ts` from the staged folder
 * `sources/extreme-poverty/` (see its SOURCE.md and CHECKS.md).
 *
 * The World Bank's Poverty and Inequality Platform (PIP): the share of people living in a
 * household whose income or consumption per person is below a poverty line, at 2021 prices
 * adjusted for purchasing power. One filter, the line: $3.00 a day (the international
 * poverty line since June 2025, the default), and the two higher lines the World Bank
 * derives from the national lines of lower-middle-income ($4.20) and upper-middle-income
 * ($8.30) countries. At $3.00 most richer countries are close to zero; the higher lines show
 * where the poor of middle-income countries are.
 *
 * Each country's figure is from its latest household survey from 2015 on, so the years
 * differ; a country's detail names its year. The three lines share one scale so that the
 * maps compare by eye.
 */

const MIRROR = {
  name: 'open-numbers, ddf--world_bank--world_development_indicators on GitHub (the World Bank’s bulk file of October 2026), at commit 4252d91',
  url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
  what:
    'Its script downloads the World Bank’s bulk file of the World Development Indicators, where the Poverty and Inequality Platform’s figures are republished, and converts it mechanically into one table per series, writing every number with ten decimals. The values are otherwise unchanged and no gaps are filled.',
} as const;

const PROCESSING =
  'Nothing is recalculated. Each country has the figure of its latest survey from 2015 on; a country’s detail says which year. Older surveys are left out. Regions and income groups, the Channel Islands (which have no country code) and countries that no longer exist are left out. The figures are shown as the World Bank publishes them, with one decimal. The world figure is the World Bank’s own estimate for 2024, which projects every country to that year.';

const source = (code: string, line: string): StatSource => ({
  publisher: 'World Bank, Poverty and Inequality Platform',
  shortName: 'World Bank, Poverty and Inequality Platform',
  dataset: `Poverty and Inequality Platform, poverty headcount ratio at ${line} a day (2021 PPP), % of population, as republished in the World Development Indicators, series ${code}. Built from household surveys of national statistics offices; for most high-income countries from the Luxembourg Income Study`,
  url: 'https://pip.worldbank.org/',
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  retrievedVia: MIRROR,
  retrieved: '2026-12-21',
  citation: `World Bank (2026), Poverty and Inequality Platform, https://pip.worldbank.org, via World Development Indicators (series ${code}), CC BY 4.0. Accessed via the bulk file of October 2026.`,
  processing: PROCESSING,
});

const format = (line: string): ValueFormat => ({ decimals: 1, suffix: '%', unit: null, legendUnit: `percent below ${line} a day` });

// Many countries are at or near zero and a few above 75%: classes that widen upwards.
// One scale for all three lines; every series uses all six classes.
const SCALE: ScaleConfig = { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [1, 3, 10, 25, 50] };

const PERIOD = 'Latest survey, 2015–2025 (2021 or later for 108 of 151 countries)';

const COVERAGE_MISSING =
  'The countries and territories with a household survey in the Poverty and Inequality Platform from 2015 on: 149 of the 193 UN member states, and Kosovo and Palestine. Twenty countries have only an older survey and are left out, among them Haiti (2012), Papua New Guinea (2009), Yemen and Sudan (2014), Venezuela (2006) and Algeria (2011). Afghanistan, Cuba, Eritrea, Libya, North Korea, Saudi Arabia, Somalia, Singapore, New Zealand, most Gulf states and several small island states have no survey in it at all, and Taiwan is not in the World Bank’s data.';

const LOW_COVERAGE_NOTE =
  'Only 149 of the 193 UN member states have a household survey from 2015 on in the World Bank’s data. Some of the countries without one are among the poorest or are at war (Afghanistan, Yemen, Sudan, Somalia, Haiti), others are rich and do not report to it (Saudi Arabia, Singapore, New Zealand).';

const LINE_3: SeriesOverride = {
  question: 'How many people live in extreme poverty?',
  measure:
    'People living on less than $3.00 a day per person, the World Bank’s international poverty line, at 2021 prices adjusted for what money buys in each country, as a share of the population, in percent',
  period: PERIOD,
  format: format('$3.00'),
  inSentence: '{value} of people live on less than $3.00 a day',
  sources: [source('SI.POV.DDAY', '$3.00')],
  coverage: `${COVERAGE_MISSING} The world figure, 10.1% for 2024, is the World Bank’s own estimate.`,
};

const LINE_4: SeriesOverride = {
  question: 'How many people live on less than $4.20 a day?',
  measure:
    'People living on less than $4.20 a day per person, a poverty line typical of lower-middle-income countries, at 2021 prices adjusted for what money buys in each country, as a share of the population, in percent',
  period: PERIOD,
  format: format('$4.20'),
  inSentence: '{value} of people live on less than $4.20 a day',
  sources: [source('SI.POV.LMIC', '$4.20')],
  coverage: `${COVERAGE_MISSING} The world figure, 18.2% for 2024, is the World Bank’s own estimate.`,
};

const LINE_8: SeriesOverride = {
  question: 'How many people live on less than $8.30 a day?',
  measure:
    'People living on less than $8.30 a day per person, a poverty line typical of upper-middle-income countries, at 2021 prices adjusted for what money buys in each country, as a share of the population, in percent',
  period: PERIOD,
  format: format('$8.30'),
  inSentence: '{value} of people live on less than $8.30 a day',
  sources: [source('SI.POV.UMIC', '$8.30')],
  coverage: `${COVERAGE_MISSING} The world figure, 46.2% for 2024, is the World Bank’s own estimate.`,
};

export const extremePoverty: ValueStatistic = {
  id: 'extreme-poverty',
  kind: 'value',
  // "Poverty", not "Extreme poverty": the legend's heading is the title on every series, and
  // $4.20 and $8.30 are not extreme-poverty lines. The default view is extreme poverty.
  title: 'Poverty',
  question: LINE_3.question!,
  hook: 'The share of people living on less than $3.00 a day, after adjusting for what money buys.',
  category: 'economy',
  tags: ['poverty', 'extreme poverty', 'poor', 'poverty line', 'international poverty line', '$3 a day', 'income', 'consumption', 'household survey', 'sdg 1.1.1', 'inequality', 'world bank', 'pip'],
  measure: LINE_3.measure!,
  period: PERIOD,
  added: '2026-12-21',
  format: LINE_3.format!,
  inSentence: LINE_3.inSentence!,
  // A higher share in poverty reads as worse: ranks say "12th highest of 151".
  direction: 'higher-worse',
  extremes: { highest: 'Highest share', lowest: 'Lowest share' },
  scale: SCALE,
  sources: LINE_3.sources!,
  dimensions: [
    {
      id: 'line',
      label: 'Poverty line',
      options: [
        { id: '3-00', label: '$3.00 a day' },
        { id: '4-20', label: '$4.20 a day' },
        { id: '8-30', label: '$8.30 a day' },
      ],
      default: '3-00',
    },
  ],
  series: {
    '3-00': LINE_3,
    '4-20': LINE_4,
    '8-30': LINE_8,
  },
  coverage: LINE_3.coverage!,
  lowCoverageNote: LOW_COVERAGE_NOTE,
  caveats: [
    'The figures come from household surveys of different years, from 2015 to 2025: a country’s detail says which. Seventeen are from 2015 to 2017, among them Ghana, Botswana, Namibia, South Sudan and Myanmar. Much can have changed since, in either direction: Ukraine’s 0.0% is from 2020, before the full-scale war.',
    'The line is the same everywhere: $3.00 a day buys about what $3.00 bought in the United States in 2021. It is a minimum anchored in the national poverty lines of the poorest countries, not a country’s own poverty line, which in richer countries is far higher. A figure near zero does not mean nobody in that country is poor by its own standards.',
    'About two thirds of the countries measure what households consume, the others, including nearly all rich countries, what they earn. The two are not the same thing, so figures of the two kinds do not compare exactly.',
    'The conversion to international dollars rests on a worldwide price survey of 2021 and is uncertain for countries with high inflation or unreliable price data; with a new price survey, the World Bank moved the line from $2.15 to $3.00 in June 2025 and every figure changed.',
    'The world figure is the World Bank’s estimate for 2024, which carries every country’s latest survey forward to that year with growth in national accounts. It is not an average of the figures on the map, which are for their survey years.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia; Somalia has no figure.',
  ],
};
