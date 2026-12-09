// The city plan: grown once at load, then read by the shaders through small tables.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  CELL, GRID_NX, GRID_NZ, GRID_X0, GRID_Z0, MAIN_HW, MASK_NX, MASK_NZ, MINOR_HW, PAVEMENT, TEX_W,
  cityField, cityTables, generateCity,
} from '../src/citygen.ts';

const plan = generateCity();
const tables = cityTables(plan);
const shader = (name: string) => readFileSync(new URL(`../src/shaders/${name}`, import.meta.url), 'utf8');
const constant = (src: string, name: string) => {
  const m = src.match(new RegExp(`const float ${name} = ([0-9.]+)`));
  assert.ok(m, `${name} not found`);
  return Number(m[1]);
};

test('the plan is the same every time', () => {
  const again = generateCity();
  assert.equal(again.segs.length, plan.segs.length);
  assert.equal(again.blds.length, plan.blds.length);
  assert.deepEqual(again.spawn, plan.spawn);
});

test('a real city: many streets, buildings and lamps', () => {
  assert.ok(plan.roads.length > 40, `${plan.roads.length} roads`);
  assert.ok(plan.blds.length > 1200, `${plan.blds.length} buildings`);
  assert.ok(plan.lamps.length > 1000, `${plan.lamps.length} lamps`);
});

test('streets stay in town and inside the lookup grid', () => {
  for (const s of plan.segs) {
    for (const [x, z] of [[s.ax, s.az], [s.bx, s.bz]]) {
      assert.ok(cityField(x, z) > 15, `segment end ${x},${z} is outside town`);
      assert.ok(x > GRID_X0 && z > GRID_Z0 && x < GRID_X0 + GRID_NX * CELL && z < GRID_Z0 + GRID_NZ * CELL);
    }
    assert.ok(s.len <= 40.01 && s.len > 0);
  }
});

test('no building stands on a road or its pavement', () => {
  for (const b of plan.blds) {
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const lx = (i / 2) * b.hx, lz = (j / 2) * b.hz;
        const x = b.x + lx * b.c - lz * b.s, z = b.z + lx * b.s + lz * b.c;
        for (const s of plan.segs) {
          const px = x - s.ax, pz = z - s.az;
          const u = Math.min(Math.max(px * s.dx + pz * s.dz, 0), s.len);
          const d = Math.hypot(px - s.dx * u, pz - s.dz * u);
          assert.ok(d > s.hw + PAVEMENT - 0.05, `building at ${b.x.toFixed(0)},${b.z.toFixed(0)} is ${(d - s.hw).toFixed(2)} m from a carriageway`);
        }
      }
  }
});

test('every cell list fits the loops in the shaders', () => {
  assert.ok(tables.stats.maxSegs <= 32, `${tables.stats.maxSegs} segments in one cell`);
  assert.ok(tables.stats.maxBlds <= 16, `${tables.stats.maxBlds} buildings in one cell`);
  assert.ok(tables.stats.maxLamps <= 16, `${tables.stats.maxLamps} lamps in one cell`);
  assert.equal(tables.cells.length, GRID_NX * GRID_NZ * 2 * 4);
  assert.equal(tables.mask.length, MASK_NX * MASK_NZ * 4);
  assert.equal(tables.list.length % TEX_W, 0);
});

test('the shaders agree with the plan about widths and reaches', () => {
  const data = shader('citydata.glsl');
  assert.equal(constant(data, 'MAIN_HW'), MAIN_HW);
  assert.equal(constant(data, 'PAVEMENT'), PAVEMENT);
  assert.ok(data.includes(`: ${MINOR_HW.toFixed(1)}`), 'minor road half-width in hwOf()');
  const src = readFileSync(new URL('../src/citygen.ts', import.meta.url), 'utf8');
  assert.match(src, /const SEG_REACH = PAVEMENT \+ 1\.5;/);
  assert.match(data, /const float SEG_REACH = PAVEMENT \+ 1\.5;/);
  assert.match(src, /const BLD_REACH = 4;/);
  assert.match(data, /const float BLD_REACH = 4\.0;/);
});

test('the city outline matches the terrain shader', () => {
  const terrain = shader('terrain.glsl');
  assert.match(terrain, /return vec2\(860\.0 \+ wob - length\(p \* vec2\(0\.74, 1\.0\)\), p\.y \+ 402\.0\);/);
  assert.match(terrain, /float wob = 120\.0 \* wave\(p \/ 210\.0 \+ vec2\(1\.7, 0\.3\)\) \+ 50\.0 \* wave\(p\.yx \/ 95\.0\);/);
});

test('the start is on a pavement, clear of buildings', () => {
  const [x, , z] = plan.spawn.pos;
  for (const b of plan.blds) {
    const px = x - b.x, pz = z - b.z;
    const lx = px * b.c + pz * b.s, lz = -px * b.s + pz * b.c;
    assert.ok(Math.abs(lx) > b.hx + 0.5 || Math.abs(lz) > b.hz + 0.5);
  }
});
