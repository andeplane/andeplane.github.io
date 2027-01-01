import type { SeriesOverride, StatSource, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/university-degrees.ts` from the staged folder
 * `sources/university-degrees/` (see its SOURCE.md and CHECKS.md).
 *
 * The numbers are the UNESCO Institute for Statistics' (UIS), read from the World Bank's
 * copy in the World Development Indicators. The licence named below is the UIS's own
 * (CC BY-SA 4.0, which adds share-alike), the stricter of the two; the World Bank labels its
 * copy CC BY 4.0 (SOURCE.md, "Licence: read this").
 *
 * The line is drawn at a bachelor's degree (ISCED 6), not at "tertiary" (ISCED 5), because
 * that is what "a university degree" means to most readers. Countries sort their
 * qualifications differently, so several figures jump from one year to the next; they are
 * shown as published and the clearest cases are named in the caveats.
 */

const SOURCE: StatSource = {
  publisher: 'UNESCO Institute for Statistics (UIS)',
  shortName: 'UNESCO Institute for Statistics',
  dataset:
    'Educational attainment: at least a bachelor’s or equivalent degree (ISCED 2011 level 6 or higher), population aged 25 and over, as republished in the World Bank’s World Development Indicators, series SE.TER.CUAT.BA.ZS (both sexes), SE.TER.CUAT.BA.FE.ZS (women) and SE.TER.CUAT.BA.MA.ZS (men); UIS bulk file of February 2026',
  url: 'https://databrowser.uis.unesco.org/',
  licence: {
    name: 'CC BY-SA 4.0, the UIS’s licence for its data (the World Bank labels its copy CC BY 4.0); the figures on this map are shared under the same licence',
    url: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  retrievedVia: {
    name: 'World Bank, World Development Indicators, from open-numbers, ddf--world_bank--world_development_indicators on GitHub (the World Bank’s bulk file of October 2026), at commit 4252d91',
    url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
    what:
      'The World Bank republishes the UIS’s figure for each country and year. open-numbers’ script downloads the World Bank’s bulk file and converts it mechanically into one table per series, writing every number with ten decimals. The values are otherwise unchanged and no gaps are filled.',
  },
  retrieved: '2026-12-23',
  citation:
    'UNESCO Institute for Statistics (UIS), https://databrowser.uis.unesco.org, via World Bank, World Development Indicators (series SE.TER.CUAT.BA.ZS, SE.TER.CUAT.BA.FE.ZS and SE.TER.CUAT.BA.MA.ZS), CC BY 4.0. Accessed via the bulk file of October 2026.',
  processing:
    'Nothing is recalculated. Each country has its latest figure from 2015 on; a country’s detail says which year. Older figures are left out. The values are stored as published and shown with one decimal. The source gives no world figure, and none is computed here.',
};

const COVERAGE =
  'Every country and territory with a figure from 2015 or later is included, among them Aruba, Bermuda, the Cayman Islands, Curaçao, New Caledonia, Palestine, Puerto Rico and the Turks and Caicos Islands. Thirteen member states have no figure at all: Equatorial Guinea, Eritrea, Gabon, Libya, Liechtenstein, Monaco, Morocco, Nicaragua, North Korea, Peru, Saint Kitts and Nevis, Saint Vincent and the Grenadines, and Syria. Four have only an older one: Barbados (2000), South Sudan (2008), Micronesia and Yemen (2014). Zimbabwe is left out because its figures contradict each other (see “What to keep in mind”). Kosovo, Hong Kong and Macao have none, and Taiwan is not in the World Bank’s data. The source gives no world figure.';

const BOTH: SeriesOverride = {
  question: 'How many adults have a university degree?',
  measure:
    'People aged 25 and over with at least a bachelor’s or equivalent degree, as a share of all people of that age, in percent',
  period: 'Latest available, 2015–2024 (2022 or later for 134 of 183)',
  inSentence: '{value} of people aged 25 and over have a university degree',
  coverage: COVERAGE,
};

const WOMEN: SeriesOverride = {
  question: 'How many women have a university degree?',
  measure:
    'Women aged 25 and over with at least a bachelor’s or equivalent degree, as a share of all women of that age, in percent',
  period: 'Latest available, 2015–2024 (2022 or later for 134 of 183)',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of women aged 25 and over' },
  inSentence: '{value} of women aged 25 and over have a university degree',
  coverage: COVERAGE,
};

const MEN: SeriesOverride = {
  question: 'How many men have a university degree?',
  measure:
    'Men aged 25 and over with at least a bachelor’s or equivalent degree, as a share of all men of that age, in percent',
  period: 'Latest available, 2015–2024 (2022 or later for 133 of 183)',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of men aged 25 and over' },
  inSentence: '{value} of men aged 25 and over have a university degree',
  coverage: `${COVERAGE} For Canada, Croatia and Samoa the latest figure for men is older than the one for women.`,
};

export const universityDegrees: ValueStatistic = {
  id: 'university-degrees',
  kind: 'value',
  title: 'University degrees',
  question: BOTH.question!,
  hook: 'The share of people aged 25 and over with at least a bachelor’s degree.',
  category: 'education',
  tags: ['university', 'university degree', 'degree', 'bachelor', 'graduates', 'higher education', 'tertiary education', 'educational attainment', 'college', 'women', 'men', 'isced', 'unesco'],
  measure: BOTH.measure!,
  period: BOTH.period!,
  added: '2026-12-23',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of people aged 25 and over' },
  inSentence: BOTH.inSentence!,
  // A low figure can mean few graduates or a strong system of vocational colleges that sits
  // just below the line, as in Austria: the page does not take a side.
  direction: 'neutral',
  extremes: { highest: 'Most graduates', lowest: 'Fewest graduates' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [5, 10, 15, 25, 35] },
  sources: [SOURCE],
  leftOut: {
    ZW: 'Zimbabwe is left out of this map. UNESCO’s figure falls from 5.7% in 2019 to 1.0% in 2021 and is 1.1% for 2023, while 17.4% are counted once shorter programmes are included, so it cannot be right for every year.',
  },
  // The same filter as life expectancy; the three series share the scale, so the maps can
  // be compared by eye.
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
  series: { both: BOTH, women: WOMEN, men: MEN },
  coverage: BOTH.coverage!,
  caveats: [
    'Only a bachelor’s degree or higher counts. Shorter programmes after secondary school, such as American associate degrees and many vocational college diplomas, do not, so the figures are lower than in rankings of “tertiary education”. With those included, Russia goes from 41.2% to 64.1% (2021), Canada from 29.3% to 49.3% (2021), the United States from 39.1% to 49.8% (2024), Austria from 14.9% to 28.5% (2021) and China from 7.7% to 16.1% (2020). National statistics may draw the line elsewhere too: Statistics Norway’s “university and college education”, which includes shorter programmes, covers 42% of people aged 25 and over in 2025, against 32.2% (2023) here.',
    'Countries do not all place the same kind of qualification at the same level, and the source itself warns against close comparisons. Small differences between countries mean little.',
    'Some figures cannot be right for every year, because the share of adults with a degree changes slowly. Zimbabwe is left out for that reason: its figure falls from 5.7% in 2019 to 1.0% in 2021 and is 1.1% for 2023, while 17.4% are counted once shorter programmes are included. Other jumps are shown as published: Sri Lanka went from 0.9% to 5.4% in one year, South Africa from 7.0% to 14.4% and Nigeria from 3.8% to 10.6%; Timor-Leste went from 7.4% in 2016 to 20.4% in 2022.',
    'It counts everyone aged 25 and over, so it describes several generations. Where universities have grown quickly, young adults are far more likely to have a degree than the figure suggests.',
    'It counts the people who live in a country, wherever they studied. In Qatar 49.1% of women but 25.3% of men have a degree, and Bahrain, Kuwait and Oman have similar gaps; the many men who have come there to work are a likely reason.',
    'Women are ahead in just over half of the countries. The widest gaps are Qatar, Norway and Iceland, where women lead by about 14 to 24 percentage points, and Japan, where men lead by 18.',
    'The figures come from censuses, household surveys and labour force surveys of different years, from 2015 to 2024. An older figure is probably too low today: Burundi’s, the lowest, is from 2017.',
    'It says nothing about the quality of the education or whether people use it at work.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
