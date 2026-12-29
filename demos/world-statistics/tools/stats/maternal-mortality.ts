/**
 * Maternal mortality: the staged folder sources/maternal-mortality/ (see its SOURCE.md and
 * CHECKS.md). UN Maternal Mortality Estimation Inter-Agency Group, Trends in maternal mortality
 * 2000 to 2023 (2025), as republished in the World Development Indicators (SH.STA.MMRT),
 * retrieved via open-numbers' ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: { '': 'maternal-mortality' },
  // From CHECKS.md, read on 2026-12-29. The report itself (the publisher's own figures, read
  // separately from the World Bank's copy) and two national counts. National counts come from
  // death registration with corrections of their own, not from the model, so they get a
  // tolerance that covers the stated difference in method and nothing more.
  references: [
    { where: 'world', expected: 197, tolerance: 0.5, from: 'Trends in maternal mortality 2000 to 2023 (WHO, 2025), executive summary: global MMR 197 in 2023' },
    { where: 'NG', expected: 993, tolerance: 0.5, from: 'Trends in maternal mortality 2000 to 2023 (WHO, 2025), executive summary: Nigeria 993 (UI 718 to 1540)' },
    // Registered deaths within 42 days; the model gives 17 (80% range 13 to 21).
    { where: 'US', expected: 18.6, tolerance: 2.5, from: 'CDC National Center for Health Statistics, Maternal mortality rates in the United States, 2023 (Health E-Stat 100): 18.6' },
    // The ministry's ratio corrects registered deaths by a fixed 34.3% where it applies; the model's 80% range is 52 to 88.
    { where: 'BR', expected: 55.3, tolerance: 13, from: 'Ministério da Saúde, Nota Técnica Conjunta 227/2025: RMM 55.3 in 2023 (corrected surveillance ratio)' },
  ],
});
