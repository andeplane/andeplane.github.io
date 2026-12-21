import type { ScaleConfig, SeriesOverride, StatSource, ValueFormat, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/electricity-access.ts` from the staged folder
 * `sources/electricity-access/` (see its SOURCE.md and CHECKS.md).
 *
 * SDG indicator 7.1.1, the share of people with access to electricity, from the World
 * Bank's Global Electrification Database as published in the World Development Indicators
 * (Tracking SDG7: The Energy Progress Report 2026). One filter, the area: the whole
 * country (default), towns and cities, or the countryside. The three are on one unit and
 * share one scale, so the maps can be compared by eye.
 *
 * Most of the world is at or near 100%, so the classes are narrow at the top (90, 99) and
 * wide below: the map shows where access is still missing, not small differences among
 * countries where everyone has it.
 */

const SOURCE: StatSource = {
  publisher: 'World Bank',
  shortName: 'World Bank, SDG 7.1.1 Electrification Database',
  dataset:
    'Global Electrification Database (SDG indicator 7.1.1), as published in the World Development Indicators, series EG.ELC.ACCS.ZS (whole population), EG.ELC.ACCS.UR.ZS (urban) and EG.ELC.ACCS.RU.ZS (rural); the data of Tracking SDG7: The Energy Progress Report 2026',
  url: 'https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS',
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  retrievedVia: {
    name: 'open-numbers, ddf--world_bank--world_development_indicators on GitHub (the World Bank’s bulk file of October 2026), at commit 4252d91',
    url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
    what:
      'Its script downloads the World Bank’s bulk file of the World Development Indicators and converts it mechanically into one table per series, writing every number with ten decimals. The values are otherwise unchanged and no gaps are filled.',
  },
  retrieved: '2026-12-21',
  citation:
    'World Bank, Global Electrification Database (SDG 7.1.1), World Development Indicators, series EG.ELC.ACCS.ZS, EG.ELC.ACCS.UR.ZS and EG.ELC.ACCS.RU.ZS, https://data.worldbank.org, CC BY 4.0. Accessed via the bulk file of October 2026.',
  processing:
    'Nothing is recalculated. Every figure is for 2024, the latest year in the source, and is shown as the World Bank publishes it, with one decimal. Regions and income groups, the Channel Islands (which have no country code) and countries that no longer exist are left out. The world figure is the World Bank’s own, for 2024.',
};

const PERCENT: ValueFormat = { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of the population' };

// 135 of 214 countries are at 99% or more; the classes below that are where the story is.
const SCALE: ScaleConfig = { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [25, 50, 75, 90, 99] };

const TOTAL: SeriesOverride = {
  question: 'How many people have electricity?',
  measure:
    'People with access to electricity at home, as a share of the population, in percent (SDG indicator 7.1.1)',
  inSentence: '{value} of people have electricity at home',
  coverage:
    'The 214 countries and territories the World Bank publishes a figure for; all 193 UN member states are among them. Kosovo, Taiwan, American Samoa and Mayotte have no figure. The world figure, 91.9%, is the World Bank’s own for 2024.',
};

const URBAN: SeriesOverride = {
  question: 'How many people in towns and cities have electricity?',
  measure:
    'People in urban areas with access to electricity at home, as a share of the urban population, in percent',
  format: { ...PERCENT, legendUnit: 'percent of the urban population' },
  inSentence: '{value} of people in towns and cities have electricity at home',
  coverage:
    'The 212 countries and territories the World Bank publishes an urban figure for; 191 of the 193 UN member states are among them. North Korea and Grenada have none, nor do Kosovo, Taiwan, American Samoa and Mayotte. The world figure, 97.8%, is the World Bank’s own for 2024.',
  caveats: [
    'What counts as urban is each country’s own definition, so the line between town and countryside is not drawn in the same place everywhere.',
  ],
};

const RURAL: SeriesOverride = {
  question: 'How many people in the countryside have electricity?',
  measure:
    'People in rural areas with access to electricity at home, as a share of the rural population, in percent',
  format: { ...PERCENT, legendUnit: 'percent of the rural population' },
  inSentence: '{value} of people in the countryside have electricity at home',
  coverage:
    'The 209 countries and territories the World Bank publishes a rural figure for for 2024; 188 of the 193 UN member states are among them. North Korea, Grenada, Kiribati, Libya and Mauritania have none for 2024 (Mauritania’s latest is from 2012), nor do Kosovo, Taiwan, American Samoa and Mayotte. Countries with no countryside in the statistics, such as Singapore and Monaco, are shown at 100%. The world figure, 84.9%, is the World Bank’s own for 2024.',
  caveats: [
    'What counts as rural is each country’s own definition, so the line between town and countryside is not drawn in the same place everywhere.',
  ],
};

export const electricityAccess: ValueStatistic = {
  id: 'electricity-access',
  kind: 'value',
  title: 'Access to electricity',
  question: TOTAL.question!,
  hook: 'The share of each country’s people who have electricity at home.',
  category: 'environment-energy',
  tags: ['electricity', 'access to electricity', 'electrification', 'power', 'energy access', 'energy poverty', 'off-grid', 'solar home systems', 'sdg 7.1.1', 'world bank'],
  measure: TOTAL.measure!,
  period: '2024',
  added: '2026-12-21',
  format: PERCENT,
  inSentence: TOTAL.inSentence!,
  // More people with electricity is progress; the page never says best or worst, and the
  // ends are named for what they show.
  direction: 'higher-better',
  extremes: { highest: 'Most with electricity', lowest: 'Fewest with electricity' },
  scale: SCALE,
  sources: [SOURCE],
  dimensions: [
    {
      id: 'area',
      label: 'Area',
      options: [
        { id: 'total', label: 'Whole country' },
        { id: 'urban', label: 'Towns' },
        { id: 'rural', label: 'Countryside' },
      ],
      default: 'total',
    },
  ],
  series: {
    total: TOTAL,
    urban: URBAN,
    rural: RURAL,
  },
  coverage: TOTAL.coverage!,
  caveats: [
    '“Access” means that a household has electricity: a connection to the grid, a mini-grid, or a solar home system big enough to count. It says nothing about how reliable or affordable the supply is: many connected homes get power for only part of the day.',
    'Many figures are modelled. The World Bank builds them from household surveys and censuses, which most low-income countries run only every few years, and fills the years between and after with a model; a new survey can move a country’s figure by several points. Rich countries without such surveys are generally set at 100%.',
    'The figures are revised from one report to the next, as new surveys come in, so they can differ from those in earlier reports and from a country’s own statistics.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
