import type { ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/median-age.ts` from the staged folder `sources/median-age/`
 * (see its SOURCE.md and CHECKS.md).
 *
 * The UN publishes median age for both sexes only, so there is no filter. Its figure is
 * about one year below the median that national statistics offices report (CHECKS.md);
 * the gap is the same for every country, so the order and the colours are not affected,
 * and the caveats say so.
 */
export const medianAge: ValueStatistic = {
  id: 'median-age',
  kind: 'value',
  title: 'Median age',
  question: 'How old are the people of each country?',
  hook: 'The age that splits each country’s people into a younger and an older half.',
  category: 'people',
  tags: ['median age', 'age', 'ageing', 'population', 'young', 'old', 'demography', 'united nations'],
  measure: 'Median age of the whole population on 1 July 2024, in years, as the UN defines it',
  period: '2024, UN medium projection',
  added: '2026-12-07',
  format: { decimals: 1, unit: { one: 'year', other: 'years' }, legendUnit: 'years' },
  inSentence: 'the median age is {value}',
  // An old or a young population is neither good nor bad in itself.
  direction: 'neutral',
  extremes: { highest: 'Oldest', lowest: 'Youngest' },
  scale: { kind: 'sequential', type: 'linear', domain: [10, 65], breaks: [20, 25, 30, 35, 40] },
  sources: [
    {
      publisher: 'United Nations, Department of Economic and Social Affairs, Population Division',
      shortName: 'UN World Population Prospects 2024',
      dataset:
        'World Population Prospects 2024: median age of the population on 1 July (indicator MedianAgePop), medium variant, for 2024, with the January 2026 interim update for Togo',
      url: 'https://population.un.org/wpp/',
      licence: { name: 'CC BY 3.0 IGO', url: 'https://creativecommons.org/licenses/by/3.0/igo/' },
      retrievedVia: {
        name: 'DataHub, World Population Prospects data package (datasets/world-population-prospects on GitHub, archive/ at commit 1e906c9)',
        url: 'https://github.com/datasets/world-population-prospects/tree/1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514/archive',
        what:
          'It keeps byte-identical copies of the UN’s own files (WPP2024_Demographic_Indicators_Medium.csv.gz and the update WPP2024_CSV_files_update.zip), with their checksums. The UN files themselves are read, not DataHub’s derived tables.',
      },
      retrieved: '2026-12-07',
      citation:
        'United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition. With the January 2026 interim update for Togo.',
      processing:
        'Nothing is recalculated. The UN’s median age for 2024 is taken for each of its 237 countries and areas as published (four decimals) and shown with one. Togo’s figure is the one of the UN’s January 2026 interim update (18.2 instead of 18.9), which corrects a double adjustment for census undercount. Countries are matched by the UN’s own ISO codes; Kosovo is XK.',
    },
  ],
  coverage:
    'Every country and area the UN reports is included, 237 in all, among them territories such as Greenland, Puerto Rico and Hong Kong, which the UN lists separately. The world figure, 30.6 years, is the UN’s own median age of the world’s population, not an average of the countries; it was not revised for the Togo update, which moves it by far less than a tenth of a year.',
  caveats: [
    'This is the UN’s definition of the median age (World Population Prospects). National statistics offices typically report values about one year higher: Eurostat gives 48.7 years for Italy and 39.4 for Ireland on 1 January 2024, the U.S. Census Bureau 39.1 for the United States in July 2024. The gap is close to one year for every country, so the order of the countries and the colours of the map are the same either way.',
    'This is a projection, not a measurement. The UN’s estimates end in 2023; 2024 is the first year of the middle (“medium”) path of its model, and the real figure will differ a little.',
    'Very small populations can have extreme figures: Vatican City (the Holy See), with about 500 people by the UN’s count, is the oldest at 58.7 years, ahead of Monaco, with about 39,000, at 54.0.',
    'Names and borders follow the map, not the UN’s list. The UN lists Taiwan as a province of China, with figures of its own. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
