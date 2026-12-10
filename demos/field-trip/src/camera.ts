// The camera's frame. x is east, y is up, z is north; yaw 0 looks north and a
// positive yaw turns right (clockwise seen from above), a positive pitch looks up.
import type { Vec3 } from './sky.ts';

export interface Camera {
  pos: Vec3;
  /** Radians. */
  yaw: number;
  pitch: number;
  /** Vertical field of view, radians. */
  fov: number;
}

export function cameraBasis(yaw: number, pitch: number): { right: Vec3; up: Vec3; forward: Vec3 } {
  const cp = Math.cos(pitch);
  const forward: Vec3 = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
  const right: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  // forward x right, which points up in this left-handed frame.
  const up: Vec3 = [
    forward[1] * right[2] - forward[2] * right[1],
    forward[2] * right[0] - forward[0] * right[2],
    forward[0] * right[1] - forward[1] * right[0],
  ];
  return { right, up, forward };
}
