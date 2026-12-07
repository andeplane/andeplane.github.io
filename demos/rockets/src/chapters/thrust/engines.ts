/**
 * Published figures for the real engines used as examples in chapter 1, and the model
 * engine of experiment 1.3. Sources and their status: docs/research/part-1-first-principles.md.
 */
import { G0 } from '../../physics/constants.ts';
import { nozzleState, type NozzleInput } from '../../physics/nozzle.ts';

const LBF = 4.4482216152605; // newtons in a pound-force, exact
const LB = 0.45359237; // kilograms in a pound, exact

/**
 * Rocketdyne F-1, Saturn V first stage. Rated thrust at sea level for the Apollo 11
 * engines: Orloff, Apollo by the Numbers (NASA SP-2000-4029). Specific impulse: Biggs,
 * "Rocketdyne F-1 Saturn V First Stage Engine" (NASA, 2009), p. 19. Mass flow follows.
 */
const F1_THRUST = 1_522_000 * LBF;
const F1_ISP = 265;
export const F1 = {
  thrust: F1_THRUST,
  exhaustSpeed: F1_ISP * G0,
  massFlow: F1_THRUST / (F1_ISP * G0),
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

/**
 * The model engine of experiment 1.3: not a real engine, but a small kerosene-class one
 * computed with the ideal nozzle model that chapter 4 builds (the dossier's test case C).
 */
export const MODEL_ENGINE: Omit<NozzleInput, 'pAmbient'> = {
  p0: 100e5,
  T0: 3500,
  gamma: 1.2,
  molarMass: 0.022,
  throatArea: 0.01,
  exitRatio: 16,
};

export const MODEL_ENGINE_VACUUM_THRUST = nozzleState({ ...MODEL_ENGINE, pAmbient: 0 }).thrust;
export const MODEL_ENGINE_EXIT_AREA = MODEL_ENGINE.throatArea * MODEL_ENGINE.exitRatio;
