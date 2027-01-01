/**
 * The U.S. Standard Atmosphere, 1976 (NOAA / NASA / USAF, NOAA-S/T 76-1562), from the
 * surface to 86 km, as seven layers each with a constant temperature gradient in
 * geopotential altitude. Above 86 km the density is continued with an exponential tail,
 * which is enough for drag on a launch vehicle (drag there is negligible).
 *
 * Pure functions, SI units. Altitude is geometric height above mean sea level in metres.
 */
import { R_EARTH } from './constants.ts';

const G0 = 9.80665;
/** Specific gas constant of dry air, J/(kg·K) (R* / M0 with M0 = 28.9644 g/mol). */
const R_AIR = 287.053;
const GAMMA_AIR = 1.4;
/** Earth radius used by the standard for geopotential height, m. */
const R_STD = 6356766;

/** Layer bases: geopotential altitude (m), temperature (K), lapse rate (K/m), pressure (Pa). */
const LAYERS: { h: number; T: number; L: number; p: number }[] = [
  { h: 0, T: 288.15, L: -0.0065, p: 101325 },
  { h: 11000, T: 216.65, L: 0, p: 22632.06 },
  { h: 20000, T: 216.65, L: 0.001, p: 5474.889 },
  { h: 32000, T: 228.65, L: 0.0028, p: 868.0187 },
  { h: 47000, T: 270.65, L: 0, p: 110.9063 },
  { h: 51000, T: 270.65, L: -0.0028, p: 66.93887 },
  { h: 71000, T: 214.65, L: -0.002, p: 3.95642 },
];
const TOP = 84852; // geopotential metres, equal to 86 km geometric

export interface Air {
  /** Temperature, K. */
  temperature: number;
  /** Pressure, Pa. */
  pressure: number;
  /** Density, kg/m³. */
  density: number;
  /** Speed of sound, m/s. */
  soundSpeed: number;
}

function atGeopotential(h: number): Air {
  let layer = LAYERS[0];
  for (const candidate of LAYERS) if (h >= candidate.h) layer = candidate;
  const dh = h - layer.h;
  const temperature = layer.T + layer.L * dh;
  const pressure =
    layer.L === 0 ? layer.p * Math.exp((-G0 * dh) / (R_AIR * layer.T)) : layer.p * Math.pow(layer.T / temperature, G0 / (R_AIR * layer.L));
  return { temperature, pressure, density: pressure / (R_AIR * temperature), soundSpeed: Math.sqrt(GAMMA_AIR * R_AIR * temperature) };
}

const AT_TOP = atGeopotential(TOP);
/** Scale height of the exponential tail above 86 km, m. */
const TAIL_SCALE = (R_AIR * AT_TOP.temperature) / G0;

/** Air at a geometric altitude in metres. Below sea level the sea-level layer is extended. */
export function standardAtmosphere(altitude: number): Air {
  const h = (R_STD * altitude) / (R_STD + altitude);
  if (h <= TOP) return atGeopotential(Math.max(h, -2000));
  const factor = Math.exp(-(h - TOP) / TAIL_SCALE);
  return { temperature: AT_TOP.temperature, pressure: AT_TOP.pressure * factor, density: AT_TOP.density * factor, soundSpeed: AT_TOP.soundSpeed };
}

/** Gravitational acceleration at a geometric altitude, m/s² (inverse square from 9.80665 at the surface). */
export const gravityAt = (altitude: number): number => G0 * Math.pow(R_EARTH / (R_EARTH + altitude), 2);

/** Dynamic pressure ½ρv², Pa. */
export const dynamicPressure = (density: number, speed: number): number => 0.5 * density * speed * speed;
