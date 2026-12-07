/**
 * Chapter 10: engines that only work in space. Pure functions, SI units.
 *
 * The trip (docs/research/part-3-other-engines.md, chapter 10, sections 3 and 4): from a
 * circular orbit 400 km up, inclined 28.5° (a launch from Florida), to geostationary
 * orbit (42,164 km from Earth's centre, inclination 0).
 *
 *   chemical   two short burns (Hohmann), the plane change split between them
 *   electric   a slow spiral at constant thrust; Δv from Edelbaum's formula
 *              Δv = √(v0² + v1² − 2·v0·v1·cos(π/2 · Δi))   (NASA CR-191129)
 *
 * Electric thrust at a given power: the jet carries kinetic power ½·ṁ·v_e² = ½·F·v_e, and
 * that is a fraction η of the electrical power P, so F = 2ηP / v_e.
 */
import { G0, MU_EARTH, R_EARTH_EQUATOR } from '../../physics/constants.ts';

export const LEO_ALTITUDE = 400e3; // m
export const LEO_RADIUS = R_EARTH_EQUATOR + LEO_ALTITUDE; // m
export const GEO_RADIUS = 42_164e3; // m
export const INCLINATION = (28.5 * Math.PI) / 180; // rad

/** Elementary charge, C, and atomic mass unit, kg (CODATA 2018). */
export const E_CHARGE = 1.602176634e-19;
export const AMU = 1.6605390666e-27;
/** Mass of a xenon atom, u. */
export const XENON = 131.293;

export const circular = (r: number, mu = MU_EARTH): number => Math.sqrt(mu / r);

/** Δv of one burn that changes speed from va to vb and turns the path through `angle` (rad). */
export const combinedBurn = (va: number, vb: number, angle: number): number => Math.sqrt(va * va + vb * vb - 2 * va * vb * Math.cos(angle));

export interface Hohmann {
  /** Speeds on the two circles and at the ends of the transfer ellipse, m/s. */
  v0: number;
  v1: number;
  vPerigee: number;
  vApogee: number;
  /** The two burns, m/s, with the plane change split between them for the least total. */
  first: number;
  second: number;
  total: number;
  /** Plane change done in the first burn, rad. */
  firstTurn: number;
  /** Time on the transfer ellipse (half an orbit), s. */
  time: number;
  semiMajorAxis: number;
  eccentricity: number;
}

/**
 * Two-burn transfer between circular orbits of radius r0 and r1 with a plane change di,
 * searching the split of the plane change between the burns in steps of 0.01°.
 */
export function hohmann(r0 = LEO_RADIUS, r1 = GEO_RADIUS, di = INCLINATION, mu = MU_EARTH): Hohmann {
  const a = (r0 + r1) / 2;
  const v0 = circular(r0, mu);
  const v1 = circular(r1, mu);
  const vPerigee = Math.sqrt(mu * (2 / r0 - 1 / a));
  const vApogee = Math.sqrt(mu * (2 / r1 - 1 / a));
  let best = { first: Infinity, second: Infinity, total: Infinity, turn: 0 };
  const steps = Math.max(1, Math.round((di * 180) / Math.PI / 0.01));
  for (let k = 0; k <= steps; k++) {
    const turn = (di * k) / steps;
    const first = combinedBurn(v0, vPerigee, turn);
    const second = combinedBurn(vApogee, v1, di - turn);
    if (first + second < best.total) best = { first, second, total: first + second, turn };
  }
  return {
    v0,
    v1,
    vPerigee,
    vApogee,
    first: best.first,
    second: best.second,
    total: best.total,
    firstTurn: best.turn,
    time: Math.PI * Math.sqrt((a * a * a) / mu),
    semiMajorAxis: a,
    eccentricity: (r1 - r0) / (r1 + r0),
  };
}

/** Edelbaum's Δv for a low-thrust spiral between circular orbits with a plane change di. */
export function edelbaum(r0 = LEO_RADIUS, r1 = GEO_RADIUS, di = INCLINATION, mu = MU_EARTH): number {
  return combinedBurn(circular(r0, mu), circular(r1, mu), (Math.PI / 2) * di);
}

/** Propellant for a Δv at exhaust speed ve, starting from mass m0 (rocket equation), kg. */
export const propellantFor = (dv: number, ve: number, m0: number): number => m0 * (1 - Math.exp(-dv / ve));

/** Thrust of an electric thruster, N: F = 2ηP / v_e. */
export const electricThrust = (power: number, efficiency: number, ve: number): number => (2 * efficiency * power) / ve;

/** Efficiency implied by a thruster's published power, thrust and specific impulse: η = F·v_e / 2P. */
export const impliedEfficiency = (power: number, thrust: number, isp: number): number => (thrust * isp * G0) / (2 * power);

export interface ElectricTrip {
  thrust: number;
  /** Mass flow, kg/s. */
  flow: number;
  propellant: number;
  /** Thrusting time, s. */
  time: number;
}

/** A trip of Δv at constant power: constant thrust and mass flow until the propellant is used. */
export function electricTrip(dv: number, isp: number, power: number, efficiency: number, m0: number): ElectricTrip {
  const ve = isp * G0;
  const thrust = electricThrust(power, efficiency, ve);
  const propellant = propellantFor(dv, ve, m0);
  const flow = thrust / ve;
  return { thrust, flow, propellant, time: propellant / flow };
}

export interface ChemicalTrip {
  /** Propellant burned in the first and second burns, kg. */
  first: number;
  second: number;
  propellant: number;
  time: number;
}

export function chemicalTrip(transfer: Hohmann, isp: number, m0: number): ChemicalTrip {
  const ve = isp * G0;
  const first = propellantFor(transfer.first, ve, m0);
  const second = propellantFor(transfer.second, ve, m0 - first);
  return { first, second, propellant: first + second, time: transfer.time };
}

/** Speed of a singly charged ion of mass `massU` (u) after falling through `volts`, m/s. */
export const ionSpeed = (volts: number, massU = XENON): number => Math.sqrt((2 * E_CHARGE * volts) / (massU * AMU));

/** Voltage that gives a singly charged ion of mass `massU` the speed v, V. */
export const voltageFor = (speed: number, massU = XENON): number => (massU * AMU * speed * speed) / (2 * E_CHARGE);

// ------------------------------------------------------------- for the drawing

/**
 * Speed on Edelbaum's spiral at time t, for constant acceleration f = Δv/T: the solution
 * of the same constant-acceleration problem whose total is Edelbaum's Δv,
 *   v(t)² = v0² − 2·v0·f·t·cos β0 + f²·t²,   tan β0 = sin(πΔi/2) / (v0/v1 − cos(πΔi/2)),
 * where β0 is the starting angle of the thrust out of the orbit plane. Used only to draw
 * the spiral (the orbit stays circular, radius μ/v²).
 */
export function spiralSpeed(t: number, total: number, r0 = LEO_RADIUS, r1 = GEO_RADIUS, di = INCLINATION, mu = MU_EARTH): number {
  const v0 = circular(r0, mu);
  const v1 = circular(r1, mu);
  const dv = edelbaum(r0, r1, di, mu);
  const f = dv / total;
  const half = (Math.PI / 2) * di;
  const beta0 = Math.atan2(Math.sin(half), v0 / v1 - Math.cos(half));
  const tt = Math.min(Math.max(t, 0), total);
  return Math.sqrt(Math.max(0, v0 * v0 - 2 * v0 * f * tt * Math.cos(beta0) + f * f * tt * tt));
}

export interface SpiralPoint {
  t: number;
  r: number;
  /** Revolutions made since the start. */
  turns: number;
}

/** The spiral as a table of time, radius and revolutions made. */
export function spiral(total: number, steps = 600, mu = MU_EARTH): SpiralPoint[] {
  const out: SpiralPoint[] = [];
  let turns = 0;
  let previous: SpiralPoint | null = null;
  for (let i = 0; i <= steps; i++) {
    const t = (total * i) / steps;
    const v = spiralSpeed(t, total);
    const r = mu / (v * v);
    if (previous) {
      // Angular rate v/r, averaged over the step.
      const omegaThen = Math.sqrt(mu / previous.r ** 3);
      const omegaNow = Math.sqrt(mu / r ** 3);
      turns += ((omegaThen + omegaNow) / 2) * (t - previous.t) / (2 * Math.PI);
    }
    previous = { t, r, turns };
    out.push(previous);
  }
  return out;
}

/** Position on the transfer ellipse t seconds after the first burn: radius (m) and angle from perigee (rad). */
export function transferPosition(t: number, transfer: Hohmann, mu = MU_EARTH): { r: number; angle: number } {
  const a = transfer.semiMajorAxis;
  const e = transfer.eccentricity;
  const M = Math.sqrt(mu / (a * a * a)) * Math.min(Math.max(t, 0), transfer.time);
  let E = M;
  for (let i = 0; i < 30; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const angle = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
  return { r: a * (1 - e * Math.cos(E)), angle };
}

/** Area ratio of a nozzle's exit to its throat against the vacuum thrust coefficient, as a share of the most any nozzle could give. */
export function vacuumShare(cf: number, g: number): number {
  const max = Math.sqrt(((2 * g * g) / (g - 1)) * Math.pow(2 / (g + 1), (g + 1) / (g - 1)));
  return cf / max;
}
