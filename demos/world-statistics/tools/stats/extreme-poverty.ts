/**
 * Extreme poverty: the staged folder sources/extreme-poverty/ (see its SOURCE.md and
 * CHECKS.md). World Bank, Poverty and Inequality Platform, as republished in the World
 * Development Indicators (SI.POV.DDAY, SI.POV.LMIC, SI.POV.UMIC), retrieved via
 * open-numbers' ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: {
    '3-00': 'poverty-3-00',
    '4-20': 'poverty-4-20',
    '8-30': 'poverty-8-30',
  },
  // The World Bank's own country briefs (October 2026), read on 2026-12-21. No independent
  // publisher computes poverty at the international lines, so these check the route (the
  // mirror) and the year, not the World Bank's numbers (CHECKS.md).
  references: [
    { series: '3-00', where: 'IN', expected: 2.6, tolerance: 0.15, from: 'World Bank, Poverty & Equity Brief, October 2026: India, 2023' },
    { series: '3-00', where: 'AO', expected: 39.3, tolerance: 0.15, from: 'World Bank, Poverty & Equity Brief, October 2026: Angola, 2018' },
    { series: '3-00', where: 'LS', expected: 41.9, tolerance: 0.15, from: 'World Bank, Poverty & Equity Brief, October 2026: Lesotho, 2017' },
    { series: '4-20', where: 'IR', expected: 7.5, tolerance: 0.15, from: 'World Bank, Poverty & Equity Brief, October 2026: Iran, 2023' },
    { series: '4-20', where: 'IN', expected: 16.1, tolerance: 0.15, from: 'World Bank, Poverty & Equity Brief, October 2026: India, 2023' },
    { series: '8-30', where: 'EG', expected: 58.5, tolerance: 0.15, from: 'World Bank, Poverty & Equity Brief, October 2026: Egypt, 2021' },
    { series: '8-30', where: 'KZ', expected: 15.2, tolerance: 0.15, from: 'World Bank, Poverty & Equity Brief, October 2026: Kazakhstan, 2021' },
  ],
});
