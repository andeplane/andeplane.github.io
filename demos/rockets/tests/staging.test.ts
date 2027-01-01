/**
 * Chapter 11, against the dossier's numbers (docs/research/part-4-to-orbit.md, section
 * 11.4 test cases, and Appendix B.2 and B.3). The flight itself is tested in
 * tests/to-orbit.test.ts.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { G0 } from '../src/physics/constants.ts';
import { stackDeltaV } from '../src/physics/rocket.ts';
import { fly } from '../src/chapters/to-orbit/ascent.ts';
import { classify } from '../src/chapters/to-orbit/model.ts';
import { printable } from '../src/chapters/to-orbit/facts.ts';
import { DEFAULT_GUIDANCE, falcon9Class } from '../src/chapters/to-orbit/vehicles.ts';
import { FACTS, SATURN_V, saturnLiftoffThrustToWeight } from '../src/chapters/staging/facts.ts';
import { bestSplit, budget, chooseSteering, climbingShare, finish, optimalRatio, payloadCapacity, singleStagePayload, split, thrustToWeight } from '../src/chapters/staging/model.ts';

const near = (actual: number, expected: number, tolerance: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not within ${tolerance} of ${expected}`);
const D = { ...DEFAULT_GUIDANCE, dt: 0.05 };

test('test case 1: ideal Δv of the Falcon-9-class rocket, one stage and two', () => {
  const stages = (isp2: number) => [
    { propellant: 405000, dry: 25600, ve: 311 * G0 },
    { propellant: 114000, dry: 4000, ve: isp2 * G0 },
  ];
  const [a, b] = stackDeltaV(stages(348), 15000);
  near(a, 3867, 1, 'stage 1');
  near(b, 6641, 1, 'stage 2 at 348 s');
  near(a + b, 10508, 1, 'total');
  const [, same] = stackDeltaV(stages(311), 15000);
  near(same, 5935, 1, 'stage 2 at 311 s');
  near(a + same, 9802, 1, 'total, same engines');
  const [one] = stackDeltaV([{ propellant: 519000, dry: 29600, ve: 311 * G0 }], 15000);
  near(one, 7736, 1, 'one stage');
  near(563600 / 44600, 12.637, 0.001, 'one-stage mass ratio');
  near(singleStagePayload(9802, 311 * G0, 519000, 29600), -7862, 15, 'single-stage payload for the two-stage Δv');
});

test('the split experiment: the same structure and propellant wherever the cut is', () => {
  const rocket = { stageMass: 548600, structure: 29600 / 548600, payload: 15000, ve1: 311 * G0, ve2: 311 * G0 };
  near(split(rocket, 1).total, 7736, 1, 'uncut, one stage');
  assert.equal(split(rocket, 1).dv2, 0);
  for (const share of [0.5, 0.8, 0.95]) {
    const s = split(rocket, share);
    near(s.stage1 + s.stage2, 548600, 1e-6, 'stage mass');
    assert.ok(s.total > 7736);
  }
  // Steep rise from one stage, broad optimum, falls again for a big upper stage.
  const best = bestSplit(rocket);
  assert.ok(split(rocket, 0.99).total - 7736 > 500, 'a tiny upper stage already helps a lot');
  assert.ok(best.split.total - split(rocket, best.share - 0.05).total < 60, 'broad optimum');
  assert.ok(split(rocket, 0.4).total < best.split.total - 500, 'too big an upper stage loses');
  near(best.split.total / 7736, 1.237, 0.005, 'about a quarter more');
  // The optimum gives equal mass ratios, as the derivation says.
  near(best.split.ratio1, best.split.ratio2, 0.02, 'equal mass ratios');
  near(optimalRatio(rocket.structure, 15000 / 563600, 2), best.split.ratio1, 0.01, 'analytic ratio');
});

test('test case 3: optimal split with ε = 0.06', () => {
  const best = bestSplit({ stageMass: 548600, structure: 0.06, payload: 15000, ve1: 311 * G0, ve2: 311 * G0 }, 0.5, 0.989);
  near(best.share, 0.86, 0.0005, 'stage-1 share');
  near(best.split.total, 9423, 1, 'Δv');
  near(best.split.ratio1, 4.692, 0.001, 'mass ratio 1');
  near(best.split.ratio2, 4.682, 0.001, 'mass ratio 2');
});

test('Saturn V: structure fractions and liftoff thrust-to-weight (dossier 11.8)', () => {
  const fractions = SATURN_V.stages.map((s) => (100 * s.dry) / s.total);
  near(fractions[0], 5.7, 0.05, 'S-IC');
  near(fractions[1], 7.5, 0.05, 'S-II');
  near(fractions[2], 9.5, 0.05, 'S-IVB');
  near(SATURN_V.liftoffThrust / 1e3, 34020, 1, 'S-IC thrust kN');
  near((SATURN_V.liftoffMass * G0) / 1e3, 28430, 1, 'weight kN');
  near(saturnLiftoffThrustToWeight, 1.197, 0.001, 'T/W');
  near(climbingShare(1.2), 1 / 6, 1e-9, 'a sixth at 1.2');
  near(climbingShare(1.4), 0.286, 0.001, '29% at 1.4');
  near(thrustToWeight(981e3, 4000 + 114000 + 15000 + 1900), 0.742, 0.001, 'upper stage at ignition');
});

test('test case 2: the flown budget of the default rocket closes', () => {
  const vehicle = falcon9Class();
  const r = fly(vehicle, D);
  const b = budget(vehicle, r);
  near(b.ideal, 9169, 2, 'ideal');
  near(b.stages[0], 3762, 1.5, 'stage 1');
  near(b.stages[1], 5407, 1.5, 'stage 2');
  near(b.gravity, 1765, 2, 'gravity');
  near(b.drag, 26, 1, 'drag');
  near(b.steering, 57, 1, 'steering');
  // ideal − losses + Earth's share = the inertial speed at cut-off, exactly.
  near(b.ideal - b.gravity - b.drag - b.steering + b.earth, b.final, 1e-6, 'closes');
  near(b.earth, 408 + 17, 10, "Earth's turning, carried along");
  near(b.needed, 7757, 3, 'a circle needs at 253 km');
  // 8.26 t left in stage 2 is worth about 0.66 km/s more.
  near(b.unused, 348 * G0 * Math.log(27260 / (27260 - 8260)), 2, 'unused');
  assert.equal(classify(r).kind, 'orbit');
});

/** Fly a rocket the way experiment 11.2 does: steering chosen for it, then flown at 0.05 s. */
function flown(options: Parameters<typeof falcon9Class>[0]) {
  const vehicle = falcon9Class(options);
  const steering = finish(chooseSteering(vehicle));
  return fly(vehicle, { kickSpeed: 60, ...steering, dt: 0.05 });
}

test('with steering chosen for each rocket, less thrust-to-weight means more gravity loss', () => {
  assert.equal(classify(fly(falcon9Class({ stage1SeaLevelThrust: 5200e3 }), D)).kind, 'pad');
  const flights = [5700, 7000, 8500, 10000].map((kN) => flown({ stage1SeaLevelThrust: kN * 1e3 }));
  for (const r of flights) assert.equal(r.status, 'orbit');
  for (let i = 1; i < flights.length; i++) {
    assert.ok(flights[i].books.gravity < flights[i - 1].books.gravity - 100, `gravity loss falls with thrust (${i})`);
    const lost = (r: (typeof flights)[number]) => r.books.gravity + r.books.drag + r.books.steering;
    assert.ok(lost(flights[i]) < lost(flights[i - 1]), `total loss falls with thrust (${i})`);
  }
  assert.ok(flights[3].books.drag > flights[0].books.drag, 'but drag grows');
  // The default rocket, steered this way, does a little better than the dossier's fixed program.
  const own = flown({});
  assert.equal(own.status, 'orbit');
  assert.ok(own.propLeft[1] > 8260);
  // Too heavy a payload does not make orbit, whatever the steering.
  assert.notEqual(flown({ payload: 30000 }).status, 'orbit');
});

test('test case 5: payload capacity in this model, expendable and with 12 % held back (slow)', () => {
  const expendable = payloadCapacity((p) => falcon9Class({ payload: p }));
  near(expendable / 1000, 24.18, 0.3, 'expendable t');
  const reuse = payloadCapacity((p) => falcon9Class({ payload: p, reserve: 0.12 }));
  near(reuse / 1000, 17.03, 0.3, 'reserve 12 % t');
});

test('the page prints only verified, derived or model facts', () => {
  for (const fact of FACTS) assert.equal(printable(fact), ['verified', 'derived', 'model'].includes(fact.status), fact.id);
  assert.ok(FACTS.some((f) => !printable(f)), 'recalled facts are kept, hidden');
});

test('the model results quoted in the prose of chapter 11', () => {
  const rocket = (vacuum: boolean) => ({ stageMass: 548600, structure: 29600 / 548600, payload: 15000, ve1: 311 * G0, ve2: (vacuum ? 348 : 311) * G0 });
  // "the upper stage is only 14% … about 18% … 10.17 km/s" (the page computes these itself; checked here)
  near(1 - bestSplit(rocket(false)).share, 0.14, 0.01, 'upper share, same engine');
  near(1 - bestSplit(rocket(true)).share, 0.18, 0.01, 'upper share, vacuum engine');
  near(bestSplit(rocket(true)).split.total / 1000, 10.17, 0.01, 'best with a vacuum engine');
  // Default rocket as experiment 11.2 flies it: gravity about 1.7 km/s, drag tens of m/s, Earth about 0.4 km/s, "a little over 9 km/s" used.
  const r = flown({});
  const b = budget(falcon9Class(), r);
  near(b.gravity / 1000, 1.7, 0.05, 'gravity loss');
  assert.ok(b.drag > 10 && b.drag < 60, 'drag a few tens of m/s');
  near(b.earth / 1000, 0.4, 0.05, "Earth's turning");
  assert.ok(b.ideal > 9000 && b.ideal < 9300, 'a little over 9 km/s');
  // First stage burns out after 146 s.
  near(r.events.find((e) => e.kind === 'separation')!.t, 146, 0.5, 'MECO');
});
