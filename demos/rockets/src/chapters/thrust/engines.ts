/**
 * Published figures for the real engine used as the example in chapter 1.
 *
 * Thrust: SpaceX's Falcon 9 page gives the first stage's nine Merlin engines together
 * as 7,607 kN at sea level and 8,227 kN in vacuum; one engine is a ninth of that.
 * Specific impulse: see `docs/research/part-1-first-principles.md` for the source and
 * its status. The mass flow follows from thrust and exhaust speed.
 */
import { G0 } from '../../physics/constants.ts';

const ENGINES = 9;
const VACUUM_ISP = 311; // s

export const MERLIN_1D = {
  seaLevelThrust: 7_607_000 / ENGINES,
  vacuumThrust: 8_227_000 / ENGINES,
  vacuumExhaustSpeed: VACUUM_ISP * G0,
  massFlow: 8_227_000 / ENGINES / (VACUUM_ISP * G0),
} as const;
