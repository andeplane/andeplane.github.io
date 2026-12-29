import type { SeriesOverride, StatSource, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/unemployment.ts` from the staged folder `sources/unemployment/` (see its
 * SOURCE.md and CHECKS.md).
 *
 * The International Labour Organization's modelled estimates of unemployment for 2024, read
 * from the World Bank's copy in the World Development Indicators. 2024 is the latest year that
 * is an estimate; the edition the World Bank carries projects 2025. The ILO's own licence and
 * the World Bank's label are both CC BY 4.0.
 *
 * The three series share one scale, so the maps of women and men can be compared by eye.
 */

const SOURCE: StatSource = {
  publisher: 'International Labour Organization',
  shortName: 'ILO modelled estimates',
  dataset:
    'ILO modelled estimates (ILOEST): unemployment rate, people aged 15 and over (SDG indicator 8.5.2), as republished in the World Bank’s World Development Indicators, series SL.UEM.TOTL.ZS (both sexes), SL.UEM.TOTL.FE.ZS (women) and SL.UEM.TOTL.MA.ZS (men), accessed by the World Bank on 17 January 2026',
  url: 'https://ilostat.ilo.org/methods/concepts-and-definitions/ilo-modelled-estimates/',
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  retrievedVia: {
    name: 'World Bank, World Development Indicators, from the copy kept by open-numbers (ddf--world_bank--world_development_indicators on GitHub, the World Bank’s bulk file of October 2026, at commit 4252d91)',
    url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
    what:
      'The World Bank republishes the ILO’s figure for each country and year and adds world averages it computes itself. The open-numbers script converts the World Bank’s bulk file mechanically into one table per series. The values are otherwise unchanged and no gaps are filled.',
  },
  retrieved: '2026-12-29',
  citation:
    'International Labour Organization, ILO modelled estimates (ILOEST), ILOSTAT. Via World Bank, World Development Indicators (SL.UEM.TOTL.ZS, SL.UEM.TOTL.FE.ZS, SL.UEM.TOTL.MA.ZS), CC BY 4.0.',
  processing:
    'Nothing is recalculated. Every figure is the ILO’s estimate for 2024, shown with one decimal. Regions and income groups are left out, and so are countries without an estimate for 2024.',
};

const MISSING =
  'The ILO has no estimate for 2024 for Ukraine (its last is for 2021), Sudan (2022), Lebanon and South Sudan (2023), and makes none for 15 small UN member states: Andorra, Antigua and Barbuda, Dominica, Grenada, Kiribati, Liechtenstein, the Marshall Islands, Micronesia, Monaco, Nauru, Palau, Saint Kitts and Nevis, San Marino, Seychelles and Tuvalu. Seven places that are not UN members have a figure, among them Hong Kong, Macao and Puerto Rico.';

const world = (bank: string, ilo: string) =>
  `${MISSING} The world figure, ${bank}, is the World Bank’s average of the ILO’s figures${ilo}`;

const TOTAL: SeriesOverride = {
  question: 'How many people who want a job cannot find one?',
  measure:
    'People aged 15 and over who have no job, are available to work and have looked for work, in percent of the labour force (everyone who works or is looking for work), ILO modelled estimates',
  inSentence: '{value} of the labour force is unemployed',
  coverage: world('4.8%', '; the ILO’s own, in World Employment and Social Outlook: Trends 2025, is 4.9%.'),
};

const WOMEN: SeriesOverride = {
  question: 'How many women who want a job cannot find one?',
  measure:
    'Women aged 15 and over who have no job, are available to work and have looked for work, in percent of all women in the labour force, ILO modelled estimates',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of women in the labour force' },
  inSentence: '{value} of women in the labour force are unemployed',
  coverage: world('5.0%', '.'),
};

const MEN: SeriesOverride = {
  question: 'How many men who want a job cannot find one?',
  measure:
    'Men aged 15 and over who have no job, are available to work and have looked for work, in percent of all men in the labour force, ILO modelled estimates',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of men in the labour force' },
  inSentence: '{value} of men in the labour force are unemployed',
  coverage: world('4.7%', '.'),
};

export const unemployment: ValueStatistic = {
  id: 'unemployment',
  kind: 'value',
  title: 'Unemployment',
  question: TOTAL.question!,
  hook: 'The share of the labour force that has no job but is looking for one.',
  category: 'economy',
  tags: ['unemployment', 'jobless', 'jobs', 'work', 'labour', 'labor', 'employment', 'women', 'men', 'sdg 8.5.2', 'ilo'],
  measure: TOTAL.measure!,
  period: '2024, ILO modelled estimates',
  added: '2026-12-29',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of the labour force' },
  inSentence: TOTAL.inSentence!,
  direction: 'higher-worse',
  extremes: { highest: 'Highest unemployment', lowest: 'Lowest unemployment' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [2.5, 4, 6, 10, 15] },
  sources: [SOURCE],
  dimensions: [
    {
      id: 'sex',
      label: 'Sex',
      options: [
        { id: 'both', label: 'Both sexes' },
        { id: 'women', label: 'Women' },
        { id: 'men', label: 'Men' },
      ],
      default: 'both',
    },
  ],
  series: { both: TOTAL, women: WOMEN, men: MEN },
  coverage: TOTAL.coverage!,
  caveats: [
    'Someone counts as unemployed only if they have no work at all, are available and have looked for a job. A person who has given up looking is not counted, nor is one who works a few hours but wants more.',
    'A low figure does not mean that jobs are good or plentiful. Where there is no unemployment benefit, few people can afford to be without any work, and most take whatever there is: Cambodia’s 0.3% and Niger’s 0.4% say little about how people make a living. In the Gulf states most workers are migrants whose permits depend on a job; Qatar’s figure is 0.1%.',
    'These are estimates from the ILO’s models, not a count. For countries with a recent labour force survey they stay close to it; for the others the ILO fills the gap from countries like them, and small differences mean little.',
    'National figures differ a little because the ages and the surveys differ. Statistics Norway’s figure for 2024 is 4.0% and the US Bureau of Labor Statistics’ 4.0%, as here; Spain’s statistics office has 11.3%, against 11.4% here. Germany’s statistics office first put its 2024 rate at 3.2%, against 3.4% here.',
    'South Africa’s figure follows its official, narrow rate (about 32% in 2024, for ages 15 to 64). Counting people who want work but have stopped looking, Statistics South Africa’s expanded rate was 41.9% at the end of 2024.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, follow Cyprus and Somalia.',
  ],
};
