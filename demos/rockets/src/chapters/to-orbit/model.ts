/**
 * Chapter 12, "What does it take to stay up?": the models behind the experiments that are
 * not the launch itself (that is `ascent.ts`). Pure functions, SI units, positions from
 * Earth's centre.
 *
 * Earth: GM and mean radius from the NASA NSSDC Earth Fact Sheet via
 * `physics/constants.ts`. Derivations: docs/research/part-4-to-orbit.md, section 12.3.
 */
import { MU_EARTH, R_EARTH } from '../../physics/constants.ts';
import { circularSpeed, elements, escapeSpeed } from '../../physics/orbit.ts';
import type { FlightResult } from './ascent.ts';

export { circularSpeed, escapeSpeed };

/** Gravity at a height above the mean surface, m/s²: GM / r². */
export const gravity = (altitude: number): number => MU_EARTH / (R_EARTH + altitude) ** 2;

/** Gravity at a height as a fraction of gravity at the surface. */
export const gravityFraction = (altitude: number): number => gravity(altitude) / gravity(0);

/** Period of a circular orbit at a height, s. */
export const circularPeriod = (altitude: number): number => 2 * Math.PI * Math.sqrt((R_EARTH + altitude) ** 3 / MU_EARTH);

/**
 * The slowest sideways throw from radius r that misses the ground: the ellipse whose low
 * point just touches the surface on the far side, √(2 GM R_E / (r (r + R_E))).
 */
export const grazingSpeed = (r: number): number => Math.sqrt((2 * MU_EARTH * R_EARTH) / (r * (r + R_EARTH)));

/** Work to lift one kilogram from the surface to a height and leave it there at rest (non-rotating Earth), J/kg. */
export const liftEnergy = (altitude: number): number => MU_EARTH * (1 / R_EARTH - 1 / (R_EARTH + altitude));

/** Kinetic energy per kilogram on a circular orbit at a height, J/kg: GM / (2r). */
export const orbitKinetic = (altitude: number): number => MU_EARTH / (2 * (R_EARTH + altitude));

/** Total energy per kilogram to go from rest on the surface to a circular orbit at a height, J/kg. */
export const orbitEnergy = (altitude: number): number => liftEnergy(altitude) + orbitKinetic(altitude);

// ------------------------------------------------------------- Newton's cannonball

export type ThrowOutcome = 'lands' | 'orbit' | 'escapes';

export interface Throw {
  outcome: ThrowOutcome;
  /** Distance along the ground to where it lands, m (lands only). */
  range: number;
  /** Lowest and highest points of the path above the surface, m (highest is Infinity when it escapes). */
  lowest: number;
  highest: number;
}

/**
 * A ball thrown horizontally at `speed` from the top of a tower `height` tall, with no
 * air. From the top of the tower the path is a conic with its apsis at the tower:
 * r(φ) = p / (1 + e′ cos φ), with p = r²v²/GM and e′ = r v²/GM − 1 (negative when the
 * tower is the high point), φ the angle travelled around the Earth's centre.
 */
export function throwFromTower(speed: number, height: number): Throw {
  const r = R_EARTH + height;
  const p = (r * r * speed * speed) / MU_EARTH;
  const e = (r * speed * speed) / MU_EARTH - 1;
  if (e >= 1) return { outcome: 'escapes', range: 0, lowest: height, highest: Infinity };
  const far = p / (1 - e) - R_EARTH; // the other apsis
  const lowest = Math.min(height, far);
  const highest = Math.max(height, far);
  if (lowest >= 0) return { outcome: 'orbit', range: 0, lowest, highest };
  if (speed === 0) return { outcome: 'lands', range: 0, lowest: 0, highest: height };
  // Lands where r(φ) = R_E.
  const cosPhi = (p / R_EARTH - 1) / e;
  const phi = Math.acos(Math.max(-1, Math.min(1, cosPhi)));
  return { outcome: 'lands', range: R_EARTH * phi, lowest: 0, highest: height };
}

/** Points along the ball's path, with times: integrated with RK4 (no air). Stops at the ground, after one turn, or far away. */
export function throwTrack(speed: number, height: number, options: { dt?: number; maxTime?: number; maxRadius?: number } = {}): { t: number; x: number; y: number }[] {
  const dt = options.dt ?? 4;
  const maxTime = options.maxTime ?? 20000;
  const maxRadius = options.maxRadius ?? 6 * R_EARTH;
  let s = [0, R_EARTH + height, speed, 0];
  const out = [{ t: 0, x: s[0], y: s[1] }];
  const f = (u: number[]) => {
    const r3 = Math.hypot(u[0], u[1]) ** 3;
    return [u[2], u[3], (-MU_EARTH * u[0]) / r3, (-MU_EARTH * u[1]) / r3];
  };
  let angle = 0;
  let prevAngle = Math.atan2(s[0], s[1]);
  for (let t = 0; t < maxTime; t += dt) {
    const k1 = f(s);
    const k2 = f(s.map((a, j) => a + 0.5 * dt * k1[j]));
    const k3 = f(s.map((a, j) => a + 0.5 * dt * k2[j]));
    const k4 = f(s.map((a, j) => a + dt * k3[j]));
    const next = s.map((a, j) => a + (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    const r = Math.hypot(next[0], next[1]);
    if (r <= R_EARTH) {
      // Land between the two points.
      const r0 = Math.hypot(s[0], s[1]);
      const u = (r0 - R_EARTH) / (r0 - r);
      out.push({ t: t + u * dt, x: s[0] + u * (next[0] - s[0]), y: s[1] + u * (next[1] - s[1]) });
      break;
    }
    const a = Math.atan2(next[0], next[1]);
    let d = a - prevAngle;
    if (d < -Math.PI) d += 2 * Math.PI;
    if (d > Math.PI) d -= 2 * Math.PI;
    angle += d;
    prevAngle = a;
    s = next;
    out.push({ t: t + dt, x: s[0], y: s[1] });
    if (angle >= 2 * Math.PI || r > maxRadius) break;
  }
  return out;
}

// ------------------------------------------------------------------ orbit ahead

/**
 * Points along the path a body would follow from (x, y, vx, vy) with the engines off and
 * no air: the conic through its state, from where it is now, onward in its direction of
 * motion, until it meets the surface, completes one turn, or goes beyond `maxRadius`.
 */
export function pathAhead(x: number, y: number, vx: number, vy: number, options: { steps?: number; maxRadius?: number; floor?: number } = {}): [number, number][] {
  const steps = options.steps ?? 240;
  const maxRadius = options.maxRadius ?? 8 * R_EARTH;
  const floor = options.floor ?? R_EARTH;
  const mu = MU_EARTH;
  const r = Math.hypot(x, y);
  const v2 = vx * vx + vy * vy;
  const rv = x * vx + y * vy;
  const h = x * vy - y * vx;
  if (Math.abs(h) < 1e-3) {
    // Straight up or down: the path is a line through the centre.
    const out: [number, number][] = [[x, y]];
    const el = elements(x, y, vx, vy);
    const top = el.energy < 0 ? Math.min(-mu / el.energy, maxRadius) : maxRadius;
    if (rv > 0) out.push([(x / r) * top, (y / r) * top]);
    return out;
  }
  const ex = ((v2 - mu / r) * x - rv * vx) / mu;
  const ey = ((v2 - mu / r) * y - rv * vy) / mu;
  const e = Math.hypot(ex, ey);
  const p = (h * h) / mu;
  const sense = Math.sign(h); // +1 anticlockwise
  const thetaE = e > 1e-9 ? Math.atan2(ey, ex) : Math.atan2(y, x);
  const thetaR = Math.atan2(y, x);
  const nu0 = sense * (thetaR - thetaE);
  const out: [number, number][] = [[x, y]];
  const span = 2 * Math.PI;
  let wasAbove = r >= floor;
  for (let k = 1; k <= steps; k++) {
    const nu = nu0 + (span * k) / steps;
    const denominator = 1 + e * Math.cos(nu);
    if (denominator <= 1e-6) break;
    const radius = p / denominator;
    if (radius > maxRadius) {
      break;
    }
    const theta = thetaE + sense * nu;
    const px = radius * Math.cos(theta);
    const py = radius * Math.sin(theta);
    if (radius < floor && (wasAbove || k > 2)) {
      // Find where the conic meets the floor between the last two points, by bisection.
      let lo = nu0 + (span * (k - 1)) / steps;
      let hi = nu;
      for (let n = 0; n < 40; n++) {
        const mid = (lo + hi) / 2;
        if (p / (1 + e * Math.cos(mid)) >= floor) lo = mid;
        else hi = mid;
      }
      const rf = p / (1 + e * Math.cos(lo));
      const thetaF = thetaE + sense * lo;
      out.push([rf * Math.cos(thetaF), rf * Math.sin(thetaF)]);
      break;
    }
    if (radius >= floor) wasAbove = true;
    out.push([px, py]);
  }
  return out;
}

// ------------------------------------------------------------------- outcomes

export type OutcomeKind = 'orbit' | 'pad' | 'burned' | 'fell' | 'dry';

export interface Outcome {
  kind: OutcomeKind;
  title: string;
  why: string;
}

const km = (metres: number) => `${Math.round(metres / 1000).toLocaleString('en-GB')} km`;
const kms = (speed: number) => `${(speed / 1000).toFixed(2)} km/s`;

/**
 * Name the end of a flight, with one sentence on why. Works for a flight that stopped at
 * cut-off (chapter 11) and for one that coasted on afterwards (chapter 12).
 */
export function classify(result: FlightResult): Outcome {
  const end = result.cutoff ?? {
    t: result.t,
    altitude: result.altitude,
    speed: result.speed,
    horizontal: result.horizontal,
    apogee: result.apogee,
    perigee: result.perigee,
    status: result.status,
    books: result.books,
  };
  // Losses up to the moment the engines stopped (a coast afterwards changes nothing that matters).
  const books = end.books;
  if (end.status === 'orbit' || result.status === 'orbit') {
    return {
      kind: 'orbit',
      title: 'Orbit',
      why: `Its path now stays between ${km(end.perigee ?? 0)} and ${km(end.apogee)} up: it falls all the way round without meeting the air.`,
    };
  }
  if (result.highest.altitude < 50) {
    return { kind: 'pad', title: 'Stayed on the pad', why: 'The engines push less than the rocket weighs, so it cannot even lift itself.' };
  }
  if (result.status === 'crash' && !result.ranDry && result.cutoff === null) {
    return {
      kind: 'burned',
      title: 'Burned up low',
      why: `Its path bent over while it was still low and slow, and it came back down into thick air with its engines running. Drag took ${kms(result.books.drag)}.`,
    };
  }
  const needed = circularSpeed(R_EARTH + Math.max(end.altitude, 0));
  if (end.horizontal < 0.5 * needed) {
    return {
      kind: 'fell',
      title: 'Fell back',
      why: `It ran out of propellant going mostly up. Without enough sideways speed, nothing keeps it up: it climbs to ${km(Math.max(result.highest.altitude, end.apogee === Infinity ? 0 : end.apogee))} and falls straight back.`,
    };
  }
  const short = Math.max(0, needed - end.speed);
  const lowest = end.perigee === null ? 0 : end.perigee;
  return {
    kind: 'dry',
    title: 'Out of propellant',
    why:
      short > 20
        ? `The last stage ran dry ${kms(short)} short of the speed a circle needs at ${km(end.altitude)}. Gravity took ${kms(books.gravity)} on the way.`
        : `The last stage ran dry with the lowest point of its path ${lowest < 0 ? `${km(-lowest)} below the surface` : `${km(lowest)} up, inside the air`}. Gravity took ${kms(books.gravity)} on the way.`,
  };
}
