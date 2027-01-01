/**
 * Chapter 9: the internal ballistics of a solid rocket motor. Pure functions, SI units.
 *
 * Model (docs/research/part-3-other-engines.md, chapter 9, sections 3 and 4):
 *
 *   burn rate            r  = a · Pc^n                       (Saint-Robert/Vieille law)
 *   gas made             ṁ_gen = ρ_p · A_b · r
 *   gas leaving          ṁ_out = Pc · A_t / c*                (choked throat)
 *   steady chamber       Pc = (a · ρ_p · c* · A_b / A_t)^(1/(1−n))
 *   thrust               F  = C_F · Pc · A_t,   C_F = C_F,vac − ε · p_a / Pc
 *
 * The burning surface of a port of any shape is found with a distance field: after the
 * surface has receded a distance w (the "web burned"), the port is every cell within w
 * of the original port (Huygens' principle). The field is computed once per shape; the
 * perimeter as a function of w is then a table, and burning the motor is a march in w.
 */

const INCH = 0.0254;
const PSI = 6894.757;

/**
 * The Shuttle booster propellant (TP-H1148, PBAN binder, ammonium perchlorate, aluminium)
 * and nozzle, as the dossier sets them up. See `facts.ts` for the sources.
 */
export const PROPELLANT = {
  /** Density, kg/m³ (JPL 79-29, Table 3-1: 1.7714 g/cm³). */
  density: 1771.4,
  /** Burn rate at the reference pressure, m/s (0.368 in/s, RSRM reports). */
  rateRef: 0.368 * INCH,
  /** Reference pressure for that burn rate, Pa (625 psia). */
  pressureRef: 625 * PSI,
  /** Pressure exponent (PBAN, 86 % solids, 16 % Al: 0.3401). */
  n: 0.34,
  /** Delivered characteristic velocity, m/s (from vacuum Isp and C_F; derived). */
  cstar: 1540,
  /** Vacuum thrust coefficient (Thiokol thrust/pressure ratio over throat area; derived). */
  cfVac: 1.71,
  /** Nozzle exit-to-throat area ratio, (146/54)², derived. */
  expansion: 7.31,
} as const;

export const P_SEA = 101325;

/**
 * Burn-rate coefficient a, in m/s per Pa^n, for exponent n, chosen so that the burn rate
 * at the reference pressure is the measured one. Changing n then changes how sensitive
 * the propellant is to pressure without changing how fast it burns at 4.3 MPa.
 */
export const rateCoefficient = (n: number = PROPELLANT.n): number => PROPELLANT.rateRef / Math.pow(PROPELLANT.pressureRef, n);

/** Burn rate at chamber pressure Pc, m/s. */
export const burnRate = (pc: number, n: number = PROPELLANT.n): number => rateCoefficient(n) * Math.pow(Math.max(pc, 0), n);

/** Steady chamber pressure for a burning area A_b and throat area A_t, Pa. Needs n < 1. */
export function chamberPressure(burnArea: number, throatArea: number, n: number = PROPELLANT.n): number {
  if (!(burnArea > 0) || !(throatArea > 0)) return 0;
  const k = rateCoefficient(n) * PROPELLANT.density * PROPELLANT.cstar * (burnArea / throatArea);
  return Math.pow(k, 1 / (1 - n));
}

/** Throat area that gives chamber pressure Pc with burning area A_b, m². */
export function throatFor(burnArea: number, pc: number, n: number = PROPELLANT.n): number {
  return (rateCoefficient(n) * PROPELLANT.density * PROPELLANT.cstar * burnArea) / Math.pow(pc, 1 - n);
}

/** Thrust, N, at chamber pressure Pc through throat A_t, with ambient pressure p_a. Never negative. */
export function thrust(pc: number, throatArea: number, ambient = 0): number {
  return Math.max(PROPELLANT.cfVac * pc * throatArea - ambient * PROPELLANT.expansion * throatArea, 0);
}

/** Mass flow through the throat at Pc, kg/s. */
export const massFlow = (pc: number, throatArea: number): number => (pc * throatArea) / PROPELLANT.cstar;

/** Relative change in pressure for a relative change in burning area: 1/(1−n). */
export const pressureSensitivity = (n: number): number => 1 / (1 - n);

/**
 * Burn time of a round bore (bore radius r0 to case radius R, length L, ends inhibited),
 * from integrating dρ/dt = C·ρ^m with m = n/(1−n). Section 3 of the dossier.
 */
export function roundBoreBurnTime(r0: number, R: number, length: number, throatArea: number, n: number = PROPELLANT.n): number {
  const a = rateCoefficient(n);
  const m = n / (1 - n);
  const C = a * Math.pow((a * PROPELLANT.density * PROPELLANT.cstar * 2 * Math.PI * length) / throatArea, m);
  return (Math.pow(R, 1 - m) - Math.pow(r0, 1 - m)) / ((1 - m) * C);
}

// ------------------------------------------------------------------ port shapes

export type PortShape =
  | { kind: 'round'; radius: number }
  /** A star polygon: N points, straight edges from the tip radius to the valley radius. */
  | { kind: 'star'; points: number; valley: number; tip: number }
  /** A round bore with N radial slots of a given width reaching out to `reach`. */
  | { kind: 'slots'; bore: number; slots: number; width: number; reach: number };

/** True if the point (x, y), metres from the motor's axis, is inside the port. */
export function inPort(shape: PortShape, x: number, y: number): boolean {
  const r = Math.hypot(x, y);
  if (shape.kind === 'round') return r <= shape.radius;
  if (shape.kind === 'star') {
    const N = shape.points;
    const sector = (2 * Math.PI) / N;
    let phi = Math.atan2(y, x);
    phi = ((phi % sector) + sector) % sector;
    if (phi > Math.PI / N) phi = sector - phi;
    // Ray at angle phi against the edge from (tip, 0) to the valley at angle π/N.
    const x1 = shape.tip;
    const y1 = 0;
    const x2 = shape.valley * Math.cos(Math.PI / N);
    const y2 = shape.valley * Math.sin(Math.PI / N);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const s = (x1 * dy - y1 * dx) / (Math.cos(phi) * dy - Math.sin(phi) * dx);
    return r <= s;
  }
  if (r <= shape.bore) return true;
  if (r > shape.reach) return false;
  const sector = (2 * Math.PI) / shape.slots;
  let phi = Math.atan2(y, x);
  phi = ((phi % sector) + sector) % sector;
  if (phi > sector / 2) phi -= sector;
  return Math.abs(r * Math.sin(phi)) <= shape.width / 2 && r * Math.cos(phi) > 0;
}

/** Perimeter of a star port before it burns, m. */
export const starPerimeter = (points: number, valley: number, tip: number): number =>
  2 * points * Math.sqrt(valley * valley + tip * tip - 2 * valley * tip * Math.cos(Math.PI / points));

// ------------------------------------------------------------- the distance field

/** Distance from (px, py) to the segment from (x1, y1) to (x2, y2). */
function segmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.min(1, Math.max(0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
}

/**
 * Distance from a point in the propellant to the nearest point of the original port, m;
 * 0 inside the port. By Huygens' principle this is the web that must burn before the
 * surface reaches the point. Exact for each shape (the distance to a union of pieces is
 * the smallest distance to any piece).
 */
export function distanceToPort(shape: PortShape, x: number, y: number): number {
  if (inPort(shape, x, y)) return 0;
  const r = Math.hypot(x, y);
  if (shape.kind === 'round') return r - shape.radius;
  if (shape.kind === 'star') {
    // Fold into the half-sector between a tip (angle 0) and a valley (angle π/N); the
    // nearest point is then on the edge between them.
    const N = shape.points;
    const sector = (2 * Math.PI) / N;
    let phi = Math.atan2(y, x);
    phi = ((phi % sector) + sector) % sector;
    if (phi > Math.PI / N) phi = sector - phi;
    const px = r * Math.cos(phi);
    const py = r * Math.sin(phi);
    return segmentDistance(px, py, shape.tip, 0, shape.valley * Math.cos(Math.PI / N), shape.valley * Math.sin(Math.PI / N));
  }
  // Slots: the bore, or the nearest slot (a rectangle from the axis out to `reach`).
  const sector = (2 * Math.PI) / shape.slots;
  let phi = Math.atan2(y, x);
  phi = ((phi % sector) + sector) % sector;
  if (phi > sector / 2) phi = sector - phi;
  const along = r * Math.cos(phi);
  const across = r * Math.sin(phi);
  const half = shape.width / 2;
  const dAlong = Math.max(0, along - shape.reach, -along);
  const dAcross = Math.max(0, across - half);
  return Math.min(r - shape.bore, Math.hypot(dAlong, dAcross));
}

export interface Grain {
  /** Cells along one side of the square grid. */
  size: number;
  /** Cell size, m. */
  cell: number;
  /** Case radius, m. */
  caseRadius: number;
  /** Distance of each cell from the original port, m: 0 in the port, −1 outside the case. */
  distance: Float32Array;
  /** Cross-section area of propellant, m². */
  propellantArea: number;
  /** Cross-section area of the port before burning, m². */
  portArea: number;
  /** Distance from the port to the nearest point of the case wall: the web, m. */
  web: number;
  /** Largest distance of any propellant from the port: where the last sliver burns out, m. */
  lastWeb: number;
  /** Perimeter table: web burned at the middle of each bin (m) and the burning perimeter there (m). */
  webs: Float64Array;
  perimeter: Float64Array;
}

/**
 * Lay a port shape on a grid inside a round case, compute the distance field once, and
 * tabulate the burning perimeter against web burned. The perimeter is the derivative of
 * the burned area, taken over bins of `binCells` cells (4 is about right: smaller is noisy).
 */
export function makeGrain(shape: PortShape, caseRadius: number, cell: number, binCells = 4): Grain {
  const margin = 2 * cell;
  const size = Math.ceil((2 * (caseRadius + margin)) / cell);
  const origin = -size * cell * 0.5;
  const port = new Uint8Array(size * size);
  const inCase = new Uint8Array(size * size);
  let portCells = 0;
  let caseCells = 0;
  for (let j = 0; j < size; j++) {
    const y = origin + (j + 0.5) * cell;
    for (let i = 0; i < size; i++) {
      const x = origin + (i + 0.5) * cell;
      const k = j * size + i;
      if (Math.hypot(x, y) <= caseRadius) {
        inCase[k] = 1;
        caseCells++;
      }
      if (inPort(shape, x, y) && inCase[k]) {
        port[k] = 1;
        portCells++;
      }
    }
  }
  const distance = new Float32Array(size * size);
  let lastWeb = 0;
  let web = Infinity;
  for (let j = 0; j < size; j++) {
    const y = origin + (j + 0.5) * cell;
    for (let i = 0; i < size; i++) {
      const k = j * size + i;
      if (!inCase[k]) {
        distance[k] = -1;
        continue;
      }
      const x = origin + (i + 0.5) * cell;
      const d = port[k] ? 0 : distanceToPort(shape, x, y);
      distance[k] = d;
      if (d > lastWeb) lastWeb = d;
    }
  }
  // The web: the least distance from the port to the case wall, sampled around the wall.
  for (let i = 0; i < 2048; i++) {
    const angle = (2 * Math.PI * i) / 2048;
    web = Math.min(web, distanceToPort(shape, caseRadius * Math.cos(angle), caseRadius * Math.sin(angle)));
  }
  // Perimeter = d(burned area)/dw: count propellant cells by distance in bins one cell wide.
  const bins = Math.max(1, Math.ceil(lastWeb / cell) + 1);
  const counts = new Float64Array(bins);
  for (let k = 0; k < distance.length; k++) {
    const d = distance[k];
    if (d <= 0) continue;
    counts[Math.min(bins - 1, Math.floor(d / cell))]++;
  }
  // Smoothed with a moving average `binCells` wide, twice (a triangular window): distances
  // on a grid come in clumps (square roots of whole numbers), and the raw counts ripple.
  const smooth = (values: Float64Array): Float64Array => {
    const out = new Float64Array(values.length);
    const half = Math.floor(binCells / 2);
    for (let b = 0; b < values.length; b++) {
      let sum = 0;
      let used = 0;
      for (let j = b - half; j < b - half + binCells; j++) {
        if (j < 0 || j >= values.length) continue;
        sum += values[j];
        used++;
      }
      out[b] = sum / used;
    }
    return out;
  };
  const smoothed = smooth(smooth(counts));
  const webs = new Float64Array(bins);
  const perimeter = new Float64Array(bins);
  for (let b = 0; b < bins; b++) {
    webs[b] = (b + 0.5) * cell;
    perimeter[b] = smoothed[b] * cell;
  }
  return {
    size,
    cell,
    caseRadius,
    distance,
    propellantArea: (caseCells - portCells) * cell * cell,
    portArea: portCells * cell * cell,
    web: Number.isFinite(web) ? web : 0,
    lastWeb,
    webs,
    perimeter,
  };
}

/** Burning perimeter after web w has burned, m, from the table (0 past the last bin). */
export function perimeterAt(grain: Pick<Grain, 'webs' | 'perimeter'>, w: number): number {
  const { webs, perimeter } = grain;
  const n = webs.length;
  if (n === 0) return 0;
  if (w <= webs[0]) return perimeter[0];
  if (w > webs[n - 1]) return 0;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (webs[mid] <= w) lo = mid;
    else hi = mid;
  }
  const t = (w - webs[lo]) / (webs[hi] - webs[lo]);
  return perimeter[lo] + (perimeter[hi] - perimeter[lo]) * t;
}

/** Propellant area burned by the time web w has burned, m² (cross-section). */
export function burnedAreaBy(grain: Grain, w: number): number {
  let count = 0;
  for (let k = 0; k < grain.distance.length; k++) {
    const d = grain.distance[k];
    if (d > 0 && d <= w) count++;
  }
  return count * grain.cell * grain.cell;
}

// ------------------------------------------------------------------ the burn

export interface BurnSample {
  /** Time since ignition, s. */
  t: number;
  /** Web burned, m. */
  w: number;
  /** Burning area, m². */
  area: number;
  /** Chamber pressure, Pa. */
  pc: number;
  /** Thrust in vacuum and at sea level, N. */
  thrustVac: number;
  thrustSea: number;
  /** Mass flow, kg/s. */
  flow: number;
}

export interface Burn {
  samples: BurnSample[];
  /** Burn time, s. */
  time: number;
  /** Total impulse in vacuum and at sea level, N·s. */
  impulseVac: number;
  impulseSea: number;
  /** Propellant burned, kg. */
  propellant: number;
}

export interface MarchOptions {
  /** Burning area for a web burned, m². */
  area: (w: number) => number;
  /** Throat area, m². */
  throat: number;
  /** Stop when the web reaches this, m. */
  webEnd: number;
  /** Time step, s. */
  dt?: number;
  n?: number;
  /** Stop when the burning area falls below this fraction of where it started. */
  stopFraction?: number;
  /** Stop when the chamber pressure falls below this, Pa. */
  stopPressure?: number;
  /** Keep every k-th step in `samples`. */
  keepEvery?: number;
}

/**
 * Burn the motor: march the web forward at the burn rate the chamber pressure gives,
 * with the chamber always in its steady state (it settles in a fraction of a second).
 */
export function march(options: MarchOptions): Burn {
  const dt = options.dt ?? 0.002;
  const n = options.n ?? PROPELLANT.n;
  const stopFraction = options.stopFraction ?? 0.02;
  const stopPressure = options.stopPressure ?? 0;
  const keepEvery = options.keepEvery ?? 1;
  const startArea = options.area(0);
  const samples: BurnSample[] = [];
  let t = 0;
  let w = 0;
  let impulseVac = 0;
  let impulseSea = 0;
  let propellant = 0;
  let step = 0;
  const sample = (area: number, pc: number): BurnSample => ({
    t,
    w,
    area,
    pc,
    thrustVac: thrust(pc, options.throat),
    thrustSea: thrust(pc, options.throat, P_SEA),
    flow: massFlow(pc, options.throat),
  });
  for (;;) {
    const area = options.area(w);
    const pc = chamberPressure(area, options.throat, n);
    if (w >= options.webEnd || area <= stopFraction * startArea || pc < stopPressure || step > 2e6) {
      samples.push(sample(0, 0));
      break;
    }
    const s = sample(area, pc);
    if (step % keepEvery === 0) samples.push(s);
    impulseVac += s.thrustVac * dt;
    impulseSea += s.thrustSea * dt;
    propellant += s.flow * dt;
    w += burnRate(pc, n) * dt;
    t += dt;
    step++;
  }
  return { samples, time: t, impulseVac, impulseSea, propellant };
}

/** Burn a gridded grain of length L (ends inhibited) through a throat. */
export function burnGrain(grain: Grain, length: number, throat: number, options: Partial<MarchOptions> = {}): Burn {
  return march({ area: (w) => perimeterAt(grain, w) * length, throat, webEnd: grain.lastWeb + grain.cell, ...options });
}

/**
 * Throat for a grain sized as a designer might: so that the burning area averaged up to
 * web burnout gives the design chamber pressure.
 */
export function throatForGrain(grain: Grain, length: number, pc: number): number {
  const meanPerimeter = burnedAreaBy(grain, grain.web) / Math.max(grain.web, grain.cell);
  return throatFor(meanPerimeter * length, pc);
}

// ----------------------------------------------------------- the pressure balance

/**
 * Experiment 9.2: a motor running steadily at pressure P0 has its burning area changed by
 * a factor s at t = 0. With the gas stored in the chamber, the pressure obeys
 *
 *   τ0 · dP/dt = s · P0^(1−n) · P^n − P
 *
 * (gas made minus gas leaving, both divided by A_t/c*; τ0 = V/(A_t c* Γ²) is the time
 * the chamber's gas takes to be replaced). For n < 1 the pressure settles at
 * P0 · s^(1/(1−n)) with time constant τ0/(1−n). For n > 1 there is no stable pressure.
 */
export function pressureAfterChange(p0: number, areaFactor: number, n: number, tau0: number, duration: number, steps = 600): [number, number][] {
  const out: [number, number][] = [[0, p0]];
  const dt = duration / steps;
  const k = areaFactor * Math.pow(p0, 1 - n);
  const rate = (p: number) => (k * Math.pow(Math.max(p, 0), n) - p) / tau0;
  let p = p0;
  for (let i = 1; i <= steps; i++) {
    // Runge-Kutta 4: the step is small against τ0 except where the pressure runs away.
    const sub = 8;
    const h = dt / sub;
    for (let j = 0; j < sub; j++) {
      const k1 = rate(p);
      const k2 = rate(p + (h / 2) * k1);
      const k3 = rate(p + (h / 2) * k2);
      const k4 = rate(p + h * k3);
      p = Math.max(0, p + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4));
      if (!Number.isFinite(p) || p > 1e3 * p0) {
        p = 1e3 * p0;
        break;
      }
    }
    out.push([i * dt, p]);
    if (p >= 1e3 * p0) break;
  }
  return out;
}

/** Steady pressure after the change, or null when there is none that is stable (n ≥ 1). */
export function settledPressure(p0: number, areaFactor: number, n: number): number | null {
  if (n >= 1) return areaFactor === 1 && n === 1 ? p0 : null;
  return p0 * Math.pow(areaFactor, 1 / (1 - n));
}

/** Gas made by the burning surface at pressure P, as a multiple of the gas leaving at P0. */
export const gasMade = (p: number, p0: number, areaFactor: number, n: number): number => areaFactor * Math.pow(p / p0, n);

/** Gas leaving through the throat at pressure P, as a multiple of the gas leaving at P0. */
export const gasLeaving = (p: number, p0: number): number => p / p0;
