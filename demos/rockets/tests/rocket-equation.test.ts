import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACTS, SATURN_STAGES, shown, structureShare } from '../src/chapters/rocket-equation/facts.ts';
import {
  deltaV,
  liftoffShares,
  massRatio,
  payloadShare,
  propellantNeeded,
  propellantPerDryMass,
  propellantShare,
  ratioOf,
  speedAfter,
  speedLimitForK,
  speedLimitForStructure,
  speedPerPortion,
} from '../src/chapters/rocket-equation/model.ts';

const near = (actual: number, expected: number, tolerance: number, what = '') =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what} ${actual} is not within ${tolerance} of ${expected}`);

// Dossier chapter 2, section 2.4, test cases A to E.
test('A: mass ratio 10 at 3,000 m/s gives 6,907.8 m/s', () => {
  near(deltaV(3000, 10, 1), 6907.8, 0.05);
});

test('B: 1 t payload, 2 t structure, 27 t propellant at 4,400 m/s', () => {
  near(ratioOf(3000, 27000), 10, 1e-12);
  near(deltaV(4400, 30000, 3000), 10131.4, 0.05);
});

test('C: 9,400 m/s at 3,000 m/s needs a mass ratio of 22.95, 95.64 % propellant', () => {
  near(massRatio(9400, 3000), 22.95, 0.005);
  near(1 - 1 / massRatio(9400, 3000), 0.9564, 0.00005);
});

test('D: propellant needed when the structure is a tenth of the propellant', () => {
  const at3000 = [3000, 5000, 7000].map((dv) => propellantNeeded(dv, 3000, 1000, 0.1));
  near(at3000[0], 2075, 1, '3 km/s');
  near(at3000[1], 7527, 1, '5 km/s');
  near(at3000[2], 135403, 2, '7 km/s');
  assert.equal(propellantNeeded(8000, 3000, 1000, 0.1), Infinity);
  const at4400 = [3000, 5000, 7000, 8000, 9400].map((dv) => propellantNeeded(dv, 4400, 1000, 0.1));
  for (const [value, expected] of at4400.map((v, i) => [v, [1083, 2683, 6416, 10664, 29504][i]])) near(value, expected, 1);
});

test('E: with k = 0.1 no amount of propellant passes v_e·ln 11', () => {
  near(speedLimitForK(3000, 0.1), 7193.7, 0.05);
  near(speedLimitForK(4400, 0.1), 10550.7, 0.05);
});

test('the mass-ratio table of section 2.4', () => {
  const table: [number, number, number][] = [
    [1000, 2500, 1.49],
    [3000, 3000, 2.72],
    [5000, 3500, 4.17],
    [7800, 4400, 5.89],
    [9400, 2500, 42.95],
    [12000, 3000, 54.6],
    [12000, 4400, 15.29],
  ];
  for (const [dv, ve, ratio] of table) near(massRatio(dv, ve), ratio, 0.005 * ratio, `${dv} at ${ve}`);
});

test('the prediction: doubling the propellant from 3 km/s gives about 4.5, not 6', () => {
  near(deltaV(3000, 27.2, 10), 3000, 5);
  near(deltaV(3000, 44.4, 10), 4470, 5);
  near(speedAfter(3000, 10, 34.4, 1), deltaV(3000, 44.4, 10), 1e-9);
  near(speedAfter(3000, 10, 34.4, 0), 0, 1e-12);
});

test('the tenths of a burn add up to the whole, and the last adds the most', () => {
  const parts = speedPerPortion(3000, 10, 17.2);
  near(
    parts.reduce((a, b) => a + b, 0),
    deltaV(3000, 27.2, 10),
    1e-9,
  );
  for (let i = 1; i < parts.length; i++) assert.ok(parts[i] > parts[i - 1]);
  // First tenth: 3000·ln(27.2/25.48); last tenth: 3000·ln(11.72/10).
  near(parts[0], 196.0, 0.5);
  near(parts[9], 476.0, 0.5);
});

test('propellant per tonne of everything else is the mass ratio minus one', () => {
  near(propellantPerDryMass(3000, 3000), Math.E - 1, 1e-12);
  // Twice the speed, almost four times the propellant.
  near(propellantPerDryMass(6000, 3000) / propellantPerDryMass(3000, 3000), 3.72, 0.01);
  near(propellantShare(10, 17.2), 17.2 / 27.2, 1e-12);
});

test('one stage: payload share, and the limit with no payload', () => {
  // A stage that is 10 % structure reaches v_e·ln 10 with nothing on top.
  near(speedLimitForStructure(3000, 0.1), 3000 * Math.log(10), 1e-9);
  near(payloadShare(speedLimitForStructure(3000, 0.1), 3000, 0.1), 0, 1e-12);
  // Below the limit some payload is left; above it, none.
  assert.ok(payloadShare(5000, 3000, 0.1) > 0);
  assert.ok(payloadShare(8000, 3000, 0.1) < 0);
  const shares = liftoffShares(5000, 3000, 0.1);
  near(shares.propellant + shares.structure + shares.payload, 1, 1e-12);
  near(shares.structure / (shares.structure + shares.propellant), 0.1, 1e-12);
});

test('the Saturn V figures behind the prose (dossier fact table 2.3, 2.7 to 2.9)', () => {
  near(FACTS.apollo12Liftoff.value / 1000, 2941.4, 0.1);
  near(FACTS.apollo12Orbit.value / 1000, 136.1, 0.1);
  near(FACTS.apollo12Liftoff.value / FACTS.apollo12Orbit.value, 21.6, 0.05);
  near(FACTS.sicGross.value / 1000, 2173.7, 0.1);
  near(FACTS.sicDry.value / 1000, 138.4, 0.1);
  near(FACTS.sicPropellant.value / 1000, 2008.2, 0.1);
  near(FACTS.sicPropellant.value / FACTS.sicGross.value, 0.924, 0.0005);
  near(structureShare(FACTS.sicDry, FACTS.sicGross), 0.064, 0.0005);
  near(FACTS.sicDry.value / FACTS.sicPropellant.value, 0.0689, 0.00005);
  near(FACTS.sicHeight.value, 42.07, 0.01);
  near(FACTS.sicDiameter.value, 10.06, 0.01);
  assert.equal(SATURN_STAGES.length, 3);
  for (const stage of SATURN_STAGES) assert.ok(structureShare(stage.dry, stage.gross) < 0.15);
});

test('orbit figures convert as the dossier says', () => {
  near(FACTS.orbitSpeed.value, 7848.6, 0.1);
  near(FACTS.launchIdeal.value, 9144, 0.1);
  near(FACTS.eastBonus.value, 472.4, 0.1);
  // NASA's single-stage example: 390 s needs a weight ratio of about 11.
  near(massRatio(FACTS.launchIdeal.value, FACTS.singleStageIsp.value * 9.80665), FACTS.singleStageRatio.value, 0.1);
});

test('only verified or derived figures are shown', () => {
  assert.equal(shown(FACTS.sicDry, FACTS.orbitSpeed), true);
  assert.equal(shown(FACTS.tsiolkovskyYear), false);
});
