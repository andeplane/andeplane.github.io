import type { ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/fertility-rate.ts` from the staged folder `sources/fertility-rate/`
 * (see its SOURCE.md and CHECKS.md).
 *
 * The year is 2023, the last year of the UN's estimates, not 2024 as for median age: births
 * fell faster than the UN's projection in many countries, and national registration for
 * 2024 shows the projected figures running high (SOURCE.md).
 */
export const fertilityRate: ValueStatistic = {
  id: 'fertility-rate',
  kind: 'value',
  title: 'Fertility rate',
  question: 'How many children are women having?',
  hook: 'Children per woman at this year’s birth rates, from under one to over six.',
  category: 'people',
  tags: ['fertility', 'fertility rate', 'births', 'birth rate', 'children', 'babies', 'population', 'demography', 'united nations'],
  measure:
    'Total fertility rate in 2023: the number of children a woman would have if she had children at each age at the rate women of that age had them in 2023, as the UN estimates it',
  period: '2023, UN estimate',
  added: '2026-12-21',
  format: { decimals: 2, unit: { one: 'child per woman', other: 'children per woman' }, legendUnit: 'children per woman' },
  inSentence: 'the fertility rate is {value}',
  // Neither a high nor a low rate is good or bad in itself.
  direction: 'neutral',
  extremes: { highest: 'Most children', lowest: 'Fewest children' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 9], breaks: [1.3, 1.6, 2.1, 3, 4.5] },
  sources: [
    {
      publisher: 'United Nations, Department of Economic and Social Affairs, Population Division',
      shortName: 'UN World Population Prospects 2024',
      dataset:
        'World Population Prospects 2024: total fertility rate, live births per woman (indicator TFR), estimates for 2023, with the January 2026 interim update for Togo',
      url: 'https://population.un.org/wpp/',
      licence: { name: 'CC BY 3.0 IGO', url: 'https://creativecommons.org/licenses/by/3.0/igo/' },
      retrievedVia: {
        name: 'DataHub, World Population Prospects data package (datasets/world-population-prospects on GitHub, archive/ at commit 1e906c9)',
        url: 'https://github.com/datasets/world-population-prospects/tree/1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514/archive',
        what:
          'It keeps byte-identical copies of the UN’s own files (WPP2024_Demographic_Indicators_Medium.csv.gz and the update WPP2024_CSV_files_update.zip), with their checksums. The UN files themselves are read, not DataHub’s derived tables.',
      },
      retrieved: '2026-12-21',
      citation:
        'United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition. With the January 2026 interim update for Togo.',
      processing:
        'Nothing is recalculated. The UN’s total fertility rate for 2023 is taken for each of its 237 countries and areas as published (up to four decimals) and shown with two. Togo’s figure is the one of the UN’s January 2026 interim update. Countries are matched by the UN’s own ISO codes; Kosovo is XK.',
    },
  ],
  coverage:
    'Every country and area the UN reports is included, 237 in all, among them territories such as Greenland, Puerto Rico and Hong Kong, which the UN lists separately. The world figure, 2.25, is the UN’s own rate for the world’s women, not an average of the countries.',
  caveats: [
    'This is a snapshot of one year’s births, not a count of the children real women end up with: it adds up the birth rates of women of every age in 2023 as if one woman lived through them all.',
    'About 2.1 children per woman keeps a population the same size in the long run where few children die young; more are needed where many do. Below that level a population shrinks over time unless people move in, though it can keep growing for decades while the large generations already born have children.',
    'This is the UN’s estimate, harmonised across countries, not the figure of each national statistics office. Where births are fully registered the two are close (South Korea 0.72 against 0.721, the United States 1.62 against 1.62), but in some countries they differ by 0.1 or more: for Spain the UN gives 1.21 and the national figure is 1.12, for Romania 1.71 against 1.54.',
    'The year is 2023, the last year the UN estimated. Its figures for 2024 are a projection made before that year’s births were counted, and in many countries births fell faster than projected.',
    'Where births are not fully registered, as in much of Africa and parts of Asia, the figure rests on surveys and censuses that can be several years old, carried forward by the UN’s model.',
    'Very small populations have jumpy figures: Macao (0.66) and Saint Barthélemy (0.80) are among the lowest.',
    'Names and borders follow the map, not the UN’s list. The UN lists Taiwan as a province of China, with figures of its own. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
