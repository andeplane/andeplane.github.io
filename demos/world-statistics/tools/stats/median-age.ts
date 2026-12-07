/**
 * Median age: the staged folder sources/median-age/ (see its SOURCE.md and CHECKS.md).
 * UN World Population Prospects 2024, indicator MedianAgePop for 2024, with the January 2026
 * interim update for Togo; the UN's own files, retrieved via DataHub's
 * datasets/world-population-prospects at commit 1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: { '': 'median-age' },
  // From CHECKS.md: national and European statistics offices. They use the textbook median,
  // which comes out about one year above the UN's convention for every country (CHECKS.md,
  // derivation cross-check: +1.00 ± 0.004 years), and Eurostat counts on 1 January, not 1 July.
  // So the UN figure is expected to lie 0.6 to 1.2 years below each of them; a tolerance
  // of 1.2 years allows for that and nothing more.
  // (CHECKS.md also compares the EU-27, which is not a country of the map, and names no
  // official figure for Japan, Niger or Norway; those are left out.)
  references: [
    { where: 'IT', expected: 48.7, tolerance: 1.2, from: 'Eurostat, median age on 1 January 2024 (news release 21 February 2025)' },
    { where: 'IE', expected: 39.4, tolerance: 1.2, from: 'Eurostat, median age on 1 January 2024 (news release 21 February 2025)' },
    { where: 'US', expected: 39.1, tolerance: 1.2, from: 'U.S. Census Bureau, Vintage 2024 population estimates, July 2024' },
  ],
});
