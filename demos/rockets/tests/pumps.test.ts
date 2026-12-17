import assert from 'node:assert/strict';
import { test } from 'node:test';
import { F1, LIQUIDS, PUMPS, RS25, TANK_MATERIALS, shown } from '../src/chapters/pumps/data.ts';
import {
  allowableStress,
  bulkDensity,
  carEngines,
  impliedEfficiency,
  pressurantFraction,
  pumpPower,
  seaLevelEngine,
  sphereRadius,
  sphereTankMass,
  sphereWall,
  tankFraction,
  workPerKilogram,
} from '../src/chapters/pumps/model.ts';

const near = (actual: number, expected: number, tolerance: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not within ${tolerance} of ${expected}`);
const rel = (actual: number, expected: number, fraction: number, what: string) =>
  assert.ok(Math.abs(actual / expected - 1) <= fraction, `${what}: ${actual} is not within ${fraction * 100}% of ${expected}`);

const pump = (id: string) => {
  const found = PUMPS.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
};

// Dossier 5.4 test cases use ρ_H2 = 70.8 and ρ_O2 = 1141 kg/m³.
test('RS-25 hydrogen pump (1981): hydraulic 39.4 MW, 52.5 MW at 75 %, implied efficiency 0.85', () => {
  const p = pump('rs25-h2');
  near(p.pressureRise.value, 41.604e6, 1, 'pressure rise');
  rel(pumpPower(67, 41.604e6, 70.8), 39.4e6, 0.005, 'hydraulic');
  rel(pumpPower(67, 41.604e6, 70.8, 0.75), 52.5e6, 0.005, 'at 0.75');
  near(impliedEfficiency(67, 41.604e6, 70.8, 46.435e6), 0.85, 0.005, 'implied');
});

test('RS-25 oxygen pump (1981): hydraulic 12.5 MW, 16.7 MW at 75 %, implied 0.80', () => {
  rel(pumpPower(484, 29.455e6, 1141), 12.5e6, 0.005, 'hydraulic');
  rel(pumpPower(484, 29.455e6, 1141, 0.75), 16.7e6, 0.005, 'at 0.75');
  near(impliedEfficiency(484, 29.455e6, 1141, 15.643e6), 0.80, 0.005, 'implied');
});

test('J-2 hydrogen pump: hydraulic 4.46 MW, and at 75 % within 1 % of NASA\'s 7,977 hp', () => {
  const p = pump('j2-h2');
  near(p.massFlow.value, 37.9, 0.05, 'flow');
  near(p.pressureRise.value / 1e6, 8.33, 0.005, 'pressure rise');
  near(p.power.value / 1e6, 5.95, 0.005, 'NASA power');
  rel(pumpPower(p.massFlow.value, p.pressureRise.value, 70.8), 4.46e6, 0.005, 'hydraulic');
  rel(pumpPower(p.massFlow.value, p.pressureRise.value, 70.8, 0.75), p.power.value, 0.01, 'at 0.75');
  // With the page's rounded density, 70 kg/m³, still within 2 %.
  rel(pumpPower(p.massFlow.value, p.pressureRise.value, LIQUIDS.hydrogen.density.value, 0.75), p.power.value, 0.02, 'page density');
});

test('J-2 oxygen pump: hydraulic 1.36 MW against 1.76 MW, implied 0.77', () => {
  const p = pump('j2-o2');
  near(p.massFlow.value, 208.8, 0.05, 'flow');
  near(p.pressureRise.value / 1e6, 7.41, 0.005, 'pressure rise');
  rel(pumpPower(p.massFlow.value, p.pressureRise.value, 1141), 1.36e6, 0.005, 'hydraulic');
  near(impliedEfficiency(p.massFlow.value, p.pressureRise.value, 1141, p.power.value), 0.77, 0.005, 'implied');
});

test('hydrogen costs about sixteen times the pump power of oxygen per kilogram', () => {
  const ratio = workPerKilogram(20e6, LIQUIDS.hydrogen.density.value) / workPerKilogram(20e6, LIQUIDS.oxygen.density.value);
  near(ratio, 16.3, 0.1, 'ratio');
});

test('the RS-25 hydrogen pump needs about three times the oxygen pump\'s power for a seventh of the mass', () => {
  near(pump('rs25-h2').power.value / pump('rs25-o2').power.value, 2.97, 0.01, 'power ratio');
  near(pump('rs25-o2').massFlow.value / pump('rs25-h2').massFlow.value, 7.2, 0.05, 'mass ratio');
  near(carEngines(pump('rs25-h2').power.value, 100e3), 464, 1, 'cars');
});

test('the 2024 builder figures convert to 53.0 MW and 17.3 MW; chamber pressure to 20.64 MPa', () => {
  near(RS25.fuelPumpPower2024.value / 1e6, 53.05, 0.01, 'fuel');
  near(RS25.oxPumpPower2024.value / 1e6, 17.34, 0.01, 'ox');
  near(RS25.chamberPressure.value / 1e6, 20.64, 0.005, 'pc');
  near(F1.turbinePower.value / 1e6, 41.0, 0.05, 'F-1 turbine');
  near(F1.chamberPressure.value / 1e6, 6.77, 0.005, 'F-1 pc');
});

test('SP-125 allowable stress for 2014-T6 is 292.5 MPa (ultimate governs)', () => {
  const al = TANK_MATERIALS.aluminium;
  near(allowableStress(al.yieldStrength.value, al.ultimateStrength.value) / 1e6, 292.5, 0.1, 'S');
  near(al.density.value, 2768, 1, 'density');
});

test('10 m³ sphere: 3 bar gives 0.69 mm and 43 kg; 70 bar gives 16.0 mm and 994 kg', () => {
  const al = TANK_MATERIALS.aluminium;
  const S = allowableStress(al.yieldStrength.value, al.ultimateStrength.value);
  const r = sphereRadius(10);
  near(r, 1.337, 0.001, 'radius');
  near(sphereWall(0.3e6, r, S) * 1000, 0.69, 0.005, 't at 3 bar');
  near(sphereTankMass(0.3e6, 10, al.density.value, S), 43, 0.5, 'm at 3 bar');
  near(sphereWall(7e6, r, S) * 1000, 16.0, 0.05, 't at 70 bar');
  near(sphereTankMass(7e6, 10, al.density.value, S), 994, 1, 'm at 70 bar');
  // The wall mass computed shell by shell equals the closed form.
  near(al.density.value * 4 * Math.PI * r * r * sphereWall(7e6, r, S), sphereTankMass(7e6, 10, al.density.value, S), 1e-6, 'closed form');
});

test('tank mass per cubic metre: 4.3, 28.4, 99.4, 426 kg at 0.3, 2, 7, 30 MPa, and it doubles with pressure', () => {
  const al = TANK_MATERIALS.aluminium;
  const S = allowableStress(al.yieldStrength.value, al.ultimateStrength.value);
  const cases: [number, number][] = [
    [0.3e6, 4.3],
    [2e6, 28.4],
    [7e6, 99.4],
    [30e6, 426],
  ];
  for (const [p, m] of cases) near(sphereTankMass(p, 1, al.density.value, S), m, 0.5, `${p} Pa`);
  near(tankFraction(4e6, al.density.value, S, 1000) / tankFraction(2e6, al.density.value, S, 1000), 2, 1e-12, 'doubling');
  // The same tank is the same fraction of its propellant whatever its size.
  near(sphereTankMass(3e6, 1, al.density.value, S) / 1, sphereTankMass(3e6, 50, al.density.value, S) / 50, 1e-9, 'size');
});

test('stainless steel saves only about 10 % over aluminium: specific strength is what counts', () => {
  const al = TANK_MATERIALS.aluminium;
  const st = TANK_MATERIALS.steel;
  const ratio = tankFraction(1e7, st.density.value, allowableStress(st.yieldStrength.value, st.ultimateStrength.value), 1000) /
    tankFraction(1e7, al.density.value, allowableStress(al.yieldStrength.value, al.ultimateStrength.value), 1000);
  assert.ok(ratio > 0.85 && ratio < 0.95, String(ratio));
});

test('oxygen and kerosene at the F-1 mixture ratio are about 1,015 kg/m³ together; helium at 300 bar is ~5 % of it', () => {
  const rho = bulkDensity(2.27, 1140, 810);
  near(rho, 1015, 2, 'bulk density');
  near(pressurantFraction(30e6, 1000), 0.0498, 0.001, 'helium');
});

test('1 MN at sea level: throat 1.00 m at 10 bar to 0.155 m at 300 bar; exhaust speed 2,244 to 3,118 m/s', () => {
  const gas = { gamma: 1.2, chamberTemperature: 3500, molarMass: 0.022 };
  const cases: [number, number, number, number][] = [
    [1e6, 1.0, 2244, 2.2],
    [3e6, 0.54, 2617, 4.8],
    [7e6, 0.34, 2835, 9.0],
    [10e6, 0.28, 2914, 11.8],
    [20e6, 0.19, 3049, 20.0],
    [30e6, 0.155, 3118, 27.4],
  ];
  for (const [pc, d, ve, eps] of cases) {
    const engine = seaLevelEngine(pc, 1e6, gas);
    near(engine.throatDiameter, d, d < 0.2 ? 0.003 : 0.006, `throat at ${pc}`);
    near(engine.exhaustSpeed, ve, 1.5, `speed at ${pc}`);
    near(engine.expansionRatio, eps, 0.06, `expansion at ${pc}`);
    near(engine.massFlow * engine.exhaustSpeed, 1e6, 1e-6, 'thrust');
  }
  assert.equal(seaLevelEngine(101325, 1e6, gas).throatDiameter, Infinity);
});

test('only verified or derived figures are shown', () => {
  assert.ok(shown({ status: 'verified' }) && shown({ status: 'derived' }));
  assert.ok(!shown({ status: 'recalled' }) && !shown({ status: 'unverified' }));
  for (const p of PUMPS) for (const f of [p.massFlow, p.pressureRise, p.power]) assert.ok(shown(f), p.id);
  assert.ok(Number.isNaN(pumpPower(1, 1, 0)));
});
