/**
 * Two-body orbits around the Earth, in the plane of the orbit. Pure functions, SI units.
 * Positions are measured from the Earth's centre.
 */
import { MU_EARTH, R_EARTH } from './constants.ts';

/** Speed of a circular orbit at radius r, m/s. */
export const circularSpeed = (r: number, mu = MU_EARTH): number => Math.sqrt(mu / r);

/** Period of an orbit with semi-major axis a, s. */
export const period = (a: number, mu = MU_EARTH): number => 2 * Math.PI * Math.sqrt((a * a * a) / mu);

/** Escape speed at radius r, m/s. */
export const escapeSpeed = (r: number, mu = MU_EARTH): number => Math.sqrt((2 * mu) / r);

export interface OrbitElements {
  /** Specific orbital energy, J/kg. Negative for a closed orbit. */
  energy: number;
  /** Specific angular momentum, m²/s. */
  angularMomentum: number;
  /** Semi-major axis, m. Infinite or negative for an open path. */
  semiMajorAxis: number;
  eccentricity: number;
  /** Lowest point of the path, measured from the centre, m. */
  periapsis: number;
  /** Highest point, measured from the centre, m. Infinity for an open path. */
  apoapsis: number;
}

/** The orbit a body is on, from its position (x, y) and velocity (vx, vy). */
export function elements(x: number, y: number, vx: number, vy: number, mu = MU_EARTH): OrbitElements {
  const r = Math.hypot(x, y);
  const v2 = vx * vx + vy * vy;
  const energy = v2 / 2 - mu / r;
  const angularMomentum = x * vy - y * vx;
  const eccentricity = Math.sqrt(Math.max(0, 1 + (2 * energy * angularMomentum * angularMomentum) / (mu * mu)));
  const semiMajorAxis = energy < 0 ? -mu / (2 * energy) : Infinity;
  const p = (angularMomentum * angularMomentum) / mu;
  // For a closed orbit use a(1 ∓ e), which stays finite when the path is a straight
  // line through the centre (no angular momentum, e = 1).
  const periapsis = energy < 0 ? semiMajorAxis * (1 - eccentricity) : p / (1 + eccentricity);
  const apoapsis = energy < 0 ? semiMajorAxis * (1 + eccentricity) : Infinity;
  return { energy, angularMomentum, semiMajorAxis, eccentricity, periapsis, apoapsis };
}

/** Altitude above the mean surface for a distance from the centre, m. */
export const altitudeOf = (r: number): number => r - R_EARTH;

/** Δv of the two burns of a Hohmann transfer between circular orbits of radius r1 and r2, m/s. */
export function hohmann(r1: number, r2: number, mu = MU_EARTH): { first: number; second: number; total: number; time: number } {
  const a = (r1 + r2) / 2;
  const v1 = Math.sqrt(mu / r1);
  const v2 = Math.sqrt(mu / r2);
  const first = Math.abs(Math.sqrt(mu * (2 / r1 - 1 / a)) - v1);
  const second = Math.abs(v2 - Math.sqrt(mu * (2 / r2 - 1 / a)));
  return { first, second, total: first + second, time: Math.PI * Math.sqrt((a * a * a) / mu) };
}
