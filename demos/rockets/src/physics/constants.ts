/**
 * Physical constants used across the series, in SI units.
 *
 * Sources:
 * - G0: standard acceleration of gravity, exact by definition (CGPM 1901; NIST SP 330).
 * - R_UNIVERSAL: molar gas constant, exact since the 2019 SI (CODATA 2018).
 * - Earth: NASA NSSDCA Earth Fact Sheet (GM, equatorial and volumetric mean radius,
 *   sidereal rotation period).
 * - P_SEA_LEVEL: U.S. Standard Atmosphere, 1976.
 */

/** Standard gravity, m/s². Converts specific impulse in seconds to exhaust speed. */
export const G0 = 9.80665;

/** Molar gas constant, J/(mol·K). */
export const R_UNIVERSAL = 8.314462618;

/** Earth's gravitational parameter GM, m³/s². */
export const MU_EARTH = 3.986004418e14;

/** Earth's volumetric mean radius, m. */
export const R_EARTH = 6.371e6;

/** Earth's equatorial radius, m. */
export const R_EARTH_EQUATOR = 6.3781e6;

/** Earth's sidereal rotation rate, rad/s (period 23.9345 h). */
export const OMEGA_EARTH = 7.292115e-5;

/** Standard sea-level pressure, Pa. */
export const P_SEA_LEVEL = 101325;

/** Standard sea-level air density, kg/m³. */
export const RHO_SEA_LEVEL = 1.225;
