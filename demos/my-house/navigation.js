// The model uses metres and Y-up. In its original plan, depth increases toward -Z.
const eyeHeight = 1.55;
const radius = 0.13;
const upstairs = 2.56;
const gardenHeight = -0.09;

export const defaults = Object.freeze({ permanent: true, christmas: false, fridgeOpen: false, laundryOpen: false, vitrineOn: false });
const stairFront = 5.64;
const stairBack = 8.14;
const stairRun = stairBack - stairFront;
const stairFirstRise = upstairs / 14;

export const start = Object.freeze({ x: 1.57, y: eyeHeight, z: -1.03, yaw: 0 });
export const views = [
  { name: 'Living room', ...start },
  { name: 'Upstairs landing', x: 0.51, y: upstairs + eyeHeight, z: -8.44, yaw: 0 },
  { name: 'Balcony', x: 2.56, y: upstairs + eyeHeight, z: 0.64, yaw: Math.PI },
  { name: 'Dining area', x: 1.47, y: eyeHeight, z: -4.539, yaw: -Math.PI / 2, pitch: 0 },
  { name: 'Garden', x: 2.04, y: eyeHeight + gardenHeight, z: 5.78, yaw: 0, pitch: 0.09 },
  { name: 'Kitchen', x: 3.20, y: eyeHeight, z: -7.06, yaw: -0.64, pitch: -0.25 },
  { name: 'Downstairs bath', x: 2.04, y: eyeHeight, z: -9.56, yaw: -1.37, pitch: -0.18 },
  { name: 'Laundry', x: 3.36, y: eyeHeight, z: -10.15, yaw: Math.PI, pitch: -0.23 },
  { name: 'Entrance', x: 1.18, y: upstairs + eyeHeight, z: -9.30, yaw: -0.04, pitch: -0.20 },
  { name: 'Bunk room', x: 2.68, y: upstairs + eyeHeight, z: -8.11, yaw: -1.20, pitch: -0.19 },
  { name: 'Bathroom', x: 2.37, y: upstairs + eyeHeight, z: -4.92, yaw: -1.27, pitch: -0.37 },
  { name: 'Bedroom', x: 2.63, y: upstairs + eyeHeight, z: -3.62, yaw: -2.77, pitch: -0.32 },
];

// [west, east, front, back], in plan coordinates. Closely spaced furniture is
// grouped only where the gap would be too narrow for the camera capsule.
const downstairsWalls = [
  [0, 1.63, -0.99, 0.04],            // Garden door swung out
  [2.34, 4.48, -0.18, 0.04],         // Window wall
  [1.74, 2.99, 5.54, 5.74],           // Kitchen partition, side pier
  [3.78, 4.48, 5.54, 5.74],
  [1.99, 2.21, 5.67, 6.49],
  [2.20, 2.30, 5.67, 8.33],           // Kitchen and hall divider
  [2.1, 4.48, 8.33, 8.43],           // Kitchen / lower bath partition
  [2.1, 2.22, 8.36, 9.16],           // Lower bath doorway
  [2.1, 2.22, 9.95, 10.77],
];

const downstairsFurniture = [
  [2.22, 4.48, 8.43, 9.13],          // Laundry closet
  [2.35, 2.76, 10.07, 10.77],        // Toilet
  [2.94, 3.66, 10.31, 10.77],        // Sink
  [3.67, 4.48, 9.97, 10.77],         // Shower
  [3.89, 4.37, 3.07, 3.55],          // Tripod lamp
  [0, 1.04, 0, 1.04],                 // Fireplace
  [0, 0.30, 1.11, 2.67],              // West console
  [0, 0.54, 3.83, 5.25],              // Piano
  [0.68, 1.18, 4.18, 4.73],           // Armchair
  [2.53, 3.18, 0.16, 0.81],           // Window chair
  [2.28, 3.10, 1.41, 2.23],           // Coffee table
  [3.52, 4.48, 0.42, 3.20],           // Sofa
  [2.61, 3.57, 2.54, 3.19],           // Sofa return
  [2.48, 4.29, 3.85, 5.06],           // Dining table and linen
  [2.68, 4.05, 3.57, 3.87],           // Dining chairs near lounge
  [2.67, 4.00, 4.79, 5.13],           // Dining chairs tucked in near kitchen
  [2.20, 2.93, 5.74, 8.43],           // Partition and cabinets
  [3.77, 4.48, 5.74, 8.43],
  [1.89, 2.19, 6.52, 7.33],           // Hall library
  [0.02, 1.03, 8.15, 8.46],           // Cubby divider and TV
  [0.12, 1.06, 8.96, 9.54],           // Child table and chairs
  [0.06, 2.02, 9.83, 10.73],          // Loveseat
];

const christmasTree = [[0.19, 1.43, 2.51, 3.69]];
const bathDoor = [[2.22, 3.04, 9.13, 9.21]];
const fridgeDoor = [[3.23, 3.87, 8.23, 8.33]];
const fridgeSwing = [[3.23, 3.87, 7.69, 8.33]];

const gardenBoundary = [
  [0.12, 2.05, -10.2, -8.92],         // Playhouse
  [4.05, 4.48, -10.2, -3.84],         // Hedge
  [0.44, 1.27, -5.15, -2.71],         // Planting beds
  [0.30, 2.31, -8.92, -7.70],         // Tree and swing
];
const gardenFurniture = [
  [2.45, 4.48, -3.83, -0.18],         // Outdoor seating and low barrier
  [0.22, 1.21, -2.64, -1.16],         // Bench
];

const upstairsWalls = [
  [0, 1.14, 2.31, 2.90],              // Fitted L-shaped wardrobe
  [0, 0.61, 2.90, 4.40],
  [2.16, 2.29, 0, 3.62],              // Main partition, with doorways
  [2.16, 2.29, 4.28, 4.62],
  [2.16, 2.29, 5.29, 7.77],
  [2.16, 2.29, 8.46, 10.99],
  [2.28, 4.48, 4.40, 4.50],           // Bathroom side walls
  [2.28, 4.48, 6.16, 6.26],
  [0, 1.32, 2.20, 2.31],              // Balcony-room doorway
  [2.02, 2.17, 2.20, 2.31],
  [0, 1.21, 4.40, 4.50],              // Vestibule doorway
  [0, 0.65, 10.80, 10.90],            // Main entry
  [2.07, 2.17, 10.80, 10.90],
  [0, 0.74, 12.31, 12.41],            // Guest-room doorway
  [1.50, 2.17, 12.31, 12.41],
  [1.445, 1.72, 12.41, 13.07],       // Guest door
  [0, 0.63, 0, 0.69],                 // Chimney
  [-0.14, 1.43, -0.15, 0.04],         // Balcony door jamb and facade
  [2.00, 4.62, -0.15, 0.04],
];

const upstairsFurniture = [
  [0, 0.92, 4.50, 5.45],              // Freezer closet
  [0.65, 0.94, 11, 11.28],           // Boots
  [1.575, 2.07, 12.11, 12.31],        // Entry hooks and coats
  [1.31, 2.05, 0.53, 1.30],           // Armchair
  [0.90, 1.45, 1.35, 1.89],           // Round table footprint
  [2.51, 4.16, 0.15, 2.18],           // Bed
  [3.73, 4.31, 2.47, 3.05],           // Pouf
  [2.80, 4.37, 3.81, 4.36],           // Walnut chest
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
  [1.74, 2.14, 9.15, 9.70],           // Landing table
  [1.82, 2.17, 9.97, 10.77],          // Landing cupboard
  [0.09, 0.51, 10.28, 10.74],         // Landing lamp
  [0, 0.63, 10.90, 12.31],            // Entry mirrored wardrobe
  [0.03, 2.14, 13.09, 14.04],         // Guest bed
];

function intersects(x, depth, rectangles) {
  return rectangles.some(([west, east, front, back]) => {
    const dx = Math.max(west - x, 0, x - east);
    const dz = Math.max(front - depth, 0, depth - back);
    return dx * dx + dz * dz < radius * radius;
  });
}

function isDownstairs(x, depth, layers) {
  if (intersects(x, depth, downstairsWalls)) return false;
  if (depth < 0) {
    if (depth < -10.2 + radius || x < 0.56 + radius || x > 4.46 - radius) return false;
    return !intersects(x, depth, gardenBoundary) && !(layers.permanent && intersects(x, depth, gardenFurniture));
  }
  if (x < 0.045 + radius || x > 4.44 - radius) return false;
  if (depth > 10.76 - radius) return false;
  if (depth >= stairFront && depth <= stairBack + radius && x < 1.0 + radius) return false;
  if (layers.christmas && intersects(x, depth, christmasTree)) return false;
  if (!layers.laundryOpen && intersects(x, depth, bathDoor)) return false;
  if (!layers.permanent) return true;
  if (layers.fridgeOpen && intersects(x, depth, fridgeDoor)) return false;
  return !intersects(x, depth, downstairsFurniture);
}

function isUpstairs(x, depth, layers) {
  if (x < radius - 0.13 || x > 4.60 - radius) return false;
  if (depth < -1.09 + radius || depth > 14.08 - radius) return false;
  if (depth >= 0.01 && (x < 0.03 + radius || x > 4.44 - radius)) return false;
  if (depth > 10.88 - radius && x > 2.14 - radius) return false;
  if (depth > 5.45 - radius && depth < stairBack && x < 1.00 + radius) return false;
  return !intersects(x, depth, upstairsWalls) && !(layers.permanent && intersects(x, depth, upstairsFurniture));
}

function stairSurface(depth) {
  // Blend the exact rise and run into a ramp for a level walking camera.
  return Math.min(upstairs, stairFirstRise + (upstairs - stairFirstRise) * (depth - stairFront) / stairRun);
}

function floorAt(current, x, depth, layers) {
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
    return isUpstairs(x, depth, layers) ? upstairs : undefined;
  }
  if (!isDownstairs(x, depth, layers)) return undefined;
  return depth < 0 ? gardenHeight : 0;
}

export function nearFridge(position) {
  return position.y === eyeHeight && position.x > 2.95 && position.x < 3.8 &&
    position.z <= -6.5 && position.z >= -8.43;
}

export function nearLaundry(position) {
  return position.y === eyeHeight && position.x > 1.96 && position.z <= -9.14;
}

export function nearVitrine(position) {
  return position.y === eyeHeight && position.x > 1.2 && position.z < -3.5 && position.z > -5.54;
}

// Restoring furniture or swinging the door must never trap the viewer inside it.
export function safePosition(position, layers, swinging = false) {
  if (swinging && nearFridge(position) && intersects(position.x, -position.z, fridgeSwing)) {
    return views.find(view => view.name === 'Kitchen');
  }
  if (floorAt(position, position.x, -position.z, layers) !== undefined) return position;
  if (position.y > eyeHeight) return views[1];
  if (nearLaundry(position)) return views.find(view => view.name === 'Laundry');
  return position.z > 0 ? views.find(view => view.name === 'Garden') : start;
}

function tryMove(position, dx, dz, layers) {
  const x = position.x + dx;
  const z = position.z + dz;
  const floor = floorAt(position, x, -z, layers);
  return floor === undefined ? null : { x, y: eyeHeight + floor, z };
}

export function move(position, dx, dz, layers = defaults) {
  let current = { x: position.x, y: position.y, z: position.z };
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return current;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.035));
  const stepX = dx / steps;
  const stepZ = dz / steps;
  for (let step = 0; step < steps; step++) {
    const full = tryMove(current, stepX, stepZ, layers);
    if (full) {
      current = full;
      continue;
    }
    // Try the dominant direction first, then the remaining axis to slide along the obstruction.
    for (const [x, z] of Math.abs(stepX) >= Math.abs(stepZ)
      ? [[stepX, 0], [0, stepZ]] : [[0, stepZ], [stepX, 0]]) {
      current = tryMove(current, x, z, layers) ?? current;
    }
  }
  return current;
}
