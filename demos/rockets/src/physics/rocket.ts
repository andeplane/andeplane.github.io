/**
 * The rocket equation and its relatives. Pure functions, SI units.
 *
 * Tsiolkovsky: Δv = v_e · ln(m0 / mf), where m0 is the mass before the burn, mf the mass
 * after it, and v_e the effective exhaust speed (specific impulse times G0).
 */
import { G0 } from './constants.ts';

/** Effective exhaust speed in m/s for a specific impulse in seconds. */
export const exhaustSpeed = (ispSeconds: number): number => ispSeconds * G0;

/** Specific impulse in seconds for an effective exhaust speed in m/s. */
export const specificImpulse = (exhaustSpeedMs: number): number => exhaustSpeedMs / G0;

/** Δv in m/s for a burn from mass m0 to mass mf at exhaust speed ve. */
export function deltaV(ve: number, m0: number, mf: number): number {
  if (!(m0 > 0) || !(mf > 0) || mf > m0) return 0;
  return ve * Math.log(m0 / mf);
}

/** Mass ratio m0/mf needed for a Δv at exhaust speed ve. */
export const massRatio = (dv: number, ve: number): number => Math.exp(dv / ve);

/** Fraction of the initial mass that must be propellant for a Δv at exhaust speed ve. */
export const propellantFraction = (dv: number, ve: number): number => 1 - Math.exp(-dv / ve);

export interface StageSpec {
  /** Propellant mass, kg. */
  propellant: number;
  /** Mass without propellant: tanks, engines, structure. kg. */
  dry: number;
  /** Effective exhaust speed, m/s. */
  ve: number;
}

/**
 * Ideal Δv of each stage of a stack, bottom stage first, carrying `payload` kg. A stage
 * lifts everything above it; when it is empty its dry mass is dropped.
 */
export function stackDeltaV(stages: StageSpec[], payload: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < stages.length; i++) {
    let above = payload;
    for (let j = i + 1; j < stages.length; j++) above += stages[j].propellant + stages[j].dry;
    const m0 = above + stages[i].propellant + stages[i].dry;
    const mf = above + stages[i].dry;
    result.push(deltaV(stages[i].ve, m0, mf));
  }
  return result;
}

/** Thrust in newtons from mass flow (kg/s) and effective exhaust speed (m/s). */
export const thrust = (massFlow: number, ve: number): number => massFlow * ve;
