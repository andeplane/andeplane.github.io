import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ENGINES,
  MERLIN_ASSUMED,
  MODEL_ENGINES,
  RAPTOR1_INSTALLED,
  RAPTOR2_INSTALLED,
  RAPTOR3_INSTALLED,
  RAPTOR3_RELIABLE,
  SOURCES,
  THROTTLE,
  VACUUM_THRUST,
  VEHICLES,
  engine,
  modelEngine,
  pick,
  publishedFloor,
  publishedGain,
  shown,
  thrustToWeightOf,
} from '../src/chapters/spacex-engines/engines.ts';
import { engineState, exitArea, fitFromIspPair, fitFromVacuumIsp, shareOfVacuumThrust, throttleForThrust, thrustPerBaseArea, tonnesForce, vacuumVersion } from '../src/chapters/spacex-engines/model.ts';

const SL = 101325;
const near = (actual: number, expected: number, tolerance: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not within ${tolerance} of ${expected}`);

// Dossier section 4.5, test cases 1 to 5. They test the fitting METHOD with the dossier's
// own inputs, including its fitting targets of 282/311 s (status recalled). The page does
// not use those targets: its engines are built further down from verified figures only.

const LBF = 4.4482216152605;
const dossierMerlin = fitFromIspPair({ gamma: 1.22, pc: 97e5, eta: 0.98, ispSeaLevel: 282, ispVacuum: 311, thrustSeaLevel: 190_000 * LBF });
const dossierRaptor = fitFromVacuumIsp({ gamma: 1.2, pc: 350e5, eps: 34, eta: 0.98, ispVacuum: 350, thrustSeaLevel: tonnesForce(280) });
const dossierMvac = vacuumVersion(dossierMerlin, { eps: 165, eta: 1.0, thrustVacuum: 220_500 * LBF });

test('1. dossier method: Merlin 1D, full throttle, sea level', () => {
  const s = engineState(dossierMerlin, 1, SL);
  near(s.thrust / 1e3, 845, 1, 'thrust kN');
  near(s.isp!, 282.0, 0.05, 'Isp');
  near(s.massFlow!, 306, 0.5, 'mass flow');
  near(s.pe / 1e5, 0.638, 0.001, 'exit pressure bar');
  near(dossierMerlin.eps, 15.59, 0.01, 'fitted area ratio');
  near(dossierMerlin.cstar!, 1747, 1, 'fitted c*');
});

test('2. dossier method: Merlin 1D in vacuum, and at its lowest published thrust', () => {
  const vac = engineState(dossierMerlin, 1, 0);
  near(vac.thrust / 1e3, 932, 0.5, 'vacuum thrust kN');
  near(vac.isp!, 311.0, 0.05, 'vacuum Isp');
  const tau = throttleForThrust(dossierMerlin, 481.7e3, SL);
  near(tau, 0.61, 0.001, 'throttle');
  const low = engineState(dossierMerlin, tau, SL);
  near(low.pc / 1e5, 59.2, 0.05, 'chamber pressure bar');
  near(low.isp!, 263.5, 0.05, 'Isp');
  near(low.massFlow!, 186, 0.5, 'mass flow');
  near(low.peOverPa, 0.38, 0.005, 'pe/pa');
  assert.notEqual(low.flow, 'separated');
});

test('3. dossier method: Raptor 3 at sea level, 20 kPa and in vacuum', () => {
  near(engineState(dossierRaptor, 1, SL).thrust / 1e3, 2746, 1, 'sea-level thrust kN');
  near(engineState(dossierRaptor, 1, SL).isp!, 331.2, 0.05, 'sea-level Isp');
  near(engineState(dossierRaptor, 1, 20000).thrust / 1e3, 2871, 1, 'thrust at 20 kPa');
  near(engineState(dossierRaptor, 1, 20000).isp!, 346.3, 0.05, 'Isp at 20 kPa');
  near(engineState(dossierRaptor, 1, 0).thrust / 1e3, 2902, 1, 'vacuum thrust');
  near(engineState(dossierRaptor, 1, 0).isp!, 350.0, 0.01, 'vacuum Isp');
});

test('4. dossier method: Merlin Vacuum at 50 kPa has separated', () => {
  const s = engineState(dossierMvac, 1, 50000);
  near(s.isp!, 196.5, 0.1, 'Isp (ideal, not meaningful)');
  near(s.thrust / 1e3, 554, 1, 'thrust (ideal, not meaningful)');
  assert.equal(s.flow, 'separated');
  near(dossierMvac.At * 1e4, 517.6, 0.5, 'throat cm²');
});

// The page's engines.
const f1 = modelEngine('f1');
const rs25 = modelEngine('rs25');
const merlin = modelEngine('merlin1d');
const mvac = modelEngine('mvac');
const raptor = modelEngine('raptor3');

test('5. sea level to vacuum gains exactly the air pressure times the exit area', () => {
  for (const item of MODEL_ENGINES) {
    for (const throttle of [1, 0.7, 0.45]) {
      const gain = engineState(item.model, throttle, 0).thrust - engineState(item.model, throttle, SL).thrust;
      near(gain, SL * exitArea(item.model), 1e-6 * gain, `${item.id} at ${throttle}`);
    }
  }
});

test('the prediction rests on published thrusts only: RS-25 gains more than F-1', () => {
  near(100 * publishedGain('f1'), 14.9, 0.05, 'F-1 %');
  near(100 * publishedGain('rs25'), 22.6, 0.05, 'RS-25 %');
  assert.equal(shown(VACUUM_THRUST.f1) && shown(VACUUM_THRUST.rs25), true);
  // The models reproduce the same gains.
  const gain = (item: typeof f1) => engineState(item.model, 1, 0).thrust / engineState(item.model, 1, SL).thrust - 1;
  near(gain(f1), publishedGain('f1'), 1e-9, 'F-1 model');
  near(gain(rs25), publishedGain('rs25'), 1e-9, 'RS-25 model');
  // The bigger bell leaves the lower exit pressure.
  assert.ok(engineState(rs25.model, 1, 0).pe < engineState(f1.model, 1, 0).pe);
  // Throttling down makes the air's share bigger.
  assert.ok(shareOfVacuumThrust(rs25.model, 0.7, SL) < shareOfVacuumThrust(rs25.model, 1, SL));
});

test('F-1 and RS-25 fits reproduce every published figure they use', () => {
  const PSI = 6894.757293168;
  for (const [item, sl, vac, isp, pc, eps] of [
    [f1, 1_522_000, 1_748_200, 304.1, 982, 16],
    [rs25, 418_000, 512_300, 452.3, 2994, 69],
  ] as const) {
    near(engineState(item.model, 1, SL).thrust / LBF, sl, 1, `${item.id} sea level lbf`);
    near(engineState(item.model, 1, 0).thrust / LBF, vac, 1, `${item.id} vacuum lbf`);
    near(engineState(item.model, 1, 0).isp!, isp, 1e-6, `${item.id} vacuum Isp`);
    near(item.model.pc / PSI, pc, 1e-6, `${item.id} psia`);
    assert.equal(item.model.eps, eps);
    assert.ok(item.model.eta > 0.9 && item.model.eta <= 1, `${item.id} η ${item.model.eta}`);
  }
  // The F-1 needs η = 1 with a γ below 1.22; its sea-level Isp comes out within 1 s of
  // NASA's 265.4 s, which the fit did not use.
  near(f1.model.eta, 1, 1e-9, 'F-1 η');
  assert.ok(f1.model.gamma < 1.22 && f1.model.gamma > 1.1);
  near(engineState(f1.model, 1, SL).isp!, 265.4, 1, 'F-1 sea-level Isp');
  near(2 * Math.sqrt(exitArea(f1.model) / Math.PI), 3.56, 0.01, 'F-1 exit diameter m');
  near(2 * Math.sqrt(exitArea(rs25.model) / Math.PI), 2.30, 0.005, 'RS-25 exit diameter m');
  // Both are published running at sea level: held, not separated, whatever the rule says.
  assert.notEqual(engineState(rs25.model, 1, SL, publishedFloor(rs25)).flow, 'separated');
  assert.notEqual(engineState(f1.model, 1, SL, publishedFloor(f1)).flow, 'separated');
  assert.equal(f1.fixedThrottle, true);
});

test('Merlin models use only SpaceX thrusts and stated assumptions, and give no Isp', () => {
  near(engineState(merlin.model, 1, SL).thrust / LBF, 190_000, 1, 'Merlin 1D sea level lbf');
  near(engineState(mvac.model, 1, 0).thrust / LBF, 220_500, 1, 'MVac vacuum lbf');
  assert.equal(merlin.model.cstar, null);
  assert.equal(mvac.model.cstar, null);
  assert.equal(engineState(merlin.model, 1, SL).isp, null);
  assert.equal(merlin.model.pc, MERLIN_ASSUMED.pc);
  assert.equal(merlin.model.eps, MERLIN_ASSUMED.eps);
  assert.equal(mvac.model.eps, 165);
  // SpaceX's lowest setting, 108,300 lbf at sea level, is held in the model.
  const low = engineState(merlin.model, merlin.minThrottle!, SL, publishedFloor(merlin));
  near(low.thrust / LBF, 108_300, 1, 'Merlin minimum');
  assert.notEqual(low.flow, 'separated');
  // Merlin Vacuum at sea level separates.
  assert.equal(engineState(mvac.model, 1, SL, publishedFloor(mvac)).flow, 'separated');
  // Raptor 3: SpaceX's 280 tf and 350 s reproduced.
  near(engineState(raptor.model, 1, SL).thrust / tonnesForce(1), 280, 0.01, 'Raptor tf');
  near(engineState(raptor.model, 1, 0).isp!, 350, 1e-6, 'Raptor Isp');
});

test('throttle and outside pressure never produce NaN across the slider ranges', () => {
  for (const item of MODEL_ENGINES) {
    for (const throttle of [0.4, 0.55, 0.8, 1]) {
      for (const pa of [0, 1, 500, 5000, 50000, SL]) {
        const s = engineState(item.model, throttle, pa, publishedFloor(item));
        for (const value of [s.thrust, s.pe, s.cf]) assert.ok(Number.isFinite(value), `${item.id} ${throttle} ${pa}`);
        for (const value of [s.isp, s.massFlow]) assert.ok(value === null || Number.isFinite(value), `${item.id} ${throttle} ${pa}`);
      }
    }
  }
});

test('Raptor: higher chamber pressure with the same nozzle and throat gives thrust in proportion', () => {
  const at300 = fitFromVacuumIsp({ gamma: 1.2, pc: 300e5, eps: 34, eta: 0.98, ispVacuum: 350, thrustSeaLevel: tonnesForce(230) });
  const vac300 = engineState(at300, 1, 0).thrust;
  const vac350 = engineState(at300, 350 / 300, 0).thrust;
  near(vac350 / vac300, 350 / 300, 1e-9, 'vacuum thrust ratio');
});

test('figures in the data file: arithmetic and status', () => {
  // Raptor 3 thrust-to-weight: 280,000 kgf over 1,525 kg, and over 1,720 kg.
  near(thrustToWeightOf(engine('raptor3').thrust[0], engine('raptor3').mass[0])!, 183.6, 0.1, 'Raptor 3 T/W');
  near(tonnesForce(280) / (RAPTOR3_INSTALLED.value! * 9.80665), 162.8, 0.1, 'Raptor 3 installed T/W');
  near(thrustToWeightOf(engine('raptor1').thrust[0], engine('raptor1').mass[0])!, 88.9, 0.1, 'Raptor 1 T/W');
  near(tonnesForce(185) / (RAPTOR1_INSTALLED.value! * 9.80665), 51.0, 0.1, 'Raptor 1 installed T/W');
  near(thrustToWeightOf(engine('raptor2').thrust[0], engine('raptor2').mass[0])!, 141.1, 0.1, 'Raptor 2 T/W');
  // Comparison engines, from verified thrust and weight.
  near(thrustToWeightOf(engine('rs25').thrust[0], engine('rs25').mass[0])!, 53.8, 0.1, 'RS-25 T/W');
  near(thrustToWeightOf(engine('f1').thrust[0], engine('f1').mass[0])!, 81.8, 0.1, 'F-1 T/W');
  // Unit conversions printed on the page.
  near(engine('merlin1d').thrust[0].value! / 1e3, 845.2, 0.1, 'Merlin kN');
  near(engine('mvac').thrust[0].value! / 1e3, 980.8, 0.1, 'MVac kN');
  near(engine('raptor3').thrust[0].value! / 1e3, 2745.9, 0.1, 'Raptor 3 kN');
  near(RAPTOR3_RELIABLE.value! / 1e3, 2255.5, 0.1, '230 tf in kN');
  near(engine('rs25').chamberPressure[0].value! / 1e5, 206.4, 0.1, 'RS-25 bar');
  near(engine('f1').chamberPressure[0].value! / 1e5, 67.7, 0.1, 'F-1 bar');
  near(engine('draco').thrust[0].value!, 400.3, 0.1, 'Draco N');
  near(THROTTLE.merlin1dMin.value! / engine('merlin1d').thrust[0].value!, 0.57, 0.001, 'Merlin min share');
  near(THROTTLE.mvacMin.value! / 1e3, 625.8, 0.1, 'MVac min kN');
  // Falcon 9 at liftoff: 1.71 million lbf is 9 × 845 kN.
  near(VEHICLES.falcon9.liftoffThrust.value! / 1e3, 7606, 1, 'F9 kN');
  // Thrust per square metre of base.
  near(thrustPerBaseArea(VEHICLES.falcon9.liftoffThrust.value!, 3.66) / 1e6, 0.72, 0.005, 'F9 MN/m²');
  near(thrustPerBaseArea(33 * tonnesForce(280), 9) / 1e6, 1.42, 0.005, 'Super Heavy MN/m²');
  near((33 * tonnesForce(280)) / 1e6, 90.6, 0.05, '33 × 280 tf');
  near((33 * tonnesForce(230)) / 1e6, 74.4, 0.05, '33 × 230 tf');
  near(VEHICLES.superHeavyUpgraded.thrust.value! / 35 / tonnesForce(1), 300, 0.5, 'FAA per engine');
  // What must stay hidden.
  assert.equal(shown(RAPTOR2_INSTALLED), false);
  assert.equal(shown(VEHICLES.dragon.superDracoThrust), false);
  assert.equal(shown(VEHICLES.superHeavyV3.liftoffThrust), false);
  assert.equal(pick(engine('merlin1d').ispVacuum)!.value, null, 'Merlin Isp shows as not published');
  assert.equal(pick(engine('merlin1d').chamberPressure)!.value, null);
  assert.equal(pick(engine('raptor1').chamberPressure), undefined);
});

test('every shown figure has a source, a date and someone who says so', () => {
  const all = ENGINES.flatMap((item) => [...item.thrust, ...item.chamberPressure, ...item.mass, ...item.ispVacuum]);
  for (const fact of [...all, RAPTOR3_RELIABLE, RAPTOR3_INSTALLED, RAPTOR1_INSTALLED, ...Object.values(THROTTLE)]) {
    if (!shown(fact)) continue;
    if (fact.value !== null) assert.ok(fact.sources.length > 0, `${fact.who} has no source`);
    assert.ok(fact.date.length > 0 && fact.who.length > 0);
    for (const id of fact.sources) assert.ok(SOURCES[id] > 0);
  }
});
