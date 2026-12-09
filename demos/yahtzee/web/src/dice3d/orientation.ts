// Which face of a die is up, and the orientation that shows a given value.
// Pure math on three.js quaternions, so it runs in Node tests as well.
import { Quaternion, Vector3 } from "three";

/** Local face normals in the material-group order of a BoxGeometry: +x, -x, +y, -y, +z, -z. */
export const FACE_NORMALS: readonly Vector3[] = [
  new Vector3(1, 0, 0),
  new Vector3(-1, 0, 0),
  new Vector3(0, 1, 0),
  new Vector3(0, -1, 0),
  new Vector3(0, 0, 1),
  new Vector3(0, 0, -1),
];

/** The value printed on each face, in the same order. Opposite faces sum to 7. */
export const FACE_VALUES: readonly number[] = [3, 4, 1, 6, 2, 5];

const UP = new Vector3(0, 1, 0);
const scratch = new Vector3();

/** The value on the face that points most nearly straight up. */
export function faceUpValue(q: Quaternion): number {
  let best = 0;
  let bestY = -Infinity;
  for (let i = 0; i < 6; i++) {
    const y = scratch.copy(FACE_NORMALS[i]).applyQuaternion(q).y;
    if (y > bestY) {
      bestY = y;
      best = i;
    }
  }
  return FACE_VALUES[best];
}

/** How far the up face is from exactly up, in radians (0 when the die lies flat). */
export function tiltOf(q: Quaternion): number {
  let bestY = -Infinity;
  for (const n of FACE_NORMALS) bestY = Math.max(bestY, scratch.copy(n).applyQuaternion(q).y);
  return Math.acos(Math.min(1, bestY));
}

/** An orientation that lies flat with `value` up, turned by `yaw` radians about the vertical. */
export function orientationShowing(value: number, yaw = 0, out = new Quaternion()): Quaternion {
  const face = FACE_VALUES.indexOf(value);
  if (face < 0) throw new RangeError(`not a die value: ${value}`);
  const n = FACE_NORMALS[face];
  if (n.y < -0.5) out.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI); // -y up: half turn about x
  else out.setFromUnitVectors(n, UP);
  const turn = new Quaternion().setFromAxisAngle(UP, yaw);
  return out.premultiply(turn);
}

/**
 * Height of the die's centre above the floor when it rests on its lowest point:
 * half the extent of a rounded cube of edge `size` and corner radius `radius` along the vertical.
 */
export function supportHeight(q: Quaternion, size = 1, radius = 0.1): number {
  const inner = size / 2 - radius;
  let sum = 0;
  for (let i = 0; i < 6; i += 2) sum += Math.abs(scratch.copy(FACE_NORMALS[i]).applyQuaternion(q).y);
  return inner * sum + radius;
}
