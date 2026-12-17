// Checks of the shared physics against values that can be verified independently:
// NACA Report 1135 tables for γ = 1.4, the U.S. Standard Atmosphere 1976 tables, and
// closed-form results.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { standardAtmosphere } from '../src/physics/atmosphere.ts';
import { G0, MU_EARTH, R_EARTH } from '../src/physics/constants.ts';
import {
  areaRatio,
  characteristicVelocity,
  machFromAreaRatio,
  matchedAreaRatio,
  normalShock,
  nozzleState,
  pressureRatio,
  specificGasConstant,
  temperatureRatio,
  thrustCoefficient,
} from '../src/physics/nozzle.ts';
import { circularSpeed, elements, hohmann, period } from '../src/physics/orbit.ts';
import { deltaV, massRatio, propellantFraction, stackDeltaV } from '../src/physics/rocket.ts';

const close = (actual: number, expected: number, relative: number, label = '') =>
  assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * relative, `${label} expected ${expected}, got ${actual}`);

test('rocket equation', () => {
  close(deltaV(3000, Math.E, 1), 3000, 1e-12);
  close(massRatio(9400, 3000), Math.exp(9400 / 3000), 1e-12);
  close(propellantFraction(3000 * Math.log(10), 3000), 0.9, 1e-12);
  assert.equal(deltaV(3000, 1, 2), 0, 'a rocket cannot end heavier than it started');
});

test('two stages beat one with the same total masses', () => {
  const ve = 3000;
  const single = stackDeltaV([{ propellant: 90, dry: 9, ve }], 1)[0];
  const two = stackDeltaV(
    [
      { propellant: 72, dry: 7.2, ve },
      { propellant: 18, dry: 1.8, ve },
    ],
    1,
  );
  assert.ok(two[0] + two[1] > single);
  close(single, ve * Math.log(100 / 10), 1e-12);
});

test('isentropic relations match NACA 1135 for γ = 1.4', () => {
  // NACA 1135 Table II, M = 2: p/p0 = 0.1278, T/T0 = 0.5556, A/A* = 1.6875.
  close(pressureRatio(2, 1.4), 0.1278, 5e-4);
  close(temperatureRatio(2, 1.4), 0.5556, 5e-4);
  close(areaRatio(2, 1.4), 1.6875, 1e-4);
  // M = 3: A/A* = 4.2346, p/p0 = 0.02722.
  close(areaRatio(3, 1.4), 4.2346, 1e-4);
  close(pressureRatio(3, 1.4), 0.02722, 5e-4);
  assert.equal(areaRatio(1, 1.4), 1);
});

test('Mach number from area ratio inverts the area relation on both branches', () => {
  for (const g of [1.14, 1.2, 1.3, 1.4]) {
    for (const M of [0.1, 0.5, 0.9]) close(machFromAreaRatio(areaRatio(M, g), g, false), M, 1e-9);
    for (const M of [1.5, 3, 5]) close(machFromAreaRatio(areaRatio(M, g), g, true), M, 1e-9);
  }
});

test('normal shock matches NACA 1135 for γ = 1.4, M = 2', () => {
  const shock = normalShock(2, 1.4);
  close(shock.M2, 0.5774, 1e-4);
  close(shock.pressureJump, 4.5, 1e-12);
  close(shock.stagnationLoss, 0.7209, 1e-4);
});

test('thrust coefficient: vacuum exceeds sea level by ε·pa/p0, and a matched nozzle has no pressure term', () => {
  const g = 1.2;
  const eps = 16;
  const pa = 101325 / 1e7;
  close(thrustCoefficient(g, eps, 0) - thrustCoefficient(g, eps, pa), eps * pa, 1e-12);
  const pe = pressureRatio(machFromAreaRatio(eps, g, true), g);
  const momentumOnly = thrustCoefficient(g, eps, pe);
  assert.ok(momentumOnly < thrustCoefficient(g, eps, 0));
  close(matchedAreaRatio(g, pe), eps, 1e-9);
});

test('nozzle state: regimes follow the back pressure', () => {
  const base = { p0: 1e7, T0: 3500, gamma: 1.2, molarMass: 0.022, throatArea: 0.05, exitRatio: 16 };
  const vacuum = nozzleState({ ...base, pAmbient: 0 });
  assert.equal(vacuum.regime, 'underexpanded');
  const cStar = characteristicVelocity(1.2, specificGasConstant(0.022), 3500);
  close(vacuum.massFlow, (1e7 * 0.05) / cStar, 1e-12);
  close(vacuum.isp, (cStar * thrustCoefficient(1.2, 16, 0)) / G0, 1e-9);

  const seaLevel = nozzleState({ ...base, pAmbient: 101325 });
  assert.ok(seaLevel.thrust < vacuum.thrust, 'air pressure lowers thrust');
  close(vacuum.thrust - seaLevel.thrust, 101325 * 0.05 * 16, 1e-9);

  // A vacuum-sized nozzle at sea level separates.
  const big = nozzleState({ ...base, exitRatio: 150, pAmbient: 101325 });
  assert.equal(big.regime, 'separated');
  assert.ok(big.effectiveRatio < 150 && big.effectiveRatio > 1);

  // A very high back pressure separates the flow close to the throat, then unchokes it.
  const high = nozzleState({ ...base, pAmbient: 6e6 });
  assert.equal(high.regime, 'separated');
  assert.ok(high.effectiveRatio < 1.5 && high.thrust < vacuum.thrust);
  // A vacuum bell at sea level: separation, with less thrust than in vacuum but a
  // sensible amount (the shock branch once returned far more than the vacuum thrust).
  const vacuumBell = { p0: 67.7e5, T0: 3500, gamma: 1.2, molarMass: 0.022, throatArea: 0.05, exitRatio: 165 };
  const bellSea = nozzleState({ ...vacuumBell, pAmbient: 101325 });
  assert.equal(bellSea.regime, 'separated');
  assert.ok(bellSea.thrust > 0 && bellSea.thrust < nozzleState({ ...vacuumBell, pAmbient: 0 }).thrust);
  // With an unusually high separation ratio the shock-inside state is reachable, and its
  // thrust lies between the unchoked and the attached cases.
  const shocked = nozzleState({ ...base, pAmbient: 1.2e6, separationRatio: 0.02 });
  assert.equal(shocked.regime, 'shock-inside');
  assert.ok(shocked.effectiveRatio > 1 && shocked.effectiveRatio < 16);
  assert.ok(shocked.thrust > 0 && shocked.thrust < vacuum.thrust);
  assert.equal(nozzleState({ ...base, pAmbient: 9.995e6 }).regime, 'unchoked');
  // Thrust falls continuously to zero as the back pressure approaches the chamber pressure.
  assert.ok(nozzleState({ ...base, pAmbient: 9.999e6 }).thrust < 0.01 * vacuum.thrust);
});

test('standard atmosphere matches the 1976 tables', () => {
  const sea = standardAtmosphere(0);
  close(sea.pressure, 101325, 1e-9);
  close(sea.density, 1.225, 1e-4);
  close(sea.soundSpeed, 340.29, 1e-4);
  // 11 km geometric: 216.77 K, 22700 Pa, 0.36480 kg/m³ (table values).
  const eleven = standardAtmosphere(11000);
  close(eleven.temperature, 216.77, 1e-3);
  close(eleven.pressure, 22700, 2e-3);
  close(eleven.density, 0.3648, 2e-3);
  // 30 km: 226.51 K, 1197.0 Pa, 0.018410 kg/m³.
  const thirty = standardAtmosphere(30000);
  close(thirty.temperature, 226.51, 1e-3);
  close(thirty.pressure, 1197, 3e-3);
  close(thirty.density, 0.01841, 3e-3);
  // 80 km: 198.64 K, 1.0524 Pa.
  const eighty = standardAtmosphere(80000);
  close(eighty.temperature, 198.64, 2e-3);
  close(eighty.pressure, 1.0524, 1e-2);
  assert.ok(standardAtmosphere(200000).density < 1e-6);
});

test('orbits', () => {
  // Circular orbit at 400 km: about 7.67 km/s, period about 92.4 minutes.
  const r = R_EARTH + 400e3;
  close(circularSpeed(r), 7669, 1e-3);
  close(period(r) / 60, 92.4, 2e-3);
  const circular = elements(r, 0, 0, circularSpeed(r));
  close(circular.periapsis, r, 1e-9);
  close(circular.apoapsis, r, 1e-9);
  assert.ok(circular.eccentricity < 1e-7);
  // Dropped from rest: a degenerate ellipse that reaches the centre.
  const dropped = elements(r, 0, 0, 0);
  assert.ok(dropped.periapsis < 1);
  close(dropped.apoapsis, r, 1e-9);
  // LEO (200 km) to GEO radius 42164 km: about 3.93 km/s in the plane.
  const transfer = hohmann(R_EARTH + 200e3, 42164e3);
  close(transfer.total, 3930, 1e-2);
  close(Math.sqrt(MU_EARTH / 42164e3), 3075, 1e-3);
});
