import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POINT_UNIT } from '../src/core/data.ts';
import { blockAt, buildGrid, hexCorners, mercatorX, mercatorY, nearestPoint, nearestStreets, offsetOf, projectPoints, streetCentres } from '../src/core/geo.ts';
import { sample, shipped } from './fixtures.ts';

test('Web Mercator: the same numbers as the map library', () => {
  assert.equal(mercatorX(-180), 0);
  assert.equal(mercatorX(0), 0.5);
  assert.equal(mercatorY(0), 0.5);
  // 59.95° N, 10.75° E at zoom 0 (256 px world), as Leaflet's CRS.EPSG3857 projects it.
  assert.ok(Math.abs(mercatorX(10.75) * 256 - 135.6444) < 1e-3);
  // The textbook form of the same projection: y = (1 - ln(tan φ + sec φ) / π) / 2.
  for (const lat of [59.8, 59.95, 60.1, 0, -33.9]) {
    const phi = (lat * Math.PI) / 180;
    const expected = (1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2;
    assert.ok(Math.abs(mercatorY(lat) - expected) < 1e-12, `${lat}`);
  }
  // North is up: a higher latitude has a smaller y.
  assert.ok(mercatorY(60) < mercatorY(59.9));
});

test('points are placed to well under a pixel at the closest zoom', () => {
  const data = sample();
  const projected = projectPoints(data);
  const worldAtZoom19 = 256 * 2 ** 19;
  for (let i = 0; i < data.points.length; i += 2) {
    const lon = data.origin[0] + data.points[i]! * POINT_UNIT;
    const lat = data.origin[1] + data.points[i + 1]! * POINT_UNIT;
    const dx = (projected.originX + projected.xy[i]! - mercatorX(lon)) * worldAtZoom19;
    const dy = (projected.originY + projected.xy[i + 1]! - mercatorY(lat)) * worldAtZoom19;
    assert.ok(Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05, `${dx}, ${dy}`);
  }
  assert.ok(projected.minX <= projected.maxX && projected.minY <= projected.maxY);
  const [x, y] = offsetOf(data, 0, 0, projected.originX, projected.originY);
  assert.equal(x, 0);
  assert.equal(y, 0);
});

test('a block is a hexagon with corners to the north and south', () => {
  const data = sample();
  const block = data.blocks[0]!;
  const corners = hexCorners(block, data.hex);
  assert.equal(corners.length, 6);
  const metres = corners.map(([x, y]) => [(x - block.cx) * POINT_UNIT * data.hex.mx, (y - block.cy) * POINT_UNIT * data.hex.my]);
  // Every corner is 75 m from the centre; the first is due north, the fourth due south.
  for (const [x, y] of metres) assert.ok(Math.abs(Math.hypot(x!, y!) - 75) < 1e-6);
  assert.ok(Math.abs(metres[0]![0]!) < 1e-6 && Math.abs(metres[0]![1]! - 75) < 1e-6);
  assert.ok(Math.abs(metres[3]![0]!) < 1e-6 && Math.abs(metres[3]![1]! + 75) < 1e-6);
  // The flat sides are sqrt(3)/2 * 75 m east and west of the centre.
  assert.ok(Math.abs(metres[1]![0]! - 64.9519) < 1e-3);
});

test('a tap finds the hexagon it is in, and nothing outside every hexagon', () => {
  const data = sample();
  const toUnits = (mx: number, my: number): [number, number] => [mx / data.hex.mx / POINT_UNIT, my / data.hex.my / POINT_UNIT];
  const at = (mx: number, my: number) => blockAt(data.blocks, data.hex, ...toUnits(mx, my))?.id ?? null;
  assert.equal(at(0, 0), 'b0_0');
  assert.equal(at(0, 70), 'b0_0');
  assert.equal(at(60, 0), 'b0_0');
  // Past the flat side: the neighbour to the east (its centre is 130 m away).
  assert.equal(at(70, 0), 'b1_0');
  assert.equal(at(129.6, 0), 'b1_0');
  // Beside the northern corner the hexagon is narrow.
  assert.equal(at(40, 60), null);
  assert.equal(at(0, 80), null);
  assert.equal(at(-200, 0), null);
  assert.equal(blockAt([], data.hex, 0, 0), null);
});

test('the grid finds the nearest point within reach', () => {
  const data = sample();
  const projected = projectPoints(data);
  const grid = buildGrid(projected, 3e-6);
  const { xy } = projected;
  for (let i = 0; i < xy.length / 2; i++) {
    assert.equal(nearestPoint(grid, xy, xy[2 * i]!, xy[2 * i + 1]!, 1e-7), i, `point ${i} finds itself`);
  }
  // A little off the fifth point (the first of the second street) still finds it; far away finds nothing.
  assert.equal(nearestPoint(grid, xy, xy[8]! + 2e-8, xy[9]! - 2e-8, 1e-6), 4);
  assert.equal(data.pointStreet[4], 1);
  assert.equal(nearestPoint(grid, xy, xy[8]! + 5e-4, xy[9]!, 1e-6), -1);
  assert.equal(grid.items.length, xy.length / 2);
  assert.equal(grid.start[grid.start.length - 1], xy.length / 2);
});

test('the grid agrees with a plain search on the shipped points', (t) => {
  const data = shipped();
  if (!data) return t.skip('public/data/oslo.json has not been built yet');
  const projected = projectPoints(data);
  const grid = buildGrid(projected, 3e-6);
  const { xy } = projected;
  const count = xy.length / 2;
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let k = 0; k < 300; k++) {
    const x = projected.minX + random() * (projected.maxX - projected.minX);
    const y = projected.minY + random() * (projected.maxY - projected.minY);
    const reach = 4e-6;
    let best = -1;
    let bestDistance = reach * reach;
    for (let i = 0; i < count; i++) {
      const d = (xy[2 * i]! - x) ** 2 + (xy[2 * i + 1]! - y) ** 2;
      if (d <= bestDistance) {
        bestDistance = d;
        best = i;
      }
    }
    const found = nearestPoint(grid, xy, x, y, reach);
    if (best < 0) assert.equal(found, -1);
    else assert.equal((xy[2 * found]! - x) ** 2 + (xy[2 * found + 1]! - y) ** 2, bestDistance);
  }
});

test('the nearest streets are the nearest by the middle of their addresses', () => {
  const data = sample();
  const centres = streetCentres(data);
  assert.equal(centres.length, 6);
  // Alfaveien is around (105, 207) units, Betaveien around (420, 600), Åsen gata around (-47, -77).
  assert.deepEqual(nearestStreets(centres, 0, 5), [2, 1]);
  assert.deepEqual(nearestStreets(centres, 1, 1), [0]);
  assert.deepEqual(nearestStreets(centres, 2, 5), [0, 1]);
});
