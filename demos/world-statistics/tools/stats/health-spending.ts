/**
 * Health spending: the staged folder sources/health-spending/ (see its SOURCE.md and CHECKS.md).
 * World Health Organization, Global Health Expenditure Database (December 2025), as
 * republished in the World Development Indicators (SH.XPD.CHEX.PP.CD, SH.XPD.CHEX.GD.ZS),
 * retrieved via open-numbers' ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: { 'per-person': 'health-spending-per-person', share: 'health-spending-gdp' },
  // From CHECKS.md, read on 2026-12-29: national health accounts that follow the same system
  // (SHA 2011, current spending) and the WHO's own world figure. Germany's and the United
  // States' national figures include investment and are not used here.
  references: [
    { series: 'share', where: 'GB', expected: 11.0, tolerance: 0.3, from: 'Office for National Statistics, UK Health Accounts 2023 and 2024: 11.0% of GDP in 2023' },
    { series: 'share', where: 'SE', expected: 11.2, tolerance: 0.3, from: 'Statistics Sweden, System of Health Accounts 2023: 11.2% of GDP' },
    // Statistics Norway revised its national accounts in 2026, raising GDP; the WHO's figure predates it.
    { series: 'share', where: 'NO', expected: 8.9, tolerance: 0.7, from: 'Statistics Norway, health accounts 2023 (published 30 April 2026): 8.9% of GDP' },
    { series: 'share', where: 'world', expected: 10, tolerance: 0.5, from: 'WHO Health Accounts Team, GHED 2025 launch, 26 November 2025: global health spending US$ 10.6 trillion in 2023, 10% of global GDP' },
  ],
});
