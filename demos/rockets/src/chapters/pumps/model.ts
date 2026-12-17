/**
 * Chapter 5: the models behind the experiments. Pure functions, SI units.
 *
 *   pump power      P = ṁ·Δp / (ρ·η)                        (SP-125 eqs. 6-3, 6-12, 6-13)
 *   sphere tank     t = p·r / (2S),  m = (3/2)·(ρ_w/S)·p·V   (SP-125 eq. 8-11)
 *   allowable S     min(F_y / 1.33, F_u / 1.65)               (SP-125 eqs. 8-6, 8-7)
 *   engine size     ideal nozzle expanded to 1 atm, F = C_F·p_c·A_t (chapter 4)
 */
import { P_SEA_LEVEL, R_UNIVERSAL } from '../../physics/constants.ts';
import { characteristicVelocity, expansionSpeed, matchedAreaRatio } from '../../physics/nozzle.ts';

// ------------------------------------------------------------------ pumps

/**
 * Shaft power a pump needs, W. The liquid is treated as incompressible: pushing a volume V
 * through a pressure rise Δp takes work Δp·V, so the hydraulic power is the volume flow
 * ṁ/ρ times Δp, and the shaft must supply that divided by the efficiency.
 */
export function pumpPower(massFlow: number, pressureRise: number, density: number, efficiency = 1): number {
  if (!(density > 0) || !(efficiency > 0)) return NaN;
  return (massFlow * pressureRise) / (density * efficiency);
}

/** The efficiency implied by a quoted shaft power: hydraulic power over shaft power. */
export const impliedEfficiency = (massFlow: number, pressureRise: number, density: number, shaftPower: number): number =>
  pumpPower(massFlow, pressureRise, density) / shaftPower;

/** Energy given to each kilogram, J/kg: Δp/(ρ·η). The same for any flow. */
export const workPerKilogram = (pressureRise: number, density: number, efficiency = 1): number => pressureRise / (density * efficiency);

/** Head: the height of a column of the liquid whose weight makes the pressure rise, m. */
export const head = (pressureRise: number, density: number, g = 9.80665): number => pressureRise / (density * g);

/** How many engines of a given power add up to P. */
export const carEngines = (power: number, carPower: number): number => power / carPower;

// ------------------------------------------------------------------ tanks

/** Allowable working stress by SP-125 eqs. 8-6 and 8-7: the lower of the two governs, Pa. */
export const allowableStress = (yieldStrength: number, ultimateStrength: number): number =>
  Math.min(yieldStrength / 1.33, ultimateStrength / 1.65);

/** Radius of a sphere holding a volume, m. */
export const sphereRadius = (volume: number): number => Math.cbrt((3 * volume) / (4 * Math.PI));

/** Wall thickness of a thin-walled sphere under internal pressure p, m. */
export const sphereWall = (pressure: number, radius: number, stress: number): number => (pressure * radius) / (2 * stress);

/**
 * Mass of a thin-walled spherical tank, kg. It depends only on pressure times volume:
 * m = ρ_w·4πr²·t = ρ_w·4πr²·p·r/(2S) = (3/2)·(ρ_w/S)·p·V.
 */
export const sphereTankMass = (pressure: number, volume: number, wallDensity: number, stress: number): number =>
  1.5 * (wallDensity / stress) * pressure * volume;

/** Tank mass as a fraction of the mass of the propellant it holds. Independent of size. */
export const tankFraction = (pressure: number, wallDensity: number, stress: number, propellantDensity: number): number =>
  sphereTankMass(pressure, 1, wallDensity, stress) / propellantDensity;

/** Helium needed to fill the emptied tank at pressure p, per kg of propellant (ideal gas, 290 K). */
export const pressurantFraction = (pressure: number, propellantDensity: number, temperature = 290, molarMass = 0.0040026): number =>
  (pressure * molarMass) / (R_UNIVERSAL * temperature) / propellantDensity;

/**
 * Density of oxidizer and fuel together, kg/m³, at a mixture ratio (oxidizer mass over fuel
 * mass): total mass over total volume.
 */
export const bulkDensity = (mixtureRatio: number, oxidizerDensity: number, fuelDensity: number): number =>
  (1 + mixtureRatio) / (mixtureRatio / oxidizerDensity + 1 / fuelDensity);

// ------------------------------------------------------------------ engine size

export interface Gas {
  gamma: number;
  /** Chamber temperature, K. */
  chamberTemperature: number;
  /** Molar mass, kg/mol. */
  molarMass: number;
}

export interface SeaLevelEngine {
  /** Exit area over throat area for an exit pressure of one atmosphere. */
  expansionRatio: number;
  /** Exhaust speed with the exit matched to 1 atm, m/s. */
  exhaustSpeed: number;
  /** Thrust coefficient F/(p_c·A_t). */
  thrustCoefficient: number;
  throatArea: number;
  throatDiameter: number;
  exitDiameter: number;
  /** Propellant mass flow, kg/s. */
  massFlow: number;
}

/**
 * An ideal engine of a given sea-level thrust at chamber pressure p_c, with the nozzle
 * expanding exactly to sea-level pressure. With p_e = p_a the thrust is ṁ·v_e, the mass
 * flow is p_c·A_t / c*, so A_t = F·c* / (p_c·v_e) and C_F = v_e / c*.
 */
export function seaLevelEngine(chamberPressure: number, thrust: number, gas: Gas, ambient = P_SEA_LEVEL): SeaLevelEngine {
  const R = R_UNIVERSAL / gas.molarMass;
  const ratio = ambient / chamberPressure;
  if (!(ratio < 1)) return { expansionRatio: 1, exhaustSpeed: 0, thrustCoefficient: 0, throatArea: Infinity, throatDiameter: Infinity, exitDiameter: Infinity, massFlow: Infinity };
  const exhaustSpeed = expansionSpeed(gas.gamma, R, gas.chamberTemperature, ratio);
  const cStar = characteristicVelocity(gas.gamma, R, gas.chamberTemperature);
  const expansionRatio = matchedAreaRatio(gas.gamma, ratio);
  const throatArea = (thrust * cStar) / (chamberPressure * exhaustSpeed);
  const throatDiameter = Math.sqrt((4 * throatArea) / Math.PI);
  return {
    expansionRatio,
    exhaustSpeed,
    thrustCoefficient: exhaustSpeed / cStar,
    throatArea,
    throatDiameter,
    exitDiameter: throatDiameter * Math.sqrt(expansionRatio),
    massFlow: thrust / exhaustSpeed,
  };
}
