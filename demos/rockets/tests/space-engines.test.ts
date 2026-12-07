import assert from 'node:assert/strict';
import { test } from 'node:test';
import { G0 } from '../src/physics/constants.ts';
import { thrustCoefficient } from '../src/physics/nozzle.ts';
import {
  chemicalTrip,
  circular,
  combinedBurn,
  INCLINATION,
  edelbaum,
  electricThrust,
  electricTrip,
  GEO_RADIUS,
  hohmann,
  impliedEfficiency,
  ionSpeed,
  LEO_RADIUS,
  propellantFor,
  spiral,
  spiralSpeed,
  transferPosition,
  vacuumShare,
  voltageFor,
} from '../src/chapters/space-engines/model.ts';
import { FACTS, THRUSTERS, shown } from '../src/chapters/space-engines/facts.ts';

const within = (actual: number, expected: number, fraction: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * fraction, `${what}: ${actual} (expected ${expected} ± ${fraction * 100}%)`);

const M0 = 2000;

test('the trip: circular speeds and the Hohmann ellipse (dossier section 4)', () => {
  within(circular(LEO_RADIUS), 7668.6, 1e-4, 'v0');
  within(circular(GEO_RADIUS), 3074.7, 1e-4, 'v1');
  const h = hohmann(LEO_RADIUS, GEO_RADIUS, 0);
  within(h.vPerigee, 10066.0, 1e-4, 'perigee speed');
  within(h.vApogee, 1618.2, 1e-4, 'apogee speed');
  within(h.first, 2397.5, 2e-4, 'first burn, coplanar');
  within(h.second, 1456.5, 2e-4, 'second burn, coplanar');
  within(h.total, 3854.0, 1e-4, 'total, coplanar');
  within(h.time / 3600, 5.29, 2e-3, 'transfer time');
});

test('the plane change: best split 4.1963 km/s with about 2.2° at perigee', () => {
  const h = hohmann();
  within(h.total, 4196.3, 2e-4, 'best split');
  within((h.firstTurn * 180) / Math.PI, 2.23, 0.03, 'turn at perigee');
  // All of it at apogee instead costs 4.2215 km/s.
  const flat = hohmann(LEO_RADIUS, GEO_RADIUS, 0);
  within(flat.first + combinedBurn(flat.vApogee, flat.v1, INCLINATION), 4221.5, 2e-4, 'all at apogee');
});

test("Edelbaum: 4.5939 km/s coplanar, 5.8975 km/s with 28.5°, close to CR-191129's 5.86", () => {
  within(edelbaum(LEO_RADIUS, GEO_RADIUS, 0), 4593.9, 2e-4, 'coplanar');
  within(edelbaum(), 5897.5, 2e-4, 'with plane change');
  // NASA CR-191129 gives 5.86 km/s for its own low-orbit-to-geostationary case.
  within(edelbaum(), 5860, 0.01, 'against CR-191129');
});

test('chemical cases: 1474.8, 1203.1, 1714.0 kg (best split) and 1414.3 kg (coplanar)', () => {
  const h = hohmann();
  within(chemicalTrip(h, 320, M0).propellant, 1474.8, 1e-3, 'Isp 320');
  within(chemicalTrip(h, 465, M0).propellant, 1203.1, 1e-3, 'Isp 465');
  within(chemicalTrip(h, 220, M0).propellant, 1714.0, 1e-3, 'Isp 220');
  within(chemicalTrip(hohmann(LEO_RADIUS, GEO_RADIUS, 0), 320, M0).propellant, 1414.3, 1e-3, 'coplanar');
  // Splitting the propellant between two burns gives the same total as one burn of the summed Δv.
  within(chemicalTrip(h, 320, M0).propellant, propellantFor(h.total, 320 * G0, M0), 1e-9, 'two burns');
});

test('electric cases from the dossier: thrust, propellant, days', () => {
  const dv = edelbaum();
  const cases: [number, number, number, number, number, number][] = [
    // power W, Isp s, η, thrust mN, propellant kg, days
    [10e3, 2000, 0.55, 560.8, 519.4, 210.2],
    [10e3, 3000, 0.65, 441.9, 363.3, 280.0],
    [30e3, 5000, 0.7, 856.6, 226.6, 150.2],
    [1e3, 1000, 0.5, 102.0, 903.9, 1006.1],
  ];
  for (const [P, isp, eta, F, mp, days] of cases) {
    const trip = electricTrip(dv, isp, P, eta, M0);
    within(trip.thrust * 1e3, F, 1e-3, `thrust ${P} W ${isp} s`);
    within(trip.propellant, mp, 1e-3, `propellant ${P} W ${isp} s`);
    within(trip.time / 86400, days, 1e-3, `days ${P} W ${isp} s`);
  }
  const coplanar = electricTrip(edelbaum(LEO_RADIUS, GEO_RADIUS, 0), 2000, 10e3, 0.55, M0);
  within(coplanar.propellant, 417.6, 1e-3, 'coplanar propellant');
  within(coplanar.time / 86400, 169.0, 1e-3, 'coplanar days');
});

test('the point of the comparison: a third of the propellant, about 950 times as long', () => {
  const chem = chemicalTrip(hohmann(), 320, M0);
  const ion = electricTrip(edelbaum(), 2000, 10e3, 0.55, M0);
  within(ion.propellant / chem.propellant, 0.352, 0.01, 'propellant ratio');
  within(ion.time / chem.time, 954, 0.01, 'time ratio');
});

test('at fixed power, doubling exhaust speed halves thrust and quarters mass flow', () => {
  const f1 = electricThrust(5e3, 0.6, 20e3);
  const f2 = electricThrust(5e3, 0.6, 40e3);
  within(f2 / f1, 0.5, 1e-12, 'thrust');
  within(f2 / 40e3 / (f1 / 20e3), 0.25, 1e-12, 'mass flow');
});

test('xenon ions: 21.0 km/s at 300 V and 40.2 km/s at 1100 V', () => {
  within(ionSpeed(300), 21.0e3, 2e-3, '300 V');
  within(ionSpeed(1100), 40.2e3, 2e-3, '1100 V');
  within(ionSpeed(1100) / G0, 4100, 2e-3, 'Isp at 1100 V');
  within(voltageFor(ionSpeed(750)), 750, 1e-9, 'inverse');
});

test('the real thrusters fit F = 2ηP/v_e with efficiencies 0.5 to 0.7', () => {
  const eta = Object.fromEntries(THRUSTERS.map((t) => [t.id, impliedEfficiency(t.power, t.thrust, t.isp)]));
  within(eta.nstar, 0.61, 0.01, 'NSTAR');
  within(eta.next, 0.70, 0.01, 'NEXT');
  // NASA gives NEXT's efficiency at full power as 0.71.
  within(eta.next, 0.71, 0.015, 'NEXT against its published efficiency');
  within(eta.starlink, 0.50, 0.01, 'Starlink');
});

test("Dawn: 91 mN on 1,217.7 kg is 0 to 60 mph in about 4 days, as NASA says", () => {
  const accel = 0.091 / 1217.7;
  within((60 * 0.44704) / accel / 86400, 4.15, 0.01, 'days to 60 mph');
  // 91 mN is the weight of 9.3 g.
  within((0.091 / G0) * 1000, 9.28, 0.01, 'grams');
  // Derived figures printed on the page.
  within(425 / 1217.7, 0.35, 0.01, 'xenon share');
  const ratio = Math.exp(11e3 / (465.5 * G0));
  within(ratio, 11.1, 0.01, 'chemical mass ratio for 11 km/s with the RL10B-2');
  within(1 - 1 / ratio, 0.91, 0.005, 'propellant share');
  within(86.5 * 0.0254, 2.2, 0.01, 'RL10B-2 stowed');
  within(163.5 * 0.0254, 4.15, 0.01, 'RL10B-2 deployed');
});

test('drawing helpers: the spiral ends on geostationary orbit, the ellipse at apogee', () => {
  const T = 200 * 86400;
  within(spiralSpeed(0, T), circular(LEO_RADIUS), 1e-9, 'start');
  within(spiralSpeed(T, T), circular(GEO_RADIUS), 1e-6, 'end');
  const table = spiral(T);
  within(table[table.length - 1].r, GEO_RADIUS, 1e-5, 'final radius');
  assert.ok(table.every((p, i) => i === 0 || p.r >= table[i - 1].r), 'radius only grows');
  assert.ok(table[table.length - 1].turns > 100, 'hundreds of turns');
  const h = hohmann();
  const end = transferPosition(h.time, h);
  within(end.r, GEO_RADIUS, 1e-6, 'apogee radius');
  within(Math.abs(end.angle), Math.PI, 1e-6, 'apogee angle');
});

test('vacuum nozzles: each doubling of exit area buys less', () => {
  const g = 1.2;
  const shares = [10, 20, 40, 80, 165, 320].map((e) => vacuumShare(thrustCoefficient(g, e, 0), g));
  for (let i = 1; i < shares.length; i++) {
    assert.ok(shares[i] > shares[i - 1], 'more area, more thrust');
    if (i > 1) assert.ok(shares[i] - shares[i - 1] < shares[i - 1] - shares[i - 2], 'but less each time');
  }
  assert.ok(shares[shares.length - 1] < 1);
});

test('every fact has a status and a source; recalled ones are not shown', () => {
  for (const [id, fact] of Object.entries(FACTS)) {
    assert.ok(['verified', 'derived', 'recalled', 'unverified'].includes(fact.status), id);
    assert.ok(fact.source.length > 0, `${id} has a source`);
    assert.equal(shown(fact), fact.status === 'verified' || fact.status === 'derived', id);
  }
  for (const thruster of THRUSTERS) assert.ok(shown(thruster), `${thruster.id} is plotted, so it must be verified`);
});
