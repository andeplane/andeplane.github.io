/**
 * University degrees: the staged folder sources/university-degrees/ (see its SOURCE.md and
 * CHECKS.md). UNESCO Institute for Statistics, people aged 25 and over with at least a
 * bachelor's or equivalent degree, as republished in the World Development Indicators
 * (SE.TER.CUAT.BA.ZS, .FE.ZS, .MA.ZS), retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

const CENSUS =
  'U.S. Census Bureau, Educational Attainment in the United States: 2024 (Current Population Survey, Annual Social and Economic Supplement), people aged 25 and over with a bachelor’s degree or higher, tip sheet of 3 September 2025';

export default stagedStatistic({
  series: {
    both: 'university-degrees-both',
    women: 'university-degrees-women',
    men: 'university-degrees-men',
  },
  // From CHECKS.md, read on 2026-12-23. The same ages and the same level as the statistic.
  references: [
    { series: 'women', where: 'US', expected: 40.1, tolerance: 0.6, from: `${CENSUS}: women 40.1%` },
    { series: 'men', where: 'US', expected: 37.1, tolerance: 0.6, from: `${CENSUS}: men 37.1%` },
    {
      series: 'both',
      where: 'SG',
      // The page gives a range for the two sexes, not a total: the total lies inside it.
      expected: 36.5,
      tolerance: 1.5,
      from: 'Singapore Department of Statistics, Statistics Singapore Newsletter, Issue 2, 2022: residents aged 25 and over with university qualifications, 35–38 per cent among males and females in 2021 (the figure built is for 2022)',
    },
  ],
  drop: {
    ZW: 'the series contradicts itself: 5.7% in 2019, 1.0% in 2021, 1.1% in 2023, with 17.4% at short-cycle level or higher (CHECKS.md, section 4)',
  },
  noWorld: 'the World Development Indicators carry no world or regional figure for this series',
});
