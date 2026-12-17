import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HEAT_FLUX, MATERIALS, MODEL, SP125_A1_SOOT, SP125_A2, shown, shownMaterials } from '../src/chapters/cooling/data.ts';
import { coolantSideAt, filmCooledGas, gasSideAt, thickestSafeWall, wallState, type Wall } from '../src/chapters/cooling/model.ts';

const near = (actual: number, expected: number, tolerance: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not within ${tolerance} of ${expected}`);

const base: Wall = {
  gasTemperature: 3500,
  gasSide: 30000,
  conductivity: 300,
  thickness: 0.7e-3,
  coolantSide: 150000,
  coolantTemperature: 150,
};

test('case A: SP-125 hydrogen example engine (A-2) at the throat is reproduced', () => {
  // Dossier inputs: 2,928 K, 15,307, 28.8, 0.203 mm, 52,594, 75 K → 31.2 MW/m², 890 K, 670 K.
  const s = wallState({ gasTemperature: 2928, gasSide: 15307, conductivity: 28.8, thickness: 0.2032e-3, coolantSide: 52594, coolantTemperature: 75 });
  near(s.heatFlux / 1e6, 31.2, 0.1, 'q');
  near(s.hotFace, 890, 1.5, 'hot face');
  near(s.coldFace, 670, 1.5, 'cold face');
  // And against the handbook's own figures, converted: q 19.10 Btu/in²·s, 1,600 °R, 1,204 °R.
  near(SP125_A2.heatFlux.value / 1e6, 31.2, 0.05, 'SP-125 q');
  near(SP125_A2.hotFace.value, 889, 0.5, 'SP-125 hot face');
  near(SP125_A2.coldFace.value, 669, 0.5, 'SP-125 cold face');
  near(SP125_A2.gasTemperature.value, 2928, 0.5, 'SP-125 gas');
  near(SP125_A2.gasSide.value, 15307, 30, 'SP-125 h_g');
  // The coefficient implied by q/(T_aw − T_wg) agrees with the handbook's to 0.1 %.
  const implied = SP125_A2.heatFlux.value / (SP125_A2.gasTemperature.value - SP125_A2.hotFace.value);
  assert.ok(Math.abs(implied / SP125_A2.gasSide.value - 1) < 0.002, String(implied));
});

test('the tube-alloy conductivity is what SP-125\'s A-2 numbers imply: 28.8 W/m·K', () => {
  const k = (SP125_A2.heatFlux.value * SP125_A2.wall.value) / (SP125_A2.hotFace.value - SP125_A2.coldFace.value);
  near(k, 28.8, 0.1, 'k');
  near(MATERIALS.find((m) => m.id === 'tube')!.conductivity.value, k, 0.1, 'data');
});

test('cases B to F: conductivity wins, coolant flow matters, a thicker wall is hotter', () => {
  const cases: [Partial<Wall>, number, number, number][] = [
    [{}, 79.1, 862, 678],
    [{ conductivity: 20 }, 44.7, 2011, 448],
    [{ gasTemperature: 2600 }, 57.9, 671, 536],
    [{ coolantSide: 150000 * Math.pow(0.5, 0.8) }, 70.9, 1138, 973],
    [{ thickness: 2e-3 }, 71.8, 1107, 629],
  ];
  for (const [change, q, hot, cold] of cases) {
    const s = wallState({ ...base, ...change });
    near(s.heatFlux / 1e6, q, 0.1, `q ${JSON.stringify(change)}`);
    near(s.hotFace, hot, 1, `hot ${JSON.stringify(change)}`);
    near(s.coldFace, cold, 1, `cold ${JSON.stringify(change)}`);
    near(s.drops.gas + s.drops.wall + s.drops.coolant, s.hotFace - s.coldFace + s.drops.gas + s.drops.coolant, 1e-9, 'drops');
    near(s.drops.gas + s.drops.wall + s.drops.coolant, (change.gasTemperature ?? 3500) - 150, 1e-6, 'sum');
  }
});

test('halving the coolant flow multiplies h_c by 0.574 and lifts both faces by roughly 280 to 300 K', () => {
  near(coolantSideAt(1, 0.5), 0.574, 0.001, 'factor');
  const before = wallState(base);
  const after = wallState({ ...base, coolantSide: coolantSideAt(150000, 0.5) });
  near(after.hotFace - before.hotFace, 276, 3, 'hot rise');
  near(after.coldFace - before.coldFace, 295, 3, 'cold rise');
});

test('film cooling lowers the gas temperature the wall sees', () => {
  assert.equal(filmCooledGas(3500, 150, 0), 3500);
  near(filmCooledGas(3500, 150, 0.4), 3500 - 0.4 * 3350, 1e-9, '0.4');
  near(filmCooledGas(3500, 150, 900 / 3350), 2600, 1e-9, 'case D');
});

test('gas-side heat transfer peaks at the throat and scales as p_c^0.8 and D^-1.8', () => {
  assert.equal(gasSideAt(30000, 1), 30000);
  near(gasSideAt(1, 4), Math.pow(2, -1.8), 1e-12, 'diameter twice the throat');
  near(gasSideAt(1, 1, 2), Math.pow(2, 0.8), 1e-12, 'pressure');
  assert.ok(gasSideAt(1, 2) < gasSideAt(1, 1));
});

test('the thickest safe wall: thicker than that, the hot face passes the limit', () => {
  const grcop = MATERIALS.find((m) => m.id === 'grcop84')!;
  const t = thickestSafeWall({ ...base, conductivity: grcop.conductivity.value }, grcop.limit.value);
  assert.ok(t !== null && t > 0.7e-3 && t < 2e-3, String(t));
  near(wallState({ ...base, conductivity: grcop.conductivity.value, thickness: t! }).hotFace, grcop.limit.value, 1e-6, 'at limit');
  // A wall with too little coolant cannot be saved by any thickness.
  assert.equal(thickestSafeWall({ ...base, coolantSide: 5000, conductivity: 305 }, 973), null);
  assert.equal(thickestSafeWall({ ...base, gasTemperature: 900 }, 973), Infinity);
});

test('the default copper-alloy wall is inside GRCop-84\'s limit; the tube alloy is far beyond its own', () => {
  const [grcop, , tube] = ['grcop84', 'grcop42', 'tube'].map((id) => MATERIALS.find((m) => m.id === id)!);
  const a = wallState({ ...base, conductivity: grcop.conductivity.value, gasSide: MODEL.gasSide, coolantSide: MODEL.coolantSide });
  assert.ok(a.hotFace < grcop.limit.value && a.hotFace > grcop.limit.value - 150, String(a.hotFace));
  const b = wallState({ ...base, conductivity: tube.conductivity.value });
  assert.ok(b.hotFace > tube.limit.value + 500, String(b.hotFace));
});

test('converted handbook and NASA figures', () => {
  near(HEAT_FLUX.ssmeThroat.value / 1e6, 163.5, 0.2, 'SSME throat');
  near(HEAT_FLUX.keroseneExample.value / 1e6, 4.91, 0.01, 'A-1');
  near(HEAT_FLUX.typical.value[0] / 1e6, 0.82, 0.01, 'low');
  near(HEAT_FLUX.typical.value[1] / 1e6, 81.8, 0.1, 'high');
  near(SP125_A1_SOOT.clean.value / SP125_A1_SOOT.sooted.value, 4.03, 0.01, 'soot factor');
  near(SP125_A1_SOOT.sooted.value, 1972, 3, 'sooted');
});

test('only materials with a printable conductivity and limit are offered', () => {
  const ids = shownMaterials().map((m) => m.id);
  assert.deepEqual(ids, ['grcop84', 'grcop42', 'tube']);
  for (const m of shownMaterials()) assert.ok(shown(m.conductivity) && shown(m.limit));
});
