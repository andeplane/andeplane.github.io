// The player's body: a pure step function. It is told what the world says about the
// space around it (asked on the GPU, with the same distance function that draws the
// picture) and moves the eye accordingly. No DOM, no WebGL; tested in tests/.

export type Vec3 = [number, number, number];
export type Mode = 'walk' | 'fly';

export interface Player {
  /** Eye position. x east, y up, z north. */
  pos: Vec3;
  vel: Vec3;
  /** Radians. Yaw 0 faces north, positive turns right. */
  yaw: number;
  pitch: number;
  mode: Mode;
  onGround: boolean;
}

export interface Controls {
  /** -1..1, forward positive. */
  forward: number;
  /** -1..1, right positive. */
  strafe: number;
  /** -1..1, up positive (fly mode). */
  rise: number;
  fast: boolean;
  jump: boolean;
}

/** What the world says about the body's surroundings (see shaders/query.frag). */
export interface Surroundings {
  dist: number;
  normal: Vec3;
  floor: number;
  ground: number;
}

export const EYE_HEIGHT = 1.7;
/** The body probe sits this far under the eye when walking. */
export const CHEST_DROP = 0.6;
export const BODY_RADIUS = 0.38;
/** Floating: the eye stays this far above the water. */
export const SWIM_EYE = 0.45;
export const WALK_SPEED = 5.5;
export const RUN_SPEED = 13;
export const FLY_SPEED = 45;
export const FLY_FAST = 190;
const GRAVITY = 24;
const JUMP_SPEED = 8;
const FLY_CLEARANCE = 1.2;

export interface Limits {
  ceiling: number;
}

/** Turn the view. dx, dy in radians; positive dx looks right, positive dy looks up. */
export function look(p: Player, dx: number, dy: number): void {
  p.yaw = (p.yaw + dx) % (2 * Math.PI);
  const max = Math.PI / 2 - 0.02;
  p.pitch = Math.min(max, Math.max(-max, p.pitch + dy));
}

export function setMode(p: Player, mode: Mode): void {
  if (p.mode === mode) return;
  p.mode = mode;
  p.onGround = false;
  if (mode === 'fly') p.vel = [p.vel[0], Math.max(p.vel[1], 6), p.vel[2]];
}

/** Where the two probes of the next query should be: [body, head]. */
export function probes(p: Player): [Vec3, Vec3] {
  if (p.mode === 'fly') return [[...p.pos], [...p.pos]];
  return [[p.pos[0], p.pos[1] - CHEST_DROP, p.pos[2]], [...p.pos]];
}

export function step(p: Player, c: Controls, around: Surroundings | null, dt: number, limits: Limits): void {
  const sin = Math.sin(p.yaw);
  const cos = Math.cos(p.yaw);
  if (p.mode === 'fly') {
    const cp = Math.cos(p.pitch);
    const speed = c.fast ? FLY_FAST : FLY_SPEED;
    // Forward follows the view, so looking up and pressing forward climbs.
    let tx = (sin * cp * c.forward + cos * c.strafe) * speed;
    let ty = (Math.sin(p.pitch) * c.forward + c.rise) * speed;
    let tz = (cos * cp * c.forward - sin * c.strafe) * speed;
    const len = Math.hypot(tx, ty, tz);
    if (len > speed) {
      tx *= speed / len;
      ty *= speed / len;
      tz *= speed / len;
    }
    const k = 1 - Math.exp(-dt * 5);
    p.vel = [p.vel[0] + (tx - p.vel[0]) * k, p.vel[1] + (ty - p.vel[1]) * k, p.vel[2] + (tz - p.vel[2]) * k];
    p.pos = [p.pos[0] + p.vel[0] * dt, p.pos[1] + p.vel[1] * dt, p.pos[2] + p.vel[2] * dt];
    if (around) {
      if (around.dist < FLY_CLEARANCE) {
        const push = FLY_CLEARANCE - around.dist;
        p.pos = [p.pos[0] + around.normal[0] * push, p.pos[1] + around.normal[1] * push, p.pos[2] + around.normal[2] * push];
        // Stop flying into it, keep sliding along it.
        const into = p.vel[0] * around.normal[0] + p.vel[1] * around.normal[1] + p.vel[2] * around.normal[2];
        if (into < 0) p.vel = [p.vel[0] - around.normal[0] * into, p.vel[1] - around.normal[1] * into, p.vel[2] - around.normal[2] * into];
      }
      const lowest = Math.max(around.ground, 0) + FLY_CLEARANCE;
      if (p.pos[1] < lowest) {
        p.pos[1] = lowest;
        p.vel[1] = Math.max(p.vel[1], 0);
      }
    }
    if (p.pos[1] > limits.ceiling) {
      p.pos[1] = limits.ceiling;
      p.vel[1] = Math.min(p.vel[1], 0);
    }
    p.onGround = false;
    return;
  }

  // Walking.
  const speed = c.fast ? RUN_SPEED : WALK_SPEED;
  let tx = (sin * c.forward + cos * c.strafe) * speed;
  let tz = (cos * c.forward - sin * c.strafe) * speed;
  const len = Math.hypot(tx, tz);
  if (len > speed) {
    tx *= speed / len;
    tz *= speed / len;
  }
  const k = 1 - Math.exp(-dt * (p.onGround ? 12 : 2.5));
  p.vel[0] += (tx - p.vel[0]) * k;
  p.vel[2] += (tz - p.vel[2]) * k;
  if (p.onGround && c.jump) {
    p.vel[1] = JUMP_SPEED;
    p.onGround = false;
  }
  p.vel[1] = Math.max(p.vel[1] - GRAVITY * dt, -90);
  p.pos = [p.pos[0] + p.vel[0] * dt, p.pos[1] + p.vel[1] * dt, p.pos[2] + p.vel[2] * dt];
  if (!around) return;

  // Walls and other solid things: push the chest out sideways.
  if (around.dist < BODY_RADIUS) {
    const nx = around.normal[0];
    const nz = around.normal[2];
    const h = Math.hypot(nx, nz);
    if (h > 0.2) {
      const push = (BODY_RADIUS - around.dist) / h;
      p.pos[0] += (nx / h) * push;
      p.pos[2] += (nz / h) * push;
      const into = (p.vel[0] * nx + p.vel[2] * nz) / h;
      if (into < 0) {
        p.vel[0] -= (nx / h) * into;
        p.vel[2] -= (nz / h) * into;
      }
    }
  }

  // The floor: whatever is under the head, or the water's surface when it is deep.
  const feet = p.pos[1] - EYE_HEIGHT;
  const floor = Math.max(around.floor, SWIM_EYE - EYE_HEIGHT);
  const wasOnGround = p.onGround;
  p.onGround = false;
  if (p.vel[1] <= 0) {
    const gap = feet - floor;
    // Land, step up a ledge, or stay glued to the ground when walking downhill.
    if (gap <= 0.02) {
      const target = floor + EYE_HEIGHT;
      // Ease up steps instead of popping.
      p.pos[1] = gap < -0.05 ? Math.min(target, p.pos[1] + Math.max(6 * dt, (target - p.pos[1]) * Math.min(1, dt * 18))) : target;
      p.vel[1] = 0;
      p.onGround = true;
    } else if (wasOnGround && gap > 0 && gap < 0.45) {
      p.pos[1] = floor + EYE_HEIGHT;
      p.vel[1] = 0;
      p.onGround = true;
    }
  }
  if (p.pos[1] > limits.ceiling) p.pos[1] = limits.ceiling;
}
