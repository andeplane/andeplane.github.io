// Tumbling paths for rolled dice. The engine decides the values; a path only
// shows them: each one ends exactly at the pose that has the engine's value up.
//
// Height follows real bounces (one gravity, a restitution per bounce, so each
// hop is shorter and quicker than the last). The spin decays to zero exactly
// at the target orientation: q(t) = R(a1, α1(t)) · R(a2, α2(t)) · q_end with
// α → 0 smoothly, so the last part looks like the die rolling onto its face.
// The centre never sinks below the support height of the current orientation,
// so a die landing on an edge or corner rides up over it.
import { Quaternion, Vector3 } from "three";
import { supportHeight } from "./orientation.ts";

export interface Pose {
  readonly p: Vector3;
  readonly q: Quaternion;
}

export interface Path {
  /** Seconds after the roll starts before this die moves. */
  readonly delay: number;
  /** Seconds from the start of the roll until this die rests. */
  readonly end: number;
  /** Times (seconds since the roll started) at which the die hits the felt. */
  readonly impacts: readonly number[];
  /** The pose at `t` seconds since the roll started. */
  sample(t: number, out: { p: Vector3; q: Quaternion }): void;
}

export interface TossOptions {
  /** Thrown in from outside the tray (first roll of a turn) rather than tossed in place. */
  readonly fromHand: boolean;
  /** Total time for this die in seconds, delay included. */
  readonly duration: number;
  readonly delay: number;
  readonly size?: number;
  readonly radius?: number;
}

const UP = new Vector3(0, 1, 0);
const smoothstep = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** Ease-out with zero slope at 1: velocity dies away smoothly. */
const easeOut = (x: number, power: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), power);

/**
 * A path from `from` to `to`. `random` gives numbers in [0, 1) and decides
 * only how the die flies, never where it lands or which face is up.
 */
export function tossPath(from: Pose, to: Pose, random: () => number, options: TossOptions): Path {
  const size = options.size ?? 1;
  const radius = options.radius ?? 0.1;
  const rest = size / 2;
  const delay = options.delay;
  const span = Math.max(0.05, options.duration - delay);

  // ---- height: launch, apex, then bounces with restitution e.
  const e = 0.34 + 0.08 * random();
  const bounces = 3;
  const h0 = (options.fromHand ? 1.05 : 0.95 + 0.45 * random()) * size; // apex above rest
  const y0 = from.p.y - rest; // start height above rest (0 when lifted from the felt)
  const climb = Math.max(0, h0 - y0);
  // Air time is a share of the span; the rest is the final roll and settle.
  const air = span * (options.fromHand ? 0.74 : 0.7);
  let hops = 0;
  for (let k = 1; k <= bounces; k++) hops += 2 * Math.pow(e, k);
  const unit = Math.sqrt(2 * climb) + Math.sqrt(2 * h0) * (1 + hops); // times √g
  const g = (unit / air) ** 2;
  const vImpact = Math.sqrt(2 * g * h0);
  const tApex = Math.sqrt((2 * climb) / g);
  const tFirst = tApex + Math.sqrt((2 * h0) / g);
  const arcs: { start: number; v: number }[] = [];
  let at = tFirst;
  const impacts = [delay + tFirst];
  for (let k = 1; k <= bounces; k++) {
    const v = vImpact * Math.pow(e, k);
    arcs.push({ start: at, v });
    at += (2 * v) / g;
    impacts.push(delay + at);
  }
  const heightAt = (s: number): number => {
    if (s <= 0) return y0;
    if (s < tFirst) {
      if (s < tApex) {
        const v = Math.sqrt(2 * g * climb);
        return y0 + v * s - 0.5 * g * s * s;
      }
      const d = s - tApex;
      return h0 - 0.5 * g * d * d;
    }
    for (const arc of arcs) {
      const d = s - arc.start;
      if (d >= 0 && d < (2 * arc.v) / g) return arc.v * d - 0.5 * g * d * d;
    }
    return 0;
  };

  // ---- horizontal: decelerating travel, with an excursion so a die tossed
  // in place still leaves its spot and comes back.
  const travel = new Vector3().subVectors(to.p, from.p).setY(0);
  const excursion = new Vector3();
  if (!options.fromHand) {
    const angle = (random() - 0.5) * 1.2; // mostly away from the player, a little sideways
    const reach = (0.55 + 0.45 * random()) * size;
    excursion.set(Math.sin(angle) * reach * 0.45, 0, -Math.cos(angle) * reach);
  } else {
    excursion.set((random() - 0.5) * 0.8 * size, 0, 0);
  }
  const moveEnd = span * 0.94;

  // ---- spin: two axes, decaying to the exact target.
  const heading = travel.lengthSq() > 1e-6 ? travel.clone().normalize() : new Vector3(0, 0, 1);
  // Rolling forward along `heading` means turning about heading × up as the angle decreases.
  const a1 = new Vector3().crossVectors(heading, UP).normalize();
  a1.applyAxisAngle(UP, (random() - 0.5) * 0.9).normalize();
  const a2 = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5);
  if (a2.lengthSq() < 1e-4) a2.set(0, 1, 0);
  a2.normalize();
  const turns1 = options.fromHand ? 2.2 + 1.2 * random() : 1.6 + 1.2 * random();
  const omega1 = turns1 * Math.PI * 2 * (random() < 0.5 ? 1 : -1) * (options.fromHand ? -1 : 1);
  const omega2 = (0.6 + 0.9 * random()) * Math.PI * (random() < 0.5 ? 1 : -1);
  const spinEnd = span * 0.97;
  const blend = options.fromHand ? 0 : span * 0.16;
  const target = to.q.clone();
  const start = from.q.clone();
  const r1 = new Quaternion();
  const r2 = new Quaternion();
  const path = new Quaternion();

  const orient = (s: number, out: Quaternion) => {
    const u1 = easeOut(s / spinEnd, 2.6);
    const u2 = easeOut(s / (spinEnd * 0.8), 2.2);
    r1.setFromAxisAngle(a1, omega1 * (1 - u1));
    r2.setFromAxisAngle(a2, omega2 * (1 - u2));
    path.copy(r1).multiply(r2).multiply(target);
    if (s < blend) out.copy(start).slerp(path, smoothstep(s / blend));
    else out.copy(path);
  };

  return {
    delay,
    end: delay + span,
    impacts,
    sample(t, out) {
      const s = t - delay;
      if (s <= 0) {
        out.p.copy(from.p);
        out.q.copy(from.q);
        return;
      }
      if (s >= span) {
        out.p.copy(to.p);
        out.q.copy(to.q);
        return;
      }
      orient(s, out.q);
      const m = easeOut(s / moveEnd, options.fromHand ? 2.4 : 2);
      const bow = Math.sin(Math.PI * Math.min(1, s / moveEnd)) * (1 - m * 0.35);
      out.p.lerpVectors(from.p, to.p, m).addScaledVector(excursion, bow);
      // The felt is y = 0: the lowest point of the die is the bounce height above it.
      out.p.y = supportHeight(out.q, size, radius) + Math.max(0, heightAt(s));
    },
  };
}

/** A short slide between two resting poses (hold and release). */
export function slidePath(from: Pose, to: Pose, duration: number): Path {
  return {
    delay: 0,
    end: duration,
    impacts: [],
    sample(t, out) {
      const u = easeOut(t / duration, 3);
      out.p.lerpVectors(from.p, to.p, u);
      // A small hop so the die lifts off the felt as it moves.
      out.p.y += Math.sin(Math.PI * Math.min(1, t / duration)) * 0.12;
      out.q.copy(from.q).slerp(to.q, u);
    },
  };
}

/** Deterministic random numbers for paths (Mulberry32 is plenty for visuals). */
export function visualRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
