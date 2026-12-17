/**
 * Chapter 11, "Why do rockets drop pieces of themselves?": the models behind the two
 * experiments. Pure functions, SI units. The flight itself is chapter 12's integrator
 * (`../to-orbit/ascent.ts`); this file turns its loss books into a budget.
 *
 * Derivations: docs/research/part-4-to-orbit.md, sections 11.2 and 11.3.
 */
import { G0 } from '../../physics/constants.ts';
import { circularSpeed } from '../../physics/orbit.ts';
import { R_EARTH } from '../../physics/constants.ts';
import { deltaV } from '../../physics/rocket.ts';
import { Ascent, fly, liftoffThrustToWeight, type FlightOptions, type FlightResult, type Vehicle } from '../to-orbit/ascent.ts';

// ------------------------------------------------------- one stage or two (11.1)

export interface SplitRocket {
  /** Mass of all stages together, propellant and structure, kg. */
  stageMass: number;
  /** Structure as a fraction of each stage's own mass (the same for every stage). */
  structure: number;
  payload: number;
  /** Exhaust speed of the lower and the upper stage, m/s. */
  ve1: number;
  ve2: number;
}

export interface Split {
  /** Ideal Δv of each stage, m/s (stage 2 is 0 for a single stage). */
  dv1: number;
  dv2: number;
  total: number;
  /** Mass ratios m0/mf of each burn. */
  ratio1: number;
  ratio2: number;
  /** Mass of each stage, propellant and structure, kg. */
  stage1: number;
  stage2: number;
}

/**
 * Cut the same stack into a lower stage holding `share` of the stage mass and an upper
 * stage holding the rest. Each stage's structure is the same fraction of that stage, so
 * the total structure and the total propellant do not depend on where the cut is.
 * share = 1 is a single stage that keeps all of its structure to the end.
 */
export function split(rocket: SplitRocket, share: number): Split {
  const s = Math.min(1, Math.max(0, share));
  const stage1 = s * rocket.stageMass;
  const stage2 = rocket.stageMass - stage1;
  const m0 = rocket.stageMass + rocket.payload;
  const mf1 = m0 - (1 - rocket.structure) * stage1;
  const m02 = stage2 + rocket.payload;
  const mf2 = m02 - (1 - rocket.structure) * stage2;
  const dv1 = deltaV(rocket.ve1, m0, mf1);
  const dv2 = stage2 > 0 ? deltaV(rocket.ve2, m02, mf2) : 0;
  return { dv1, dv2, total: dv1 + dv2, ratio1: m0 / mf1, ratio2: stage2 > 0 ? m02 / mf2 : 1, stage1, stage2 };
}

/** The best lower-stage share by brute force (0.1 % steps), and its split. */
export function bestSplit(rocket: SplitRocket, from = 0.3, to = 0.999): { share: number; split: Split } {
  let best = { share: 1, split: split(rocket, 1) };
  for (let k = Math.round(from * 1000); k <= Math.round(to * 1000); k++) {
    const candidate = split(rocket, k / 1000);
    if (candidate.total > best.split.total) best = { share: k / 1000, split: candidate };
  }
  return best;
}

/**
 * With equal exhaust speed and equal structural fraction ε, the best split gives every
 * stage the same mass ratio R = 1 / (ε + (1 − ε)(m_pay/m0)^(1/N)), and Δv = N v_e ln R.
 */
export function optimalRatio(structure: number, payloadFraction: number, stages: number): number {
  return 1 / (structure + (1 - structure) * Math.pow(payloadFraction, 1 / stages));
}

/**
 * Payload a single stage with `prop` kg of propellant and `dry` kg of structure could
 * carry to a Δv: solve (prop + dry + P) / (dry + P) = exp(Δv / v_e). Negative means it
 * cannot reach that Δv even empty.
 */
export function singleStagePayload(dv: number, ve: number, prop: number, dry: number): number {
  const R = Math.exp(dv / ve);
  return (prop - (R - 1) * dry) / (R - 1);
}

// ------------------------------------------------------------ thrust and weight

/** Thrust-to-weight ratio from thrust (N) and mass (kg). */
export const thrustToWeight = (thrust: number, mass: number): number => thrust / (mass * G0);

/** In a vertical climb, the share of the thrust that goes into speed: (n − 1)/n. */
export const climbingShare = (n: number): number => (n > 1 ? (n - 1) / n : 0);

// ------------------------------------------------------------------ the budget

export interface Budget {
  /** Ideal Δv per stage actually burned, m/s. */
  stages: number[];
  ideal: number;
  /** Ideal Δv still in the tanks at cut-off (the last stage's unburned propellant), m/s. */
  unused: number;
  gravity: number;
  drag: number;
  steering: number;
  /**
   * What the turning Earth gives: the difference between the inertial speed at the end
   * and what the losses leave, which is the pad's speed carried along, plus the small
   * centrifugal term and the integrator's rounding (a few m/s).
   */
  earth: number;
  /** Inertial speed at the end, m/s. */
  final: number;
  /** Speed of a circular orbit at the final height, m/s. */
  needed: number;
}

/**
 * The flown budget of a flight: ideal = gravity + drag + steering + what is left, with
 * Earth's rotation added on top. Losses are booked along the velocity relative to the
 * ground, as in the dossier (section 12.3, "Loss books").
 */
export function budget(vehicle: Vehicle, result: FlightResult): Budget {
  const b = result.cutoff?.books ?? result.books;
  const last = vehicle.stages.length - 1;
  const stage = vehicle.stages[last];
  const left = result.propLeft[last];
  // Mass at cut-off with the last stage still attached: what is left of the rocket.
  const mass = result.mass;
  const unused = left > 0 && mass > left ? deltaV(stage.ispVacuum * G0, mass, mass - left) : 0;
  const final = result.cutoff?.speed ?? result.speed;
  const altitude = Math.max(0, result.cutoff?.altitude ?? result.altitude);
  const lost = b.gravity + b.drag + b.steering;
  return {
    stages: [...result.idealByStage],
    ideal: b.ideal,
    unused,
    gravity: b.gravity,
    drag: b.drag,
    steering: b.steering,
    earth: final - (b.ideal - lost),
    final,
    needed: circularSpeed(R_EARTH + altitude),
  };
}

// ------------------------------------------------------- payload search (tests)

/**
 * The heaviest payload (to `resolution` kg) that this model can put on an orbit with a
 * perigee of at least 199 km, searching a small grid of steering programs, as the
 * dossier's capacity.py does. Slow (hundreds of flights); used by the tests to check
 * the model results the page quotes.
 */
export function payloadCapacity(make: (payload: number) => Vehicle, options: FlightOptions = {}, low = 10000, high = 40000, resolution = 200): number {
  const capable = (payload: number) => {
    for (const kick of [3, 3.5, 4]) {
      for (const p0 of [10, 20, 30, 40]) {
        for (const p1 of [-10, -5, 0, 5, 10]) {
          const r = fly(make(payload), { kickAngleDeg: kick, upperPitch0Deg: p0, upperPitch1Deg: p1, dt: 0.2, targetPerigee: 200e3, recordEvery: 0, ...options });
          if (r.status === 'orbit' && (r.perigee ?? 0) >= 199e3) return true;
        }
      }
    }
    return false;
  };
  let lo = low;
  let hi = high;
  while (hi - lo > resolution) {
    const mid = (lo + hi) / 2;
    if (capable(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

// ------------------------------------------------------------- choosing the steering

export interface Steering {
  kickAngleDeg: number;
  upperPitch0Deg: number;
  upperPitch1Deg: number;
}

/** How good a flight is: reaching orbit with the most propellant left, otherwise the highest perigee. */
export const flightScore = (r: FlightResult): number =>
  r.status === 'orbit' ? 1e7 + r.propLeft[r.propLeft.length - 1] : (r.perigee ?? -7e6);

const KICKS = [0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 13];
const LAWS: [number, number][] = [
  [10, 5],
  [20, 0],
  [30, 0],
  [40, -5],
  [50, 0],
  [65, 10],
];

/**
 * Choose a steering program for a rocket, as a trajectory designer would: try pitch-over
 * angles with one second-stage program, then the programs with the best angle, then
 * refine the angle; keep the flight that reaches a 200 km perigee with the most
 * propellant left (or, failing that, gets its perigee highest). About 22 coarse flights
 * (0.25 s steps). A generator, so a page can spread the work over animation frames: it
 * yields after every `chunk` integration steps and returns the steering.
 */
export function* chooseSteering(vehicle: Vehicle, base: FlightOptions = {}, chunk = 1500): Generator<void, Steering & { score: number }> {
  let best = { kickAngleDeg: 3.5, upperPitch0Deg: 20, upperPitch1Deg: 0, score: -Infinity };
  if (liftoffThrustToWeight(vehicle) <= 1) return best;
  function* run(steering: Steering): Generator<void, number> {
    const flight = new Ascent(vehicle, { kickSpeed: 60, ...base, ...steering, dt: 0.25, recordEvery: 0 });
    while (flight.advance(chunk)) yield;
    return flightScore(flight.result());
  }
  for (const kick of KICKS) {
    const steering = { kickAngleDeg: kick, upperPitch0Deg: 20, upperPitch1Deg: 0 };
    const score = yield* run(steering);
    if (score > best.score) best = { ...steering, score };
  }
  for (const [p0, p1] of LAWS) {
    if (p0 === 20) continue;
    const steering = { kickAngleDeg: best.kickAngleDeg, upperPitch0Deg: p0, upperPitch1Deg: p1 };
    const score = yield* run(steering);
    if (score > best.score) best = { ...steering, score };
  }
  for (const factor of [0.8, 0.9, 1.1, 1.2]) {
    const steering = { kickAngleDeg: best.kickAngleDeg * factor, upperPitch0Deg: best.upperPitch0Deg, upperPitch1Deg: best.upperPitch1Deg };
    const score = yield* run(steering);
    if (score > best.score) best = { ...steering, score };
  }
  return best;
}

/** Run a generator to its end at once (tests). */
export function finish<T>(generator: Generator<void, T>): T {
  for (;;) {
    const step = generator.next();
    if (step.done) return step.value;
  }
}
