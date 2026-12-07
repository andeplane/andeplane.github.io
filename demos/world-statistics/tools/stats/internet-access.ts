/**
 * Internet access: the staged folder sources/internet-access/ (see its SOURCE.md and CHECKS.md).
 * ITU's World Telecommunication/ICT Indicators Database, retrieved via the World Bank's
 * World Development Indicators (IT.NET.USER.ZS), archived by DataHub in
 * datasets/internet-users-by-country at commit 15118525f2d9f0d44dc63651efbb2f60a7b4c10f.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: { '': 'internet-users-pct' },
  // Only the first figure is from a body other than ITU. CHECKS.md has no second
  // independent national figure: most national figures are the very numbers ITU
  // republishes. The other two are ITU's own publications, a check of the column, year
  // and unit, not of ITU's method.
  //
  // Left out, as not like-for-like: Eurostat's 93% for the EU in 2024 (people aged 16-74,
  // and the World Bank publishes no EU figure to compare it with), and ITU's 76% for the
  // world in 2026 (another year).
  references: [
    // Communications Usage Trend Survey: "2024年のインターネット利用率（個人）は85.6％".
    { where: 'JP', expected: 85.6, tolerance: 0.5, from: 'Ministry of Internal Affairs and Communications (Japan), White Paper on Information and Communications 2025, 2024' },
    // ITU's own world estimate; the World Bank computes its world figure from the countries,
    // so the two may differ by about a point.
    { where: 'world', expected: 72.3, tolerance: 1.5, from: 'ITU, Key ICT indicator aggregates, November 2026 (Facts and Figures 2026), world 2024' },
    // The value ITU's previous release gives for Germany in 2024, with the Federal
    // Statistical Office as its source.
    { where: 'DE', expected: 93.5, tolerance: 0.5, from: 'ITU SDG indicator 17.8.1 workbook, 2025 release: Germany 2024, source Federal Statistical Office (Destatis)' },
  ],
});
