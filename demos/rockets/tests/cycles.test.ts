import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CYCLES } from '../src/chapters/cycles/cycles.ts';
import { F1, F1_DUMPED, FACTS, J2, RL10_EARLY, RS25_1981, RS25_2024, isShown, shownFacts, type Fact } from '../src/chapters/cycles/facts.ts';
import {
  HP,
  PSI,
  calibrateEnergyScale,
  closedCeiling,
  closedChamberPressure,
  closedCurve,
  closedPumpOutlet,
  closedTurbineRatio,
  dumpLoss,
  openPumpOutlet,
  openTurbineShare,
  pumpOutletFromRatio,
  pumpPower,
  turbineWork,
  type Balance,
} from '../src/chapters/cycles/model.ts';

const near = (actual: number, expected: number, tolerance: number, what = '') =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what} ${actual} is not within ${tolerance} of ${expected}`);

// ------------------------------------------------ the dossier's test cases (6.4)

test('RS-25: chamber 20.48 MPa times 2.09 gives the published 42.8 MPa pump outlet', () => {
  const ratio = RS25_1981.fuelPumpOutlet.value / RS25_1981.chamberPressure.value;
  near(ratio, 2.09, 0.005, 'ratio');
  near(pumpOutletFromRatio(20.48e6, 2.09), 42.8e6, 0.05e6, 'outlet');
});

test('J-2: 787 psia times 1.6 is 1,259 psia, 8.68 MPa', () => {
  const outlet = pumpOutletFromRatio(J2.chamberPressure.value, J2.pumpRatio.value);
  near(outlet / PSI, 1259.2, 0.1, 'psia');
  near(outlet / 1e6, 8.68, 0.005, 'MPa');
});

test('early RL10: 400 psia times 2.5 is 1,000 psia, 6.89 MPa', () => {
  const outlet = pumpOutletFromRatio(RL10_EARLY.chamberPressure.value, RL10_EARLY.pumpRatio.value);
  near(outlet / PSI, 1000, 1e-9, 'psia');
  near(outlet / 1e6, 6.89, 0.005, 'MPa');
});

test('dumping 3 % of the propellant at 0.3 of the exhaust speed costs 2.1 % of specific impulse', () => {
  near(dumpLoss(0.03, 0.3), 0.021, 1e-12);
  assert.equal(dumpLoss(0, 0.3), 0);
  // The loss is never more than the share dumped, and is all of it if the dump gives no thrust.
  assert.equal(dumpLoss(0.05, 0), 0.05);
  assert.ok(dumpLoss(0.05, 0.5) < 0.05);
});

// ------------------------------------------------------------ the shared physics

test('pump power reproduces the dossier: RS-25 hydrogen pump implies about 85 % efficiency', () => {
  // Dossier 7.9: 67 kg/s raised from 1.213 to 42.817 MPa at 70.8 kg/m³ is 39.4 MW of
  // hydraulic power, against 46.4 MW of shaft power in the same source.
  const hydraulic = pumpPower(67, RS25_1981.fuelPumpOutlet.value - RS25_1981.fuelPumpInlet.value, 70.8);
  near(hydraulic / 1e6, 39.37, 0.01, 'MW');
  near(hydraulic / 46.435e6, 0.848, 0.001, 'efficiency');
  assert.ok(Number.isNaN(pumpPower(1, 1, 0)));
});

test('turbine work follows SP-125 eq. 6-17 and needs a pressure ratio', () => {
  // cp T [1 − (1/R)^((γ−1)/γ)] with R = 19 and γ = 1.4: 1 − 0.4312 of cp T.
  near(turbineWork(1000, 1000, 19, 1.4) / 1e6, 0.5688, 0.0005);
  assert.equal(turbineWork(1000, 1000, 1, 1.4), 0);
  assert.equal(turbineWork(1000, 1000, 0.5, 1.4), 0);
  // A closed cycle's small ratio gives far less work per kilogram than an open cycle's.
  assert.ok(turbineWork(1000, 1000, 1.4, 1.4) < 0.2 * turbineWork(1000, 1000, 19, 1.4));
});

// ------------------------------------------------------------ the 6.2 power balance

const LOSSES = J2.pumpRatio.value;
const reference: Balance = {
  energyScale: calibrateEnergyScale(RS25_1981.chamberPressure.value, RS25_1981.fuelPumpOutlet.value, LOSSES, 1.4),
  losses: LOSSES,
  gamma: 1.4,
};

test('calibrated on the RS-25, the closed curve passes through it', () => {
  near(reference.energyScale / 1e6, 581.8, 0.5, 'E (MPa)');
  near(closedChamberPressure(RS25_1981.fuelPumpOutlet.value, reference), RS25_1981.chamberPressure.value, 1, 'p_c');
  const outlet = closedPumpOutlet(RS25_1981.chamberPressure.value, reference);
  assert.ok(outlet !== null);
  near(outlet, RS25_1981.fuelPumpOutlet.value, 100, 'p_d');
  // Turbine pressure ratio at that point: 42.8 / (1.6 × 20.48) = 1.31.
  near(closedTurbineRatio(RS25_1981.chamberPressure.value, outlet, LOSSES), 1.307, 0.001, 'ratio');
});

test('the closed cycle has a ceiling at p_d = aE/(1 + a), and nothing above it', () => {
  const a = 0.4 / 1.4;
  const ceiling = closedCeiling(reference);
  near(ceiling.pumpOutlet / reference.energyScale, a / (1 + a), 1e-12);
  near(ceiling.chamberPressure / 1e6, 33.5, 0.1, 'ceiling (MPa)');
  // It really is the highest point of the curve.
  for (const k of [0.9, 0.99, 1.01, 1.1]) assert.ok(closedChamberPressure(ceiling.pumpOutlet * k, reference) < ceiling.chamberPressure);
  assert.equal(closedPumpOutlet(ceiling.chamberPressure * 1.001, reference), null);
  assert.ok(closedPumpOutlet(ceiling.chamberPressure * 0.999, reference) !== null);
  // The RS-25 sits below its ceiling in this model, about 61 % of the way.
  near(RS25_1981.chamberPressure.value / ceiling.chamberPressure, 0.61, 0.01);
});

test('the closed cycle always needs more pump pressure than the open one, and rises faster', () => {
  let previousGap = 0;
  for (const pc of [2e6, 5e6, 10e6, 20e6, 30e6]) {
    const closed = closedPumpOutlet(pc, reference)!;
    const open = openPumpOutlet(pc, LOSSES);
    assert.ok(closed > open, `at ${pc / 1e6} MPa`);
    assert.ok(closed - open > previousGap);
    previousGap = closed - open;
  }
  // At low pressure the two agree: the turbine's share vanishes.
  near(closedPumpOutlet(0.01e6, reference)! / openPumpOutlet(0.01e6, LOSSES), 1, 0.01);
  assert.equal(closedPumpOutlet(0, reference), 0);
});

test('more turbine gas, or hotter gas, raises the ceiling in proportion', () => {
  const doubled = { ...reference, energyScale: 2 * reference.energyScale };
  near(closedCeiling(doubled).chamberPressure / closedCeiling(reference).chamberPressure, 2, 1e-9);
  // The round trip p_c → p_d → p_c holds anywhere below the ceiling.
  for (const pc of [1e6, 10e6, 40e6, 60e6]) near(closedChamberPressure(closedPumpOutlet(pc, doubled)!, doubled), pc, 10);
});

test('the drawn curve rises monotonically to the ceiling', () => {
  const points = closedCurve(reference, 200);
  assert.equal(points[0][0], 0);
  for (let i = 1; i < points.length; i++) assert.ok(points[i][0] >= points[i - 1][0] && points[i][1] > points[i - 1][1]);
  near(points[points.length - 1][0], closedCeiling(reference).chamberPressure, 1);
  assert.ok(points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
});

test('an open cycle needs a share of turbine gas that grows with chamber pressure', () => {
  const low = openTurbineShare(5e6, reference, J2.turbineRatio.value);
  const high = openTurbineShare(20e6, reference, J2.turbineRatio.value);
  near(high / low, 4, 1e-9);
});

// --------------------------------------------------------------- the real engines

test('figures quoted on the page follow from their sources', () => {
  // F-1: 77 kg/s of 5,737 lb/s (2,602 kg/s) is 3 %.
  near(F1.engineFlow.value, 2602.3, 0.1, 'F-1 flow');
  near(F1_DUMPED.value, 0.0296, 0.0001, 'F-1 dumped');
  near(F1.chamberPressure.value / 1e6, 6.77, 0.005, 'F-1 chamber');
  // 55,000 hp is 41.0 MW (the dossier's correction of SP-4206's "410,000 W").
  near((55000 * HP) / 1e6, 41.0, 0.05, 'F-1 turbine');
  // RS-25 today: 2,994 psia is 20.64 MPa; 71,140 hp is 53.0 MW; 23,260 hp is 17.3 MW.
  near(RS25_2024.chamberPressure.value / 1e6, 20.64, 0.005, 'RS-25 chamber');
  near((71140 * HP) / 1e6, 53.0, 0.05, 'hydrogen pump');
  near((23260 * HP) / 1e6, 17.3, 0.05, 'oxygen pump');
  // 920 psia is 6.3 MPa; 1,550 °F is about 840 °C.
  near((920 * PSI) / 1e6, 6.34, 0.005);
  assert.match(FACTS['f1-gg-exhaust'].text, /840 °C/);
  assert.match(FACTS['f1-dumped'].text, /about 3 %/);
  assert.match(FACTS['rs25-ratio'].text, /= 2\.1\./);
});

test('only verified and derived figures are shown', () => {
  const all = Object.values(FACTS) as Fact[];
  for (const fact of all) {
    if (isShown(fact)) assert.ok(fact.sources.length > 0, `shown fact without a source: ${fact.text}`);
    else assert.ok(fact.checkIn, `hidden fact without a document to check: ${fact.text}`);
  }
  assert.equal(shownFacts(['rd180', 'rs25-coolant-share', 'rutherford']).length, 0);
  assert.equal(shownFacts(['rs25-chamber', 'rd180']).length, 1);
  // Every card refers to known facts, and every cycle can be shown.
  for (const cycle of CYCLES) {
    for (const card of Object.values(cycle.cards)) for (const id of card?.facts ?? []) assert.ok(id in FACTS, id);
    if (cycle.ratio) assert.ok(cycle.ratio.value > 1);
  }
  assert.equal(CYCLES.length, 6);
  // The electric cycle's example is only recalled, so it is hidden.
  assert.equal(isShown(CYCLES.find((cycle) => cycle.id === 'electric')!.example!), false);
});
