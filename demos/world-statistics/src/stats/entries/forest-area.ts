import type { SeriesOverride, StatSource, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/forest-area.ts` from the staged folder `sources/forest-area/` (see its
 * SOURCE.md and CHECKS.md).
 *
 * The FAO's forest figures (Global Forest Resources Assessment 2025), read from the World
 * Bank's copy in the World Development Indicators. One filter, the measure: the share of the
 * land area (default, 2024) or the change in forest area from 2000 to 2025.
 *
 * The change is worked out by `fetch.py` from the areas of the two years and leaves out
 * places with less than 50 km² of forest in 2000, where a few square kilometres make a huge
 * percentage. Only sequential scales exist, so 0 is one of its class boundaries: a loss and
 * a gain are never in one class.
 *
 * There is no world figure: the World Bank's row stops at 2023 and does not match the sum of
 * its own countries (SOURCE.md). The coverage notes give the FAO's figure in words.
 */

const SOURCE: StatSource = {
  publisher: 'Food and Agriculture Organization of the United Nations (FAO)',
  shortName: 'FAO Forest Resources Assessment 2025',
  dataset:
    'Global Forest Resources Assessment 2025 data, as published in FAOSTAT (Land Use) and republished in the World Bank’s World Development Indicators, series AG.LND.FRST.ZS (percent of land area) and AG.LND.FRST.K2 (square kilometres)',
  url: 'https://www.fao.org/faostat/en/#data/RL',
  licence: {
    name: 'CC BY 4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
  },
  retrievedVia: {
    name: 'World Bank, World Development Indicators, from the copy kept by open-numbers (ddf--world_bank--world_development_indicators on GitHub, the World Bank’s bulk file of October 2026, at commit 4252d91)',
    url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
    what:
      'The World Bank republishes the FAO’s forest area for each country and gives it as a share of the land area. The open-numbers script converts the World Bank’s bulk file mechanically into one table per series. The values are otherwise unchanged and no gaps are filled.',
  },
  retrieved: '2026-12-23',
  citation:
    'Food and Agriculture Organization of the United Nations (FAO), Global Forest Resources Assessment 2025 data, FAOSTAT Land Use. Via World Bank, World Development Indicators (AG.LND.FRST.ZS, AG.LND.FRST.K2), CC BY 4.0.',
  processing:
    'The shares are shown as published, with one decimal: for 2024, or for 2023 in the four places whose series ends there. The change is worked out here from the published areas: the forest area in 2025 divided by the area in 2000, minus one, in percent. Places with less than 50 square kilometres of forest in 2000 are left out of the change. Regions and income groups, the Channel Islands (which have no country code) and countries that no longer exist are left out of both.',
};

const NEVER = 'Taiwan, Hong Kong, Macao, Kosovo and Mayotte have no figure, nor do territories the World Bank does not list, such as French Guiana.';

const SHARE: SeriesOverride = {
  question: 'How much of the land is forest?',
  measure: 'Forest area as a share of the land area, lakes and rivers not counted, in percent',
  period: 'Latest available, 2023–2024 (2024 for 209 of 213)',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of the land area' },
  inSentence: 'forest covers {value} of the land',
  extremes: { highest: 'Most forested', lowest: 'Least forested' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [5, 15, 30, 45, 60] },
  coverage: `All UN member states and 20 other countries and areas. Gibraltar, Monaco, Nauru and Nicaragua have their figure for 2023, the rest for 2024. ${NEVER} The map shows no world figure, because the World Bank’s stops at 2023 and does not match the sum of its countries. The FAO puts the world’s forest at 4.14 billion hectares in 2025, 32% of the land.`,
  caveats: [
    'A high share is not the same as a large forest. Micronesia, at the top with 92.1%, has 645 square kilometres of it. More than half of the world’s forest (54%) is in five countries with lower shares: Russia, Brazil, Canada, the United States and China, according to the FAO.',
    'At the bottom are very small places such as Monaco and Gibraltar, Greenland, and dry countries such as Egypt, Oman and Libya. A figure of 0.0% can be a rounded one: Egypt has 41 square kilometres of forest.',
    'National figures can use another base. Germany’s forest inventory gives 32.3% for 2022, as a share of the whole country with its lakes and rivers; here it is 32.8%, as a share of the land alone.',
    'Nicaragua’s figure falls from 40.3% in 2022 to 25.8% in 2023, the year shown. No other country’s forest falls by nearly as much in a single year, so this looks like a revision of the figures. The source does not explain it.',
  ],
};

const CHANGE: SeriesOverride = {
  question: 'How much has the forest grown or shrunk since 2000?',
  measure: 'Change in forest area from 2000 to 2025, as a percentage of the forest area in 2000',
  period: '2025, compared with 2000',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent change' },
  inSentence: 'the forest area changed by {value} between 2000 and 2025',
  extremes: { highest: 'Largest gain', lowest: 'Largest loss' },
  // 0 is a boundary, so a loss and a gain are never in one class.
  scale: { kind: 'sequential', type: 'linear', domain: [-100, 150], breaks: [-20, -5, 0, 5, 20] },
  coverage: `176 of the 193 UN member states and 11 other countries and areas. Fifteen places with less than 50 square kilometres of forest in 2000 are left out, because a few square kilometres there make a huge percentage (Bahrain’s would be 219%): Aruba, Bahrain, Bermuda, Egypt, the Faroe Islands, Greenland, the Isle of Man, Kiribati, Kuwait, Malta, the Maldives, Oman, Qatar, San Marino and Tuvalu. Serbia, Montenegro, Sudan, South Sudan, Curaçao, Sint Maarten and St. Martin have no figure for 2000; Nicaragua, Monaco, Gibraltar and Nauru have none for 2025. ${NEVER} The map shows no world figure. According to the FAO the world lost 4.12 million hectares of forest a year, net, from 2015 to 2025, down from 10.7 million a year in the 1990s.`,
  leftOut: {
    ...Object.fromEntries(
      ['AW', 'BH', 'BM', 'EG', 'FO', 'GL', 'IM', 'KI', 'KW', 'MT', 'MV', 'OM', 'QA', 'SM', 'TV'].map((code) => [
        code,
        'Left out of this map: it had less than 50 square kilometres of forest in 2000, so a few square kilometres more or less would make a huge percentage. Its share of land is on the other map.',
      ]),
    ),
    ...Object.fromEntries(
      ['RS', 'ME', 'SD', 'SS', 'CW', 'SX', 'MF'].map((code) => [
        code,
        'Left out of this map: the source has no figure for 2000 to compare with. Its share of land is on the other map.',
      ]),
    ),
    ...Object.fromEntries(
      ['NI', 'MC', 'GI', 'NR'].map((code) => [
        code,
        'Left out of this map: the source has no figure for 2025. Its share of land is on the other map.',
      ]),
    ),
  },
  caveats: [
    'This is a percentage of each country’s own forest in 2000, not of its land. Iceland, at the top with 90.8%, went from 322 to 615 square kilometres, and forest still covers only 0.6% of its land. Brazil lost 13.3%, but that is 746,000 square kilometres, more than any other country here.',
    'The change is net: new forest is set against forest lost. Because planted forest counts as much as natural forest, a small loss or a gain can hide natural forest that has been cleared.',
    'A change can come from better or newer measurements as well as from the forest itself. A change of exactly 0.0% can mean that nothing new was measured: 12 countries and areas, among them Afghanistan, Iran, Jordan and Yemen, have the same area for every year from 2000 to 2025.',
    'The colours run along one scale, from the largest loss to the largest gain; a loss has no colour of its own. 0% is one of the class boundaries, so countries that lost forest are never in the same class as those that gained it. Countries with no change are in the class of the small gains.',
  ],
};

export const forestArea: ValueStatistic = {
  id: 'forest-area',
  kind: 'value',
  title: 'Forest',
  question: SHARE.question!,
  hook: 'The share of each country’s land under forest, and how it has changed since 2000.',
  category: 'environment-energy',
  tags: ['forest', 'forests', 'forest area', 'trees', 'woodland', 'deforestation', 'reforestation', 'afforestation', 'rainforest', 'land use', 'nature', 'sdg 15.1.1', 'fao'],
  measure: SHARE.measure!,
  period: SHARE.period!,
  added: '2026-12-23',
  format: SHARE.format!,
  inSentence: SHARE.inSentence!,
  // How much forest a country has is mostly a matter of its climate, and a change in the net
  // area does not say what was lost or planted: the page does not take a side.
  direction: 'neutral',
  extremes: SHARE.extremes!,
  scale: SHARE.scale!,
  sources: [SOURCE],
  dimensions: [
    {
      id: 'measure',
      label: 'Measure',
      options: [
        { id: 'share', label: 'Share of land' },
        { id: 'change', label: 'Since 2000' },
      ],
      default: 'share',
    },
  ],
  series: { share: SHARE, change: CHANGE },
  coverage: SHARE.coverage!,
  caveats: [
    'Forest here means land of more than half a hectare where trees that can grow to at least five metres cover more than a tenth of the ground. Planted forest counts, rubber plantations included. Orchards, trees among crops and city parks do not. Land that has been cleared still counts if the forest is expected to grow back.',
    'It says nothing about the state of the forest: how old, dense or rich in species it is, or whether it is natural or planted.',
    'Countries report to the FAO, and some measure their forests more often and more recently than others. The years between reports are filled in: from 2020 to 2025 the area runs in a straight line in every country that has figures up to 2025, so the figure for a single year is not a measurement of that year.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
