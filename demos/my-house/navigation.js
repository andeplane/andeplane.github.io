// The model uses metres and Y-up. In its original plan, depth increases toward -Z.
const eyeHeight = 1.55;
const radius = 0.13;
const upstairs = 2.56;
const stairFront = 5.64;
const stairBack = 8.14;
const stairRun = stairBack - stairFront;
const stairFirstRise = upstairs / 14;

export const start = Object.freeze({ x: 1.57, y: eyeHeight, z: -1.03, yaw: 0 });
export const views = [
  { name: 'Living room', ...start },
  { name: 'Upstairs landing', x: 0.51, y: upstairs + eyeHeight, z: -8.44, yaw: 0 },
  { name: 'Balcony', x: 2.56, y: upstairs + eyeHeight, z: 0.64, yaw: Math.PI },
];

// [west, east, front, back], in plan coordinates. Closely spaced furniture is
// grouped only where the gap would be too narrow for the camera capsule.
const downstairsObstacles = [
  [0, 1.04, 0, 1.04],                 // Fireplace
  [0, 0.30, 1.11, 2.67],              // West console
  [0.19, 1.43, 2.51, 3.69],           // Tree
  [0, 0.54, 3.83, 5.25],              // Piano
  [0.68, 1.18, 4.18, 4.73],           // Armchair
  [2.53, 3.18, 0.16, 0.81],           // Window chair
  [2.28, 3.10, 1.41, 2.23],           // Coffee table
  [3.52, 4.48, 0.42, 3.20],           // Sofa
  [2.61, 3.57, 2.54, 3.19],           // Sofa return
  [2.48, 4.29, 3.85, 5.06],           // Dining table and linen
  [2.68, 4.05, 3.57, 3.87],           // Dining chairs near lounge
  [2.67, 4.00, 4.79, 5.13],           // Dining chairs tucked in near kitchen
  [1.74, 2.99, 5.54, 5.74],           // Kitchen partition, side pier
  [3.78, 4.48, 5.54, 5.74],
  [1.99, 2.21, 5.67, 6.49],
  [2.20, 2.93, 5.74, 8.43],           // Partition and cabinets
  [3.77, 4.48, 5.74, 8.43],
  [1.89, 2.18, 6.52, 7.33],           // Hall library
  [0.05, 0.87, 8.15, 8.46],           // Cubby divider
  [0.06, 0.97, 8.83, 9.62],           // Desk
  [0.06, 2.02, 9.88, 10.77],          // Loveseat
];

const upstairsObstacles = [
  [2.16, 2.29, 0, 3.62],              // Main partition, with doorways
  [2.16, 2.29, 4.28, 4.62],
  [2.16, 2.29, 5.29, 7.77],
  [2.16, 2.29, 8.46, 10.99],
  [2.28, 4.48, 4.40, 4.50],           // Bathroom side walls
  [2.28, 4.48, 6.16, 6.26],
  [0, 1.32, 3.40, 3.51],              // Balcony-room doorway
  [2.02, 2.17, 3.40, 3.51],
  [0, 1.21, 4.40, 4.50],              // Vestibule doorway
  [0, 0.68, 10.99, 11.09],            // Main entry
  [1.97, 2.17, 10.99, 11.09],
  [0, 1.02, 12.31, 12.41],            // Guest-room doorway
  [1.72, 2.17, 12.31, 12.41],
  [0, 1.13, 3.51, 4.40],              // Mirrored fitted closet
  [0, 0.63, 0, 0.69],                 // Chimney
  [1.31, 2.05, 0.53, 1.30],           // Armchair
  [0.90, 1.45, 1.35, 1.89],           // Round table footprint
  [2.51, 4.16, 0.15, 2.18],           // Bed
  [3.20, 4.38, 2.27, 3.47],           // Maple table
  [2.82, 4.36, 3.84, 4.36],           // Walnut chest
  [3.79, 4.48, 4.51, 6.15],           // Tub
  [2.30, 2.89, 5.44, 6.15],           // Toilet
  [2.91, 3.77, 5.66, 6.15],           // Basin
  [2.31, 4.45, 6.28, 6.89],           // Wardrobe
  [4.12, 4.46, 6.92, 7.70],           // Linen cupboard
  [3.46, 4.44, 7.75, 9.82],           // Bunk bed
  [2.30, 2.56, 8.63, 9.42],           // Bunk shelves
  [2.31, 3.10, 10.29, 10.90],         // Desk
  [2.44, 2.98, 9.81, 10.38],          // Desk chair
  [3.12, 4.46, 9.86, 10.90],          // Window storage
  [1.84, 2.17, 6.49, 7.41],           // Landing console
  [0.02, 0.35, 8.58, 9.80],           // Landing bookcase
  [1.70, 2.11, 9.17, 10.08],          // Landing bench
  [1.82, 2.14, 10.15, 10.95],         // Landing cupboard
  [0.09, 0.51, 10.28, 10.74],         // Landing lamp
  [0.02, 0.64, 11.10, 12.30],         // Entry mirrored wardrobe
  [0.03, 2.14, 13.09, 14.04],         // Guest bed
  [-0.14, 1.43, -0.15, 0.04],         // Balcony door jamb and facade
  [2.00, 4.62, -0.15, 0.04],
];

function intersects(x, depth, rectangles) {
  return rectangles.some(([west, east, front, back]) => {
    const dx = Math.max(west - x, 0, x - east);
    const dz = Math.max(front - depth, 0, depth - back);
    return dx * dx + dz * dz < radius * radius;
  });
}

function isDownstairs(x, depth) {
  if (x < 0.045 + radius || x > 4.44 - radius || depth < 0.045 + radius) return false;
  if (depth > 10.76 - radius || (depth > 8.36 - radius && x > 2.09 - radius)) return false;
  if (depth >= stairFront && depth <= stairBack + radius && x < 1.0 + radius) return false;
  return !intersects(x, depth, downstairsObstacles);
}

function isUpstairs(x, depth) {
  if (x < radius - 0.13 || x > 4.60 - radius) return false;
  if (depth < -1.09 + radius || depth > 14.08 - radius) return false;
  if (depth >= 0.01 && (x < 0.03 + radius || x > 4.44 - radius)) return false;
  if (depth > 10.88 - radius && x > 2.14 - radius) return false;
  if (depth > 5.45 - radius && depth < stairBack && x < 1.00 + radius) return false;
  return !intersects(x, depth, upstairsObstacles);
}

function stairSurface(depth) {
  // Blend the exact rise and run into a ramp for a level walking camera.
  return Math.min(upstairs, stairFirstRise + (upstairs - stairFirstRise) * (depth - stairFront) / stairRun);
}

function floorAt(current, x, depth) {
  const oldDepth = -current.z;
  const oldFloor = current.y - eyeHeight;
  const isStairWidth = x >= 0.060 + radius && x <= 0.878 - radius;
  const wasOnStairs = oldFloor > 0.000001 && oldFloor < upstairs - 0.000001;
  const isHigher = oldFloor >= upstairs - 0.000001;
  const atFoot = !isHigher && oldDepth < stairFront;
  const atLanding = isHigher && oldDepth >= stairBack;
  if (depth >= stairFront && depth < stairBack && isStairWidth && (wasOnStairs || atFoot || atLanding)) {
    return stairSurface(depth);
  }
  if (wasOnStairs && depth >= stairFront && depth < stairBack) return undefined;
  if (isHigher || (wasOnStairs && depth >= stairBack)) {
    return isUpstairs(x, depth) ? upstairs : undefined;
  }
  return isDownstairs(x, depth) ? 0 : undefined;
}

function tryMove(position, dx, dz) {
  const x = position.x + dx;
  const z = position.z + dz;
  const floor = floorAt(position, x, -z);
  return floor === undefined ? null : { x, y: eyeHeight + floor, z };
}

export function move(position, dx, dz) {
  let current = { x: position.x, y: position.y, z: position.z };
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return current;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.035));
  const stepX = dx / steps;
  const stepZ = dz / steps;
  for (let step = 0; step < steps; step++) {
    const full = tryMove(current, stepX, stepZ);
    if (full) {
      current = full;
      continue;
    }
    // Try the dominant direction first, then the remaining axis to slide along the obstruction.
    for (const [x, z] of Math.abs(stepX) >= Math.abs(stepZ)
      ? [[stepX, 0], [0, stepZ]] : [[0, stepZ], [stepX, 0]]) {
      current = tryMove(current, x, z) ?? current;
    }
  }
  return current;
}
