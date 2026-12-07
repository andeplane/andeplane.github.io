/**
 * Ideal nozzle flow: one-dimensional, steady, isentropic flow of a perfect gas with
 * constant ratio of specific heats γ. This is the standard model of NACA Report 1135
 * ("Equations, Tables, and Charts for Compressible Flow", 1953) and of NASA SP-125
 * (Huzel and Huang), chapter 1. Pure functions, SI units.
 *
 * Symbols: M Mach number, γ ratio of specific heats, ε = A/A* area ratio (local area
 * over throat area), p0 and T0 chamber (stagnation) pressure and temperature, R the
 * specific gas constant (universal constant divided by molar mass).
 */
import { R_UNIVERSAL } from './constants.ts';

/** Specific gas constant in J/(kg·K) for a molar mass in kg/mol. */
export const specificGasConstant = (molarMass: number): number => R_UNIVERSAL / molarMass;

/** T/T0 at Mach M. */
export const temperatureRatio = (M: number, g: number): number => 1 / (1 + ((g - 1) / 2) * M * M);

/** p/p0 at Mach M. */
export const pressureRatio = (M: number, g: number): number => Math.pow(temperatureRatio(M, g), g / (g - 1));

/** ρ/ρ0 at Mach M. */
export const densityRatio = (M: number, g: number): number => Math.pow(temperatureRatio(M, g), 1 / (g - 1));

/** Area ratio A/A* at Mach M (NACA 1135, eq. 80). Equals 1 at M = 1. */
export function areaRatio(M: number, g: number): number {
  const exponent = (g + 1) / (2 * (g - 1));
  return (1 / M) * Math.pow((2 / (g + 1)) * (1 + ((g - 1) / 2) * M * M), exponent);
}

/**
 * Mach number at an area ratio A/A* ≥ 1. There are two solutions: subsonic (upstream of
 * the throat, or downstream when the flow never chokes) and supersonic.
 */
export function machFromAreaRatio(ratio: number, g: number, supersonic: boolean): number {
  if (ratio <= 1) return 1;
  let low = supersonic ? 1 : 1e-9;
  let high = supersonic ? 100 : 1;
  for (let i = 0; i < 200; i++) {
    const mid = (low + high) / 2;
    const tooBig = areaRatio(mid, g) > ratio;
    // Subsonic: area ratio falls as M rises. Supersonic: it rises.
    if (supersonic ? tooBig : !tooBig) high = mid;
    else low = mid;
  }
  return (low + high) / 2;
}

/** Mach number at which p/p0 has a given value. */
export function machFromPressureRatio(ratio: number, g: number): number {
  return Math.sqrt((2 / (g - 1)) * (Math.pow(ratio, -(g - 1) / g) - 1));
}

/** Γ(γ) = √γ · (2/(γ+1))^((γ+1)/(2(γ−1))), the choked-flow function. */
export function chokedFlowFunction(g: number): number {
  return Math.sqrt(g) * Math.pow(2 / (g + 1), (g + 1) / (2 * (g - 1)));
}

/** Characteristic velocity c* = √(R·T0) / Γ(γ), m/s. Mass flow = p0·A* / c*. */
export function characteristicVelocity(g: number, R: number, T0: number): number {
  return Math.sqrt(R * T0) / chokedFlowFunction(g);
}

/** Mass flow through a choked throat, kg/s. */
export function chokedMassFlow(p0: number, throatArea: number, g: number, R: number, T0: number): number {
  return (p0 * throatArea) / characteristicVelocity(g, R, T0);
}

/** Gas speed where the pressure has fallen to p (isentropic expansion from p0, T0), m/s. */
export function expansionSpeed(g: number, R: number, T0: number, pOverP0: number): number {
  return Math.sqrt(((2 * g) / (g - 1)) * R * T0 * (1 - Math.pow(pOverP0, (g - 1) / g)));
}

/** The speed the gas would reach if expanded all the way to zero pressure, m/s. */
export function limitingSpeed(g: number, R: number, T0: number): number {
  return Math.sqrt(((2 * g) / (g - 1)) * R * T0);
}

/**
 * Thrust coefficient C_F = F / (p0·A*) for a nozzle flowing full (no separation, no
 * shock inside), with exit area ratio ε and ambient pressure pa (SP-125, eq. 1-33).
 */
export function thrustCoefficient(g: number, exitRatio: number, pAmbientOverP0: number): number {
  const Me = machFromAreaRatio(exitRatio, g, true);
  const pe = pressureRatio(Me, g);
  const momentum = Math.sqrt(((2 * g * g) / (g - 1)) * Math.pow(2 / (g + 1), (g + 1) / (g - 1)) * (1 - Math.pow(pe, (g - 1) / g)));
  return momentum + (pe - pAmbientOverP0) * exitRatio;
}

/** Across a normal shock at upstream Mach M1: downstream Mach and static pressure jump. */
export function normalShock(M1: number, g: number): { M2: number; pressureJump: number; stagnationLoss: number } {
  const M1sq = M1 * M1;
  const M2 = Math.sqrt((1 + ((g - 1) / 2) * M1sq) / (g * M1sq - (g - 1) / 2));
  const pressureJump = 1 + ((2 * g) / (g + 1)) * (M1sq - 1);
  const stagnationLoss =
    Math.pow(((g + 1) * M1sq) / ((g - 1) * M1sq + 2), g / (g - 1)) * Math.pow((g + 1) / (2 * g * M1sq - (g - 1)), 1 / (g - 1));
  return { M2, pressureJump, stagnationLoss };
}

export type NozzleRegime =
  /** Back pressure so high that the throat is not sonic. */
  | 'unchoked'
  /** A normal shock stands inside the diverging part. */
  | 'shock-inside'
  /** Flow leaves the wall inside the nozzle (exit pressure far below ambient). */
  | 'separated'
  /** Exit pressure below ambient, flow still attached: oblique shocks outside. */
  | 'overexpanded'
  /** Exit pressure within a few percent of ambient. */
  | 'matched'
  /** Exit pressure above ambient: the jet keeps expanding outside. */
  | 'underexpanded';

export interface NozzleState {
  regime: NozzleRegime;
  /** Exit Mach number of the full-flowing supersonic solution. */
  exitMach: number;
  /** Exit pressure of the full-flowing supersonic solution, Pa. */
  exitPressure: number;
  /** Exit temperature of the full-flowing supersonic solution, K. */
  exitTemperature: number;
  /** Exit speed of the full-flowing supersonic solution, m/s. */
  exitSpeed: number;
  /** Mass flow, kg/s. */
  massFlow: number;
  /** Thrust, N. For 'separated' the nozzle is treated as ending where the flow leaves the wall. */
  thrust: number;
  /** Specific impulse, s. */
  isp: number;
  /** Area ratio at which the flow leaves the wall or the shock stands; exit ratio otherwise. */
  effectiveRatio: number;
}

export interface NozzleInput {
  /** Chamber pressure, Pa. */
  p0: number;
  /** Chamber temperature, K. */
  T0: number;
  /** Ratio of specific heats. */
  gamma: number;
  /** Molar mass of the exhaust, kg/mol. */
  molarMass: number;
  /** Throat area, m². */
  throatArea: number;
  /** Exit area over throat area. */
  exitRatio: number;
  /** Ambient pressure, Pa. */
  pAmbient: number;
  /**
   * Separation criterion: the flow leaves the wall where its pressure has fallen to this
   * fraction of ambient. Summerfield's rule of thumb is about 0.4 (range 0.25 to 0.4).
   */
  separationRatio?: number;
}

const G0_LOCAL = 9.80665;

/** The operating state of an ideal nozzle. See NozzleRegime for the cases. */
export function nozzleState(input: NozzleInput): NozzleState {
  const { p0, T0, gamma: g, throatArea, exitRatio, pAmbient } = input;
  const R = specificGasConstant(input.molarMass);
  const separationRatio = input.separationRatio ?? 0.4;

  const exitMach = machFromAreaRatio(exitRatio, g, true);
  const exitPressure = p0 * pressureRatio(exitMach, g);
  const exitTemperature = T0 * temperatureRatio(exitMach, g);
  const exitSpeed = exitMach * Math.sqrt(g * R * exitTemperature);
  const cStar = characteristicVelocity(g, R, T0);
  const base = { exitMach, exitPressure, exitTemperature, exitSpeed };

  // Is the throat sonic at all? It is unless the back pressure exceeds the exit pressure
  // of the fully subsonic solution.
  const subsonicExitMach = machFromAreaRatio(exitRatio, g, false);
  const pSubsonicExit = p0 * pressureRatio(subsonicExitMach, g);
  if (pAmbient >= pSubsonicExit) {
    // Subsonic throughout: exit pressure equals ambient.
    const Me = pAmbient >= p0 ? 0 : machFromPressureRatio(pAmbient / p0, g);
    const Te = T0 * temperatureRatio(Me, g);
    const ve = Me * Math.sqrt(g * R * Te);
    const rho = pAmbient / (R * Te);
    const massFlow = rho * ve * throatArea * exitRatio;
    const thrust = massFlow * ve;
    return { ...base, regime: 'unchoked', massFlow, thrust, isp: massFlow > 0 ? thrust / (massFlow * G0_LOCAL) : 0, effectiveRatio: exitRatio };
  }

  const massFlow = (p0 * throatArea) / cStar;
  const finish = (regime: NozzleRegime, thrust: number, effectiveRatio: number): NozzleState => ({
    ...base,
    regime,
    massFlow,
    thrust,
    isp: thrust / (massFlow * G0_LOCAL),
    effectiveRatio,
  });

  // Real nozzles separate before a normal shock can stand inside them: the boundary layer
  // cannot climb the pressure rise, and the jet leaves the wall where the wall pressure has
  // fallen to a fraction of ambient (NASA SP-8120; Summerfield's 0.4). Downstream of that
  // point the wall sees roughly ambient pressure and adds no thrust. A shock exactly at the
  // exit needs an exit pressure well below that fraction (the pressure jump across a
  // normal shock at rocket exit Mach numbers is over 2.5), so with this criterion the
  // 'shock-inside' state is reached only for unusually high separation ratios.
  if (exitPressure < separationRatio * pAmbient) {
    const pSep = separationRatio * pAmbient;
    const ratio = pSep >= p0 * pressureRatio(1, g) ? 1 : Math.max(1, areaRatio(machFromPressureRatio(pSep / p0, g), g));
    const thrust = p0 * throatArea * thrustCoefficient(g, ratio, pAmbient / p0);
    return finish('separated', thrust, ratio);
  }

  // Exit pressure behind a normal shock standing exactly at the exit plane: above this
  // back pressure the shock is inside the nozzle.
  const pBehindExitShock = exitPressure * normalShock(exitMach, g).pressureJump;
  if (pAmbient > pBehindExitShock) {
    // Find the area ratio where a normal shock gives exit pressure = ambient. Moving the
    // shock downstream makes it stronger and lowers the exit pressure it leads to.
    let low = 1;
    let high = exitRatio;
    let shockRatio = exitRatio;
    let thrust = 0;
    for (let i = 0; i < 80; i++) {
      shockRatio = (low + high) / 2;
      const M1 = machFromAreaRatio(shockRatio, g, true);
      const shock = normalShock(M1, g);
      // Behind the shock the stagnation pressure is lower and the sonic area larger.
      const p02 = p0 * shock.stagnationLoss;
      const exitOverNewThroat = exitRatio * shock.stagnationLoss;
      const M3 = machFromAreaRatio(Math.max(1, exitOverNewThroat), g, false);
      const p3 = p02 * pressureRatio(M3, g);
      const T3 = T0 * temperatureRatio(M3, g);
      const v3 = M3 * Math.sqrt(g * R * T3);
      thrust = massFlow * v3 + (p3 - pAmbient) * throatArea * exitRatio;
      if (p3 > pAmbient) low = shockRatio;
      else high = shockRatio;
    }
    return finish('shock-inside', thrust, shockRatio);
  }

  const thrust = p0 * throatArea * thrustCoefficient(g, exitRatio, pAmbient / p0);
  const mismatch = pAmbient > 0 ? exitPressure / pAmbient : Infinity;
  const regime: NozzleRegime = mismatch > 1.05 ? 'underexpanded' : mismatch < 0.95 ? 'overexpanded' : 'matched';
  return finish(regime, thrust, exitRatio);
}

/** The exit area ratio that expands the gas exactly to a given pressure ratio pe/p0. */
export function matchedAreaRatio(g: number, peOverP0: number): number {
  return areaRatio(machFromPressureRatio(peOverP0, g), g);
}
