/**
 * Road traffic deaths: the staged folder sources/traffic-deaths/ (see its SOURCE.md and
 * CHECKS.md). WHO Global Health Estimates 2019 (SDG 3.6.1), retrieved via the World Bank's
 * World Development Indicators (SH.STA.TRAF.P5) in open-numbers'
 * ddf--world_bank--world_development_indicators at commit 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

const IRTAD = 'Official road deaths in 2019 (30-day definition), IRTAD 2022 via BITRE, International road safety comparisons 2020, table 1.2';

export default stagedStatistic({
  series: { '': 'road-deaths-per-100k' },
  // From CHECKS.md: deaths reported by national authorities and compiled by the ITF's IRTAD
  // database, as the Australian Government's BITRE tabulates them. They count deaths within
  // 30 days of a crash; the WHO's estimates come from cause-of-death registration and are
  // 3–40% higher in rich countries. The tolerances allow for that gap and no more.
  // Sweden (3.1 against 2.2) and Korea (8.6 against 6.5) are left out: their gap of 32–41%
  // is the difference in definition, and a tolerance that wide would check little.
  references: [
    { where: 'NO', expected: 2.0, tolerance: 0.3, from: IRTAD },
    { where: 'DE', expected: 3.7, tolerance: 0.3, from: IRTAD },
    { where: 'FR', expected: 5.0, tolerance: 0.3, from: IRTAD },
    { where: 'JP', expected: 3.1, tolerance: 0.6, from: IRTAD },
    { where: 'GB', expected: 2.7, tolerance: 0.6, from: IRTAD },
    { where: 'US', expected: 11.1, tolerance: 2, from: IRTAD },
  ],
  drop: {
    AG: 'the source gives 0.0, not a plausible rate; most likely an artefact of very few deaths in a small population (CHECKS.md)',
  },
});
