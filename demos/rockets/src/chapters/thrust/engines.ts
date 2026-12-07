/**
 * Published figures for the real engines used as examples in chapter 1.
 * Sources and their status: docs/research/part-1-first-principles.md and
 * docs/research/verified-addendum.md.
 */
import { G0, P_SEA_LEVEL } from '../../physics/constants.ts';

const LBF = 4.4482216152605; // newtons in a pound-force, exact
const LB = 0.45359237; // kilograms in a pound, exact

/**
 * Rocketdyne F-1, Saturn V first stage. NASA Marshall Space Flight Center, "Waking a
 * Giant: Bringing the Saturn F-1 Engine Back to Life" (2014, NTRS 20140011656): thrust
 * 1,522,000 lbf at sea level and 1,748,200 lbf in vacuum; specific impulse 265.4 s at sea
 * level; engine propellant flow rate 5,737 lb/s; 12 ft wide.
 */
const F1_SEA_LEVEL = 1_522_000 * LBF;
const F1_VACUUM = 1_748_200 * LBF;
export const F1 = {
  seaLevelThrust: F1_SEA_LEVEL,
  vacuumThrust: F1_VACUUM,
  /** Effective exhaust speed at sea level, from the published specific impulse. */
  exhaustSpeed: 265.4 * G0,
  massFlow: 5_737 * LB,
  /** Exit area implied by the two thrust figures: (vacuum − sea level) / sea-level pressure. */
  exitArea: (F1_VACUUM - F1_SEA_LEVEL) / P_SEA_LEVEL,
  /** Published overall width, m. */
  width: 12 * 0.3048,
} as const;

/**
 * Rocketdyne J-2, Saturn V third stage, as measured during the first S-IVB burn of
 * Apollo 12: Saturn V Launch Vehicle Flight Evaluation Report AS-507, Table 7-1.
 */
const J2_THRUST = 206_956 * LBF;
const J2_FLOW = (400.27 + 82.26) * LB;
export const J2 = {
  thrust: J2_THRUST,
  massFlow: J2_FLOW,
  exhaustSpeed: J2_THRUST / J2_FLOW,
} as const;
