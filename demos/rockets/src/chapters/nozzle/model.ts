/**
 * Chapter 4: the models behind the three experiments. Pure functions, SI units.
 *
 * The flow is the ideal one of `physics/nozzle.ts`: steady, one-dimensional, isentropic,
 * a perfect gas with constant γ. This file adds what the page needs on top of it:
 *
 * - a nozzle contour (chamber, converging part, throat, bell) and the flow at any point
 *   along it, for the profile plots of experiment 4.1;
 * - the operating state of a nozzle in air, with flow separation by the Summerfield
 *   criterion and the "truncated nozzle" thrust estimate when it separates (dossier 4.4,
 *   step 6), for experiments 4.2 and 4.3;
 * - the best (matched) area ratio, and where two nozzles cross over.
 *
 * Lengths of the contour are in throat radii. Area ratios are areas over throat area.
 */
import { standardAtmosphere } from '../../physics/atmosphere.ts';
import { G0 } from '../../physics/constants.ts';
import {
  areaRatio,
  characteristicVelocity,
  densityRatio,
  machFromAreaRatio,
  machFromPressureRatio,
  matchedAreaRatio,
  pressureRatio,
  specificGasConstant,
  temperatureRatio,
  thrustCoefficient,
} from '../../physics/nozzle.ts';

/** The conditions in the chamber and the size of the throat. */
export interface Engine {
  /** Chamber pressure, Pa. */
  p0: number;
  /** Chamber temperature, K. */
  T0: number;
  /** Ratio of specific heats of the exhaust. */
  gamma: number;
  /** Molar mass of the exhaust, kg/mol. */
  molarMass: number;
  /** Throat area, m². */
  throatArea: number;
}

/**
 * The page's engine: the dossier's test case TC1 (100 bar, 3,500 K, 22 g/mol, γ = 1.2,
 * a 0.01 m² throat). A generic hot rocket exhaust, not any particular engine.
 */
export const GENERIC: Engine = { p0: 100e5, T0: 3500, gamma: 1.2, molarMass: 0.022, throatArea: 0.01 };

/**
 * Summerfield criterion: the flow leaves the wall where its pressure has fallen to 0.4 of
 * the outside pressure (NASA SP-8120; NASA TM-77396 gives 0.2 to 0.5 for real nozzles and
 * calls 0.4 a conservative design value).
 */
export const SUMMERFIELD = 0.4;

// ------------------------------------------------------------------ the contour

/** Chamber radius in throat radii: a contraction area ratio of 4. */
export const CHAMBER_RADIUS = 2;
/** Length of the straight chamber, throat radii. */
export const CHAMBER_LENGTH = 2.4;
/** Length of the converging part, throat radii. */
export const CONVERGE_LENGTH = 1.8;
/** Axial position of the throat, throat radii from the injector face. */
export const THROAT_X = CHAMBER_LENGTH + CONVERGE_LENGTH;
/** Bell length per throat radius of widening: a bell a little shorter than a 15° cone. */
const BELL_LENGTH_PER_RADIUS = 2.4;
/** Wall angle just after the throat and at the exit of the bell, radians. */
const BELL_START_ANGLE = (30 * Math.PI) / 180;
const BELL_EXIT_ANGLE = (8 * Math.PI) / 180;

export interface Contour {
  exitRatio: number;
  /** Exit radius, throat radii. */
  exitRadius: number;
  /** Axial position of the exit, throat radii from the injector face. */
  exitX: number;
  /** Inner radius of the passage at x (throat radii). */
  radius(x: number): number;
}

/** Length of the bell (throat to exit) for an exit area ratio, throat radii. */
export const bellLength = (exitRatio: number): number => BELL_LENGTH_PER_RADIUS * (Math.sqrt(Math.max(1, exitRatio)) - 1);

/**
 * The flow passage of a nozzle with a given exit area ratio: a straight chamber, a smooth
 * converging part, the throat, and a bell whose wall leaves the throat at 30° and reaches
 * the exit at 8° (a cubic between those slopes, concave all the way). The bell's length
 * grows with its width, as real bells do.
 */
export function contour(exitRatio: number): Contour {
  const ratio = Math.max(1, exitRatio);
  const exitRadius = Math.sqrt(ratio);
  const length = bellLength(ratio);
  const rise = exitRadius - 1;
  // Slopes of the bell shape f(t), 0 ≤ t ≤ 1, scaled from wall angles: r = 1 + rise·f(t).
  const m0 = rise > 0 ? (Math.tan(BELL_START_ANGLE) * length) / rise : 0;
  const m1 = rise > 0 ? (Math.tan(BELL_EXIT_ANGLE) * length) / rise : 0;
  const radius = (x: number): number => {
    if (x <= CHAMBER_LENGTH) return CHAMBER_RADIUS;
    if (x <= THROAT_X) {
      const t = (x - CHAMBER_LENGTH) / CONVERGE_LENGTH;
      return CHAMBER_RADIUS + (1 - CHAMBER_RADIUS) * ((1 - Math.cos(Math.PI * t)) / 2);
    }
    if (length <= 0) return 1;
    const t = Math.min(1, (x - THROAT_X) / length);
    const t2 = t * t;
    const t3 = t2 * t;
    const f = -2 * t3 + 3 * t2 + m0 * (t3 - 2 * t2 + t) + m1 * (t3 - t2);
    return 1 + rise * f;
  };
  return { exitRatio: ratio, exitRadius, exitX: THROAT_X + length, radius };
}

/** The gas at one point of the nozzle. */
export interface FlowPoint {
  /** Local area over throat area. */
  areaRatio: number;
  mach: number;
  /** Pressure, Pa. */
  pressure: number;
  /** Temperature, K. */
  temperature: number;
  /** Density over chamber density. */
  densityRatio: number;
  /** Gas speed, m/s. */
  speed: number;
}

/**
 * The ideal flow where the local area is `ratio` times the throat's: subsonic upstream of
 * the throat, supersonic downstream of it (a choked nozzle running full).
 */
export function flowAtAreaRatio(engine: Engine, ratio: number, supersonic: boolean): FlowPoint {
  const g = engine.gamma;
  const R = specificGasConstant(engine.molarMass);
  const mach = ratio <= 1 ? 1 : machFromAreaRatio(ratio, g, supersonic);
  const temperature = engine.T0 * temperatureRatio(mach, g);
  return {
    areaRatio: Math.max(1, ratio),
    mach,
    pressure: engine.p0 * pressureRatio(mach, g),
    temperature,
    densityRatio: densityRatio(mach, g),
    speed: mach * Math.sqrt(g * R * temperature),
  };
}

/** The flow at axial position x (throat radii from the injector face) of a contour. */
export function flowAt(engine: Engine, shape: Contour, x: number): FlowPoint {
  const r = shape.radius(Math.min(x, shape.exitX));
  return flowAtAreaRatio(engine, r * r, x > THROAT_X);
}

// ------------------------------------------------------------- running in air

export type Regime = 'underexpanded' | 'matched' | 'overexpanded' | 'separated';

export interface Operating {
  regime: Regime;
  /** Exit pressure of the nozzle running full, Pa. */
  exitPressure: number;
  /** Exit Mach number of the nozzle running full. */
  exitMach: number;
  /** Exit pressure over outside pressure (Infinity in vacuum). */
  mismatch: number;
  /** Area ratio at which the flow leaves the wall; the exit ratio if it does not. */
  separationRatio: number;
  /** Mass flow through the choked throat, kg/s. */
  massFlow: number;
  /** Thrust, N. An estimate when separated (the nozzle treated as ending where the flow leaves). */
  thrust: number;
  /** Specific impulse, s. */
  isp: number;
  /** Thrust coefficient F / (p0·A*). */
  thrustCoefficient: number;
}

/**
 * A nozzle of exit area ratio `exitRatio` on `engine`, with outside pressure `pAmbient`.
 *
 * Exit pressure within 5% of the outside pressure is "matched". If the exit pressure is
 * below `criterion` times the outside pressure, the flow separates where the wall pressure
 * reaches that value, and the thrust is estimated by treating the nozzle as ending there
 * (dossier 4.4, step 6). The flow is always choked: the outside pressure never comes near
 * the critical ratio of about 0.56 of chamber pressure for a rocket.
 *
 * (`physics/nozzle.ts` also offers `nozzleState`, which looks for a normal shock inside the
 * nozzle before it looks for separation. A real over-expanded nozzle separates first, and
 * its shock branch does not converge for very wide bells, so this page uses its own rule.)
 */
export function operate(engine: Engine, exitRatio: number, pAmbient: number, criterion = SUMMERFIELD): Operating {
  const g = engine.gamma;
  const R = specificGasConstant(engine.molarMass);
  const cStar = characteristicVelocity(g, R, engine.T0);
  const massFlow = (engine.p0 * engine.throatArea) / cStar;
  const ratio = Math.max(1, exitRatio);
  const exitMach = machFromAreaRatio(ratio, g, true);
  const exitPressure = engine.p0 * pressureRatio(exitMach, g);
  const pa = Math.max(0, pAmbient);
  const mismatch = pa > 0 ? exitPressure / pa : Infinity;

  let regime: Regime;
  let separationRatio = ratio;
  if (exitPressure < criterion * pa) {
    regime = 'separated';
    const pSep = Math.min(criterion * pa, engine.p0 * pressureRatio(1, g));
    separationRatio = Math.max(1, areaRatio(machFromPressureRatio(pSep / engine.p0, g), g));
  } else if (mismatch > 1.05) regime = 'underexpanded';
  else if (mismatch < 0.95) regime = 'overexpanded';
  else regime = 'matched';

  const cf = thrustCoefficient(g, separationRatio, pa / engine.p0);
  const thrust = cf * engine.p0 * engine.throatArea;
  return { regime, exitPressure, exitMach, mismatch, separationRatio, massFlow, thrust, isp: thrust / (massFlow * G0), thrustCoefficient: cf };
}

/** Thrust with the flow forced to stay attached (the ideal model, no separation), N. */
export function attachedThrust(engine: Engine, exitRatio: number, pAmbient: number): number {
  return thrustCoefficient(engine.gamma, Math.max(1, exitRatio), Math.max(0, pAmbient) / engine.p0) * engine.p0 * engine.throatArea;
}

/** The area ratio whose exit pressure equals the outside pressure: the most thrust there. Infinity in vacuum. */
export function bestAreaRatio(engine: Engine, pAmbient: number): number {
  if (!(pAmbient > 0)) return Infinity;
  const fraction = pAmbient / engine.p0;
  if (fraction >= pressureRatio(1, engine.gamma)) return 1;
  return matchedAreaRatio(engine.gamma, fraction);
}

/** The outside pressure below which a nozzle's flow stays attached, Pa. */
export function attachedBelow(engine: Engine, exitRatio: number, criterion = SUMMERFIELD): number {
  const exitPressure = engine.p0 * pressureRatio(machFromAreaRatio(Math.max(1, exitRatio), engine.gamma, true), engine.gamma);
  return exitPressure / criterion;
}

/** Outside pressure at a geometric altitude, Pa (U.S. Standard Atmosphere 1976). */
export const pressureAt = (altitude: number): number => standardAtmosphere(altitude).pressure;

/** The altitude at which the standard atmosphere has a given pressure, m (0 to 120 km). */
export function altitudeOfPressure(pressure: number): number {
  if (pressure >= pressureAt(0)) return 0;
  let low = 0;
  let high = 120_000;
  if (pressure <= pressureAt(high)) return high;
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (pressureAt(mid) > pressure) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/**
 * Going up from sea level, the outside pressure at which a wider nozzle first gives more
 * thrust than a narrower one on the same engine: the crossover.
 *
 * Returns the outside pressure in Pa; sea-level pressure if the wider one is already ahead
 * at sea level; `null` if it never gets ahead (the same nozzle twice, for example).
 * `thrustOf` chooses the model: `operate` with separation (the default) or
 * `attachedThrust` (the ideal attached flow).
 */
export function crossoverPressure(
  engine: Engine,
  narrow: number,
  wide: number,
  thrustOf: (engine: Engine, ratio: number, pa: number) => number = (e, r, p) => operate(e, r, p).thrust,
): number | null {
  const gap = (pa: number) => thrustOf(engine, wide, pa) - thrustOf(engine, narrow, pa);
  const tolerance = 1e-9 * engine.p0 * engine.throatArea;
  const seaLevel = pressureAt(0);
  if (gap(seaLevel) > tolerance) return seaLevel;
  // Walk down in pressure (up in altitude) until the wider nozzle is ahead, then refine.
  let previous = seaLevel;
  const steps = 400;
  for (let i = 1; i <= steps; i++) {
    const pa = seaLevel * (1 - i / steps);
    if (gap(pa) > tolerance) {
      let high = previous; // wider not ahead
      let low = pa; // wider ahead
      for (let k = 0; k < 60; k++) {
        const mid = (low + high) / 2;
        if (gap(mid) > tolerance) low = mid;
        else high = mid;
      }
      return (low + high) / 2;
    }
    previous = pa;
  }
  return null;
}
