/**
 * Women in parliament: the staged folder sources/women-in-parliament/ (see its SOURCE.md and
 * CHECKS.md). Inter-Parliamentary Union, monthly ranking of women in national parliaments, in
 * the World Bank's World Development Indicators (SG.GEN.PARL.ZS), retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

const IPU = 'IPU, Women in parliament in 2025: the year in review, situation on 1 January 2026 (the producer’s own summary; checks the route and the year)';

export default stagedStatistic({
  series: { '': 'women-in-parliament' },
  // From CHECKS.md, read on 2026-12-23. Cuba (57.2 in the IPU's summary, 55.7 here) and
  // Mexico (50.4 against 50.2) do not agree and are explained there, not listed here.
  references: [
    { where: 'GB', expected: (100 * 263) / 650, tolerance: 0.01, from: 'House of Commons Library, SN06652: 263 of 650 members elected at the 2024 general election' },
    { where: 'GB', expected: 40.8, tolerance: 0.4, from: 'House of Commons Library, SN01250, 9 March 2026: 265 women, 40.8%' },
    { where: 'NO', expected: (100 * 69) / 169, tolerance: 0.6, from: 'Stortinget: 69 of 169 elected for 2025–2029; the data has 68, and the tolerance is that one seat' },
    { where: 'world', expected: 27.4, tolerance: 0.2, from: IPU },
    { where: 'RW', expected: 63.8, tolerance: 0.06, from: IPU },
    { where: 'NI', expected: 55, tolerance: 0.06, from: IPU },
    { where: 'BO', expected: 50.8, tolerance: 0.06, from: IPU },
  ],
});
