// Draws the generated city plan to a PPM image, for looking at the street network
// without a browser:  node --experimental-strip-types tools/citymap.ts /tmp/city.ppm
import { writeFileSync } from 'node:fs';
import { generateCity, cityTables, cityField, GRID_X0, GRID_Z0, GRID_NX, GRID_NZ, CELL, MASK_RES, MASK_NX } from '../src/citygen.ts';

const out = process.argv[2] ?? '/tmp/city.ppm';
const scale = Number(process.argv[3] ?? 1); // metres per pixel
const t0 = performance.now();
const plan = generateCity();
const t1 = performance.now();
const tables = cityTables(plan);
const t2 = performance.now();
console.log(`plan ${(t1 - t0).toFixed(0)} ms, tables ${(t2 - t1).toFixed(0)} ms`, tables.stats, 'roads', plan.roads.length, 'spawn', plan.spawn);

const W = Math.round((GRID_NX * CELL) / scale);
const H = Math.round((GRID_NZ * CELL) / scale);
const img = new Uint8Array(W * H * 3);
const set = (x: number, z: number, r: number, g: number, b: number) => {
  const i = Math.floor((x - GRID_X0) / scale);
  const j = H - 1 - Math.floor((z - GRID_Z0) / scale);
  if (i < 0 || j < 0 || i >= W || j >= H) return;
  img.set([r, g, b], (j * W + i) * 3);
};
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const x = GRID_X0 + (i + 0.5) * scale, z = GRID_Z0 + (H - 1 - j + 0.5) * scale;
    const cf = cityField(x, z);
    const mi = Math.floor((x - GRID_X0) / MASK_RES), mj = Math.floor((z - GRID_Z0) / MASK_RES);
    const m = (mj * MASK_NX + mi) * 4;
    const tree = tables.mask[m] / 255, grass = tables.mask[m + 1] / 255;
    let c = cf < 0 ? [20, 40, 70] : grass > 0.5 ? [60, 90, 40] : [110, 105, 100];
    if (cf >= 0 && tree > 0.3) c = [40, 110, 40];
    img.set(c, (j * W + i) * 3);
  }
for (const b of plan.blds) {
  for (let u = -b.hx; u <= b.hx; u += scale * 0.5)
    for (let v = -b.hz; v <= b.hz; v += scale * 0.5) {
      const x = b.x + u * b.c - v * b.s, z = b.z + u * b.s + v * b.c;
      const k = Math.min(255, 80 + b.h);
      set(x, z, k, k * 0.7, k * 0.5);
    }
}
for (const s of plan.segs) {
  for (let u = 0; u <= s.len; u += scale * 0.5)
    for (let v = -s.hw; v <= s.hw; v += scale * 0.5) {
      const x = s.ax + s.dx * u - s.dz * v, z = s.az + s.dz * u + s.dx * v;
      set(x, z, 25, 25, 28);
    }
}
for (const l of plan.lamps) set(l.x, l.z, 255, 220, 120);
writeFileSync(out, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), Buffer.from(img)]));
