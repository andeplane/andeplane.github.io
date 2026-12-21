import type { ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/income-inequality.ts` from the staged folder
 * `sources/income-inequality/` (see its SOURCE.md and CHECKS.md).
 *
 * The World Bank's Gini index from its Poverty and Inequality Platform (PIP), as the World
 * Development Indicators publish it (SI.POV.GINI): one figure per household survey, so each
 * country's latest survey year from 2015 on is shown, and the year is stored per country.
 *
 * There is no world figure: the World Bank publishes none in the indicators (a Gini of the
 * whole world is a different number from an average of the countries' Ginis), so the page
 * compares countries with each other and with the visitor's own country only.
 */
export const incomeInequality: ValueStatistic = {
  id: 'income-inequality',
  kind: 'value',
  title: 'Income inequality',
  question: 'How unequally is income shared?',
  hook: 'The Gini index: 0 if everyone had the same income, 100 if one person had it all.',
  category: 'economy',
  tags: ['inequality', 'income inequality', 'gini', 'gini index', 'gini coefficient', 'income distribution', 'consumption', 'rich and poor', 'world bank', 'pip'],
  measure:
    'Gini index of income or consumption per person, from 0 (everyone has the same) to 100 (one person has everything), from the latest household survey',
  period: 'Latest available survey, 2015–2025',
  added: '2026-12-21',
  format: { decimals: 1, unit: { one: 'point', other: 'points' }, legendUnit: 'Gini index, 0 to 100' },
  inSentence: 'the Gini index is {value}',
  // Whether more or less inequality is better is a question of values, not of the number,
  // so the page only says "highest" and names the ends.
  direction: 'neutral',
  extremes: { highest: 'Most unequal', lowest: 'Most equal' },
  // The World Bank counts a Gini above 40 as high inequality; the breaks put that boundary
  // in the middle of the legend.
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [30, 35, 40, 45, 50] },
  sources: [
    {
      publisher: 'World Bank',
      shortName: 'World Bank Poverty and Inequality Platform',
      dataset:
        'Poverty and Inequality Platform (PIP): Gini index, from national household surveys of income or consumption, as published in the World Development Indicators (series SI.POV.GINI, bulk file of October 2026)',
      url: 'https://pip.worldbank.org/',
      licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
      retrievedVia: {
        name: 'World Bank, World Development Indicators, series SI.POV.GINI (bulk file of October 2026), via open-numbers/ddf--world_bank--world_development_indicators on GitHub at commit 4252d91',
        url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
        what:
          'The World Development Indicators republish the Poverty and Inequality Platform’s Gini index for each country and survey year, with one decimal, and give no world or regional figure. open-numbers converts the World Bank’s bulk file mechanically into one CSV per series, padding numbers to ten decimals. Neither fills gaps.',
      },
      retrieved: '2026-12-21',
      citation:
        'World Bank, Poverty and Inequality Platform: Gini index, via World Bank, World Development Indicators (SI.POV.GINI), CC BY 4.0.',
      processing:
        'Nothing is recalculated. For each country the figure of its latest survey year from 2015 to 2025 is shown as the World Bank publishes it, with one decimal; countries whose latest survey is older than 2015 are left out. The World Bank computes the index from household survey data it receives from national statistics offices, and for most high-income countries from the Luxembourg Income Study database.',
    },
  ],
  coverage:
    'The 151 countries and areas with a survey from 2015 on, including Kosovo and Palestine (the West Bank and Gaza). Twenty countries whose latest survey is older are left out, among them Algeria, Morocco, Jordan, Venezuela, Nicaragua, Haiti, Azerbaijan, Turkmenistan and Papua New Guinea. Others have no survey in the platform at all, such as New Zealand, Singapore, Saudi Arabia and most other Gulf states, Cuba, North Korea, Libya, Eritrea, Somalia, Cambodia and Afghanistan, and most territories. There is no world figure.',
  lowCoverageNote:
    'Many countries have no recent household survey that the World Bank can use: 44 of the 193 UN member states have no figure from 2015 or later, among them New Zealand, Singapore, the Gulf states and countries at war.',
  caveats: [
    'The figures are from household surveys, and each country’s latest survey is from a different year, between 2015 and 2025. A country’s detail says which year its figure is from.',
    'Some surveys measure income and others consumption, what households spend. Where it can, the World Bank uses consumption, as it does in many low- and middle-income countries, and for most high-income countries it uses income. Consumption is spread more evenly than income, so countries measured by consumption look more equal than they would by income.',
    'The index is for income or consumption per person in the household, as the World Bank computes it. National statistics offices often publish a different Gini (for example on disposable income adjusted for household size, as in the EU), so their figures can differ by a few points.',
    'Household surveys capture the incomes of the very richest poorly, so the index tends to understate inequality at the top.',
    'The Gini index sums up the whole distribution in one number: two countries with the same index can share income in different ways, and it says nothing about how rich or poor people are.',
    'There is no world figure: the World Bank publishes none in these indicators, and an average of the countries would not be the inequality of the world.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia; Somalia has no figure.',
  ],
};
