/**
 * Chapters 11 and 12: a two-dimensional point-mass launch around a round, rotating Earth.
 * Pure: no DOM. SI units throughout.
 *
 * A line-for-line port of `ascent.py` in docs/research/part-4-to-orbit.md, Appendix A.1,
 * with three changes:
 *   - the atmosphere is the series' shared U.S. Standard Atmosphere 1976
 *     (`physics/atmosphere.ts`) instead of the dossier's copy of it. The two agree below
 *     86 km; above that the shared one uses an exponential tail where the dossier
 *     interpolates tabulated densities, and keeps a tiny pressure where the dossier sets
 *     it to zero. Neither matters for a launch (drag up there is a few m/s at most);
 *   - Earth's GM and rotation come from `physics/constants.ts` (they differ from the
 *     dossier's in the sixth or seventh digit);
 *   - the flight can be advanced a few steps at a time (`Ascent.advance`), so a page can
 *     integrate in chunks per animation frame, and it can keep coasting after the
 *     engines stop (`coastAfterCutoff`), so a page can show the rocket fall back or go
 *     round. Neither option changes the flight up to engine cut-off.
 *
 * Frame: inertial, origin at Earth's centre. The launch plane is the x-y plane, the pad
 * starts at (0, R_E), and east (downrange) is +x at the pad. The air turns with the
 * ground.
 */
import { standardAtmosphere } from '../../physics/atmosphere.ts';
import { G0, MU_EARTH, OMEGA_EARTH, P_SEA_LEVEL, R_EARTH } from '../../physics/constants.ts';

export const GM = MU_EARTH;
export const R_E = R_EARTH;
export const OMEGA = OMEGA_EARTH;

// ------------------------------------------------------------------------- vehicle

export interface StageSpec {
  name: string;
  /** Mass dropped at separation (structure, engines, residuals), kg. */
  dry: number;
  /** Usable propellant burned in flight, kg. */
  prop: number;
  /** Vacuum thrust at full throttle, N. */
  vacuumThrust: number;
  /** Specific impulse at sea level and in vacuum, s. */
  ispSeaLevel: number;
  ispVacuum: number;
  /** Throttle steps: [seconds after this stage's ignition, fraction of full thrust and flow]. */
  steps?: [number, number][];
}

export interface Vehicle {
  name: string;
  payload: number;
  /** Fairing mass, kg, dropped once the upper stage is above `fairingAltitude`. */
  fairing: number;
  fairingAltitude: number;
  /** Drag coefficient and reference area (m²). */
  cd: number;
  area: number;
  /** Seconds between a stage's cut-off and the next stage's ignition. */
  separationCoast: number;
  stages: StageSpec[];
}

/** Mass flow at full throttle, fixed by the vacuum rating, kg/s. */
export const fullFlow = (stage: StageSpec): number => stage.vacuumThrust / (stage.ispVacuum * G0);

/** Throttle fraction at `tb` seconds after the stage lit. */
export function throttle(stage: StageSpec, tb: number): number {
  let k = 1;
  for (const [tOn, fraction] of stage.steps ?? []) if (tb >= tOn) k = fraction;
  return k;
}

/**
 * Thrust (N) and mass flow (kg/s) at ambient pressure p. The flow is fixed; thrust falls
 * with outside pressure, F = ṁ g0 Isp(p) with Isp(p) = Isp_vac − (Isp_vac − Isp_SL) p/p0,
 * which is the same as F = F_vac − p A_e.
 */
export function thrustAndFlow(stage: StageSpec, p: number, tb: number): [number, number] {
  const k = throttle(stage, tb);
  const isp = stage.ispVacuum - ((stage.ispVacuum - stage.ispSeaLevel) * p) / P_SEA_LEVEL;
  const flow = fullFlow(stage);
  return [k * flow * G0 * isp, k * flow];
}

/** Total mass on the pad, kg. */
export const liftoffMass = (vehicle: Vehicle): number =>
  vehicle.stages.reduce((sum, s) => sum + s.dry + s.prop, 0) + vehicle.payload + vehicle.fairing;

/** Thrust-to-weight ratio at liftoff (sea-level thrust over weight at standard gravity). */
export function liftoffThrustToWeight(vehicle: Vehicle): number {
  const [thrust] = thrustAndFlow(vehicle.stages[0], P_SEA_LEVEL, 0);
  return thrust / (liftoffMass(vehicle) * G0);
}

// ---------------------------------------------------------------------- atmosphere

export type AtmosphereModel = (altitude: number) => { pressure: number; density: number };

/** The shared standard atmosphere, clamped at the ground as the dossier's model is. */
export const sharedAtmosphere: AtmosphereModel = (z) => standardAtmosphere(Math.max(z, 0));

// ------------------------------------------------------------------------ guidance

export interface FlightOptions {
  /** In-plane speed of the ground at the pad, m/s; defaults to Earth's rotation at the latitude. Negative launches west. */
  groundSpeed?: number;
  latitudeDeg?: number;
  /** Vertical rise until the speed relative to the air reaches this, m/s. */
  kickSpeed?: number;
  /** Thrust tipped this far east of vertical, held until the air-relative velocity has tipped as far. */
  kickAngleDeg?: number;
  /** Upper-stage thrust pitch above the local horizontal, from ignition to the end of the planned burn. */
  upperPitch0Deg?: number;
  upperPitch1Deg?: number;
  /** 'direct': cut off when perigee ≥ targetPerigee. 'coast': cut off when apogee ≥ targetApogee, coast up, burn there until round. */
  insertion?: 'direct' | 'coast';
  targetPerigee?: number;
  targetApogee?: number;
  /** Both stages fire straight up; no pitch-over at all. */
  verticalOnly?: boolean;
  atmosphere?: AtmosphereModel;
  /** RK4 step, s. */
  dt?: number;
  /** Larger step for unpowered flight above 150 km (only used while coasting after cut-off). */
  coastDt?: number;
  tmax?: number;
  /** Stop after this stage instead of separating (index). */
  stopAfterStage?: number;
  /** Seconds between history samples (0 for none). */
  recordEvery?: number;
  /** Duration over which the upper-stage pitch law runs, s; defaults to the upper stages' total burn time. */
  upperBurnSeconds?: number;
  /** Keep integrating with the engines off after the flight is decided, until the ground or `coastLimit` s more. */
  coastAfterCutoff?: boolean;
  coastLimit?: number;
  /** When the flight ends in orbit, coast this many turns of that orbit and stop (overrides coastLimit). */
  coastTurns?: number;
}

export type Status = 'orbit' | 'suborbital' | 'crash' | 'timeout';

export interface FlightEvent {
  kind: 'kick' | 'separation' | 'ignition' | 'fairing' | 'cutoff' | 'dry' | 'coast' | 'apogee-burn' | 'circularised' | 'ground';
  name: string;
  t: number;
  altitude: number;
  speed: number;
}

/** A sample of the flight for drawing. */
export interface Sample {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  m: number;
  altitude: number;
  /** Speed relative to the air (the ground), m/s. */
  vRel: number;
  /** Dynamic pressure, Pa. */
  q: number;
  /** Index of the stage that is on the rocket. */
  stage: number;
  /** Engine running. */
  on: boolean;
  /** Thrust direction (unit vector), when on. */
  tx: number;
  ty: number;
}

export interface LossBooks {
  /** ∫F/m dt, m/s. */
  ideal: number;
  /** Booked along the velocity relative to the ground: gravity, drag, steering, and the centrifugal gain. */
  gravity: number;
  drag: number;
  steering: number;
  centrifugal: number;
  /** Booked along the inertial velocity. */
  gravityInertial: number;
  dragInertial: number;
  steeringInertial: number;
}

export interface FlightResult {
  status: Status;
  t: number;
  altitude: number;
  /** Inertial speed, and speed relative to the ground, at the end, m/s. */
  speed: number;
  speedRel: number;
  /** Apogee and perigee altitudes at the end, m (apogee Infinity and perigee null on an open path). */
  apogee: number;
  perigee: number | null;
  mass: number;
  propLeft: number[];
  maxQ: { q: number; t: number; altitude: number };
  /** Largest dynamic pressure after the first separation, Pa (a stage diving back into the air). */
  maxQUpper: number;
  highest: { altitude: number; t: number };
  events: FlightEvent[];
  books: LossBooks;
  idealByStage: number[];
  /** Inertial speed of the pad, m/s. */
  padSpeed: number;
  /** The state when the engines stopped for good (for flights that coast on afterwards). */
  cutoff: { t: number; altitude: number; speed: number; horizontal: number; apogee: number; perigee: number | null; status: Status; books: LossBooks; limit: number } | null;
  /** Inertial speed along the local horizontal at the end, m/s. */
  horizontal: number;
  /** The last stage ran out of propellant before reaching its cut-off condition. */
  ranDry: boolean;
  history: Sample[];
}

type Mode = 'burn' | 'sep' | 'coast' | 'circ' | 'done';

const DEG = Math.PI / 180;

/** Apogee and perigee altitudes of the path through a state, m. Open path: [Infinity, null]. */
export function apsides(x: number, y: number, vx: number, vy: number, mu = GM): [number, number | null] {
  const r = Math.hypot(x, y);
  const eps = 0.5 * (vx * vx + vy * vy) - mu / r;
  if (eps >= 0) return [Infinity, null];
  const a = -mu / (2 * eps);
  const h = x * vy - y * vx;
  const e = Math.sqrt(Math.max(0, 1 + (2 * eps * h * h) / (mu * mu)));
  return [a * (1 + e) - R_E, a * (1 - e) - R_E];
}

/**
 * One flight, advanced step by step. `advance(n)` runs at most n loop iterations and
 * returns false once the flight has ended; `result()` can be read at any time.
 */
export class Ascent {
  readonly vehicle: Vehicle;
  readonly options: Required<Omit<FlightOptions, 'groundSpeed' | 'stopAfterStage' | 'upperBurnSeconds' | 'coastTurns'>> &
    Pick<FlightOptions, 'groundSpeed' | 'stopAfterStage' | 'upperBurnSeconds' | 'coastTurns'>;
  readonly omega: number;
  readonly history: Sample[] = [];
  readonly events: FlightEvent[] = [];
  finished = false;

  // state
  private st: number[];
  t = 0;
  i = 0;
  private prop: number[];
  private mode: Mode = 'burn';
  private tIgn = 0;
  private tSepEnd = 0;
  private fairingOn: boolean;
  private kicked = [false, false];
  private climbing = false;
  private upperBurn: number;
  private tUpper0: number | null = null;
  private books: LossBooks = { ideal: 0, gravity: 0, drag: 0, steering: 0, centrifugal: 0, gravityInertial: 0, dragInertial: 0, steeringInertial: 0 };
  private idealByStage: number[];
  private maxQ = { q: 0, t: 0, altitude: 0 };
  private maxQUpper = 0;
  private highest = { altitude: 0, t: 0 };
  private status: Status | null = null;
  private cutoff: FlightResult['cutoff'] = null;
  private ranDry = false;
  private nextRecord = 0;
  private lastOn = false;
  private lastDir: [number, number] = [0, 1];

  constructor(vehicle: Vehicle, options: FlightOptions = {}) {
    this.vehicle = vehicle;
    const dt = options.dt ?? 0.05;
    this.options = {
      latitudeDeg: 28.5,
      kickSpeed: 60,
      kickAngleDeg: 3.5,
      upperPitch0Deg: 30,
      upperPitch1Deg: -5,
      insertion: 'direct',
      targetPerigee: 200e3,
      targetApogee: 400e3,
      verticalOnly: false,
      atmosphere: sharedAtmosphere,
      dt,
      coastDt: dt,
      tmax: 6000,
      recordEvery: 1,
      coastAfterCutoff: false,
      coastLimit: Infinity,
      ...options,
    };
    const o = this.options;
    this.omega = o.groundSpeed === undefined ? OMEGA * Math.cos(o.latitudeDeg * DEG) : o.groundSpeed / R_E;
    this.st = [0, R_E, this.omega * R_E, 0, liftoffMass(vehicle)];
    this.prop = vehicle.stages.map((s) => s.prop);
    this.fairingOn = vehicle.fairing > 0;
    const upper = vehicle.stages.slice(1).reduce((sum, s) => sum + s.prop / fullFlow(s), 0);
    this.upperBurn = o.upperBurnSeconds || upper || 1;
    this.idealByStage = vehicle.stages.map(() => 0);
    this.record(false, [0, 1], 0);
  }

  private groundRel(x: number, y: number, vx: number, vy: number): [number, number] {
    return [vx - this.omega * y, vy + this.omega * x];
  }

  private direction(x: number, y: number, vx: number, vy: number, t: number): [number, number] {
    const r = Math.hypot(x, y);
    const ux = x / r;
    const uy = y / r;
    const ex = uy;
    const ey = -ux; // up, downrange
    if (this.options.verticalOnly) return [ux, uy];
    if (this.mode === 'circ') {
      const v = Math.hypot(vx, vy);
      return [vx / v, vy / v];
    }
    if (this.i === 0) {
      if (!this.kicked[0]) return [ux, uy];
      const [gx, gy] = this.groundRel(x, y, vx, vy);
      const g = Math.hypot(gx, gy);
      const k = this.options.kickAngleDeg * DEG;
      const tilt = Math.atan2(gx * ex + gy * ey, gx * ux + gy * uy);
      if (!this.kicked[1] && tilt < k) return [Math.cos(k) * ux + Math.sin(k) * ex, Math.cos(k) * uy + Math.sin(k) * ey];
      this.kicked[1] = true;
      return [gx / g, gy / g];
    }
    const f = Math.min(Math.max((t - (this.tUpper0 ?? t)) / this.upperBurn, 0), 1);
    const th = (this.options.upperPitch0Deg + (this.options.upperPitch1Deg - this.options.upperPitch0Deg) * f) * DEG;
    return [Math.cos(th) * ex + Math.sin(th) * ux, Math.cos(th) * ey + Math.sin(th) * uy];
  }

  private deriv(s: number[], t: number, on: boolean): { d: number[]; F: number; mdot: number; tx: number; ty: number; Dx: number; Dy: number; gx: number; gy: number; q: number } {
    const [x, y, vx, vy, m] = s;
    const r = Math.hypot(x, y);
    const air = this.options.atmosphere(r - R_E);
    const gx = (-GM * x) / (r * r * r);
    const gy = (-GM * y) / (r * r * r);
    const [ax, ay] = this.groundRel(x, y, vx, vy);
    const va = Math.hypot(ax, ay);
    const D = 0.5 * air.density * va * va * this.vehicle.cd * this.vehicle.area;
    const Dx = va > 0 ? (-ax / va) * D : 0;
    const Dy = va > 0 ? (-ay / va) * D : 0;
    let F = 0;
    let mdot = 0;
    let tx = 0;
    let ty = 0;
    if (on) {
      [F, mdot] = thrustAndFlow(this.vehicle.stages[this.i], air.pressure, t - this.tIgn);
      [tx, ty] = this.direction(x, y, vx, vy, t);
    }
    return { d: [vx, vy, gx + (F * tx + Dx) / m, gy + (F * ty + Dy) / m, -mdot], F, mdot, tx, ty, Dx, Dy, gx, gy, q: 0.5 * air.density * va * va };
  }

  private event(kind: FlightEvent['kind'], name: string, z: number, v: number): void {
    this.events.push({ kind, name, t: this.t, altitude: z, speed: v });
  }

  private record(on: boolean, dir: [number, number], q: number): void {
    const [x, y, vx, vy, m] = this.st;
    const [gx, gy] = this.groundRel(x, y, vx, vy);
    this.history.push({ t: this.t, x, y, vx, vy, m, altitude: Math.hypot(x, y) - R_E, vRel: Math.hypot(gx, gy), q, stage: this.i, on, tx: dir[0], ty: dir[1] });
  }

  /** Current state: [x, y, vx, vy, m]. */
  get state(): readonly number[] {
    return this.st;
  }

  get engineOn(): boolean {
    return this.lastOn;
  }

  get thrustDirection(): [number, number] {
    return this.lastDir;
  }

  /** Run at most `iterations` loop iterations. Returns true while the flight goes on. */
  advance(iterations = Infinity): boolean {
    const o = this.options;
    const stages = this.vehicle.stages;
    let n = 0;
    while (!this.finished && n < iterations) {
      n++;
      if (this.t >= o.tmax) {
        this.finish();
        break;
      }
      const [x, y, vx, vy] = this.st;
      const r = Math.hypot(x, y);
      const z = r - R_E;
      const v = Math.hypot(vx, vy);
      if (z < -1 && this.t > 1) {
        this.status = 'crash';
        this.event('ground', 'hit the ground', z, v);
        this.finish();
        break;
      }
      const [ap, pe] = apsides(x, y, vx, vy);
      let on = false;
      let coasting = false;
      if (this.mode === 'burn') {
        if (this.i === 0 && !this.kicked[0] && !o.verticalOnly && Math.hypot(...this.groundRel(x, y, vx, vy)) >= o.kickSpeed) {
          this.kicked[0] = true;
          this.event('kick', 'pitch-over', z, v);
        }
        if (this.prop[this.i] <= 1e-9) {
          const name = stages[this.i].name;
          if (this.i + 1 < stages.length && o.stopAfterStage !== this.i) {
            this.event('separation', `${name} cut-off and separation`, z, v);
            this.st[4] -= stages[this.i].dry;
            this.i += 1;
            this.mode = 'sep';
            this.tSepEnd = this.t + this.vehicle.separationCoast;
            continue;
          }
          this.event('dry', `${name} cut-off (propellant used up)`, z, v);
          if (this.i === stages.length - 1) this.ranDry = true;
          this.mode = 'done';
          continue;
        }
        if (this.i > 0 && !o.verticalOnly) {
          if (o.insertion === 'coast' && ap >= o.targetApogee && x * vx + y * vy > 0) {
            this.event('coast', 'first cut-off, coast up', z, v);
            this.mode = 'coast';
            continue;
          }
          if (o.insertion === 'direct' && pe !== null && pe >= o.targetPerigee) {
            this.event('cutoff', 'cut-off: orbit reached', z, v);
            this.mode = 'done';
            continue;
          }
        }
        on = true;
      } else if (this.mode === 'sep') {
        if (this.t >= this.tSepEnd) {
          this.mode = 'burn';
          this.tIgn = this.t;
          if (this.tUpper0 === null) this.tUpper0 = this.t;
          this.event('ignition', `${stages[this.i].name} ignition`, z, v);
          continue;
        }
      } else if (this.mode === 'coast') {
        if (x * vx + y * vy > 0) this.climbing = true;
        if (this.climbing && x * vx + y * vy <= 0) {
          this.event('apogee-burn', 'apogee: second burn starts', z, v);
          this.mode = 'circ';
          this.tIgn = this.t;
          continue;
        }
      } else if (this.mode === 'circ') {
        if (this.prop[this.i] <= 1e-9) {
          this.event('dry', 'second burn: propellant used up', z, v);
          this.ranDry = true;
          this.mode = 'done';
          continue;
        }
        if (pe !== null && pe >= Math.min(o.targetPerigee, z - 2000)) {
          this.event('circularised', 'second burn cut-off: orbit made round', z, v);
          this.mode = 'done';
          continue;
        }
        on = true;
      } else if (this.mode === 'done') {
        if (!o.verticalOnly) {
          const status: Status = pe !== null && pe > 150e3 ? 'orbit' : 'suborbital';
          if (!o.coastAfterCutoff) {
            this.status = status;
            this.finish();
            break;
          }
          if (this.cutoff === null) {
            let limit = o.coastLimit;
            if (status === 'orbit' && o.coastTurns !== undefined && pe !== null) {
              const a = R_E + (ap + pe) / 2;
              limit = o.coastTurns * 2 * Math.PI * Math.sqrt((a * a * a) / GM);
            }
            this.cutoff = { t: this.t, altitude: z, speed: v, horizontal: Math.abs(x * vy - y * vx) / r, apogee: ap, perigee: pe, status, books: { ...this.books }, limit };
          }
          if (this.t - this.cutoff.t >= this.cutoff.limit) {
            this.status = status;
            this.finish();
            break;
          }
        } else if (this.cutoff === null) {
          this.cutoff = { t: this.t, altitude: z, speed: v, horizontal: Math.abs(x * vy - y * vx) / r, apogee: ap, perigee: pe, status: 'suborbital', books: { ...this.books }, limit: Infinity };
        }
        coasting = true;
      }
      if (this.fairingOn && this.i > 0 && z > this.vehicle.fairingAltitude) {
        this.fairingOn = false;
        this.st[4] -= this.vehicle.fairing;
        this.event('fairing', 'fairing jettison', z, v);
        continue;
      }
      // One RK4 step, shortened so a stage never burns more than it has.
      let h = coasting && z > 150e3 ? o.coastDt : o.dt;
      if (on) {
        const [, mdot0] = thrustAndFlow(stages[this.i], o.atmosphere(z).pressure, this.t - this.tIgn);
        if (mdot0 > 0 && this.prop[this.i] < mdot0 * h) h = Math.max(this.prop[this.i] / mdot0, 1e-6);
      }
      const full = coasting && z > 150e3 ? o.coastDt : o.dt;
      const s = this.st;
      const k1 = this.deriv(s, this.t, on);
      const k2 = this.deriv(s.map((a, j) => a + 0.5 * h * k1.d[j]), this.t + 0.5 * h, on);
      const k3 = this.deriv(s.map((a, j) => a + 0.5 * h * k2.d[j]), this.t + 0.5 * h, on);
      const k4 = this.deriv(s.map((a, j) => a + h * k3.d[j]), this.t + h, on);
      const next = s.map((a, j) => a + (h / 6) * (k1.d[j] + 2 * k2.d[j] + 2 * k3.d[j] + k4.d[j]));
      // Loss books (left-point rule, same step).
      const { F, mdot, tx, ty, Dx, Dy, gx, gy, q } = k1;
      const m = s[4];
      const [ax, ay] = this.groundRel(x, y, vx, vy);
      const va = Math.hypot(ax, ay);
      const [hx, hy] = va > 1e-9 ? [ax / va, ay / va] : [x / r, y / r];
      const [ix, iy] = v > 1e-9 ? [vx / v, vy / v] : [x / r, y / r];
      const aT = F / m;
      const b = this.books;
      b.ideal += aT * h;
      this.idealByStage[this.i] += aT * h;
      b.steering += aT * (1 - (tx * hx + ty * hy)) * h;
      b.steeringInertial += aT * (1 - (tx * ix + ty * iy)) * h;
      b.drag += (-(Dx * hx + Dy * hy) / m) * h;
      b.dragInertial += (-(Dx * ix + Dy * iy) / m) * h;
      b.gravity += -(gx * hx + gy * hy) * h;
      b.gravityInertial += -(gx * ix + gy * iy) * h;
      b.centrifugal += this.omega * this.omega * (x * hx + y * hy) * h;
      if (on) this.prop[this.i] -= mdot * h;
      if (q > this.maxQ.q && (this.mode === 'burn' || this.mode === 'sep')) this.maxQ = { q, t: this.t, altitude: z };
      if (this.i > 0 && q > this.maxQUpper) this.maxQUpper = q;
      if (z > this.highest.altitude) this.highest = { altitude: z, t: this.t };
      this.st = next;
      this.t += h;
      if (on && h < full) this.prop[this.i] = 0;
      this.lastOn = on;
      if (on) this.lastDir = [tx, ty];
      if (o.recordEvery > 0 && this.t >= this.nextRecord) {
        this.record(on, on ? [tx, ty] : this.lastDir, q);
        this.nextRecord = this.t + o.recordEvery - 1e-9;
      }
    }
    return !this.finished;
  }

  /** Advance until flight time `time`, using at most `iterations` loop iterations. */
  advanceTo(time: number, iterations = 200000): boolean {
    while (!this.finished && this.t < time && iterations > 0) {
      const batch = Math.min(iterations, 64);
      iterations -= batch;
      for (let k = 0; k < batch && !this.finished && this.t < time; k++) this.advance(1);
    }
    return !this.finished;
  }

  /** End a flight that is coasting after its cut-off, keeping the status it had then. */
  stop(): void {
    if (this.finished) return;
    this.status = this.cutoff?.status ?? this.status ?? 'timeout';
    this.finish();
  }

  private finish(): void {
    this.finished = true;
    this.lastOn = false;
    if (this.history.length === 0 || this.history[this.history.length - 1].t < this.t) this.record(false, this.lastDir, 0);
  }

  result(): FlightResult {
    const [x, y, vx, vy, m] = this.st;
    const [ap, pe] = apsides(x, y, vx, vy);
    const [gx, gy] = this.groundRel(x, y, vx, vy);
    return {
      status: this.status ?? 'timeout',
      t: this.t,
      altitude: Math.hypot(x, y) - R_E,
      speed: Math.hypot(vx, vy),
      speedRel: Math.hypot(gx, gy),
      apogee: ap,
      perigee: pe,
      mass: m,
      propLeft: [...this.prop],
      maxQ: { ...this.maxQ },
      maxQUpper: this.maxQUpper,
      highest: { ...this.highest },
      events: [...this.events],
      books: { ...this.books },
      idealByStage: [...this.idealByStage],
      padSpeed: this.omega * R_E,
      cutoff: this.cutoff,
      horizontal: Math.abs(x * vy - y * vx) / Math.hypot(x, y),
      ranDry: this.ranDry,
      history: this.history,
    };
  }
}

/** Fly a whole flight at once. */
export function fly(vehicle: Vehicle, options: FlightOptions = {}): FlightResult {
  const flight = new Ascent(vehicle, options);
  flight.advance();
  return flight.result();
}
