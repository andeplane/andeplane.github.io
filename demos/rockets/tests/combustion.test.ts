import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACTS, TABLE_PRESSURE_RATIO, TEXTBOOK, shown, textbookLabel } from '../src/chapters/combustion/facts.ts';
import {
  STOICHIOMETRIC_HYDROGEN,
  bulkDensity,
  exhaustCeiling,
  hydrogenExhaust,
  idealExhaustSpeed,
  likeliestSpeed,
  meanSpeed,
  rmsSpeed,
  sampleSpeed,
  speedDensity,
  tankVolumes,
} from '../src/chapters/combustion/model.ts';

const near = (actual: number, expected: number, tolerance: number, what = '') =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what} ${actual} is not within ${tolerance} of ${expected}`);

// Dossier chapter 3, section 3.4: kinetic-theory test cases.
test('molecular speeds for the gases in the dossier table', () => {
  const cases: [string, number, number, number, number, number][] = [
    ['N2', 0.028014, 300, 516.8, 476.2, 422.0],
    ['H2', 0.002016, 300, 1926.6, 1775.0, 1573.1],
    ['H2O', 0.018015, 3500, 2201.4, 2028.2, 1797.4],
    ['H2 hot', 0.002016, 3500, 6580.6, 6062.8, 5373.0],
    ['CO2', 0.04401, 3500, 1408.4, 1297.6, 1150.0],
  ];
  for (const [name, M, T, rms, mean, likeliest] of cases) {
    near(rmsSpeed(T, M), rms, 0.1, `${name} rms`);
    near(meanSpeed(T, M), mean, 0.1, `${name} mean`);
    near(likeliestSpeed(T, M), likeliest, 0.1, `${name} most probable`);
  }
});

test('four times the temperature, or a quarter of the mass, doubles the speed', () => {
  near(rmsSpeed(1200, 0.028) / rmsSpeed(300, 0.028), 2, 1e-12);
  near(rmsSpeed(300, 0.007) / rmsSpeed(300, 0.028), 2, 1e-12);
});

test('the Maxwell-Boltzmann density integrates to one and peaks at the most probable speed', () => {
  const T = 300;
  const M = 0.028;
  let sum = 0;
  let mean2 = 0;
  for (let v = 0.5; v < 4000; v += 1) {
    sum += speedDensity(v, T, M);
    mean2 += v * v * speedDensity(v, T, M);
  }
  near(sum, 1, 1e-4);
  near(Math.sqrt(mean2), rmsSpeed(T, M), 0.1);
  const peak = likeliestSpeed(T, M);
  assert.ok(speedDensity(peak, T, M) > speedDensity(peak - 20, T, M));
  assert.ok(speedDensity(peak, T, M) > speedDensity(peak + 20, T, M));
});

test('sampled speeds follow the distribution', () => {
  let seed = 12345;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const N = 40000;
  let sum2 = 0;
  for (let i = 0; i < N; i++) sum2 += sampleSpeed(300, 0.028014, random) ** 2;
  near(Math.sqrt(sum2 / N), 516.8, 5);
});

// Dossier chapter 3, section 3.4: the ideal exhaust speed.
test('A: 3,500 K, 22 g/mol, γ 1.2, p_e/p_c 0.01 gives 2,916.4 m/s', () => {
  near(idealExhaustSpeed(3500, 0.022, 1.2, 0.01), 2916.4, 0.1);
  near(idealExhaustSpeed(3500, 0.022, 1.2, 0.01) / 9.80665, 297.4, 0.05);
});

test('B: 3,000 K, 10 g/mol, γ 1.25 gives 3,874.7 m/s', () => {
  near(idealExhaustSpeed(3000, 0.01, 1.25, 0.01), 3874.7, 0.1);
});

test('C: the ceiling for case A is 3,984.1 m/s', () => {
  near(exhaustCeiling(3500, 0.022, 1.2), 3984.1, 0.1);
});

test('D: B over A is 1.329, though √(T/M) alone says 1.373', () => {
  const a = idealExhaustSpeed(3500, 0.022, 1.2, 0.01);
  const b = idealExhaustSpeed(3000, 0.01, 1.25, 0.01);
  near(b / a, 1.329, 0.001);
  near(Math.sqrt(3000 / 0.01 / (3500 / 0.022)), 1.373, 0.001);
});

test('the ceiling is about twice the rms speed in the chamber for γ = 1.2', () => {
  near(exhaustCeiling(3500, 0.022, 1.2) / rmsSpeed(3500, 0.022), 2, 1e-9);
});

test('hydrogen and oxygen: stoichiometry and exhaust molar mass', () => {
  near(STOICHIOMETRIC_HYDROGEN, 7.94, 0.005);
  const complete = hydrogenExhaust(STOICHIOMETRIC_HYDROGEN);
  near(complete.molarMass, 0.018015, 1e-6);
  near(complete.hydrogen, 0, 1e-9);
  near(complete.oxygen, 0, 1e-9);
  // At a mixture of 4, the exhaust averages about 10 g/mol (dossier 3.4 note).
  near(hydrogenExhaust(4).molarMass, 0.01008, 0.00005);
  // The dossier's "≈ 10.0" was a rounded fit; complete burning gives 10.12, and the
  // dissociation a real flame has (H, OH) lowers it a little further.
  near(hydrogenExhaust(4.02).molarMass * 1000, 10.12, 0.01);
  // Oxygen-rich: leftover O₂ makes it heavier than water.
  assert.ok(hydrogenExhaust(10).molarMass > 0.018015);
  assert.ok(hydrogenExhaust(10).oxygen > 0);
  // Mass is conserved: moles × molar masses add back to 1 + r kilograms.
  for (const r of [2, 4, 6, 7.94, 10]) {
    const e = hydrogenExhaust(r);
    near(e.water * 0.018015 + e.hydrogen * 0.002016 + e.oxygen * 0.031998, 1 + r, 1e-3);
  }
});

test('tank volumes and bulk densities from the verified liquid densities', () => {
  const kerosene = tankVolumes(1000, 2.56, 810, 1140);
  near(kerosene.total, 0.978, 0.001);
  const hydrogen4 = tankVolumes(1000, 4.02, 70, 1140);
  near(hydrogen4.total, 3.548, 0.002);
  const hydrogen6 = tankVolumes(1000, 6, 70, 1140);
  near(hydrogen6.total, 2.793, 0.002);
  // Dossier 3.11 used 70.8 and 1,141 for hydrogen and oxygen; with the rounded 70 and
  // 1,140 the bulk densities come out about 1 % lower.
  near(bulkDensity(6, 70, 1140), 361 * 0.99, 4);
  near(bulkDensity(2.56, 810, 1140), 1024, 2);
});

test('the S-II: hydrogen tank three times the oxygen tank, a fifth of the mass', () => {
  near(FACTS.siiHydrogenTank.value / FACTS.siiOxygenTank.value, 2.96, 0.005);
  near(FACTS.siiOxygenMass.value / FACTS.siiHydrogenMass.value, 5.22, 0.005);
});

test('the textbook table ranks flame temperature and exhaust speed differently', () => {
  const speed = (i: number) => {
    const p = TEXTBOOK[i];
    return idealExhaustSpeed(p.flame.value, p.molarMass.value, p.gamma.value, TABLE_PRESSURE_RATIO);
  };
  const [kerosene, methane, hydrogen] = [0, 1, 2];
  assert.ok(TEXTBOOK[kerosene].flame.value > TEXTBOOK[methane].flame.value);
  assert.ok(TEXTBOOK[methane].flame.value > TEXTBOOK[hydrogen].flame.value);
  assert.ok(speed(hydrogen) > speed(methane) && speed(methane) > speed(kerosene));
  // Frozen, constant-γ speeds sit a few percent under the table's shifting-equilibrium Isp (300, 311, 391 s).
  const isp = [300, 311, 391];
  for (const i of [0, 1, 2]) {
    const ratio = speed(i) / 9.80665 / isp[i];
    assert.ok(ratio > 0.94 && ratio < 1, `${TEXTBOOK[i].name}: ${ratio}`);
  }
});

test('the table is recalled, so it carries the textbook label; verified facts are shown', () => {
  assert.equal(textbookLabel(), 'Textbook theoretical values, rounded');
  assert.equal(shown(TEXTBOOK[0].flame), false);
  assert.equal(shown(FACTS.densityHydrogen, FACTS.rs25Mixture), true);
});
