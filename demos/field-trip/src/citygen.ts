// The city's street plan, grown once when the page loads.
//
// Streets follow a tensor field, the method of Chen, Esch, Wonka, Müller and Zhang,
// "Interactive Procedural Street Modeling" (SIGGRAPH 2008). A tensor here is a
// direction without a sign, blended from a few simple patterns: grids at different
// angles in different districts, rings and spokes around the old centre, and lines
// that follow the edge of town and the waterfront. Main roads are traced along the
// field first, far apart; side streets fill in between them. Both directions of the
// field are used, so streets cross at right angles locally but the grid bends and
// turns from district to district.
//
// Buildings are then set along every street frontage, facing the road, and street
// lamps along the pavements. The result goes to the shader as small tables: a grid of
// 32 m cells, each listing the road segments, buildings and lamps near it.
//
// Everything is deterministic: the same plan every time.

export const CELL = 32;
export const GRID_X0 = -1408;
export const GRID_Z0 = -416;
export const GRID_NX = 88;
export const GRID_NZ = 46;
export const MASK_RES = 4;
export const MASK_NX = (GRID_NX * CELL) / MASK_RES;
export const MASK_NZ = (GRID_NZ * CELL) / MASK_RES;
/** Width of the data textures, texels. */
export const TEX_W = 1024;
// The near-field texture: what is close to each 2 m square of town (see cityField below).
export const FIELD_RES = 2;
export const FIELD_NX = (GRID_NX * CELL) / FIELD_RES;
export const FIELD_NZ = (GRID_NZ * CELL) / FIELD_RES;
/** How far a filtered sample of a 1-Lipschitz field can overstate it: half a texel's diagonal. */
export const FIELD_ERR = 1.42;
/** Values beyond these are stored as these: the true distance is at least as far. */
export const FIELD_CAP = { road: 16, bld: 48, lamp: 24, near: 32 };
/** Road segments near each 4 m square, for traffic and people (see roadIds). */
export const IDS_RES = 4;
export const IDS_NX = (GRID_NX * CELL) / IDS_RES;
export const IDS_NZ = (GRID_NZ * CELL) / IDS_RES;
/** Each cell also knows the tallest building top within this of the cell. */
export const CELL_NEAR = 96;

export const MAIN_HW = 7.0; // half-width of a main road's carriageway, metres
export const MINOR_HW = 4.6;
export const PAVEMENT = 4.0;
const PLAZA_R = 66; // nothing but the ring road and the landmark inside this radius

// Mirrors of the shader's noise and city outline (shaders/terrain.glsl).
export function wave(x: number, y: number): number {
  return Math.sin(x + 1.7 * Math.sin(y * 0.61 + 1.0)) * Math.sin(y * 1.13 + 1.3 * Math.sin(x * 0.73 + 2.0));
}
export function cityField(x: number, z: number): number {
  const wob = 120 * wave(x / 210 + 1.7, z / 210 + 0.3) + 50 * wave(z / 95, x / 95);
  const disc = 860 + wob - Math.hypot(x * 0.74, z);
  return Math.min(disc, z + 402);
}

function fract(v: number): number {
  return v - Math.floor(v);
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- the tensor field

interface Basis {
  radial: boolean;
  theta: number;
  x: number;
  z: number;
  decay: number;
  w: number;
}

const BASES: Basis[] = [
  { radial: true, theta: 0, x: 0, z: 0, decay: 300, w: 1.6 },
  { radial: false, theta: 0.1, x: -650, z: 180, decay: 620, w: 1.0 },
  { radial: false, theta: 0.62, x: 640, z: 320, decay: 520, w: 1.0 },
  { radial: false, theta: -0.3, x: -60, z: 700, decay: 420, w: 0.9 },
  { radial: false, theta: 0.0, x: 0, z: -330, decay: 260, w: 0.8 },
];

/** The field at a point as (cos 2θ, sin 2θ) times a strength. */
export function tensorAt(x: number, z: number): [number, number] {
  let a = 0.02;
  let b = 0;
  for (const s of BASES) {
    const dx = x - s.x;
    const dz = z - s.z;
    const d2 = dx * dx + dz * dz;
    const w = s.w * Math.exp(-d2 / (s.decay * s.decay));
    if (s.radial) {
      const r2 = d2 + 1;
      a += (w * (dz * dz - dx * dx)) / r2;
      b += (w * (-2 * dx * dz)) / r2;
    } else {
      a += w * Math.cos(2 * s.theta);
      b += w * Math.sin(2 * s.theta);
    }
  }
  // Near the edge of town, streets follow the edge.
  const cf = cityField(x, z);
  if (cf < 260) {
    const e = 2;
    const gx = cityField(x + e, z) - cityField(x - e, z);
    const gz = cityField(x, z + e) - cityField(x, z - e);
    const t = Math.atan2(gz, gx) + Math.PI / 2;
    const w = 1.4 * Math.exp(-((cf / 110) ** 2));
    a += w * Math.cos(2 * t);
    b += w * Math.sin(2 * t);
  }
  // A slow twist, so no district is perfectly straight.
  const phi = 0.16 * wave(x / 380 + 3.3, z / 380 + 1.1);
  const c = Math.cos(2 * phi);
  const s2 = Math.sin(2 * phi);
  return [a * c - b * s2, a * s2 + b * c];
}

function dirAt(x: number, z: number, family: number): [number, number] {
  const [a, b] = tensorAt(x, z);
  const t = 0.5 * Math.atan2(b, a) + (family * Math.PI) / 2;
  return [Math.cos(t), Math.sin(t)];
}

// ---------------------------------------------------------------- streamlines

interface Line {
  x: number[];
  z: number[];
  family: number;
  main: boolean;
}

/** Points of all traced lines, binned for "is anything near?" questions. */
class PointBins {
  private bins = new Map<number, number[]>();
  xs: number[] = [];
  zs: number[] = [];
  fam: number[] = [];
  line: number[] = [];
  ord: number[] = [];
  private size: number;
  constructor(size: number) {
    this.size = size;
  }
  private key(ix: number, iz: number): number {
    return (ix + 4096) * 8192 + (iz + 4096);
  }
  add(x: number, z: number, fam: number, line: number, ord: number): void {
    const i = this.xs.length;
    this.xs.push(x);
    this.zs.push(z);
    this.fam.push(fam);
    this.line.push(line);
    this.ord.push(ord);
    const k = this.key(Math.floor(x / this.size), Math.floor(z / this.size));
    let b = this.bins.get(k);
    if (!b) this.bins.set(k, (b = []));
    b.push(i);
  }
  /** Calls f for every point within r of (x, z). Returning true stops the search. */
  near(x: number, z: number, r: number, f: (i: number, d2: number) => boolean | void): void {
    const r2 = r * r;
    const x0 = Math.floor((x - r) / this.size);
    const x1 = Math.floor((x + r) / this.size);
    const z0 = Math.floor((z - r) / this.size);
    const z1 = Math.floor((z + r) / this.size);
    for (let ix = x0; ix <= x1; ix++)
      for (let iz = z0; iz <= z1; iz++) {
        const b = this.bins.get(this.key(ix, iz));
        if (!b) continue;
        for (const i of b) {
          const dx = this.xs[i] - x;
          const dz = this.zs[i] - z;
          const d2 = dx * dx + dz * dz;
          if (d2 < r2 && f(i, d2)) return;
        }
      }
  }
}

interface Tier {
  main: boolean;
  dsep: number;
  dtest: number;
  step: number;
  edge: number; // stop where the city field drops below this
}

const TIERS: Tier[] = [
  { main: true, dsep: 290, dtest: 140, step: 5, edge: 22 },
  { main: false, dsep: 78, dtest: 40, step: 4, edge: 26 },
];

function inPlaza(x: number, z: number): boolean {
  return x * x + z * z < PLAZA_R * PLAZA_R;
}

function traceHalf(
  sx: number, sz: number, family: number, sign: number, tier: Tier, pts: PointBins, lineId: number,
  ring: boolean, ownX: number[] = [], ownZ: number[] = [],
): { x: number[]; z: number[]; hit: boolean } {
  const xs: number[] = [];
  const zs: number[] = [];
  let x = sx;
  let z = sz;
  let [px, pz] = dirAt(x, z, family);
  px *= sign;
  pz *= sign;
  let hit = false;
  const h = tier.step;
  const maxSteps = Math.floor(4200 / h);
  for (let i = 0; i < maxSteps; i++) {
    // Midpoint step, keeping the direction's sign continuous.
    let [ax, az] = dirAt(x, z, family);
    if (ax * px + az * pz < 0) { ax = -ax; az = -az; }
    let [bx, bz] = dirAt(x + ax * h * 0.5, z + az * h * 0.5, family);
    if (bx * ax + bz * az < 0) { bx = -bx; bz = -bz; }
    x += bx * h;
    z += bz * h;
    px = bx;
    pz = bz;
    if (cityField(x, z) < tier.edge) break;
    if (!ring && inPlaza(x, z)) { hit = true; break; }
    let close = false;
    pts.near(x, z, tier.dtest, (j) => {
      if (pts.fam[j] !== family) return false;
      if (pts.line[j] === lineId) return false;
      close = true;
      return true;
    });
    // Its own earlier points: a loop has closed, or the line is spiralling in on itself.
    if (!close && i * h > (ring ? 60 : 3 * tier.dtest)) {
      const r2 = (ring ? 12 : tier.dtest) ** 2;
      const own = ownX.length;
      const recent = Math.ceil((ring ? 40 : 3 * tier.dtest) / h);
      for (let k = 0; k < own; k++) {
        const dx = ownX[k] - x;
        const dz = ownZ[k] - z;
        if (dx * dx + dz * dz < r2) { close = true; break; }
      }
      for (let k = 0; !close && k < xs.length - recent; k++) {
        const dx = xs[k] - x;
        const dz = zs[k] - z;
        if (dx * dx + dz * dz < r2) { close = true; break; }
      }
    }
    xs.push(x);
    zs.push(z);
    if (close) { hit = true; break; }
  }
  return { x: xs, z: zs, hit };
}

interface Traced extends Line {
  hitStart: boolean;
  hitEnd: boolean;
}

function traceLine(sx: number, sz: number, family: number, tier: Tier, pts: PointBins, lineId: number, ring = false): Traced {
  const fwd = traceHalf(sx, sz, family, 1, tier, pts, lineId, ring);
  // The second half keeps clear of the first, except where they start together.
  const far = (k: number) => k * tier.step > 3 * tier.dtest;
  const back = ring ? { x: [], z: [], hit: false } : traceHalf(sx, sz, family, -1, tier, pts, lineId, ring, fwd.x.filter((_, k) => far(k)), fwd.z.filter((_, k) => far(k)));
  const x = [...back.x.reverse(), sx, ...fwd.x];
  const z = [...back.z.reverse(), sz, ...fwd.z];
  return { x, z, family, main: tier.main, hitStart: back.hit, hitEnd: fwd.hit };
}

function lineLength(l: Line): number {
  let s = 0;
  for (let i = 1; i < l.x.length; i++) s += Math.hypot(l.x[i] - l.x[i - 1], l.z[i] - l.z[i - 1]);
  return s;
}

// A line that stopped beside another road is joined to it, so streets meet instead of
// ending a few metres short.
function joinEnd(l: Traced, atEnd: boolean, pts: PointBins, lineId: number, reach: number): void {
  const n = l.x.length;
  if (n < 3) return;
  const i0 = atEnd ? n - 1 : 0;
  const i1 = atEnd ? n - 3 : 2;
  const x = l.x[i0];
  const z = l.z[i0];
  let dx = x - l.x[i1];
  let dz = z - l.z[i1];
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;
  let best = -1;
  let bestD = Infinity;
  pts.near(x, z, reach, (j, d2) => {
    if (pts.line[j] === lineId) return;
    const ex = pts.xs[j] - x;
    const ez = pts.zs[j] - z;
    const d = Math.sqrt(d2);
    if (d > 1 && (ex * dx + ez * dz) / d < 0.5) return;
    if (d < bestD) { bestD = d; best = j; }
  });
  if (best < 0) return;
  if (atEnd) { l.x.push(pts.xs[best]); l.z.push(pts.zs[best]); }
  else { l.x.unshift(pts.xs[best]); l.z.unshift(pts.zs[best]); }
}

/** Douglas-Peucker, keeping the ends. */
function simplify(xs: number[], zs: number[], tol: number): number[] {
  const keep = new Uint8Array(xs.length);
  keep[0] = keep[xs.length - 1] = 1;
  const stack: [number, number][] = [[0, xs.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = xs[a], az = zs[a];
    const ux = xs[b] - ax, uz = zs[b] - az;
    const len = Math.hypot(ux, uz) || 1;
    let worst = -1, wd = tol;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((xs[i] - ax) * uz - (zs[i] - az) * ux) / len;
      if (d > wd) { wd = d; worst = i; }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  const out: number[] = [];
  keep.forEach((k, i) => k && out.push(i));
  return out;
}

// ---------------------------------------------------------------- the plan

export interface Segment {
  ax: number; az: number; bx: number; bz: number;
  dx: number; dz: number; len: number;
  hw: number; arc: number; road: number;
}
export interface Building {
  x: number; z: number; c: number; s: number; hx: number; hz: number; h: number; kind: number;
}
export interface Lamp { x: number; z: number; dx: number; dz: number }

export interface CityPlan {
  roads: Line[];
  segs: Segment[];
  blds: Building[];
  lamps: Lamp[];
  spawn: { pos: [number, number, number]; yaw: number };
}

/** Distance from (x, z) to a segment, and the along/lateral coordinates. */
function segDist(s: Segment, x: number, z: number): number {
  const px = x - s.ax, pz = z - s.az;
  const u = px * s.dx + pz * s.dz;
  const v = -px * s.dz + pz * s.dx;
  const uc = Math.min(Math.max(u, 0), s.len);
  return Math.hypot(u - uc, v);
}

class SegBins {
  private bins = new Map<number, number[]>();
  private segs: Segment[];
  private size: number;
  constructor(segs: Segment[], size: number, pad: number) {
    this.segs = segs;
    this.size = size;
    segs.forEach((s, i) => {
      const x0 = Math.floor((Math.min(s.ax, s.bx) - pad) / size), x1 = Math.floor((Math.max(s.ax, s.bx) + pad) / size);
      const z0 = Math.floor((Math.min(s.az, s.bz) - pad) / size), z1 = Math.floor((Math.max(s.az, s.bz) + pad) / size);
      for (let ix = x0; ix <= x1; ix++)
        for (let iz = z0; iz <= z1; iz++) {
          const k = (ix + 4096) * 8192 + iz + 4096;
          let b = this.bins.get(k);
          if (!b) this.bins.set(k, (b = []));
          b.push(i);
        }
    });
  }
  at(x: number, z: number): number[] {
    return this.bins.get((Math.floor(x / this.size) + 4096) * 8192 + Math.floor(z / this.size) + 4096) ?? [];
  }
  /** Clearance from the road edges: negative on a carriageway. */
  edge(x: number, z: number): number {
    let e = 1e9;
    for (const i of this.at(x, z)) {
      const s = this.segs[i];
      e = Math.min(e, segDist(s, x, z) - s.hw);
    }
    return e;
  }
}

export function generateCity(seed = 7): CityPlan {
  const rand = rng(seed);
  const pts = new PointBins(40);
  const roads: Traced[] = [];

  const addLine = (l: Traced, minLen: number) => {
    if (l.x.length < 2 || lineLength(l) < minLen) return false;
    const id = roads.length;
    roads.push(l);
    for (let i = 0; i < l.x.length; i++) pts.add(l.x[i], l.z[i], l.family, id, i);
    return true;
  };

  // The ring road round the central plaza: the major direction there runs in circles.
  {
    const tier = { ...TIERS[0], step: 3 };
    const fam = Math.abs(dirAt(PLAZA_R - 6, 0, 0)[1]) > 0.7 ? 0 : 1;
    addLine(traceLine(PLAZA_R - 6, 0, fam, tier, pts, 0, true), 50);
  }

  for (const tier of TIERS) {
    const first = roads.length;
    // Seeds: the waterfront promenade and the centre first, then random points from
    // the middle outwards, each kept only if no street of its direction is near.
    const seeds: [number, number, number][] = [];
    if (tier.main) {
      for (const f of [0, 1]) {
        const d = dirAt(-200, -372, f);
        if (Math.abs(d[0]) > 0.8) seeds.push([-200, -372, f]);
      }
      seeds.push([0, 140, 1], [140, 0, 0], [0, 140, 0], [140, 0, 1]);
    }
    const cand: [number, number, number][] = [];
    for (let i = 0; i < (tier.main ? 2500 : 9000); i++) {
      const x = GRID_X0 + rand() * GRID_NX * CELL;
      const z = GRID_Z0 + rand() * GRID_NZ * CELL;
      if (cityField(x, z) < tier.edge + 10 || inPlaza(x, z)) continue;
      cand.push([x, z, i & 1]);
    }
    cand.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
    seeds.push(...cand);
    for (const [x, z, fam] of seeds) {
      let free = true;
      pts.near(x, z, tier.dsep, (j) => {
        if (pts.fam[j] === fam) { free = false; return true; }
      });
      if (!free) continue;
      addLine(traceLine(x, z, fam, tier, pts, roads.length), tier.main ? 160 : 60);
    }
    // Join lines that stopped beside another street.
    for (let i = first; i < roads.length; i++) {
      const l = roads[i];
      const reach = tier.dtest * 1.6;
      if (l.hitStart) joinEnd(l, false, pts, i, reach);
      if (l.hitEnd) joinEnd(l, true, pts, i, reach);
    }
  }

  // Segments.
  const segs: Segment[] = [];
  roads.forEach((l, road) => {
    const keep = simplify(l.x, l.z, 0.3);
    let arc = 0;
    const hw = l.main ? MAIN_HW : MINOR_HW;
    for (let k = 1; k < keep.length; k++) {
      const ax = l.x[keep[k - 1]], az = l.z[keep[k - 1]];
      const bx = l.x[keep[k]], bz = l.z[keep[k]];
      const total = Math.hypot(bx - ax, bz - az);
      const pieces = Math.max(1, Math.ceil(total / 40));
      for (let p = 0; p < pieces; p++) {
        const x0 = ax + ((bx - ax) * p) / pieces, z0 = az + ((bz - az) * p) / pieces;
        const x1 = ax + ((bx - ax) * (p + 1)) / pieces, z1 = az + ((bz - az) * (p + 1)) / pieces;
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.01) continue;
        segs.push({ ax: x0, az: z0, bx: x1, bz: z1, dx: (x1 - x0) / len, dz: (z1 - z0) / len, len, hw, arc, road });
        arc += len;
      }
    }
  });
  const segBins = new SegBins(segs, 16, MAIN_HW + PAVEMENT + 8);

  // Buildings along every frontage.
  const blds: Building[] = [];
  const bldBins = new Map<number, number[]>();
  const BB = 24;
  const bldKey = (ix: number, iz: number) => (ix + 4096) * 8192 + iz + 4096;
  const cellCount = new Uint8Array(GRID_NX * GRID_NZ);
  const MAX_PER_CELL = 8;

  const corners = (b: Building, grow: number): [number, number][] => {
    const out: [number, number][] = [];
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const lx = sx * (b.hx + grow), lz = sz * (b.hz + grow);
      out.push([b.x + lx * b.c - lz * b.s, b.z + lx * b.s + lz * b.c]);
    }
    return out;
  };
  const overlaps = (a: Building, b: Building, gap: number): boolean => {
    // Separating axis test on the two rectangles, each grown by half the gap.
    const ca = corners(a, gap * 0.5), cb = corners(b, gap * 0.5);
    for (const [ux, uz] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) {
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const [x, z] of ca) { const d = x * ux + z * uz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
      for (const [x, z] of cb) { const d = x * ux + z * uz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
      if (a1 < b0 || b1 < a0) return false;
    }
    return true;
  };
  const cellsOf = (b: Building, grow: number): number[] => {
    const cs = corners(b, grow);
    const xs = cs.map((c) => c[0]), zs = cs.map((c) => c[1]);
    const out: number[] = [];
    const ix0 = Math.floor((Math.min(...xs) - GRID_X0) / CELL), ix1 = Math.floor((Math.max(...xs) - GRID_X0) / CELL);
    const iz0 = Math.floor((Math.min(...zs) - GRID_Z0) / CELL), iz1 = Math.floor((Math.max(...zs) - GRID_Z0) / CELL);
    for (let ix = ix0; ix <= ix1; ix++)
      for (let iz = iz0; iz <= iz1; iz++) {
        if (ix < 0 || iz < 0 || ix >= GRID_NX || iz >= GRID_NZ) return [];
        // Does the rectangle touch this cell? Test the cell square against it.
        const cell = { x: GRID_X0 + (ix + 0.5) * CELL, z: GRID_Z0 + (iz + 0.5) * CELL, c: 1, s: 0, hx: CELL / 2, hz: CELL / 2, h: 0, kind: 0 };
        if (overlaps(b, cell, grow * 2)) out.push(iz * GRID_NX + ix);
      }
    return out;
  };
  const fits = (b: Building, gap: number): boolean => {
    // Every part of it inside town, clear of the pavements.
    const need = PAVEMENT + 0.2;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const lx = (i / 2) * b.hx, lz = (j / 2) * b.hz;
        const x = b.x + lx * b.c - lz * b.s, z = b.z + lx * b.s + lz * b.c;
        if (cityField(x, z) < 34 || inPlaza(x, z) && b.kind !== 9) return false;
        if (segBins.edge(x, z) < need) return false;
      }
    // No road passes through it between the sample points.
    const r = Math.hypot(b.hx, b.hz) + MAIN_HW + PAVEMENT;
    const seen = new Set<number>();
    for (const [x, z] of [[b.x, b.z], ...corners(b, 0)]) {
      for (const i of segBins.at(x, z)) {
        if (seen.has(i)) continue;
        seen.add(i);
        const s = segs[i];
        if (segDist(s, b.x, b.z) > r) continue;
        const steps = Math.ceil(s.len / 2);
        for (let k = 0; k <= steps; k++) {
          const px = s.ax + s.dx * (s.len * k) / steps - b.x, pz = s.az + s.dz * (s.len * k) / steps - b.z;
          const lx = px * b.c + pz * b.s, lz = -px * b.s + pz * b.c;
          const ox = Math.max(Math.abs(lx) - b.hx, 0), oz = Math.max(Math.abs(lz) - b.hz, 0);
          if (Math.hypot(ox, oz) < s.hw + need) return false;
        }
      }
    }
    const bx0 = Math.floor((b.x - 60) / BB), bx1 = Math.floor((b.x + 60) / BB);
    const bz0 = Math.floor((b.z - 60) / BB), bz1 = Math.floor((b.z + 60) / BB);
    for (let ix = bx0; ix <= bx1; ix++)
      for (let iz = bz0; iz <= bz1; iz++)
        for (const j of bldBins.get(bldKey(ix, iz)) ?? []) if (overlaps(b, blds[j], gap)) return false;
    for (const c of cellsOf(b, 0)) if (cellCount[c] >= MAX_PER_CELL) return false;
    return cellsOf(b, 0).length > 0;
  };
  const place = (b: Building) => {
    const i = blds.length;
    blds.push(b);
    const k = bldKey(Math.floor(b.x / BB), Math.floor(b.z / BB));
    let l = bldBins.get(k);
    if (!l) bldBins.set(k, (l = []));
    l.push(i);
    for (const c of cellsOf(b, 0)) cellCount[c]++;
  };

  // The landmark in the middle of the plaza.
  place({ x: 0, z: 0, c: Math.cos(0.3), s: Math.sin(0.3), hx: 21, hz: 21, h: 74 * 3.3 + 1.2, kind: 9 });

  const brand = rng(seed * 31 + 5);
  // Main roads first: their frontages get the big buildings.
  // Walk each road's whole length, so lots run on from one segment to the next.
  const byRoad = new Map<number, number[]>();
  segs.forEach((s, i) => {
    let l = byRoad.get(s.road);
    if (!l) byRoad.set(s.road, (l = []));
    l.push(i);
  });
  const roadOrder = [...byRoad.keys()].sort((a, b) => segs[byRoad.get(b)![0]].hw - segs[byRoad.get(a)![0]].hw || a - b);
  for (const road of roadOrder) {
    const list = byRoad.get(road)!;
    const last = segs[list[list.length - 1]];
    const total = last.arc + last.len;
    for (const side of [-1, 1]) {
      let u = brand() * 6;
      let k = 0;
      while (u < total) {
        while (k < list.length - 1 && segs[list[k]].arc + segs[list[k]].len < u) k++;
        let s = segs[list[k]];
        const mx = s.ax + s.dx * (u - s.arc), mz = s.az + s.dz * (u - s.arc);
        const r = Math.hypot(mx, mz);
        const down = Math.exp(-(r * r) / (2 * 300 * 300));
        const suburb = r > 720 + 150 * wave(mx / 300, mz / 300);
        let w: number, depth: number, set: number, gap: number;
        if (suburb) {
          w = 8 + brand() * 5;
          depth = 7 + brand() * 4;
          set = 3 + brand() * 5;
          gap = 4 + brand() * 5;
        } else {
          w = 14 + brand() * (10 + 24 * down);
          depth = 16 + 26 * down + 10 * brand();
          set = 0.5 + brand() * 1.2;
          gap = brand() < 0.5 ? 0.4 : 0.8 + brand() * 2.5;
        }
        let cu = u + w / 2;
        if (cu > total + 2) break;
        let kk = k;
        while (kk < list.length - 1 && segs[list[kk]].arc + segs[list[kk]].len < cu) kk++;
        s = segs[list[kk]];
        cu -= s.arc;
        // Normal pointing away from the road on this side (left is +).
        const nx = -s.dz * side, nz = s.dx * side;
        if (!suburb) {
          // Reach back to the middle of the block: probe away from the road, at the
          // middle and both ends of the lot, until the next street's pavement.
          let avail = 90;
          for (const e of [-w / 2, 0, w / 2]) {
            const fx = s.ax + s.dx * (cu + e) + nx * (s.hw + PAVEMENT + set);
            const fz = s.az + s.dz * (cu + e) + nz * (s.hw + PAVEMENT + set);
            for (let t = 2; t < avail; t += 1.5) {
              if (segBins.edge(fx + nx * t, fz + nz * t) < PAVEMENT + 0.3) { avail = t - 1.5; break; }
            }
          }
          depth = Math.min(depth, avail > 40 ? avail / 2 - 0.6 : avail - 0.5);
          if (depth < 7) { u += w * 0.5 + gap; continue; }
        }
        const off = s.hw + PAVEMENT + set + depth / 2;
        const bx = s.ax + s.dx * cu + nx * off, bz = s.az + s.dz * cu + nz * off;
        // Local x along the road, z away from it.
        const b: Building = { x: bx, z: bz, c: s.dx, s: s.dz, hx: w / 2, hz: depth / 2, h: 0, kind: 0 };
        const rr = [brand(), brand(), brand(), brand()];
        let floors = Math.floor(2 + 5 * rr[0] + down * (7 + 52 * rr[1] * rr[1]));
        if (rr[2] > 0.9) floors += 4 + 14 * down;
        b.h = floors * 3.3 + 1.2;
        const pick = rr[3];
        if (suburb) {
          b.kind = 4;
          b.h = 5.6 + 2.6 * Math.floor(rr[0] * 2);
          // The ridge runs along the road.
        } else if (b.h > 44) {
          b.kind = pick < 0.45 ? 1 : pick < 0.57 ? 2 : 3;
          if (b.kind === 2) { const m = Math.min(b.hx, b.hz); b.hx = b.hz = m; }
        } else {
          b.kind = 0;
        }
        let ok = fits(b, gap);
        if (!ok && !suburb) {
          // A shallower building may still fit.
          b.hz *= 0.6;
          b.hx *= 0.75;
          const off2 = s.hw + PAVEMENT + set + b.hz;
          b.x = s.ax + s.dx * cu + nx * off2;
          b.z = s.az + s.dz * cu + nz * off2;
          if (b.kind === 2) b.hx = b.hz;
          ok = fits(b, gap);
        }
        if (ok) place(b);
        u += (ok ? 2 * b.hx : w * 0.4) + gap;
      }
    }
  }

  // Infill: in the denser part of town, more buildings wherever there is room
  // between the frontages, turned to the local street direction.
  for (let i = 0; i < 26000; i++) {
    const x = GRID_X0 + brand() * GRID_NX * CELL, z = GRID_Z0 + brand() * GRID_NZ * CELL;
    const r = Math.hypot(x, z);
    if (r > 760 + 150 * wave(x / 300, z / 300) || cityField(x, z) < 50) continue;
    const down = Math.exp(-(r * r) / (2 * 300 * 300));
    const [dx, dz] = dirAt(x, z, 0);
    const rr = [brand(), brand(), brand(), brand()];
    const b: Building = {
      x, z, c: dx, s: dz,
      hx: 6 + rr[0] * (6 + 8 * down), hz: 6 + rr[1] * (6 + 8 * down), h: 0, kind: 0,
    };
    let floors = Math.floor(2 + 4 * rr[2] + down * (6 + 44 * rr[3] * rr[3]));
    b.h = floors * 3.3 + 1.2;
    if (b.h > 44) {
      const pick = fract(rr[0] * 7.31 + rr[1] * 3.17);
      b.kind = pick < 0.45 ? 1 : pick < 0.57 ? 2 : 3;
      if (b.kind === 2) { const m = Math.min(b.hx, b.hz); b.hx = b.hz = m; }
    }
    if (fits(b, 2 + 3 * brand())) place(b);
  }

  // Lamps along the pavements.
  const lamps: Lamp[] = [];
  const lampBins = new PointBins(16);
  for (const s of segs) {
    const spacing = s.hw > 6 ? 27 : 34;
    for (const side of [-1, 1]) {
      // Positions by arc length, so lamps run on evenly from one segment to the next.
      let u = (spacing - (s.arc % spacing)) % spacing + (side > 0 ? spacing / 2 : 0);
      for (; u < s.len; u += spacing) {
        const nx = -s.dz * side, nz = s.dx * side;
        const x = s.ax + s.dx * u + nx * (s.hw + 0.6), z = s.az + s.dz * u + nz * (s.hw + 0.6);
        if (cityField(x, z) < 20 || segBins.edge(x, z) < 0.45) continue;
        // Not in front of another road's mouth: the arm must hang over this road only.
        const hx = x - nx * 1.75, hz = z - nz * 1.75;
        let tooClose = false;
        lampBins.near(x, z, 12, () => { tooClose = true; return true; });
        if (tooClose) continue;
        let inside = false;
        for (const b of blds) {
          if (Math.abs(b.x - x) > 60 || Math.abs(b.z - z) > 60) continue;
          const px = x - b.x, pz = z - b.z;
          const lx = px * b.c + pz * b.s, lz = -px * b.s + pz * b.c;
          if (Math.abs(lx) < b.hx + 0.5 && Math.abs(lz) < b.hz + 0.5) { inside = true; break; }
        }
        if (inside) continue;
        void hx; void hz;
        lampBins.add(x, z, 0, lamps.length, 0);
        lamps.push({ x, z, dx: -nx, dz: -nz });
      }
    }
  }

  // Start on the seaward pavement of the waterfront road, looking across it at the
  // old town's towers with the mountains behind.
  let spawn: CityPlan['spawn'] = { pos: [-409, 6.86, -392], yaw: 35 };
  {
    let best = Infinity;
    for (const s of segs) {
      if (s.hw < 6 || s.len < 20) continue;
      const mx = s.ax + s.dx * s.len * 0.5, mz = s.az + s.dz * s.len * 0.5;
      const d = Math.hypot(mx + 330, mz + 375);
      if (d >= best) continue;
      best = d;
      // The side towards the sea.
      let nx = -s.dz, nz = s.dx;
      if (cityField(mx + nx * 10, mz + nz * 10) > cityField(mx - nx * 10, mz - nz * 10)) { nx = -nx; nz = -nz; }
      // Along the segment, the spot furthest from any lamp post: none in the way.
      let bx = 0, bz = 0, room = -1;
      for (let u = 2; u < s.len - 2; u += 1) {
        const x = s.ax + s.dx * u + nx * (s.hw + 2.2), z = s.az + s.dz * u + nz * (s.hw + 2.2);
        let m = Infinity;
        for (const l of lamps) m = Math.min(m, Math.hypot(l.x - x, l.z - z));
        if (m > room) { room = m; bx = x; bz = z; }
      }
      spawn = { pos: [bx, 6.86, bz], yaw: (Math.atan2(-bx + 40, 120 - bz) * 180) / Math.PI };
    }
  }

  return { roads, segs, blds, lamps, spawn };
}

// ---------------------------------------------------------------- tables for the shader

export interface CityTables {
  /** GRID_NX x (2 GRID_NZ) RGBA: rows 0..NZ-1 (segStart, segCount, bldStart, bldCount), then (lampStart, lampCount, tallest top within CELL_NEAR, tallest top on the cell's list). */
  cells: Float32Array;
  list: Float32Array; // TEX_W wide, R
  listRows: number;
  segs: Float32Array; // 2 texels per segment: (ax, az, bx, bz), (len, hw, arc, road)
  segRows: number;
  blds: Float32Array; // 2 texels per building: (x, z, cos, sin), (hx, hz, h, kind)
  bldRows: number;
  lamps: Float32Array; // 1 texel per lamp: (x, z, dx, dz)
  lampRows: number;
  /** MASK_NX x MASK_NZ RGBA8: tree density, grass, distance to tree ground (m), 0. */
  mask: Uint8Array;
  /** FIELD_NX x FIELD_NZ RGBA half floats, see nearField. */
  field: Uint16Array;
  /** IDS_NX x IDS_NZ RGBA uint32, see roadIds. */
  ids: Uint32Array;
  stats: { segs: number; blds: number; lamps: number; maxSegs: number; maxBlds: number; maxLamps: number };
}

const SEG_REACH = PAVEMENT + 1.5; // a cell lists every segment whose pavement reaches it
const LAMP_REACH = 20; // and every lamp whose light reaches it
// and every building within this of it, so that the "nothing else is near" bound never
// drops to zero beside a wall, where normals and the player's body are worked out
const BLD_REACH = 4;

function pack(rows: number[][], perItem: number, items: number): { data: Float32Array; rows: number } {
  const texels = Math.max(1, items * perItem);
  const h = Math.ceil(texels / TEX_W);
  const data = new Float32Array(TEX_W * h * 4);
  rows.forEach((r, i) => data.set(r, i * 4));
  return { data, rows: h };
}

export function cityTables(plan: CityPlan): CityTables {
  const { segs, blds, lamps } = plan;
  const ncell = GRID_NX * GRID_NZ;
  const segLists: number[][] = Array.from({ length: ncell }, () => []);
  const bldLists: number[][] = Array.from({ length: ncell }, () => []);
  const lampLists: number[][] = Array.from({ length: ncell }, () => []);
  const forCells = (x0: number, z0: number, x1: number, z1: number, f: (c: number, cx: number, cz: number) => void) => {
    const ix0 = Math.max(0, Math.floor((x0 - GRID_X0) / CELL)), ix1 = Math.min(GRID_NX - 1, Math.floor((x1 - GRID_X0) / CELL));
    const iz0 = Math.max(0, Math.floor((z0 - GRID_Z0) / CELL)), iz1 = Math.min(GRID_NZ - 1, Math.floor((z1 - GRID_Z0) / CELL));
    for (let iz = iz0; iz <= iz1; iz++)
      for (let ix = ix0; ix <= ix1; ix++) f(iz * GRID_NX + ix, GRID_X0 + (ix + 0.5) * CELL, GRID_Z0 + (iz + 0.5) * CELL);
  };
  const half = CELL / 2;
  segs.forEach((s, i) => {
    const r = s.hw + SEG_REACH;
    forCells(Math.min(s.ax, s.bx) - r, Math.min(s.az, s.bz) - r, Math.max(s.ax, s.bx) + r, Math.max(s.az, s.bz) + r, (c, cx, cz) => {
      // Distance from the segment to the cell square: sample the segment finely.
      const steps = Math.ceil(s.len / 2);
      for (let k = 0; k <= steps; k++) {
        const x = s.ax + (s.dx * s.len * k) / steps, z = s.az + (s.dz * s.len * k) / steps;
        const ox = Math.max(Math.abs(x - cx) - half, 0), oz = Math.max(Math.abs(z - cz) - half, 0);
        if (Math.hypot(ox, oz) < r + 1.0) { segLists[c].push(i); return; }
      }
    });
  });
  blds.forEach((b, i) => {
    const r = Math.hypot(b.hx, b.hz) + 1 + BLD_REACH;
    forCells(b.x - r, b.z - r, b.x + r, b.z + r, (c, cx, cz) => {
      // Rectangle against cell square, separating axes.
      const cs: [number, number][] = [];
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const lx = sx * b.hx, lz = sz * b.hz;
        cs.push([b.x + lx * b.c - lz * b.s, b.z + lx * b.s + lz * b.c]);
      }
      const g = half + BLD_REACH;
      const sq: [number, number][] = [[cx - g, cz - g], [cx + g, cz - g], [cx + g, cz + g], [cx - g, cz + g]];
      for (const [ux, uz] of [[1, 0], [0, 1], [b.c, b.s], [-b.s, b.c]]) {
        let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
        for (const [x, z] of cs) { const d = x * ux + z * uz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
        for (const [x, z] of sq) { const d = x * ux + z * uz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
        if (a1 < b0 - 0.05 || b1 < a0 - 0.05) return;
      }
      bldLists[c].push(i);
    });
  });
  lamps.forEach((l, i) => {
    forCells(l.x - LAMP_REACH, l.z - LAMP_REACH, l.x + LAMP_REACH, l.z + LAMP_REACH, (c, cx, cz) => {
      const ox = Math.max(Math.abs(l.x - cx) - half, 0), oz = Math.max(Math.abs(l.z - cz) - half, 0);
      if (Math.hypot(ox, oz) < LAMP_REACH) lampLists[c].push(i);
    });
  });

  // The tallest top near each cell, for rays passing high over town.
  const tallNear = new Float32Array(ncell);
  blds.forEach((b) => {
    const top = bldTop(b);
    const r = Math.hypot(b.hx, b.hz) + CELL_NEAR;
    forCells(b.x - r, b.z - r, b.x + r, b.z + r, (c, cx, cz) => {
      const ox = Math.max(Math.abs(b.x - cx) - half, 0), oz = Math.max(Math.abs(b.z - cz) - half, 0);
      if (Math.hypot(ox, oz) < r && top > tallNear[c]) tallNear[c] = top;
    });
  });
  const cells = new Float32Array(GRID_NX * GRID_NZ * 2 * 4);
  const list: number[] = [];
  let maxSegs = 0, maxBlds = 0, maxLamps = 0;
  for (let c = 0; c < ncell; c++) {
    cells[c * 4] = list.length;
    cells[c * 4 + 1] = segLists[c].length;
    // A segment's entry also says whether it is a main road: 2 i + 1.
    list.push(...segLists[c].map((i) => 2 * i + (segs[i].hw > 6 ? 1 : 0)));
    cells[c * 4 + 2] = list.length;
    cells[c * 4 + 3] = bldLists[c].length;
    list.push(...bldLists[c]);
    const c2 = (ncell + c) * 4;
    cells[c2] = list.length;
    cells[c2 + 1] = lampLists[c].length;
    cells[c2 + 2] = tallNear[c];
    cells[c2 + 3] = bldLists[c].reduce((m, i) => Math.max(m, bldTop(blds[i])), 0);
    list.push(...lampLists[c]);
    maxSegs = Math.max(maxSegs, segLists[c].length);
    maxBlds = Math.max(maxBlds, bldLists[c].length);
    maxLamps = Math.max(maxLamps, lampLists[c].length);
  }
  const listRows = Math.max(1, Math.ceil(list.length / TEX_W));
  const listData = new Float32Array(TEX_W * listRows);
  listData.set(list);

  const segT = pack(segs.flatMap((s) => [[s.ax, s.az, s.bx, s.bz], [s.len, s.hw, s.arc, s.road]]), 2, segs.length);
  const bldT = pack(blds.flatMap((b) => [[b.x, b.z, b.c, b.s], [b.hx, b.hz, b.h, b.kind === 9 ? 1 : b.kind]]), 2, blds.length);
  const lampT = pack(lamps.map((l) => [l.x, l.z, l.dx, l.dz]), 1, lamps.length);

  return {
    cells, list: listData, listRows,
    segs: segT.data, segRows: segT.rows,
    blds: bldT.data, bldRows: bldT.rows,
    lamps: lampT.data, lampRows: lampT.rows,
    mask: groundMask(plan, segLists, bldLists),
    field: toHalf(nearField(plan)),
    ids: roadIds(plan),
    stats: { segs: segs.length, blds: blds.length, lamps: lamps.length, maxSegs, maxBlds, maxLamps },
  };
}

// What grows on the ground between the buildings: courtyards and parks get grass and
// trees, the middle of town is paved. B holds the distance to the nearest ground where
// a tree may stand, so the shader can skip empty stretches.
function groundMask(plan: CityPlan, segLists: number[][], bldLists: number[][]): Uint8Array {
  const { segs, blds } = plan;
  const n = MASK_NX * MASK_NZ;
  const tree = new Float32Array(n);
  const grass = new Float32Array(n);
  for (let j = 0; j < MASK_NZ; j++)
    for (let i = 0; i < MASK_NX; i++) {
      const x = GRID_X0 + (i + 0.5) * MASK_RES, z = GRID_Z0 + (j + 0.5) * MASK_RES;
      const cf = cityField(x, z);
      if (cf < 0) continue;
      const c = Math.floor(j / (CELL / MASK_RES)) * GRID_NX + Math.floor(i / (CELL / MASK_RES));
      let edge = 1e9;
      for (const si of segLists[c]) edge = Math.min(edge, segDist(segs[si], x, z) - segs[si].hw);
      let bd = 1e9;
      const ci = c % GRID_NX, cj = Math.floor(c / GRID_NX);
      const near = new Set<number>();
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (ci + di < 0 || cj + dj < 0 || ci + di >= GRID_NX || cj + dj >= GRID_NZ) continue;
          for (const bi of bldLists[(cj + dj) * GRID_NX + ci + di]) near.add(bi);
        }
      for (const bi of near) {
        const b = blds[bi];
        const px = x - b.x, pz = z - b.z;
        const lx = px * b.c + pz * b.s, lz = -px * b.s + pz * b.c;
        const ox = Math.abs(lx) - b.hx, oz = Math.abs(lz) - b.hz;
        bd = Math.min(bd, Math.hypot(Math.max(ox, 0), Math.max(oz, 0)) + Math.min(Math.max(ox, oz), 0));
      }
      const r = Math.hypot(x, z);
      const paved = r < 330 + 80 * wave(x / 150, z / 150) && cf > 60;
      grass[j * MASK_NX + i] = paved ? 0 : 1;
      const lot = edge > PAVEMENT + 2.5 && bd > 4.5 && !inPlaza(x, z);
      if (lot) tree[j * MASK_NX + i] = paved ? 0.1 : cf < 70 ? 0.45 : 0.6;
    }
  // Distance to tree ground, two-pass chamfer, metres.
  const dist = new Float32Array(n).fill(1e4);
  for (let k = 0; k < n; k++) if (tree[k] > 0) dist[k] = 0;
  const a = MASK_RES, b = MASK_RES * Math.SQRT2;
  for (let j = 0; j < MASK_NZ; j++)
    for (let i = 0; i < MASK_NX; i++) {
      const k = j * MASK_NX + i;
      let d = dist[k];
      if (i > 0) d = Math.min(d, dist[k - 1] + a);
      if (j > 0) {
        d = Math.min(d, dist[k - MASK_NX] + a);
        if (i > 0) d = Math.min(d, dist[k - MASK_NX - 1] + b);
        if (i < MASK_NX - 1) d = Math.min(d, dist[k - MASK_NX + 1] + b);
      }
      dist[k] = d;
    }
  for (let j = MASK_NZ - 1; j >= 0; j--)
    for (let i = MASK_NX - 1; i >= 0; i--) {
      const k = j * MASK_NX + i;
      let d = dist[k];
      if (i < MASK_NX - 1) d = Math.min(d, dist[k + 1] + a);
      if (j < MASK_NZ - 1) {
        d = Math.min(d, dist[k + MASK_NX] + a);
        if (i < MASK_NX - 1) d = Math.min(d, dist[k + MASK_NX + 1] + b);
        if (i > 0) d = Math.min(d, dist[k + MASK_NX - 1] + b);
      }
      dist[k] = d;
    }
  const out = new Uint8Array(n * 4);
  for (let k = 0; k < n; k++) {
    out[k * 4] = Math.round(tree[k] * 255);
    out[k * 4 + 1] = Math.round(grass[k] * 255);
    // Filtered between texels, so take off a texel's worth to stay on the safe side.
    out[k * 4 + 2] = Math.min(255, Math.max(0, Math.floor(dist[k] - MASK_RES * 1.5)));
    out[k * 4 + 3] = 255;
  }
  return out;
}

// ---------------------------------------------------------------- near field

/** Highest point of a building above the street (masts, crowns, roofs included). */
export function bldTop(b: Building): number {
  const pitched = b.kind === 4 ? b.h + 0.75 * (b.hz + 0.5) + 0.5 : 0;
  return Math.max(b.h * 1.14 + 4, pitched);
}

/** Distance on the ground from (x, z) to a building's footprint (negative inside). */
export function bldFootDist(b: Building, x: number, z: number): number {
  const wx = x - b.x, wz = z - b.z;
  const lx = Math.abs(wx * b.c + wz * b.s) - b.hx, lz = Math.abs(-wx * b.s + wz * b.c) - b.hz;
  return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0);
}

/**
 * For every 2 m square of town, sampled at its centre, RGBA:
 *   R  signed distance to the nearest carriageway edge (negative on the carriageway)
 *   G  distance to the nearest building footprint
 *   B  the tallest building top within FIELD_CAP.near + a texel diagonal
 *   A  distance to the nearest lamp post
 * Distances are capped (FIELD_CAP). Every distance is 1-Lipschitz, so a filtered
 * sample is within FIELD_ERR of the truth; the B radius is wide enough that a
 * filtered sample still covers every building within FIELD_CAP.near of the point.
 * The shader asks this one texel instead of walking the cell lists on every step of
 * a ray, and only walks the lists when something is actually close.
 */
export function nearField(plan: CityPlan): Float32Array {
  const n = FIELD_NX * FIELD_NZ;
  const out = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    out[k * 4] = FIELD_CAP.road;
    out[k * 4 + 1] = FIELD_CAP.bld;
    out[k * 4 + 2] = 0;
    out[k * 4 + 3] = FIELD_CAP.lamp;
  }
  // The texels whose centres lie in a box, as index ranges.
  const range = (lo: number, hi: number, o: number, nmax: number): [number, number] => [
    Math.max(0, Math.floor((lo - o) / FIELD_RES - 0.5)),
    Math.min(nmax - 1, Math.ceil((hi - o) / FIELD_RES - 0.5)),
  ];
  const cx = (i: number) => GRID_X0 + (i + 0.5) * FIELD_RES;
  const cz = (j: number) => GRID_Z0 + (j + 0.5) * FIELD_RES;
  for (const s of plan.segs) {
    const r = s.hw + FIELD_CAP.road;
    const [i0, i1] = range(Math.min(s.ax, s.bx) - r, Math.max(s.ax, s.bx) + r, GRID_X0, FIELD_NX);
    const [j0, j1] = range(Math.min(s.az, s.bz) - r, Math.max(s.az, s.bz) + r, GRID_Z0, FIELD_NZ);
    for (let j = j0; j <= j1; j++) {
      const pz = cz(j) - s.az;
      for (let i = i0; i <= i1; i++) {
        const px = cx(i) - s.ax;
        const u = px * s.dx + pz * s.dz, v = -px * s.dz + pz * s.dx;
        const du = u < 0 ? u : u > s.len ? u - s.len : 0;
        const e = Math.sqrt(du * du + v * v) - s.hw;
        const k = (j * FIELD_NX + i) * 4;
        if (e < out[k]) out[k] = e;
      }
    }
  }
  const nearR = FIELD_CAP.near + 2 * FIELD_ERR;
  for (const b of plan.blds) {
    const r = Math.hypot(b.hx, b.hz) + Math.max(FIELD_CAP.bld, nearR);
    const top = bldTop(b);
    const [i0, i1] = range(b.x - r, b.x + r, GRID_X0, FIELD_NX);
    const [j0, j1] = range(b.z - r, b.z + r, GRID_Z0, FIELD_NZ);
    for (let j = j0; j <= j1; j++) {
      const wz = cz(j) - b.z;
      for (let i = i0; i <= i1; i++) {
        const wx = cx(i) - b.x;
        const lx = Math.abs(wx * b.c + wz * b.s) - b.hx, lz = Math.abs(-wx * b.s + wz * b.c) - b.hz;
        const ox = lx > 0 ? lx : 0, oz = lz > 0 ? lz : 0;
        const d = Math.sqrt(ox * ox + oz * oz) + Math.min(Math.max(lx, lz), 0);
        const k = (j * FIELD_NX + i) * 4;
        if (d < out[k + 1]) out[k + 1] = d;
        if (d < nearR && top > out[k + 2]) out[k + 2] = top;
      }
    }
  }
  for (const l of plan.lamps) {
    const r = FIELD_CAP.lamp;
    const [i0, i1] = range(l.x - r, l.x + r, GRID_X0, FIELD_NX);
    const [j0, j1] = range(l.z - r, l.z + r, GRID_Z0, FIELD_NZ);
    for (let j = j0; j <= j1; j++) {
      const dz = cz(j) - l.z;
      for (let i = i0; i <= i1; i++) {
        const dx = cx(i) - l.x;
        const d = Math.sqrt(dx * dx + dz * dz);
        const k = (j * FIELD_NX + i) * 4 + 3;
        if (d < out[k]) out[k] = d;
      }
    }
  }
  return out;
}

/**
 * For every 4 m square, the road segments whose traffic or people may come near any
 * point of it, so the shader reads them straight from one texel instead of walking
 * the cell's list. Two sets of up to four (stored as index + 1, 12 bits each):
 *   cars:   segments whose cars a point here may be near (carriageway within 1.6 m,
 *           and beside the segment's length, where it draws its cars)
 *   people: segments whose pavements a point here may be near
 * plus, for each set, how far every other segment's cars or people stay (0.1 m units,
 * 8 bits, rounded down). A set that would hold more than four is flagged, and the
 * shader falls back to the list.
 *   R = car0 | car1 << 12 | carClear << 24      G = car2 | car3 << 12 | carFull << 24
 *   B = walk0 | walk1 << 12 | walkClear << 24   A = walk2 | walk3 << 12 | walkFull << 24
 */
export function roadIds(plan: CityPlan): Uint32Array {
  const n = IDS_NX * IDS_NZ;
  const H = (IDS_RES * Math.SQRT2) / 2;
  const car: number[][] = Array.from({ length: n }, () => []);
  const walk: number[][] = Array.from({ length: n }, () => []);
  const carClear = new Float32Array(n).fill(25.5);
  const walkClear = new Float32Array(n).fill(25.5);
  plan.segs.forEach((s, id) => {
    const r = s.hw + 30;
    const i0 = Math.max(0, Math.floor((Math.min(s.ax, s.bx) - r - GRID_X0) / IDS_RES));
    const i1 = Math.min(IDS_NX - 1, Math.ceil((Math.max(s.ax, s.bx) + r - GRID_X0) / IDS_RES));
    const j0 = Math.max(0, Math.floor((Math.min(s.az, s.bz) - r - GRID_Z0) / IDS_RES));
    const j1 = Math.min(IDS_NZ - 1, Math.ceil((Math.max(s.az, s.bz) + r - GRID_Z0) / IDS_RES));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * IDS_NX + i;
        const px = GRID_X0 + (i + 0.5) * IDS_RES - s.ax, pz = GRID_Z0 + (j + 0.5) * IDS_RES - s.az;
        const u = px * s.dx + pz * s.dz, v = -px * s.dz + pz * s.dx;
        const du = u < 0 ? u : u > s.len ? u - s.len : 0;
        const e = Math.sqrt(du * du + v * v) - s.hw;
        // Lower and upper bounds of e over the square.
        const lo = e - H, hi = e + H;
        // Cars: a car keeps 1.35 m inside the carriageway edge, 2.4 m past the ends.
        if (u > -2.4 - H && u < s.len + 2.4 + H) {
          if (lo < 1.6) car[k].push(id);
          else carClear[k] = Math.min(carClear[k], lo + 1.35);
        }
        // People walk 1.15 m and 2.85 m out from the kerb, 0.4 m wide, 0.6 m past the ends.
        if (u > -0.6 - H && u < s.len + 0.6 + H) {
          if (hi < -0.4) walkClear[k] = Math.min(walkClear[k], -hi + 0.75);
          else if (lo > 3.65) walkClear[k] = Math.min(walkClear[k], lo - 3.25);
          else walk[k].push(id);
        }
      }
  });
  if (plan.segs.length >= 4095) throw new Error('too many segments for 12-bit ids');
  const out = new Uint32Array(n * 4);
  const q = (v: number) => Math.max(0, Math.min(255, Math.floor(v * 10)));
  for (let k = 0; k < n; k++) {
    const c = car[k], w = walk[k];
    const id = (a: number[], i: number) => (i < a.length ? a[i] + 1 : 0);
    out[k * 4] = (id(c, 0) | (id(c, 1) << 12) | (q(carClear[k]) << 24)) >>> 0;
    out[k * 4 + 1] = (id(c, 2) | (id(c, 3) << 12) | ((c.length > 4 ? 1 : 0) << 24)) >>> 0;
    out[k * 4 + 2] = (id(w, 0) | (id(w, 1) << 12) | (q(walkClear[k]) << 24)) >>> 0;
    out[k * 4 + 3] = (id(w, 2) | (id(w, 3) << 12) | ((w.length > 4 ? 1 : 0) << 24)) >>> 0;
  }
  return out;
}

/** Float32 to IEEE half floats (round to nearest; the values here are small). */
export function toHalf(src: Float32Array): Uint16Array {
  const f = new Float32Array(1);
  const u = new Uint32Array(f.buffer);
  const out = new Uint16Array(src.length);
  for (let i = 0; i < src.length; i++) {
    f[0] = src[i];
    const x = u[0];
    const sign = (x >>> 16) & 0x8000;
    let e = ((x >>> 23) & 0xff) - 127 + 15;
    let m = x & 0x7fffff;
    if (e <= 0) { out[i] = sign; continue; }
    if (e >= 31) { out[i] = sign | 0x7bff; continue; }
    m += 0x1000; // round
    if (m & 0x800000) { m = 0; e++; }
    out[i] = sign | (e << 10) | (m >>> 13);
  }
  return out;
}
