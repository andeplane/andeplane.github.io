import type { ValueStatistic } from '../types.ts';

/** Built by `tools/stats/life-expectancy.ts`. */
export const lifeExpectancy: ValueStatistic = {
  id: 'life-expectancy',
  kind: 'value',
  title: 'Life expectancy',
  question: 'How long do people live?',
  hook: 'The years a newborn can expect, country by country.',
  category: 'health',
  tags: ['life expectancy', 'mortality', 'longevity', 'age', 'health', 'women', 'men', 'united nations'],
  measure: 'Life expectancy at birth, both sexes combined, in years',
  period: '2025, UN medium projection',
  added: '2026-12-07',
  format: { decimals: 1, unit: { one: 'year', other: 'years' }, legendUnit: 'years' },
  inSentence: 'life expectancy at birth is {value}',
  direction: 'higher-better',
  extremes: { highest: 'Longest', lowest: 'Shortest' },
  scale: { kind: 'sequential', type: 'linear', domain: [40, 95], breaks: [60, 65, 70, 75, 80] },
  // One filter: the UN publishes the figure for both sexes combined and for each sex.
  // The three series share the scale, so the maps can be compared by eye.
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
  series: {
    women: {
      measure: 'Life expectancy at birth, women, in years',
      inSentence: 'life expectancy at birth for women is {value}',
    },
    men: {
      measure: 'Life expectancy at birth, men, in years',
      inSentence: 'life expectancy at birth for men is {value}',
    },
  },
  sources: [
    {
      publisher: 'United Nations, Department of Economic and Social Affairs, Population Division',
      shortName: 'UN World Population Prospects 2024',
      dataset: 'World Population Prospects 2024: life expectancy at birth, both sexes combined and by sex, medium-variant projection for 2025',
      url: 'https://population.un.org/wpp/',
      licence: { name: 'CC BY 3.0 IGO', url: 'https://creativecommons.org/licenses/by/3.0/igo/' },
      retrievedVia: {
        name: 'wpp2024, the UN Population Division’s R data package, version 1.1-3 (PPgp/wpp2024 on GitHub)',
        url: 'https://github.com/PPgp/wpp2024',
        what: 'It holds the UN’s published tables unchanged, as R data files.',
      },
      retrieved: '2026-12-07',
      citation:
        'United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition.',
      processing:
        'Nothing is recalculated. The figures for 2025 are taken as the UN publishes them and shown with one decimal; the figure for both sexes combined is the UN’s own, not an average of the figures for women and men. UN location codes are matched to country codes; Kosovo, which has no ISO number, is matched through the UN’s own code for it.',
    },
  ],
  coverage:
    'Every country and area the UN reports is included, among them territories such as Greenland, Puerto Rico and Hong Kong, which the UN lists separately. The UN lists the Holy See without a figure. The world figure is the UN’s own, not an average of the countries.',
  caveats: [
    'This is a projection, not a measurement. The UN’s estimates end in 2023; 2025 is the middle (“medium”) path of its model, and the real figure will differ.',
    'Life expectancy at birth is the number of years a newborn would live if the death rates of that year stayed the same for their whole life. It summarises one year’s mortality; it is not a forecast for any person.',
    'For countries with few death records the UN’s figures rest on surveys and models, so small differences between countries mean little.',
    'Names and borders follow the map, not the UN’s list. The UN lists Taiwan as a province of China, with figures of its own. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
