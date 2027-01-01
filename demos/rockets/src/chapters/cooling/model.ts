/**
 * Chapter 7: heat through a cooled chamber wall. Pure functions, SI units.
 *
 * Steady, one-dimensional, flat wall: heat crosses the gas film, the metal and the coolant
 * film in series, like current through three resistors (NASA SP-125, §4.4, eqs. 4-13 to
 * 4-25 and its worked examples):
 *
 *   q = (T_aw − T_co) / (1/h_g + t/k + 1/h_c)
 *   T_wg = T_aw − q/h_g        hot face (gas side)
 *   T_wc = T_co + q/h_c        cold face (coolant side)
 */

export interface Wall {
  /** Gas temperature at the wall (adiabatic wall temperature), K. */
  gasTemperature: number;
  /** Gas-side heat transfer coefficient, W/(m²·K). */
  gasSide: number;
  /** Wall thermal conductivity, W/(m·K). */
  conductivity: number;
  /** Wall thickness, m. */
  thickness: number;
  /** Coolant-side heat transfer coefficient, W/(m²·K). */
  coolantSide: number;
  /** Coolant temperature, K. */
  coolantTemperature: number;
}

export interface WallState {
  /** Heat flux through the wall, W/m². */
  heatFlux: number;
  /** Hot face, K. */
  hotFace: number;
  /** Cold face, K. */
  coldFace: number;
  /** Temperature drops across gas film, wall and coolant film, K. They add up to T_aw − T_co. */
  drops: { gas: number; wall: number; coolant: number };
}

export function wallState(wall: Wall): WallState {
  const rGas = 1 / wall.gasSide;
  const rWall = wall.thickness / wall.conductivity;
  const rCoolant = 1 / wall.coolantSide;
  const heatFlux = (wall.gasTemperature - wall.coolantTemperature) / (rGas + rWall + rCoolant);
  const hotFace = wall.gasTemperature - heatFlux * rGas;
  const coldFace = wall.coolantTemperature + heatFlux * rCoolant;
  return {
    heatFlux,
    hotFace,
    coldFace,
    drops: { gas: heatFlux * rGas, wall: heatFlux * rWall, coolant: heatFlux * rCoolant },
  };
}

/**
 * Film cooling, as a cooler gas at the wall. With film effectiveness η_f and film coolant
 * temperature T_f (SP-125, Hatch and Papell):  T_aw,f = T_aw − η_f·(T_aw − T_f).
 */
export const filmCooledGas = (gasTemperature: number, filmTemperature: number, effectiveness: number): number =>
  gasTemperature - effectiveness * (gasTemperature - filmTemperature);

/**
 * Coolant-side coefficient at a changed coolant flow. In turbulent channel flow h_c grows as
 * the mass flux to the 0.8 power (SP-125 eq. 4-23), so halving the flow multiplies it by 0.574.
 */
export const coolantSideAt = (designValue: number, flowFraction: number): number => designValue * Math.pow(flowFraction, 0.8);

/**
 * Gas-side coefficient along the engine. SP-125 (pp. 100-101): h_g varies as chamber
 * pressure to the 0.8 power and inversely as local diameter to about the 1.8 power, which
 * is (A_t/A)^0.9. `areaRatio` is local area over throat area (1 at the throat).
 */
export const gasSideAt = (throatValue: number, areaRatio: number, pressureFactor = 1): number =>
  throatValue * Math.pow(pressureFactor, 0.8) * Math.pow(1 / areaRatio, 0.9);

/** The thickness at which the hot face reaches a limit, m, or null if no thickness does (even zero is too hot). */
export function thickestSafeWall(wall: Omit<Wall, 'thickness'>, limit: number): number | null {
  // T_wg = T_aw − q/h_g ≤ limit  ⇔  q ≥ h_g·(T_aw − limit)
  const needed = wall.gasSide * (wall.gasTemperature - limit);
  if (needed <= 0) return Infinity;
  const totalResistance = (wall.gasTemperature - wall.coolantTemperature) / needed;
  const wallResistance = totalResistance - 1 / wall.gasSide - 1 / wall.coolantSide;
  return wallResistance >= 0 ? wallResistance * wall.conductivity : null;
}
