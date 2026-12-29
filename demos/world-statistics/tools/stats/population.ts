/**
 * Population: the staged folder sources/population/ (see its SOURCE.md and CHECKS.md). UN World
 * Population Prospects 2024, TPopulation1July (staged in people) and PopDensity for 2025, with
 * the January 2026 interim update for Togo; the UN's own files, retrieved via DataHub's
 * datasets/world-population-prospects at commit 1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514.
 */
import type { StatBuilder } from '../lib/builder.ts';
import { stagedStatistic } from '../lib/staged.ts';

const staged = stagedStatistic({
  series: { total: 'population-total', density: 'population-density' },
  // From CHECKS.md, read on 2026-12-29: national statistics offices. The UN's 2025 figure is a
  // projection made in 2024, so each tolerance covers the difference CHECKS.md explains: a
  // small one where the UN and the office agree on the past (Norway, Japan), a larger one where
  // the office has since revised it (Germany's 2022 census, the US immigration estimates) or
  // counts at another date (China, end of 2024).
  references: [
    { series: 'total', where: 'NO', expected: 5606944, tolerance: 30000, from: 'Statistics Norway, population on 1 July 2025 (start of the third quarter)' },
    { series: 'total', where: 'JP', expected: 122973000, tolerance: 500000, from: 'Statistics Bureau of Japan, 2025 Population Census, basic complete tabulation: 122,973 thousand on 1 October 2025' },
    { series: 'total', where: 'DE', expected: 83491249, tolerance: 800000, from: 'Destatis, population on 30 June 2025 (based on the 2022 census)' },
    { series: 'total', where: 'US', expected: 341784857, tolerance: 6000000, from: 'US Census Bureau, Vintage 2025 estimate for 1 July 2025' },
    { series: 'total', where: 'CN', expected: 1408280000, tolerance: 12000000, from: 'National Bureau of Statistics of China, 2024 Statistical Communiqué: 1,408.28 million at the end of 2024' },
    // 5,606,944 people on Statistics Norway's mainland land area of 304,034 km².
    { series: 'density', where: 'NO', expected: 18.44, tolerance: 0.2, from: 'Statistics Norway: population on 1 July 2025 divided by the land area of mainland Norway (304,034 km²)' },
  ],
});

/**
 * The density keeps the source's world figure. For the number of people it is the world's total, which the page
 * would call an average and set beside each country; it gets none.
 */
const build: StatBuilder = async (context) => {
  const result = await staged(context);
  const { aggregates: _world, ...total } = result.series['total']!;
  return {
    ...result,
    series: { ...result.series, total },
    notes: [...(result.notes ?? []), 'the total carries no world figure: it is a world total, which the page would call an average'],
  };
};

export default build;
