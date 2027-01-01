/**
 * Chapter 6, "Where does the power for the pumps come from?": the models behind the two
 * experiments. Pure functions, SI units (pascals, kelvin, kilograms, seconds, watts).
 *
 * The plumbing diagram (experiment 6.1) is qualitative apart from three numbers: the
 * share of propellant an open cycle throws away, what that costs in specific impulse,
 * and how far above chamber pressure the pumps must deliver. Experiment 6.2 is the
 * turbopump power balance, solved for an open and a closed cycle.
 */

/** One pound-force per square inch, in pascals (exact by definition of the pound and inch). */
export const PSI = 6894.757293168;
/** One mechanical horsepower, in watts. */
export const HP = 745.69987158227;
/** One pound, in kilograms (exact). */
export const LB = 0.45359237;

/** Kelvin from degrees Fahrenheit. */
export const fahrenheitToKelvin = (f: number): number => ((f - 32) * 5) / 9 + 273.15;

/**
 * Power a pump puts into the liquid it pressurises, W: mass flow × pressure rise / density,
 * divided by the pump's efficiency for the shaft power it needs (chapter 5).
 */
export function pumpPower(massFlow: number, pressureRise: number, density: number, efficiency = 1): number {
  if (!(density > 0) || !(efficiency > 0)) return NaN;
  return (massFlow * pressureRise) / (density * efficiency);
}

/** The exponent (γ − 1)/γ that turns a pressure ratio into a temperature ratio along an isentrope. */
export const isentropicExponent = (gamma: number): number => (gamma - 1) / gamma;

/**
 * Work one kilogram of gas can give a turbine, J/kg, expanding from `pressureRatio`
 * (inlet over outlet, ≥ 1) at inlet temperature `inletTemperature`:
 *
 *   w = η · c_p · T · [1 − (p_out/p_in)^((γ−1)/γ)]
 *
 * SP-125's turbine available-energy relation (eq. 6-17) multiplied by an efficiency.
 */
export function turbineWork(specificHeat: number, inletTemperature: number, pressureRatio: number, gamma: number, efficiency = 1): number {
  if (!(pressureRatio >= 1)) return 0;
  return efficiency * specificHeat * inletTemperature * (1 - Math.pow(1 / pressureRatio, isentropicExponent(gamma)));
}

/** Pump outlet pressure for a cycle whose pumps must deliver `ratio` times the chamber pressure. */
export const pumpOutletFromRatio = (chamberPressure: number, ratio: number): number => chamberPressure * ratio;

/**
 * Fraction of specific impulse lost when a share `dumped` of all the propellant leaves
 * through a dump at `speedRatio` times the main exhaust speed instead of through the
 * main chamber:  effective speed = (1 − f)·v_e + f·v_gg, so the loss is f·(1 − v_gg/v_e).
 */
export function dumpLoss(dumped: number, speedRatio: number): number {
  const f = Math.min(1, Math.max(0, dumped));
  return f * (1 - Math.min(1, Math.max(0, speedRatio)));
}

// ------------------------------------------------------- the turbopump power balance

/**
 * Experiment 6.2 lumps all the pumps into one and all the turbines into one, and asks:
 * for a chamber pressure p_c, what must the pump outlet pressure p_d be?
 *
 * Pump power per kilogram of propellant:     p_d / (ρ η_p)          (pump inlet neglected)
 * Turbine power per kilogram of propellant:  s η_t c_p T [1 − (1/R)^a]
 * where s is the share of the propellant that passes through the turbines, R is the
 * turbine pressure ratio and a = (γ − 1)/γ. Setting them equal:
 *
 *   p_d = E · [1 − (1/R)^a],        E = ρ η_p η_t s c_p T          (a pressure)
 *
 * E is the most pressure the turbine gas could ever pay for, with an infinite pressure
 * ratio. Everything about the propellant and the turbine gas is in it.
 *
 * Valves, cooling passages and injectors take their own share of the pressure. Lump them
 * into one factor `losses`: in an open cycle p_d = losses · p_c. In a closed cycle the
 * turbine sits in the same line, so p_d = losses · R · p_c.
 */
export interface Balance {
  /** E above: the pressure the turbine gas could pay for at an infinite pressure ratio, Pa. */
  energyScale: number;
  /** Pump outlet over chamber pressure with the turbine left out (valves, cooling, injectors). */
  losses: number;
  /** Ratio of specific heats of the turbine gas. */
  gamma: number;
}

/** Open cycle: the turbine exhausts overboard, so it is not in the line to the chamber. */
export const openPumpOutlet = (chamberPressure: number, losses: number): number => losses * chamberPressure;

/**
 * Open cycle: the share of all the propellant that must go through the turbine, relative
 * to the share `s` built into E, for a turbine expanding by `turbineRatio`.
 */
export function openTurbineShare(chamberPressure: number, balance: Balance, turbineRatio: number): number {
  const a = isentropicExponent(balance.gamma);
  return openPumpOutlet(chamberPressure, balance.losses) / (balance.energyScale * (1 - Math.pow(1 / turbineRatio, a)));
}

/**
 * Closed cycle, read backwards: the chamber pressure that a pump outlet pressure p_d can
 * feed. From p_d = E[1 − (losses·p_c/p_d)^a]:
 *
 *   p_c = (p_d / losses) · (1 − p_d/E)^(1/a)
 *
 * It rises from zero, peaks, and falls back to zero at p_d = E.
 */
export function closedChamberPressure(pumpOutlet: number, balance: Balance): number {
  const { energyScale: e, losses, gamma } = balance;
  if (!(pumpOutlet > 0) || pumpOutlet >= e) return 0;
  return (pumpOutlet / losses) * Math.pow(1 - pumpOutlet / e, 1 / isentropicExponent(gamma));
}

/**
 * The ceiling of a closed cycle: the highest chamber pressure its turbines can feed, and
 * the pump outlet pressure that takes. Setting d p_c / d p_d = 0 gives p_d = E·a/(1 + a).
 */
export function closedCeiling(balance: Balance): { chamberPressure: number; pumpOutlet: number } {
  const a = isentropicExponent(balance.gamma);
  const pumpOutlet = (balance.energyScale * a) / (1 + a);
  return { chamberPressure: closedChamberPressure(pumpOutlet, balance), pumpOutlet };
}

/**
 * Closed cycle: the pump outlet pressure needed for a chamber pressure, Pa, on the
 * working branch (the lower of the two solutions). Null above the ceiling, where no
 * pump pressure is enough: more pressure needs more power than the gas can give.
 */
export function closedPumpOutlet(chamberPressure: number, balance: Balance): number | null {
  if (!(chamberPressure > 0)) return 0;
  const ceiling = closedCeiling(balance);
  if (chamberPressure > ceiling.chamberPressure) return null;
  // p_c(p_d) rises monotonically from 0 to the ceiling on this branch: bisect.
  let low = 0;
  let high = ceiling.pumpOutlet;
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    if (closedChamberPressure(mid, balance) < chamberPressure) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** Turbine pressure ratio in the closed cycle at a working point. */
export const closedTurbineRatio = (chamberPressure: number, pumpOutlet: number, losses: number): number =>
  pumpOutlet / (losses * chamberPressure);

/**
 * The energy scale E that puts one real engine's working point (p_c, p_d) on the closed
 * curve. Used to calibrate the model on the 1981 RS-25.
 */
export function calibrateEnergyScale(chamberPressure: number, pumpOutlet: number, losses: number, gamma: number): number {
  const a = isentropicExponent(gamma);
  return pumpOutlet / (1 - Math.pow((losses * chamberPressure) / pumpOutlet, a));
}

/** The closed curve as [p_c, p_d] points from zero to the ceiling, for drawing. */
export function closedCurve(balance: Balance, steps = 120): [number, number][] {
  const top = closedCeiling(balance).pumpOutlet;
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const pumpOutlet = (top * i) / steps;
    points.push([closedChamberPressure(pumpOutlet, balance), pumpOutlet]);
  }
  return points;
}
