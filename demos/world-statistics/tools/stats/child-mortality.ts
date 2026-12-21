/**
 * Child mortality: the staged folder sources/child-mortality/ (see its SOURCE.md and CHECKS.md).
 * UN IGME estimates for 2024 (SH.DYN.MORT, SP.DYN.IMRT.IN), as republished in the World Bank's
 * World Development Indicators, retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

const WPP =
  'UN Population Division, World Population Prospects 2024, medium variant for 2024 (Q5 / IMR), WPP2024_Demographic_Indicators_Medium.csv.gz via datasets/world-population-prospects at 1e906c9, read 2026-12-21';

export default stagedStatistic({
  series: {
    'under-five': 'under-five-mortality',
    infant: 'infant-mortality',
  },
  // From CHECKS.md: the UN Population Division's own estimates for 2024, made with a model
  // of its own (World Population Prospects 2024; for 2024 they are the first year of its
  // medium-variant projection). Same definition and year, a second UN body. The two differ
  // by a median of 9% (under five) and 12% (first year) over 196 countries, and by far more
  // in some (CHECKS.md lists them), so these references can only catch a gross fault of the
  // route or of the unit, not check UN IGME's numbers closely. The countries are those with
  // complete death registration (Japan, Brazil) and the largest survey-based estimates
  // (Somalia, Pakistan, Nigeria, India), and the world; tolerances are about 6%.
  // The last two are national registration figures (CHECKS.md).
  references: [
    { series: 'under-five', where: 'world', expected: 36.0331, tolerance: 2.2, from: WPP },
    { series: 'under-five', where: 'JP', expected: 2.3236, tolerance: 0.15, from: WPP },
    { series: 'under-five', where: 'BR', expected: 13.7296, tolerance: 0.85, from: WPP },
    { series: 'under-five', where: 'SO', expected: 102.1037, tolerance: 6, from: WPP },
    { series: 'under-five', where: 'PK', expected: 58.1006, tolerance: 3.5, from: WPP },
    { series: 'infant', where: 'world', expected: 26.8967, tolerance: 1.6, from: WPP },
    { series: 'infant', where: 'NG', expected: 68.4611, tolerance: 4, from: WPP },
    { series: 'infant', where: 'IN', expected: 22.6273, tolerance: 1.4, from: WPP },
    // National registration, read on 2026-12-21 (CHECKS.md): like for like for the United
    // States; England and Wales only for the United Kingdom, hence the wider tolerance.
    { series: 'infant', where: 'US', expected: 5.52, tolerance: 0.3, from: 'U.S. National Center for Health Statistics, Infant Mortality in the United States, 2024 (NVSR 75-3)' },
    { series: 'infant', where: 'GB', expected: 3.9, tolerance: 0.4, from: 'Office for National Statistics, Child and infant mortality in England and Wales: 2024' },
  ],
});
