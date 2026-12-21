/**
 * Fertility rate: the staged folder sources/fertility-rate/ (see its SOURCE.md and CHECKS.md).
 * UN World Population Prospects 2024, indicator TFR for 2023 (the last estimate year), with
 * the January 2026 interim update for Togo; the UN's own files, retrieved via DataHub's
 * datasets/world-population-prospects at commit 1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514.
 */
import { stagedStatistic } from '../lib/staged.ts';

// From CHECKS.md: each country's own registered-birth rate for 2023 (same definition, same
// year), as compiled from national statistics offices and Eurostat in the World Bank's World
// Development Indicators (SP.DYN.TFRT.IN). Only countries whose WDI figure is not the UN's
// figure passed through are used. The UN harmonises and smooths, so a few hundredths of a
// child either way are expected; 0.03 allows that and nothing more. Spain, Germany and
// Romania, where the two disagree by 0.05 to 0.17, are named in a caveat instead.
const FROM = 'as compiled in the World Bank’s World Development Indicators (SP.DYN.TFRT.IN), 2023';
export default stagedStatistic({
  series: { '': 'fertility-rate' },
  references: [
    { where: 'KR', expected: 0.721, tolerance: 0.03, from: `Statistics Korea, ${FROM}` },
    { where: 'JP', expected: 1.2, tolerance: 0.03, from: 'Japan, Ministry of Health, Labour and Welfare, Vital Statistics 2023 (final), read 2026-12-21' },
    { where: 'US', expected: 1.621, tolerance: 0.03, from: 'U.S. National Center for Health Statistics, Births: Final Data for 2023 (NVSR 74-1), 1,621.0 per 1,000 women, read 2026-12-21' },
    { where: 'NO', expected: 1.4, tolerance: 0.03, from: `Statistics Norway / Eurostat, ${FROM}` },
    { where: 'IT', expected: 1.21, tolerance: 0.03, from: `Eurostat, ${FROM}` },
    { where: 'FR', expected: 1.66, tolerance: 0.03, from: 'Eurostat news release of 7 March 2025, 2023, read 2026-12-21' },
    { where: 'SE', expected: 1.45, tolerance: 0.03, from: `Eurostat, ${FROM}` },
  ],
});
