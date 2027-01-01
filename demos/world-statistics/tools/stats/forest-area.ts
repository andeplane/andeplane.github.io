/**
 * Forest: the staged folder sources/forest-area/ (see its SOURCE.md and CHECKS.md).
 * FAO, Global Forest Resources Assessment 2025 data, in the World Bank's World Development
 * Indicators (AG.LND.FRST.ZS, AG.LND.FRST.K2), retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: { share: 'forest-area-share', change: 'forest-area-change' },
  // From CHECKS.md, read on 2026-12-23. These countries report to the FAO themselves, so the
  // checks are not fully independent. The large changes since 2000 have no reference: none
  // was read. CHECKS.md also compares areas and the FAO report's own changes since 2015.
  references: [
    {
      series: 'share',
      where: 'DE',
      expected: 32.3,
      tolerance: 0.6,
      from: 'Germany, fourth National Forest Inventory (BWI 2022): a share of the whole area, inland water included, so it is lower than a share of the land; the areas in hectares agree within 0.6% (CHECKS.md)',
    },
    {
      series: 'share',
      where: 'FI',
      expected: 74.3,
      tolerance: 0.3,
      from: 'Natural Resources Institute Finland (Luke), National Forest Inventory 2019–2023: 22.6 of 30.4 million hectares of land, by the FAO definition',
    },
    {
      series: 'share',
      where: 'JP',
      expected: 66.7,
      tolerance: 2,
      from: 'Forestry Agency of Japan, Annual Report FY2025, summary: “about two-thirds” of the national land area',
    },
    {
      series: 'change',
      where: 'JP',
      expected: 0,
      tolerance: 0.5,
      from: 'Forestry Agency of Japan, Annual Report FY2025, summary: about 25 million hectares, maintained for over 70 years (a statement, not a published percentage)',
    },
  ],
  noWorld:
    'the World Bank’s world row stops at 2023 (31.1%) and does not match the sum of its own countries; the FAO gives 32% for 2025, which the coverage note says in words',
});
