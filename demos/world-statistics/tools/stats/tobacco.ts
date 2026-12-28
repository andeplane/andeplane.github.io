/**
 * Tobacco use: the staged folder sources/tobacco/ (see its SOURCE.md and CHECKS.md). World
 * Health Organization, current tobacco use among people aged 15 and over in 2024 (SDG 3.a.1),
 * as republished in the World Development Indicators (SH.PRV.SMOK, .FE, .MA), retrieved via
 * open-numbers' ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5. The world figures are the WHO's own.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: { both: 'tobacco-both', women: 'tobacco-women', men: 'tobacco-men' },
  // From CHECKS.md, read on 2026-12-23. No survey measures exactly what the WHO estimates, so
  // each tolerance follows from a stated difference in definition. The world figures are not
  // tested: they were typed in from the WHO's own pages. Figures that disagree (Norway,
  // Indonesia's men) are in CHECKS.md and in the caveats, not here.
  references: [
    {
      series: 'both',
      where: 'US',
      // Without e-cigarettes the share is at most 18.7 and at least 18.7 − 4.5 = 14.2.
      expected: 16.45,
      tolerance: 2.25,
      from: 'CDC, MMWR 72(18), 2023: 18.7% of adults aged 18 and over used any tobacco product in 2021 with e-cigarettes (4.5%) included, so between 14.2% and 18.7% without them',
    },
    {
      series: 'both',
      where: 'SE',
      // 5.4 + (22 + 10) / 2: users of both counted twice, occasional users left out.
      expected: 21.4,
      tolerance: 1.5,
      from: 'Public Health Agency of Sweden, 2024, ages 16–84: 5.4% smoke daily, 22% of men and 10% of women use snus daily, added up here (a ballpark: shows that snus is counted)',
    },
    {
      series: 'men',
      where: 'FI',
      // Daily use only (lower), but e-cigarettes and nicotine pouches included (higher).
      expected: 23,
      tolerance: 2.5,
      from: 'Finnish Institute for Health and Welfare (THL), 2024: 23% of men aged 20–64 used at least one tobacco or nicotine product daily',
    },
    {
      series: 'women',
      where: 'ID',
      // Three years earlier and not age-standardised; the WHO's series fell from 3.3 (2020) to 2.7 (2024).
      expected: 3.3,
      tolerance: 0.7,
      from: 'Ministry of Health of Indonesia with WHO, Global Adult Tobacco Survey 2021: 3.3% of women aged 15 and over used tobacco',
    },
  ],
});
