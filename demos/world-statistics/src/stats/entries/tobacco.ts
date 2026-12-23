import type { SeriesOverride, StatSource, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/tobacco.ts` from the staged folder `sources/tobacco/` (see its
 * SOURCE.md and CHECKS.md).
 *
 * The WHO's estimates of current tobacco use in 2024 (SDG 3.a.1), read from the World Bank's
 * copy in the World Development Indicators. The licence named below is the one the World Bank
 * states for its copy; the WHO's reports carry a stricter one (SOURCE.md, "Licence: read
 * this"). The world figures are the WHO's own, not the World Bank's averages.
 *
 * The three series share one scale on purpose: the contrast between the map of women and the
 * map of men is the story. No country's men are below 5%, and 75 countries' women are.
 */

const SOURCE: StatSource = {
  publisher: 'World Health Organization',
  shortName: 'WHO tobacco use estimates 2025',
  dataset:
    'WHO global report on trends in prevalence of tobacco use 2000–2024 and projections 2025–2030 (October 2025) and Global Health Observatory: current tobacco use, age-standardised, people aged 15 and over (SDG indicator 3.a.1), as republished in the World Bank’s World Development Indicators, series SH.PRV.SMOK (both sexes), SH.PRV.SMOK.FE (women) and SH.PRV.SMOK.MA (men)',
  url: 'https://www.who.int/publications/i/item/9789240116276',
  licence: {
    name: 'CC BY 4.0, as the World Bank labels its copy of the series',
    url: 'https://creativecommons.org/licenses/by/4.0/',
  },
  retrievedVia: {
    name: 'World Bank, World Development Indicators, from the copy kept by open-numbers (ddf--world_bank--world_development_indicators on GitHub, the World Bank’s bulk file of October 2026, at commit 4252d91)',
    url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
    what:
      'The World Bank republishes the WHO’s figure for each country, with one decimal, and adds world averages of its own, which are not used here. The open-numbers script converts the World Bank’s bulk file mechanically into one table per series. The values are otherwise unchanged and no gaps are filled.',
  },
  retrieved: '2026-12-23',
  citation:
    'World Health Organization (2025). WHO global report on trends in prevalence of tobacco use 2000–2024 and projections 2025–2030; Global Health Observatory (SDG 3.a.1). Via World Bank, World Development Indicators (SH.PRV.SMOK, SH.PRV.SMOK.FE, SH.PRV.SMOK.MA), CC BY 4.0.',
  processing:
    'Nothing is recalculated. Every country’s figure is the WHO’s estimate for 2024, the latest year in the source, shown with one decimal as published. Regions and income groups are left out. The world figures are the WHO’s own for 2024, taken from its report and web pages.',
};

const MISSING =
  'It covers 165 of the 193 UN member states, and Palestine. The WHO makes no estimate for a country with fewer than two national surveys from different years. The 28 member states without a figure are Angola, the Central African Republic, Djibouti, Equatorial Guinea, Eritrea, Guinea, Namibia, Somalia, South Sudan, Sudan, Syria, Tajikistan, Yemen, Liechtenstein, Monaco, San Marino, Antigua and Barbuda, Barbados, Dominica, the Dominican Republic, Grenada, Nicaragua, Saint Kitts and Nevis, Saint Vincent and the Grenadines, Suriname, Trinidad and Tobago, Venezuela and Micronesia. Kosovo, Taiwan and other territories have none either.';

const world = (who: string, bank: string) =>
  `${MISSING} The world figure, ${who}, is the WHO’s own. The World Bank’s average of the countries shown here is ${bank}; the reason for the gap is not known.`;

const BOTH: SeriesOverride = {
  question: 'How many adults use tobacco?',
  measure:
    'People aged 15 and over who use tobacco, smoked or smokeless, daily or less often, in percent of all people of that age, age-standardised (SDG indicator 3.a.1)',
  inSentence: '{value} of people aged 15 and over use tobacco',
  coverage: world('19.5%', '20.3%'),
  caveats: [
    'The figure for both sexes lies halfway between those for women and men in every country, as if there were equally many of each. Where most adults are men it is too low for the people who live there: Qatar’s is 12.5%, but would be about 17% if women and men were counted by their numbers in the World Bank’s population data.',
  ],
};

const WOMEN: SeriesOverride = {
  question: 'How many women use tobacco?',
  measure:
    'Women aged 15 and over who use tobacco, smoked or smokeless, daily or less often, in percent of all women of that age, age-standardised',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of women aged 15 and over' },
  inSentence: '{value} of women aged 15 and over use tobacco',
  coverage: world('6.6%', '7.4%'),
  caveats: [
    'North Korea’s 0.0% is a rounded estimate, not proof that no woman there uses tobacco.',
  ],
};

const MEN: SeriesOverride = {
  question: 'How many men use tobacco?',
  measure:
    'Men aged 15 and over who use tobacco, smoked or smokeless, daily or less often, in percent of all men of that age, age-standardised',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of men aged 15 and over' },
  inSentence: '{value} of men aged 15 and over use tobacco',
  coverage: world('32.5%', '33.3%'),
};

export const tobacco: ValueStatistic = {
  id: 'tobacco',
  kind: 'value',
  title: 'Tobacco use',
  question: BOTH.question!,
  hook: 'The share of people aged 15 and over who smoke or use other tobacco.',
  category: 'health',
  tags: ['tobacco', 'smoking', 'smokers', 'cigarettes', 'snus', 'smokeless tobacco', 'chewing tobacco', 'waterpipe', 'health', 'women', 'men', 'sdg 3.a.1', 'who'],
  measure: BOTH.measure!,
  period: '2024, WHO estimates',
  added: '2026-12-23',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of people aged 15 and over' },
  inSentence: BOTH.inSentence!,
  // Tobacco use harms health; it only makes the wording "Nth highest".
  direction: 'higher-worse',
  extremes: { highest: 'Most tobacco use', lowest: 'Least tobacco use' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [5, 10, 20, 30, 40] },
  sources: [SOURCE],
  // The same filter as life expectancy; one scale, so the maps can be compared by eye.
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
  lowCoverageNote:
    'The WHO makes no estimate for a country with fewer than two national surveys of tobacco use from different years, so 28 UN member states have no figure.',
  caveats: [
    'All tobacco counts: cigarettes, cigars, pipes, waterpipes, heated tobacco, snus, snuff and chewing tobacco. E-cigarettes do not, because they contain no tobacco, and the definition does not mention nicotine pouches.',
    'Anyone who uses tobacco now is counted, whether every day or once in a while. The figure does not say how much they use.',
    'These are estimates from a statistical model, not a count. The WHO fits it to each country’s surveys, which are from different years, and fills gaps with information from countries in the same region. Where surveys are few or irregular the uncertainty is large, and small differences between countries mean little. The very lowest and highest figures, such as those for Nigeria, Ghana, Timor-Leste and Lebanon, were not checked against national surveys.',
    'The figures are age-standardised: they show what the share would be if every country had the same mix of ages. That makes countries comparable, but it is not the exact share of the people who live there.',
    'Norway’s 12.9% looks too low. In 2021, 15% of people in Norway aged 16 to 74 used snus daily and 8% smoked daily, according to Statistics Norway. The WHO’s figure, which should include both, was 16.0% for 2020 and 14.4% for 2022, so it seems to leave out many snus users. Sweden’s 20.3% is in line with its own figures for smoking and snus.',
    'National surveys can differ by several points. Indonesia’s own survey of 2021 found that 65.5% of men used tobacco, against 59.3% here.',
    'Men use tobacco more than women nearly everywhere. The gap is widest in Indonesia, where 59.3% of men and 2.7% of women do. Only in Nauru, Andorra and Serbia is the figure for women higher.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, follow Cyprus and Somalia; Somalia has no figure.',
  ],
};
