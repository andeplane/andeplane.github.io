/**
 * Internet access: the staged folder sources/internet-access/ (see its SOURCE.md and
 * CHECKS.md). ITU's "individuals using the Internet" (SDG 17.8.1), retrieved via the World
 * Bank's World Development Indicators (IT.NET.USER.ZS) as archived by DataHub in
 * datasets/internet-users-by-country at commit 15118525f2d9f0d44dc63651efbb2f60a7b4c10f.
 */
import { stagedStatistic } from '../lib/staged.ts';

const ITU_SDG = 'ITU’s own SDG 17.8.1 workbook (2025 release), country data for 2024';

export default stagedStatistic({
  series: { '': 'internet-users-pct' },
  // From CHECKS.md. One figure is from another official body and is like for like (Japan).
  // The others check the route: the World Bank's copy against the ITU's own files. No
  // second body measures internet use for the whole world, and Eurostat's 93% for the EU
  // (ages 16–74) has no counterpart here, because the World Bank publishes no EU figure.
  // Hungary is left out: the ITU's workbook has 91.5, this later release 93.8, a revision.
  references: [
    {
      where: 'JP',
      expected: 85.6,
      tolerance: 0.5,
      from: 'Ministry of Internal Affairs and Communications (Japan), White Paper 2025, Communications Usage Trend Survey: individuals using the internet, 2024',
    },
    // The ITU's world estimate and the World Bank's weighted average are computed
    // separately from the same country figures; they differ by 1.1 points for 2024.
    {
      where: 'world',
      expected: 72.3,
      tolerance: 1.5,
      from: 'ITU, Key ICT indicator aggregates (November 2026, for Facts and Figures 2026): the ITU’s own world estimate for 2024; the staged figure is the World Bank’s aggregate',
    },
    { where: 'DE', expected: 93.5, tolerance: 0.1, from: ITU_SDG },
    { where: 'LU', expected: 98.8, tolerance: 0.1, from: ITU_SDG },
    { where: 'OM', expected: 95.3, tolerance: 0.1, from: ITU_SDG },
    { where: 'TR', expected: 87.3, tolerance: 0.1, from: ITU_SDG },
  ],
});
