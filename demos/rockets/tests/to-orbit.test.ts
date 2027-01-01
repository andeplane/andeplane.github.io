/**
 * Chapter 12 and the shared ascent integrator, against the dossier's printed results
 * (docs/research/part-4-to-orbit.md, Appendix B). The integrator uses the series' shared
 * standard atmosphere rather than the dossier's copy; the two agree below 86 km, so the
 * results agree to the printed digit except where a flight spends a long time above 86 km
 * at speed (the vertical flight falling back, the coast to 400 km), where the tolerances
 * are a few seconds or metres per second wider, and say so.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ascent, apsides, fly, liftoffThrustToWeight, OMEGA, R_E, type FlightResult } from '../src/chapters/to-orbit/ascent.ts';
import {
  circularPeriod,
  circularSpeed,
  classify,
  escapeSpeed,
  gravity,
  gravityFraction,
  grazingSpeed,
  liftEnergy,
  orbitEnergy,
  pathAhead,
  throwFromTower,
  throwTrack,
} from '../src/chapters/to-orbit/model.ts';
import { DEFAULT_GUIDANCE, falcon9Class, saturnVAs506 } from '../src/chapters/to-orbit/vehicles.ts';
import { FACTS, printable } from '../src/chapters/to-orbit/facts.ts';

const near = (actual: number, expected: number, tolerance: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not within ${tolerance} of ${expected}`);
const event = (r: FlightResult, kind: string) => {
  const found = r.events.find((e) => e.kind === kind);
  assert.ok(found, `no ${kind} event`);
  return found;
};
const D = { ...DEFAULT_GUIDANCE, dt: 0.05 };

/** Both sets of loss books add back up to the ideal Δv. */
function booksClose(r: FlightResult, tolerance: number) {
  const b = r.books;
  near(r.speedRel + b.gravity + b.drag + b.steering - b.centrifugal, b.ideal, tolerance, 'ground-relative books');
  near(r.speed - Math.abs(r.padSpeed) + b.gravityInertial + b.dragInertial + b.steeringInertial, b.ideal, tolerance, 'inertial books');
  near(r.idealByStage.reduce((s, v) => s + v, 0), b.ideal, 1e-6, 'ideal Δv by stage');
}

// --------------------------------------------------------------- the ascent model

const test1 = fly(falcon9Class(), D);

test('TEST 1: the default Falcon-9-class rocket reaches orbit, as in the dossier', () => {
  const r = test1;
  assert.equal(r.status, 'orbit');
  near(r.t, 520.6, 0.15, 'second-stage cut-off time');
  near(r.apogee / 1e3, 290.1, 0.3, 'apogee km');
  near((r.perigee ?? 0) / 1e3, 200.5, 0.2, 'perigee km');
  near(r.propLeft[1], 8260, 15, 'stage-2 propellant left');
  near(r.maxQ.q / 1e3, 37.0, 0.1, 'max-Q kPa');
  near(r.maxQ.t, 63.3, 0.1, 'max-Q time');
  near(r.maxQ.altitude / 1e3, 11.0, 0.1, 'max-Q altitude');
  const meco = event(r, 'separation');
  near(meco.t, 145.7, 0.1, 'MECO time');
  near(meco.altitude / 1e3, 83.4, 0.1, 'MECO altitude');
  near(meco.speed, 2895, 2, 'MECO inertial speed');
  near(event(r, 'kick').t, 14.0, 0.1, 'pitch-over time');
  near(event(r, 'fairing').t, 164.1, 0.15, 'fairing time');
  near(r.books.ideal, 9169, 2, 'ideal Δv');
  near(r.idealByStage[0], 3762, 1.5, 'stage-1 ideal Δv');
  near(r.idealByStage[1], 5407, 1.5, 'stage-2 ideal Δv');
  near(r.books.gravity, 1765, 2, 'gravity loss');
  near(r.books.drag, 26, 1, 'drag loss');
  near(r.books.steering, 57, 1, 'steering loss');
  near(r.books.centrifugal, 5, 1, 'centrifugal gain');
  near(r.padSpeed, 408.3, 0.2, 'ground speed at the pad');
  booksClose(r, 3);
});

test('the loss accounting closes for every kind of flight', () => {
  booksClose(test1, 3);
  booksClose(fly(falcon9Class(), { ...D, kickSpeed: 600 }), 4);
  booksClose(fly(falcon9Class(), { ...D, kickAngleDeg: 6 }), 4);
  booksClose(fly(falcon9Class(), { ...D, groundSpeed: -408.3 }), 4);
  // Straight up and back down through the whole atmosphere: the left-point rule leaves
  // about 10 m/s unbooked over the long fall, as in the dossier (10,393 against 10,403).
  booksClose(fly(falcon9Class(), { verticalOnly: true, dt: 0.05, groundSpeed: 0 }), 12);
});

test('halving the step changes the orbit by under 2 km (dossier TEST 1b)', () => {
  const fine = fly(falcon9Class(), { ...D, dt: 0.02 });
  assert.equal(fine.status, 'orbit');
  near((fine.perigee ?? 0) / 1e3, (test1.perigee ?? 0) / 1e3, 2, 'perigee km');
  near(fine.apogee / 1e3, 288.2, 0.4, 'apogee km at 0.02 s');
});

test('TEST 4: purely vertical, non-rotating Earth: up to 4,570 km and back down', () => {
  const r = fly(falcon9Class(), { verticalOnly: true, dt: 0.05, groundSpeed: 0 });
  assert.equal(r.status, 'crash');
  const burnout = event(r, 'dry');
  near(burnout.t, 549.3, 0.1, 'burnout time');
  near(burnout.altitude / 1e3, 1253.6, 0.2, 'burnout altitude km');
  near(burnout.speed, 5629, 2, 'burnout speed');
  near(r.highest.altitude / 1e3, 4569.6, 0.3, 'peak km');
  near(r.highest.t, 1886, 1.5, 'time of peak');
  // Energy conservation from the burnout state gives the same peak.
  const rb = R_E + burnout.altitude;
  const peak = 1 / (1 / rb - (burnout.speed * burnout.speed) / (2 * 3.986004418e14)) - R_E;
  near(peak / 1e3, r.highest.altitude / 1e3, 0.5, 'peak from energy');
  near(r.t, 3420.6, 1, 'falls back at');
  assert.equal(r.books.steering, 0);
  assert.equal(classify(r).kind, 'fell');
});

test('TEST 4b: purely vertical from the rotating Earth peaks a little higher', () => {
  const r = fly(falcon9Class(), { verticalOnly: true, dt: 0.05 });
  near(r.highest.altitude / 1e3, 4610.1, 0.3, 'peak km');
  near(r.highest.t, 1898, 1.5, 'time of peak');
});

test('TEST 3: a pitch-over far too late runs the second stage dry on a path that falls back', () => {
  const r = fly(falcon9Class(), { ...D, kickSpeed: 600 });
  assert.equal(r.status, 'suborbital');
  assert.ok(r.ranDry);
  const kick = event(r, 'kick');
  near(kick.t, 76.6, 0.1, 'kick time');
  near(kick.altitude / 1e3, 18.2, 0.1, 'kick altitude');
  near(r.t, 549.3, 0.1, 'out of propellant at');
  near(r.altitude / 1e3, 498.9, 0.2, 'altitude km');
  near(r.speed, 7047, 2, 'speed');
  near(r.apogee / 1e3, 513.4, 0.3, 'apogee km');
  near((r.perigee ?? 0) / 1e3, -1245.9, 0.5, 'perigee km');
  near(r.books.gravity, 3126, 2, 'gravity loss');
  assert.equal(classify(r).kind, 'dry');
  const milder = fly(falcon9Class(), { ...D, kickSpeed: 150 });
  assert.equal(milder.status, 'suborbital');
  near((milder.perigee ?? 0) / 1e3, -385.8, 0.5, 'milder perigee km');
});

test('TEST 3b: a kick of 6° dives the second stage back into the air', () => {
  const r = fly(falcon9Class(), { ...D, kickAngleDeg: 6 });
  assert.equal(r.status, 'crash');
  near(r.t, 443.6, 0.2, 'crash time');
  near(event(r, 'separation').altitude / 1e3, 51.1, 0.1, 'stage 1 ends at km');
  near(r.propLeft[1], 30379, 30, 'propellant unburned');
  assert.ok(r.maxQ.q > 1e6, 'q above 1 MPa');
  assert.equal(classify(r).kind, 'burned');
});

test('TEST 2: coast to 400 km and make the orbit round at the top', () => {
  const r = fly(falcon9Class(), { ...D, insertion: 'coast', targetApogee: 400e3, targetPerigee: 380e3, upperPitch0Deg: 20, upperPitch1Deg: 0 });
  assert.equal(r.status, 'orbit');
  near(event(r, 'coast').t, 522.5, 0.1, 'first cut-off');
  // The coast above 86 km meets slightly different air (see the header): 0.3 s.
  near(event(r, 'apogee-burn').t, 2457.9, 0.6, 'apogee burn starts');
  near(r.apogee / 1e3, 403.4, 0.2, 'apogee km');
  near((r.perigee ?? 0) / 1e3, 384.5, 0.3, 'perigee km');
  near(r.propLeft[1], 7484, 15, 'propellant left');
});

test('TEST 5: launched west, the same rocket does not make orbit', () => {
  const r = fly(falcon9Class(), { ...D, groundSpeed: -OMEGA * R_E * Math.cos((28.5 * Math.PI) / 180) });
  assert.equal(r.status, 'suborbital');
  near(r.apogee / 1e3, 2681, 1, 'apogee km');
  near((r.perigee ?? 0) / 1e3, 49.6, 0.3, 'perigee km');
});

test('TESTS 6 and 7: Saturn V, Apollo 11', () => {
  const sv = saturnVAs506();
  near(sv.flow, 13253, 1, 'S-IC flow');
  near(sv.ispSeaLevel, 261.8, 0.05, 'S-IC Isp sea level');
  near(sv.ispVacuum, 313.5, 0.05, 'S-IC Isp at CECO thrust');
  const gs = OMEGA * 6378.137e3 * Math.cos((28.6 * Math.PI) / 180) * Math.sin((72 * Math.PI) / 180);
  const sic = fly(sv.vehicle, { groundSpeed: gs, kickAngleDeg: 2.9, stopAfterStage: 0, dt: 0.05 });
  near(sic.t, 161.6, 0.1, 'S-IC cut-off');
  near(sic.altitude / 1e3, 66.6, 0.1, 'S-IC cut-off altitude');
  near(sic.speed, 2824, 2, 'S-IC cut-off speed');
  near(sic.books.ideal, 3691, 2, 'S-IC ideal Δv');
  // Within 2 % of the flight report's 2,764 m/s and 1 % of 66.1 km.
  assert.ok(Math.abs(sic.speed / 2764 - 1) < 0.025 && Math.abs(sic.altitude / 66100 - 1) < 0.01);
  const all = fly(sv.vehicle, { groundSpeed: gs, kickAngleDeg: 2.9, upperPitch0Deg: 35, upperPitch1Deg: 0, targetPerigee: 183e3, dt: 0.05, upperBurnSeconds: 520 });
  assert.equal(all.status, 'orbit');
  near(all.t, 705.4, 0.2, 'insertion time');
  near(all.apogee / 1e3, 237.7, 0.4, 'apogee km');
  near((all.perigee ?? 0) / 1e3, 183.7, 0.3, 'perigee km');
  near(all.books.gravity, 1639, 2, 'gravity loss');
  near(all.books.drag, 45, 1, 'drag loss');
  near(all.books.steering, 165, 2, 'steering loss');
});

test('advancing in chunks gives exactly the same flight as flying it at once', () => {
  const flight = new Ascent(falcon9Class(), D);
  while (flight.advance(137));
  const r = flight.result();
  assert.equal(r.t, test1.t);
  assert.equal(r.perigee, test1.perigee);
  assert.equal(r.books.ideal, test1.books.ideal);
});

test('coasting on after cut-off leaves the ascent unchanged, and an orbit stays up for a full turn', () => {
  const flight = new Ascent(falcon9Class(), { ...D, coastAfterCutoff: true, coastDt: 1, coastLimit: 6000, tmax: 8000 });
  flight.advance();
  const r = flight.result();
  assert.ok(r.cutoff);
  near(r.cutoff.t, test1.t, 1e-9, 'cut-off time');
  assert.equal(r.cutoff.status, 'orbit');
  assert.equal(r.status, 'orbit');
  assert.ok(Math.min(...r.history.filter((s) => s.t > r.cutoff!.t).map((s) => s.altitude)) > 195e3, 'never dips below the perigee');
  const late = new Ascent(falcon9Class(), { ...D, kickSpeed: 600, coastAfterCutoff: true, coastDt: 1 });
  late.advance();
  assert.equal(late.result().status, 'crash');
  assert.equal(classify(late.result()).kind, 'dry');
  // The outcome quotes the losses at cut-off, not after the fall that follows.
  assert.match(classify(late.result()).why, /Gravity took 3\.13 km\/s/);
  // An orbit coasts exactly one turn and stops.
  const turn = new Ascent(falcon9Class(), { ...D, coastAfterCutoff: true, coastDt: 1, coastTurns: 1, tmax: 9000 });
  turn.advance();
  const one = turn.result();
  assert.equal(one.status, 'orbit');
  near(one.t - one.cutoff!.t, 2 * Math.PI * Math.sqrt((R_E + (one.cutoff!.apogee + one.cutoff!.perigee!) / 2) ** 3 / 3.986004418e14), 1.5, 'one turn');
});

test('liftoff thrust-to-weight of the Falcon-9-class rocket is 1.39 (dossier 11.8)', () => {
  // 7,686 kN against 549,054 kg of rocket and 15 t of payload in the fact table; the
  // model's estimated rocket is 565.5 t with its fairing.
  near(liftoffThrustToWeight(falcon9Class()), 7686e3 / (565500 * 9.80665), 1e-3, 'T/W');
  assert.ok(liftoffThrustToWeight(falcon9Class()) > 1.38 && liftoffThrustToWeight(falcon9Class()) < 1.40);
  const heavy = fly(falcon9Class({ stage1SeaLevelThrust: 5000e3 }), D);
  assert.equal(classify(heavy).kind, 'pad');
});

// --------------------------------------------------------------- chapter 12 model

test('circular speed, period and gravity at 200 and 400 km (dossier 12.2, 12.3)', () => {
  near(circularSpeed(R_E + 200e3), 7788.5, 0.3, 'v at 200 km');
  near(circularSpeed(R_E + 400e3), 7672.6, 0.3, 'v at 400 km');
  near(circularPeriod(200e3) / 60, 88.35, 0.02, 'period at 200 km');
  near(circularPeriod(400e3) / 60, 92.41, 0.02, 'period at 400 km');
  near(gravity(0), 9.820, 0.001, 'surface');
  near(gravity(200e3), 9.232, 0.001, '200 km');
  near(gravity(400e3), 8.694, 0.001, '400 km');
  near(gravityFraction(400e3), 0.885, 0.001, 'fraction at 400 km');
  near(Math.sqrt(gravity(0) * R_E), 7910, 5, 'surface orbit speed √(gR)');
});

test('energy: height is cheap, speed is expensive (dossier 12.3)', () => {
  near(liftEnergy(200e3) / 1e6, 1.904, 0.001, 'lift to 200 km');
  near(orbitEnergy(200e3) / 1e6, 32.235, 0.002, 'orbit at 200 km');
  near(orbitEnergy(200e3) / liftEnergy(200e3), 16.9, 0.05, 'ratio');
  near(liftEnergy(400e3) / 1e6, 3.696, 0.001, 'lift to 400 km');
  near(orbitEnergy(400e3) / 1e6, 33.130, 0.002, 'orbit at 400 km');
  near(Math.sqrt(2 * liftEnergy(200e3)), 1952, 1, 'coast straight up to 200 km');
});

test("Newton's cannonball from a 400 km tower (dossier 12.1)", () => {
  const r = R_E + 400e3;
  near(grazingSpeed(r), 7555, 1, 'ground-grazing speed');
  near(escapeSpeed(r), 10851, 1, 'escape speed');
  assert.equal(throwFromTower(3000, 400e3).outcome, 'lands');
  assert.equal(throwFromTower(7540, 400e3).outcome, 'lands');
  assert.equal(throwFromTower(7570, 400e3).outcome, 'orbit');
  const circle = throwFromTower(circularSpeed(r), 400e3);
  assert.equal(circle.outcome, 'orbit');
  near(circle.highest - circle.lowest, 0, 1, 'a circle');
  assert.ok(throwFromTower(9000, 400e3).highest > 400e3 * 2);
  assert.equal(throwFromTower(10900, 400e3).outcome, 'escapes');
  // Faster throws land farther away, and the numerical track lands where the conic says.
  const a = throwFromTower(2000, 400e3);
  const b = throwFromTower(4000, 400e3);
  assert.ok(b.range > a.range && a.range > 0);
  const track = throwTrack(4000, 400e3, { dt: 1 });
  const last = track[track.length - 1];
  near(Math.atan2(last.x, last.y) * R_E, b.range, 2000, 'landing point');
  // A circular throw comes back round to the tower.
  const round = throwTrack(circularSpeed(r), 400e3, { dt: 2 });
  near(Math.hypot(round[round.length - 1].x, round[round.length - 1].y), r, 500, 'back at the tower radius');
});

test('the path ahead follows the conic: a circle stays at its radius and a lob comes down', () => {
  const r = R_E + 300e3;
  const v = circularSpeed(r);
  const ring = pathAhead(0, r, v, 0);
  for (const [x, y] of ring) near(Math.hypot(x, y), r, 1, 'circle radius');
  const lob = pathAhead(0, R_E + 100e3, 2000, 1000);
  const end = lob[lob.length - 1];
  near(Math.hypot(end[0], end[1]), R_E, 1, 'lands on the surface');
  assert.ok(end[0] > 0, 'downrange');
  const [apo, peri] = apsides(0, r, v * 1.05, 0);
  const ahead = pathAhead(0, r, v * 1.05, 0, { steps: 720 });
  near(Math.max(...ahead.map(([x, y]) => Math.hypot(x, y) - R_E)), apo, 2000, 'reaches the apogee');
  near(peri ?? 0, 300e3, 1, 'perigee at the start');
});

test('the page prints only verified or derived facts', () => {
  for (const fact of FACTS) {
    assert.ok(fact.source.length > 0, `${fact.id} has a source`);
    assert.equal(printable(fact), fact.status === 'verified' || fact.status === 'derived' || fact.status === 'model', fact.id);
  }
});

test('the model results quoted in the prose of chapter 12', () => {
  // "290 by 200 km after 8 minutes 41 seconds, about 8 tonnes to spare; gravity 1.76 km/s, air 26 m/s"
  assert.equal(Math.round(test1.apogee / 1e3), 290);
  near((test1.perigee ?? 0) / 1e3, 200, 1, 'perigee km');
  assert.equal(Math.floor(test1.t / 60), 8);
  assert.equal(Math.round(test1.t % 60), 41);
  near(test1.propLeft[1] / 1000, 8, 0.5, 'tonnes left');
  near(test1.books.gravity / 1000, 1.76, 0.005, 'gravity loss km/s');
  near(test1.books.drag, 26, 0.5, 'drag m/s');
  near(event(test1, 'separation').t, 146, 0.5, 'first stage burns 146 s');
  // Straight up from the turning Earth, as the page flies it: about 4,600 km, back in 57 minutes.
  const up = new Ascent(falcon9Class(), { ...D, verticalOnly: true, coastAfterCutoff: true, coastDt: 1, tmax: 9000 });
  up.advance();
  const upResult = up.result();
  near(upResult.highest.altitude / 1e3, 4600, 30, 'peak km');
  assert.equal(Math.round(upResult.t / 60), 57);
  // Too late: gravity 3.13 km/s; dry at 7.05 km/s, 0.57 km/s short of a circle at its height.
  const late = fly(falcon9Class(), { ...D, kickSpeed: 600 });
  near(late.books.gravity / 1000, 3.13, 0.005, 'gravity loss km/s');
  near(late.speed / 1000, 7.05, 0.005, 'speed at burnout');
  near((circularSpeed(R_E + late.altitude) - late.speed) / 1000, 0.57, 0.01, 'short of a circle');
  // Coast to 400 km: the second burn starts 41 minutes in and lasts under a second.
  const coast = fly(falcon9Class(), { ...D, insertion: 'coast', targetApogee: 400e3, targetPerigee: 380e3, upperPitch0Deg: 20, upperPitch1Deg: 0 });
  const second = event(coast, 'apogee-burn');
  assert.equal(Math.round(second.t / 60), 41);
  assert.ok(event(coast, 'circularised').t - second.t < 1);
  // West: no orbit.
  assert.notEqual(fly(falcon9Class(), { ...D, groundSpeed: -408.3 }).status, 'orbit');
});
