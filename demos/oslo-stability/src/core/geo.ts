/**
 * Where things are: the file's integer coordinates as Web Mercator positions, the
 * corners of a hexagon, and a grid that finds the address point nearest a tap.
 *
 * DOM-free. Positions are kept as offsets from the origin's own Mercator position, in
 * units of the whole world's width, so that 32-bit floats are precise to well under a
 * pixel at any zoom.
 */
import { type Block, type Dataset, type HexGrid, POINT_UNIT } from './data.ts';

/** Longitude → Mercator x, 0…1 across the world. */
export function mercatorX(lon: number): number {
  return (lon + 180) / 360;
}

/** Latitude → Mercator y, 0 at the top of the world map, 1 at the bottom. */
export function mercatorY(lat: number): number {
  const sin = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
}

export interface Projected {
  /** The Mercator position of the file's origin. */
  readonly originX: number;
  readonly originY: number;
  /** Every point as x, y offsets from the origin, in world widths. */
  readonly xy: Float32Array;
  /** The box around all points, as offsets. */
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

/** The offset of a position given in the file's units. */
export function offsetOf(data: Pick<Dataset, 'origin'>, ux: number, uy: number, originX: number, originY: number): [number, number] {
  return [
    mercatorX(data.origin[0] + ux * POINT_UNIT) - originX,
    mercatorY(data.origin[1] + uy * POINT_UNIT) - originY,
  ];
}

export function projectPoints(data: Pick<Dataset, 'origin' | 'points'>): Projected {
  const originX = mercatorX(data.origin[0]);
  const originY = mercatorY(data.origin[1]);
  const xy = new Float32Array(data.points.length);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  // Longitude is linear; latitude goes through the Mercator formula once per distinct value.
  const stepX = POINT_UNIT / 360;
  const cache = new Map<number, number>();
  for (let i = 0; i < data.points.length; i += 2) {
    const x = data.points[i]! * stepX;
    const uy = data.points[i + 1]!;
    let y = cache.get(uy);
    if (y === undefined) {
      y = mercatorY(data.origin[1] + uy * POINT_UNIT) - originY;
      cache.set(uy, y);
    }
    xy[i] = x;
    xy[i + 1] = y;
    // The box is around the positions as stored (32-bit), so that every point is inside it.
    const sx = xy[i]!;
    const sy = xy[i + 1]!;
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }
  if (data.points.length === 0) minX = minY = maxX = maxY = 0;
  return { originX, originY, xy, minX, minY, maxX, maxY };
}

/**
 * The six corners of a block in the file's units, starting at the northern one and going
 * clockwise. Two corners point north and south.
 */
export function hexCorners(block: Pick<Block, 'cx' | 'cy'>, hex: HexGrid): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < 6; k++) {
    const angle = (Math.PI / 180) * (90 - 60 * k);
    out.push([
      block.cx + (hex.r * Math.cos(angle)) / hex.mx / POINT_UNIT,
      block.cy + (hex.r * Math.sin(angle)) / hex.my / POINT_UNIT,
    ]);
  }
  return out;
}

/** The block whose hexagon holds a position (file units), or null. */
export function blockAt(blocks: readonly Block[], hex: HexGrid, ux: number, uy: number): Block | null {
  // In a regular grid of hexagons the one that holds a point is the one with the nearest centre.
  let best: Block | null = null;
  let bestDistance = Infinity;
  for (const block of blocks) {
    const dx = (ux - block.cx) * POINT_UNIT * hex.mx;
    const dy = (uy - block.cy) * POINT_UNIT * hex.my;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = block;
    }
  }
  if (!best) return null;
  // Inside the hexagon itself, not only nearest to it: a tap out in the open finds nothing.
  const dx = Math.abs((ux - best.cx) * POINT_UNIT * hex.mx);
  const dy = Math.abs((uy - best.cy) * POINT_UNIT * hex.my);
  const half = (Math.sqrt(3) / 2) * hex.r;
  const inside = dx <= half && dy <= hex.r - dx / Math.sqrt(3);
  return inside ? best : null;
}

export interface PointGrid {
  readonly cell: number;
  readonly minX: number;
  readonly minY: number;
  readonly columns: number;
  readonly rows: number;
  /** For cell c, its points are `items[start[c] … start[c + 1])`. */
  readonly start: Uint32Array;
  readonly items: Uint32Array;
}

/** Sort the points into square cells of `cell` world widths. */
export function buildGrid(projected: Projected, cell: number): PointGrid {
  const { xy, minX, minY, maxX, maxY } = projected;
  const columns = Math.max(1, Math.floor((maxX - minX) / cell) + 1);
  const rows = Math.max(1, Math.floor((maxY - minY) / cell) + 1);
  const count = xy.length / 2;
  const cellOf = new Uint32Array(count);
  const start = new Uint32Array(columns * rows + 1);
  for (let i = 0; i < count; i++) {
    const column = Math.max(0, Math.min(columns - 1, Math.floor((xy[2 * i]! - minX) / cell)));
    const row = Math.max(0, Math.min(rows - 1, Math.floor((xy[2 * i + 1]! - minY) / cell)));
    const c = row * columns + column;
    cellOf[i] = c;
    start[c + 1]!++;
  }
  for (let c = 0; c < columns * rows; c++) start[c + 1]! += start[c]!;
  const fill = start.slice(0, columns * rows);
  const items = new Uint32Array(count);
  for (let i = 0; i < count; i++) items[fill[cellOf[i]!]!++] = i;
  return { cell, minX, minY, columns, rows, start, items };
}

/** The index of the point nearest an offset position, no further away than `reach`; -1 when there is none. */
export function nearestPoint(grid: PointGrid, xy: Float32Array, x: number, y: number, reach: number): number {
  const c0 = Math.max(0, Math.floor((x - reach - grid.minX) / grid.cell));
  const c1 = Math.min(grid.columns - 1, Math.floor((x + reach - grid.minX) / grid.cell));
  const r0 = Math.max(0, Math.floor((y - reach - grid.minY) / grid.cell));
  const r1 = Math.min(grid.rows - 1, Math.floor((y + reach - grid.minY) / grid.cell));
  let best = -1;
  let bestDistance = reach * reach;
  for (let row = r0; row <= r1; row++) {
    for (let column = c0; column <= c1; column++) {
      const c = row * grid.columns + column;
      for (let k = grid.start[c]!; k < grid.start[c + 1]!; k++) {
        const i = grid.items[k]!;
        const dx = xy[2 * i]! - x;
        const dy = xy[2 * i + 1]! - y;
        const distance = dx * dx + dy * dy;
        if (distance <= bestDistance) {
          bestDistance = distance;
          best = i;
        }
      }
    }
  }
  return best;
}

/** The middle of each street, in metres east and north of the origin: x, y, x, y, … */
export function streetCentres(data: Pick<Dataset, 'streets' | 'points' | 'hex'>): Float64Array {
  const out = new Float64Array(data.streets.length * 2);
  for (const [s, street] of data.streets.entries()) {
    let x = 0;
    let y = 0;
    for (let i = street.first; i < street.first + street.count; i++) {
      x += data.points[2 * i]!;
      y += data.points[2 * i + 1]!;
    }
    const n = Math.max(1, street.count);
    out[2 * s] = (x / n) * POINT_UNIT * data.hex.mx;
    out[2 * s + 1] = (y / n) * POINT_UNIT * data.hex.my;
  }
  return out;
}

/** The `howMany` streets whose middles are nearest the middle of street `index`, nearest first. */
export function nearestStreets(centres: Float64Array, index: number, howMany: number): number[] {
  const x = centres[2 * index]!;
  const y = centres[2 * index + 1]!;
  const others: { s: number; d: number }[] = [];
  for (let s = 0; s < centres.length / 2; s++) {
    if (s === index) continue;
    others.push({ s, d: (centres[2 * s]! - x) ** 2 + (centres[2 * s + 1]! - y) ** 2 });
  }
  others.sort((a, b) => a.d - b.d || a.s - b.s);
  return others.slice(0, howMany).map((item) => item.s);
}
