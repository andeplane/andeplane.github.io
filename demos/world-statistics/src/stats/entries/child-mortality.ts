import type { StatSource, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/child-mortality.ts` from the staged folder `sources/child-mortality/`
 * (see its SOURCE.md and CHECKS.md).
 *
 * The estimates of the UN Inter-agency Group for Child Mortality Estimation (UN IGME), the
 * official series for SDG indicator 3.2.1, for 2024, as the World Bank republishes them in
 * the World Development Indicators. One filter, the age: deaths before age five (the
 * default, the SDG indicator) and before age one.
 *
 * Why not the UN's World Population Prospects 2024, which life expectancy and median age
 * use: its 2024 figures are a projection (its estimates end in 2023), and its model departs
 * a long way from the registered deaths of some countries (Luxembourg 6.8 against 2.2,
 * Bolivia 41.4 against 16.4 in 2023). CHECKS.md has the comparison; a caveat names it.
 *
 * Both series share one scale whose boundaries double (2, 4, 8 … per 1,000), so a rich
 * country at 2–4 and a poor one at 100 are both told apart, and the two maps compare by eye.
 */

const SOURCE = (code: string, name: string): StatSource => ({
  publisher:
    'United Nations Inter-agency Group for Child Mortality Estimation (UN IGME: UNICEF, the World Health Organization, the World Bank Group and the UN Population Division)',
  shortName: 'UN IGME child mortality group',
  dataset: `UN IGME child mortality estimates for 2024 (the round published in “Levels and trends in child mortality”, 2025 report): ${name}, as republished in the World Bank’s World Development Indicators, series ${code}`,
  url: 'https://childmortality.org/',
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  retrievedVia: {
    name: `World Bank, World Development Indicators, series ${code} (bulk file of October 2026), via open-numbers/ddf--world_bank--world_development_indicators on GitHub at commit 4252d91`,
    url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
    what:
      'The World Bank, itself one of the four agencies of UN IGME, republishes the group’s estimates for each country with one decimal, together with UN IGME’s world figure, and labels the series CC BY 4.0. open-numbers converts the World Bank’s bulk file mechanically into one table per series, writing every number with ten decimals. Neither fills gaps or changes values.',
  },
  retrieved: '2026-12-21',
  citation: `United Nations Inter-agency Group for Child Mortality Estimation (UNICEF, WHO, World Bank Group, UN DESA Population Division), child mortality estimates, via World Bank, World Development Indicators (${code}), CC BY 4.0.`,
  processing:
    'Nothing is recalculated. The estimates for 2024 are shown as published, with one decimal. Regions and income groups, the Channel Islands (no country code) and countries that no longer exist are left out. The world figure is UN IGME’s own, as the World Bank publishes it.',
});

export const childMortality: ValueStatistic = {
  id: 'child-mortality',
  kind: 'value',
  title: 'Child mortality',
  question: 'How many children die before the age of five?',
  hook: 'Deaths before the fifth birthday per 1,000 babies born, as estimated by the UN for 2024.',
  category: 'health',
  tags: [
    'child mortality',
    'under-five mortality',
    'infant mortality',
    'children',
    'babies',
    'newborns',
    'child deaths',
    'mortality',
    'sdg 3.2.1',
    'unicef',
    'who',
    'united nations',
  ],
  measure:
    'Under-five mortality rate: the probability that a newborn dies before reaching age five at the death rates of 2024, in deaths per 1,000 live births (SDG indicator 3.2.1)',
  period: '2024, UN IGME estimates',
  added: '2026-12-21',
  format: {
    decimals: 1,
    unit: { one: 'per 1,000 births', other: 'per 1,000 births' },
    legendUnit: 'deaths per 1,000 live births',
  },
  inSentence: 'children died before the age of five at a rate of {value} in 2024',
  // More children dying is worse by any reading; it only makes the wording "Nth highest".
  direction: 'higher-worse',
  extremes: { highest: 'Most deaths', lowest: 'Fewest deaths' },
  scale: { kind: 'sequential', type: 'log', domain: [1, 200], breaks: [4, 8, 16, 32, 64] },
  dimensions: [
    {
      id: 'age',
      label: 'Age',
      options: [
        { id: 'under-five', label: 'Under five' },
        { id: 'infant', label: 'First year' },
      ],
      default: 'under-five',
    },
  ],
  series: {
    'under-five': {
      sources: [SOURCE('SH.DYN.MORT', 'under-five mortality rate, deaths per 1,000 live births (SDG 3.2.1)')],
    },
    infant: {
      question: 'How many babies die in their first year?',
      measure:
        'Infant mortality rate: the probability that a newborn dies before reaching age one at the death rates of 2024, in deaths per 1,000 live births',
      inSentence: 'babies died in their first year at a rate of {value} in 2024',
      sources: [SOURCE('SP.DYN.IMRT.IN', 'infant mortality rate, deaths per 1,000 live births')],
    },
  },
  sources: [SOURCE('SH.DYN.MORT', 'under-five mortality rate, deaths per 1,000 live births (SDG 3.2.1)')],
  coverage:
    'All UN member states but Liechtenstein, for which UN IGME publishes no estimate, and Palestine, Kosovo, the British Virgin Islands and the Turks and Caicos Islands. Taiwan, Hong Kong, Macao, Puerto Rico, Greenland and most other territories have no figure. The world figure, 37.4 deaths before age five and 27.7 in the first year per 1,000 births, is UN IGME’s own.',
  caveats: [
    'These are estimates, not counts. Where nearly every death is registered they follow the registers; where it is not, as in much of Africa and South Asia, they rest on surveys that ask mothers about their children, on censuses and on a statistical model; there UN IGME’s own uncertainty ranges are wide, and figures for countries without a recent survey are the least certain.',
    'The rate is a probability, not a count of deaths in the year: out of 1,000 babies, how many would die before their fifth (or first) birthday if the death rates of 2024 held through their childhood.',
    'The UN’s World Population Prospects, which this atlas uses for life expectancy and median age, estimates child mortality with a model of its own. For 2023 the two agree within 10% for two thirds of countries, but some differ widely: Bolivia 41.4 against UN IGME’s 16.4, Luxembourg 6.8 against 2.2, Zimbabwe 45.7 against 64.2. This map uses UN IGME’s, the official series for the Sustainable Development Goals.',
    'Among rich countries the rates are a few deaths per 1,000, and in small countries such as San Marino a handful of deaths moves them. Countries also differ in how they register babies born very early, which can shift low rates. Small differences there mean little.',
    'Figures are published with one decimal, so many countries share a place in the ranking.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
