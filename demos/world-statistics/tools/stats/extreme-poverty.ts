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
  // TO DO before merging: at least three figures read from the World Bank's own pages
  // (PIP country profiles at pip.worldbank.org/country-profiles/<ISO3>, the world figure
  // from the World Bank's own statements), as CHECKS.md explains. No independent publisher
  // computes poverty at the international lines, so these check the route (the mirror),
  // not the World Bank. They could not be read when this was staged; until they are in,
  // `build-stat` refuses to run for this statistic.
  references: [],
});
