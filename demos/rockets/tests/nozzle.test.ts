// Chapter 4: the nozzle model against the dossier's test cases (part-1-first-principles.md,
// section 4.4), which were computed independently with SciPy.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CHAMBER_RADIUS,
  GENERIC,
  THROAT_X,
  altitudeOfPressure,
  attachedBelow,
  attachedThrust,
  bestAreaRatio,
  contour,
  crossoverPressure,
  flowAt,
  flowAtAreaRatio,
  operate,
  pressureAt,
} from '../src/chapters/nozzle/model.ts';
import { NOZZLES, nozzleWithRatio, shownNozzles } from '../src/chapters/nozzle/nozzles.ts';

const close = (actual: number, expected: number, relative: number, label = '') =>
  assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * relative, `${label}: expected ${expected}, got ${actual}`);

const SEA = 101325;
const TC1 = GENERIC;

test('TC1: a 16:1 nozzle at 100 bar, in vacuum and at sea level', () => {
  const vacuum = operate(TC1, 16, 0);
  close(vacuum.exitMach, 3.604, 5e-4, 'exit Mach');
  close(vacuum.exitPressure, 67700, 1e-3, 'exit pressure');
  close(vacuum.massFlow, 56.39, 5e-4, 'mass flow');
  close(vacuum.thrustCoefficient, 1.797, 5e-4, 'C_F vacuum');
  close(vacuum.thrust, 179.7e3, 5e-4, 'thrust vacuum');
  close(vacuum.isp, 325.0, 5e-4, 'Isp vacuum');
  assert.equal(vacuum.regime, 'underexpanded');

  const sea = operate(TC1, 16, SEA);
  assert.equal(sea.regime, 'overexpanded');
  close(sea.mismatch, 0.6682, 5e-4, 'pe/pa');
  close(sea.thrustCoefficient, 1.635, 5e-4, 'C_F sea level');
  close(sea.thrust, 163.5e3, 5e-4, 'thrust sea level');
  close(sea.isp, 295.7, 5e-4, 'Isp sea level');

  const exit = flowAtAreaRatio(TC1, 16, true);
  close(exit.speed, 2995, 5e-4, 'exit speed');
  close(exit.temperature / TC1.T0, 0.4349, 5e-4, 'Te/Tc');
});

test('TC2: a 165:1 nozzle separates at sea level (Summerfield), estimate from the truncated nozzle', () => {
  const vacuum = operate(TC1, 165, 0);
  close(vacuum.exitMach, 5.257, 5e-4, 'exit Mach');
  close(vacuum.exitPressure, 3518, 1e-3, 'exit pressure');
  close(vacuum.thrust, 198.3e3, 5e-4, 'thrust vacuum');
  close(vacuum.isp, 358.6, 5e-4, 'Isp vacuum');
  // The ideal, attached model at sea level gives C_F 0.3113: meaningless, because the flow separates.
  close(attachedThrust(TC1, 165, SEA) / (TC1.p0 * TC1.throatArea), 0.3113, 1e-3, 'ideal C_F sea level');
  const sea = operate(TC1, 165, SEA);
  assert.equal(sea.regime, 'separated');
  close(sea.separationRatio, 23.8, 1e-3, 'area ratio at separation');
  close(sea.thrustCoefficient, 1.597, 5e-4, 'C_F estimate');
  close(sea.thrust, 159.7e3, 5e-4, 'thrust estimate');
  close(sea.isp, 288.7, 5e-4, 'Isp estimate');
});

test('TC4: lower chamber pressure, same nozzle: vacuum C_F unchanged, sea level worse', () => {
  const engine = { ...TC1, p0: 70e5 };
  close(operate(engine, 16, 0).thrustCoefficient, 1.797, 5e-4, 'C_F vacuum');
  const sea = operate(engine, 16, SEA);
  close(sea.exitPressure, 47390, 1e-3, 'exit pressure');
  close(sea.massFlow, 39.47, 5e-4, 'mass flow');
  close(sea.thrustCoefficient, 1.566, 5e-4, 'C_F sea level');
  close(sea.thrust, 109.6e3, 5e-4, 'thrust');
  close(sea.isp, 283.1, 5e-4, 'Isp');
});

test('TC5: a 40:1 nozzle is separated at sea level; its ideal C_F would be 1.479', () => {
  const vacuum = operate(TC1, 40, 0);
  close(vacuum.exitMach, 4.239, 5e-4, 'exit Mach');
  close(vacuum.thrustCoefficient, 1.884, 5e-4, 'C_F vacuum');
  close(vacuum.isp, 340.8, 5e-4, 'Isp vacuum');
  const sea = operate(TC1, 40, SEA);
  close(sea.mismatch, 0.206, 1e-3, 'pe/pa');
  assert.equal(sea.regime, 'separated');
  close(attachedThrust(TC1, 40, SEA) / (TC1.p0 * TC1.throatArea), 1.479, 5e-4, 'ideal C_F');
});

test('TC6: the matched nozzle at sea level is 11.75:1, and it beats the 16:1', () => {
  const best = bestAreaRatio(TC1, SEA);
  close(best, 11.75, 1e-3, 'matched ratio');
  const matched = operate(TC1, best, SEA);
  assert.equal(matched.regime, 'matched');
  close(matched.exitMach, 3.391, 5e-4, 'exit Mach');
  close(matched.thrustCoefficient, 1.643, 5e-4, 'C_F');
  assert.ok(matched.thrust > operate(TC1, 16, SEA).thrust);
  assert.ok(matched.thrust > operate(TC1, 8, SEA).thrust);
  assert.equal(bestAreaRatio(TC1, 0), Infinity);
});

test('TC7 and the profile: the throat is at Mach 1 with the critical ratios', () => {
  const throat = flowAtAreaRatio(TC1, 1, true);
  assert.equal(throat.mach, 1);
  close(throat.pressure / TC1.p0, 0.5645, 5e-4, 'p*/pc');
  close(throat.temperature / TC1.T0, 0.9091, 5e-4, 'T*/Tc');
  close(throat.densityRatio, 0.6209, 5e-4, 'rho*/rhoc');
  close(throat.speed, 1201, 5e-4, 'speed at the throat');
  // C_F in vacuum tends to 2.247 as the bell grows without limit.
  close(operate(TC1, 1e12, 0).thrustCoefficient, 2.247, 2e-3, 'C_F limit');

  const rows: [number, boolean, number, number, number, number, number][] = [
    [4, false, 0.1498, 0.9866, 0.9978, 0.9889, 188.6],
    [2, true, 2.055, 0.1208, 0.7031, 0.1718, 2171],
    [8, true, 3.122, 0.01687, 0.5064, 0.03331, 2799],
    [16, true, 3.604, 0.00677, 0.4349, 0.01557, 2995],
  ];
  for (const [ratio, supersonic, M, p, T, rho, u] of rows) {
    const point = flowAtAreaRatio(TC1, ratio, supersonic);
    close(point.mach, M, 5e-4, `M at ${ratio}`);
    close(point.pressure / TC1.p0, p, 1e-3, `p at ${ratio}`);
    close(point.temperature / TC1.T0, T, 5e-4, `T at ${ratio}`);
    close(point.densityRatio, rho, 1e-3, `rho at ${ratio}`);
    close(point.speed, u, 5e-4, `u at ${ratio}`);
  }
});

test('the contour: chamber of contraction ratio 4, throat of radius 1, exit of the asked area, a bell that only widens', () => {
  for (const ratio of [1, 1.5, 16, 100, 250]) {
    const shape = contour(ratio);
    close(shape.radius(0), CHAMBER_RADIUS, 1e-12, 'chamber');
    close(shape.radius(THROAT_X), 1, 1e-12, 'throat');
    close(shape.radius(shape.exitX) ** 2, ratio, 1e-9, 'exit area');
    let last = Infinity;
    for (let x = 0; x <= THROAT_X; x += 0.01) {
      const r = shape.radius(x);
      assert.ok(r <= last + 1e-12, `converging at ${x}`);
      last = r;
    }
    last = 1;
    for (let x = THROAT_X; x <= shape.exitX; x += 0.01) {
      const r = shape.radius(x);
      assert.ok(r >= last - 1e-12, `widening at ${x}`);
      last = r;
    }
  }
  // Along the contour, Mach rises through 1 exactly at the throat; pressure and temperature only fall.
  const shape = contour(16);
  close(flowAt(TC1, shape, THROAT_X).mach, 1, 1e-12, 'Mach at throat');
  let previous = flowAt(TC1, shape, 0);
  for (let x = 0.05; x <= shape.exitX; x += 0.05) {
    const point = flowAt(TC1, shape, x);
    assert.ok(point.mach >= previous.mach - 1e-9 && point.pressure <= previous.pressure + 1e-6 && point.temperature <= previous.temperature + 1e-9, `monotone at ${x}`);
    if (Math.abs(x - THROAT_X) > 1e-6) assert.equal(point.mach < 1, x < THROAT_X, `branch at ${x}`);
    previous = point;
  }
  close(flowAt(TC1, shape, shape.exitX).mach, 3.604, 5e-4, 'exit Mach on the contour');
});

test('16:1 against 165:1: the ideal crossover, the separation limit, and the crossover with separation', () => {
  // Ideal attached flow: they cross at 12,490 Pa with C_F 1.777.
  const ideal = crossoverPressure(TC1, 16, 165, attachedThrust);
  assert.ok(ideal !== null);
  close(ideal, 12490, 1e-3, 'ideal crossover');
  close(attachedThrust(TC1, 16, ideal) / (TC1.p0 * TC1.throatArea), 1.777, 1e-3, 'C_F at the crossover');
  // The big bell's flow is attached only below 8,795 Pa by the Summerfield rule.
  close(attachedBelow(TC1, 165), 8795, 1e-3, 'attached below');
  // With the separated estimate, the big bell still overtakes the small one, a little
  // lower in the atmosphere than the ideal model says, and only once.
  const withSeparation = crossoverPressure(TC1, 16, 165);
  assert.ok(withSeparation !== null && withSeparation > 8795 && withSeparation < SEA);
  for (let pa = 0; pa < SEA; pa += 250) {
    const ahead = operate(TC1, 165, pa).thrust > operate(TC1, 16, pa).thrust;
    assert.equal(ahead, pa < withSeparation, `who leads at ${pa} Pa`);
  }
  assert.equal(crossoverPressure(TC1, 30, 30), null);
});

test('the standard atmosphere is inverted correctly', () => {
  for (const altitude of [0, 5000, 15000, 32000, 60000]) assert.ok(Math.abs(altitudeOfPressure(pressureAt(altitude)) - altitude) < 0.01, `${altitude} m`);
});

test('the data file: only verified real nozzles are shown', () => {
  const shown = shownNozzles().map((nozzle) => nozzle.areaRatio);
  assert.deepEqual(shown, [16, 69, 165]);
  assert.equal(nozzleWithRatio(285), undefined);
  assert.ok(NOZZLES.some((nozzle) => nozzle.areaRatio === 285));
  // F-1 chamber pressure: 982 psia is 6.77 MPa.
  close(NOZZLES[0].chamberPressure!, 6.77e6, 1e-3, 'F-1 chamber pressure');
  close(NOZZLES[1].chamberPressure!, 20.64e6, 1e-3, 'RS-25 chamber pressure');
});
