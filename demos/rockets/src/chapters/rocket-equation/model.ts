/**
 * Chapter 2: the rocket equation and what follows from it. Pure functions, SI units.
 *
 * The equation itself lives in `physics/rocket.ts` (Δv = v_e · ln(m0/mf)); this file adds
 * what the three experiments need: a burn followed tenth by tenth, the propellant a
 * speed costs, and the payload left over for one stage of a given structure fraction.
 * Derivations and test cases: docs/research/part-1-first-principles.md, chapter 2.
 */
import { deltaV, massRatio } from '../../physics/rocket.ts';

export { deltaV, massRatio };

/**
 * Speed of a rocket that has burned a fraction `burned` (0..1) of its propellant, from
 * rest, with no gravity or drag. `dry` is everything that is not propellant.
 */
export function speedAfter(ve: number, dry: number, propellant: number, burned: number): number {
  const f = Math.min(1, Math.max(0, burned));
  return deltaV(ve, dry + propellant, dry + propellant * (1 - f));
}

/**
 * Speed added by each of `parts` equal portions of the propellant, burned in order.
 * Every portion has the same mass; the later ones push a lighter rocket, so they add more.
 */
export function speedPerPortion(ve: number, dry: number, propellant: number, parts = 10): number[] {
  const result: number[] = [];
  for (let i = 0; i < parts; i++) {
    const before = dry + propellant * (1 - i / parts);
    const after = dry + propellant * (1 - (i + 1) / parts);
    result.push(deltaV(ve, before, after));
  }
  return result;
}

/** Mass ratio m0/mf of a rocket with this much propellant and this much of everything else. */
export const ratioOf = (dry: number, propellant: number): number => (dry > 0 ? (dry + propellant) / dry : Infinity);

/** Share of the full rocket that is propellant, 0..1. */
export const propellantShare = (dry: number, propellant: number): number => propellant / (dry + propellant);

/**
 * Propellant needed per kilogram of everything else (payload and structure held fixed)
 * to reach a speed change `dv`: the mass ratio minus one.
 */
export const propellantPerDryMass = (dv: number, ve: number): number => Math.exp(dv / ve) - 1;

/**
 * Propellant needed for a speed change when the structure grows with the tank: structure
 * is a fraction `k` of the propellant, and the payload is fixed. Infinity when no amount
 * of propellant is enough (dossier 2.3: m_p = (R − 1)·m_pl / (1 + k − R·k)).
 */
export function propellantNeeded(dv: number, ve: number, payload: number, k: number): number {
  const R = massRatio(dv, ve);
  const denominator = 1 + k - R * k;
  return denominator > 0 ? ((R - 1) * payload) / denominator : Infinity;
}

/** The most speed a stage can ever give when its structure is a fraction k of its propellant: v_e·ln(1 + 1/k). */
export const speedLimitForK = (ve: number, k: number): number => ve * Math.log(1 + 1 / k);

/**
 * One stage asked for a speed change `dv`. `structure` is the empty stage's share of the
 * full stage (dry mass over dry plus propellant, without the payload). Returns the
 * payload's share of the mass at liftoff; negative when the stage cannot even lift itself
 * to that speed.
 *
 *   m_f/m_0 = λ + σ(1 − λ) = 1/R   →   λ = (1/R − σ)/(1 − σ)
 */
export function payloadShare(dv: number, ve: number, structure: number): number {
  return (Math.exp(-dv / ve) - structure) / (1 - structure);
}

/** Highest speed change a stage with this structure share can give with no payload at all: v_e·ln(1/σ). */
export const speedLimitForStructure = (ve: number, structure: number): number => ve * Math.log(1 / structure);

/** The parts of the liftoff mass of one stage asked for `dv`, as shares of the liftoff mass. */
export function liftoffShares(dv: number, ve: number, structure: number): { propellant: number; structure: number; payload: number } {
  const payload = payloadShare(dv, ve, structure);
  const propellant = 1 - Math.exp(-dv / ve);
  return { propellant, structure: 1 - propellant - payload, payload };
}
