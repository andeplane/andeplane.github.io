// The city plan: grown once at load, then read by the shaders through small tables.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  CELL, CELL_NEAR, FIELD_CAP, FIELD_ERR, FIELD_NX, FIELD_NZ, FIELD_RES, GRID_NX, GRID_NZ, GRID_X0, GRID_Z0,
  MAIN_HW, MASK_NX, MASK_NZ, MINOR_HW, PAVEMENT, TEX_W,
  IDS_NX, IDS_RES, bldFootDist, bldTop, cityField, cityTables, generateCity, nearField, toHalf,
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

test('the near field never claims more room than there is', () => {
  const f = nearField(plan);
  // The shader samples it filtered, like this.
  const sample = (x: number, z: number, ch: number) => {
    const u = (x - GRID_X0) / FIELD_RES - 0.5, v = (z - GRID_Z0) / FIELD_RES - 0.5;
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const at = (a: number, b: number) =>
      f[(Math.min(FIELD_NZ - 1, Math.max(0, b)) * FIELD_NX + Math.min(FIELD_NX - 1, Math.max(0, a))) * 4 + ch];
    return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
  };
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let n = 0; n < 4000; n++) {
    const x = -900 + rnd() * 1800, z = -380 + rnd() * 1000;
    let bld = FIELD_CAP.bld, top = 0, road = FIELD_CAP.road, lamp = FIELD_CAP.lamp;
    for (const b of plan.blds) {
      const d = bldFootDist(b, x, z);
      bld = Math.min(bld, d);
      if (d < FIELD_CAP.near) top = Math.max(top, bldTop(b));
    }
    for (const s of plan.segs) {
      const px = x - s.ax, pz = z - s.az;
      const u = px * s.dx + pz * s.dz, v = -px * s.dz + pz * s.dx;
      const du = u < 0 ? u : u > s.len ? u - s.len : 0;
      road = Math.min(road, Math.hypot(du, v) - s.hw);
    }
    for (const l of plan.lamps) lamp = Math.min(lamp, Math.hypot(x - l.x, z - l.z));
    assert.ok(sample(x, z, 0) - FIELD_ERR <= road + 1e-3, `road at ${x}, ${z}`);
    assert.ok(sample(x, z, 0) + FIELD_ERR >= road - 1e-3, `road at ${x}, ${z}`);
    assert.ok(sample(x, z, 1) - FIELD_ERR <= bld + 1e-3, `building at ${x}, ${z}`);
    assert.ok(sample(x, z, 2) >= top - 1e-3, `tallest top at ${x}, ${z}`);
    assert.ok(sample(x, z, 3) - FIELD_ERR <= lamp + 1e-3, `lamp at ${x}, ${z}`);
  }
  // Half floats keep these values to well under a centimetre near zero.
  const h = toHalf(new Float32Array([0.05, -0.05, 15.9, -3.3]));
  const back = (b: number) => (b & 0x8000 ? -1 : 1) * Math.pow(2, ((b >> 10) & 31) - 15) * (1 + (b & 1023) / 1024);
  [0.05, -0.05, 15.9, -3.3].forEach((v, i) => assert.ok(Math.abs(back(h[i]) - v) < Math.abs(v) / 1000 + 1e-4));
});

test('each cell knows the tallest building near it', () => {
  const ncell = GRID_NX * GRID_NZ;
  for (const b of plan.blds.filter((_, i) => i % 7 === 0)) {
    const ix = Math.floor((b.x - GRID_X0) / CELL), iz = Math.floor((b.z - GRID_Z0) / CELL);
    for (const [dx, dz] of [[0, 0], [2, 0], [0, -2], [-2, 1]]) {
      const c = (iz + dz) * GRID_NX + ix + dx;
      if (ix + dx < 0 || ix + dx >= GRID_NX || iz + dz < 0 || iz + dz >= GRID_NZ) continue;
      assert.ok(Math.abs(dx) * CELL < CELL_NEAR);
      assert.ok(tables.cells[(ncell + c) * 4 + 2] >= bldTop(b) - 1e-3);
    }
    const own = iz * GRID_NX + ix;
    assert.ok(tables.cells[(ncell + own) * 4 + 3] >= bldTop(b) - 1e-3);
  }
});

test('the shaders use the near field as built', () => {
  const data = shader('citydata.glsl');
  assert.equal(constant(data, 'FIELD_ERR'), FIELD_ERR);
  assert.equal(constant(data, 'FIELD_NEAR'), FIELD_CAP.near);
  assert.equal(constant(data, 'CELL_NEAR'), CELL_NEAR);
  assert.ok(FIELD_ERR >= (FIELD_RES * Math.SQRT2) / 2);
});

test('each 4 m square lists the roads whose cars and people may be near', () => {
  const ids = tables.ids;
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let checked = 0;
  for (let n = 0; n < 20000; n++) {
    const x = -900 + rnd() * 1800, z = -380 + rnd() * 1000;
    const k = (Math.floor((z - GRID_Z0) / IDS_RES) * IDS_NX + Math.floor((x - GRID_X0) / IDS_RES)) * 4;
    const unpack = (a: number, b: number) => [a & 4095, (a >>> 12) & 4095, b & 4095, (b >>> 12) & 4095].filter((v) => v > 0).map((v) => v - 1);
    const cars = unpack(ids[k], ids[k + 1]), walks = unpack(ids[k + 2], ids[k + 3]);
    const carFull = ids[k + 1] >>> 24, walkFull = ids[k + 3] >>> 24;
    const carClear = (ids[k] >>> 24) / 10, walkClear = (ids[k + 2] >>> 24) / 10;
    plan.segs.forEach((s, i) => {
      const px = x - s.ax, pz = z - s.az;
      const u = px * s.dx + pz * s.dz, v = -px * s.dz + pz * s.dx;
      const du = u < 0 ? u : u > s.len ? u - s.len : 0;
      const e = Math.hypot(du, v) - s.hw;
      if (u > -2.6 && u < s.len + 2.6 && !carFull && !cars.includes(i)) {
        assert.ok(e >= 1.6, `cars of segment ${i} missing at ${x}, ${z}`);
        assert.ok(carClear <= e + 1.35 + 1e-6);
        checked++;
      }
      if (u > -0.6 && u < s.len + 0.6 && !walkFull && !walks.includes(i)) {
        assert.ok(e < -0.4 || e > 3.65, `people of segment ${i} missing at ${x}, ${z}`);
        assert.ok(walkClear <= (e < -0.4 ? -e + 0.75 : e - 3.25) + 1e-6);
      }
    });
  }
  assert.ok(checked > 1000);
});
