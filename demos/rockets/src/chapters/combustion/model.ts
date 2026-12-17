/**
 * Chapter 3: where exhaust speed comes from. Pure functions, SI units (molar masses in
 * kg/mol, temperatures in K, speeds in m/s, densities in kg/m³).
 *
 * Kinetic theory for the box of gas, the ideal exhaust speed from `physics/nozzle.ts`,
 * and the exact stoichiometry of hydrogen burned with oxygen for the mixture experiment.
 * Derivations and test cases: docs/research/part-1-first-principles.md, chapter 3.
 */
import { R_UNIVERSAL } from '../../physics/constants.ts';
import { expansionSpeed, limitingSpeed, specificGasConstant } from '../../physics/nozzle.ts';

/** Root-mean-square molecular speed, √(3RT/M). */
export const rmsSpeed = (T: number, M: number): number => Math.sqrt((3 * R_UNIVERSAL * T) / M);

/** Mean molecular speed, √(8RT/(πM)). */
export const meanSpeed = (T: number, M: number): number => Math.sqrt((8 * R_UNIVERSAL * T) / (Math.PI * M));

/** Most probable molecular speed, √(2RT/M): the peak of the distribution. */
export const likeliestSpeed = (T: number, M: number): number => Math.sqrt((2 * R_UNIVERSAL * T) / M);

/**
 * The Maxwell-Boltzmann distribution of molecular speeds in three dimensions, per m/s:
 *   f(v) = 4π (M/(2πRT))^{3/2} v² exp(−M v²/(2RT))
 */
export function speedDensity(v: number, T: number, M: number): number {
  const a = M / (2 * R_UNIVERSAL * T);
  return 4 * Math.PI * Math.pow(a / Math.PI, 1.5) * v * v * Math.exp(-a * v * v);
}

/** One standard normal number from two uniform ones (Box-Muller). */
function normal(random: () => number): number {
  const u = Math.max(1e-12, random());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
}

/**
 * A molecular speed drawn from the Maxwell-Boltzmann distribution: each of the three
 * velocity components is normal with variance RT/M, and the speed is their length.
 */
export function sampleSpeed(T: number, M: number, random: () => number = Math.random): number {
  const s = Math.sqrt((R_UNIVERSAL * T) / M);
  return Math.hypot(normal(random) * s, normal(random) * s, normal(random) * s);
}

/**
 * Ideal exhaust speed of a gas expanded from chamber temperature `T` to a pressure ratio
 * p_e/p_c, for exhaust of mean molar mass `M` and ratio of specific heats `gamma`:
 *   v_e = √( 2γ/(γ−1) · RT/M · [1 − (p_e/p_c)^((γ−1)/γ)] )
 */
export const idealExhaustSpeed = (T: number, M: number, gamma: number, pressureRatio: number): number =>
  expansionSpeed(gamma, specificGasConstant(M), T, pressureRatio);

/** The ceiling: expanded all the way to nothing. */
export const exhaustCeiling = (T: number, M: number, gamma: number): number => limitingSpeed(gamma, specificGasConstant(M), T);

/** Molar masses used in the stoichiometry, kg/mol (standard atomic weights: H 1.008, O 15.999). */
export const MOLAR = { H2: 0.002016, O2: 0.031998, H2O: 0.018015 } as const;

/** Mass of oxygen per mass of hydrogen that burns all of both: 2 × O / (4 × H) = 7.94. */
export const STOICHIOMETRIC_HYDROGEN = MOLAR.O2 / (2 * MOLAR.H2);

export interface Exhaust {
  /** Moles of each product per kilogram of hydrogen. */
  water: number;
  hydrogen: number;
  oxygen: number;
  /** Mean molar mass of the exhaust, kg/mol. */
  molarMass: number;
}

/**
 * What comes out when hydrogen burns completely with oxygen at a mixture ratio `r`
 * (kilograms of oxygen per kilogram of hydrogen): 2 H₂ + O₂ → 2 H₂O, with whichever is
 * in excess left over. No dissociation, which a real flame has (see the chapter's limits).
 */
export function hydrogenExhaust(r: number): Exhaust {
  const h2 = 1 / MOLAR.H2;
  const o2 = r / MOLAR.O2;
  const water = Math.min(h2, 2 * o2);
  const hydrogen = h2 - water;
  const oxygen = o2 - water / 2;
  const total = water + hydrogen + oxygen;
  return { water, hydrogen, oxygen, molarMass: (1 + r) / total };
}

/**
 * Volume of the tanks for a mass `propellant` of propellant at mixture ratio `r`
 * (oxidizer mass over fuel mass), given the two liquid densities.
 */
export function tankVolumes(propellant: number, r: number, fuelDensity: number, oxidizerDensity: number): { fuel: number; oxidizer: number; total: number } {
  const fuelMass = propellant / (1 + r);
  const fuel = fuelMass / fuelDensity;
  const oxidizer = (propellant - fuelMass) / oxidizerDensity;
  return { fuel, oxidizer, total: fuel + oxidizer };
}

/** Average density of the propellant as loaded: (1 + r) / (r/ρ_o + 1/ρ_f). */
export const bulkDensity = (r: number, fuelDensity: number, oxidizerDensity: number): number => (1 + r) / (r / oxidizerDensity + 1 / fuelDensity);
