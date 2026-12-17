import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaults, move, nearFridge, nearLaundry, nearVitrine, safePosition, start, views } from '../../demos/my-house/navigation.js';

type Point = { x: number; y: number; z: number };
type Waypoint = [x: number, depth: number];

function walk(position: Point, waypoints: Waypoint[]) {
  let point = position;
  for (const [x, depth] of waypoints) {
    point = move(point, x - point.x, -depth - point.z);
    assert.ok(Math.abs(point.x - x) < 0.001, `Reach x=${x} at depth ${depth}, got ${point.x}`);
    assert.ok(Math.abs(point.z + depth) < 0.001, `Reach depth ${depth} at x=${x}, got ${-point.z}`);
  }
  return point;
}

test('the stairs connect both floors in both directions', () => {
  const foot = walk(start, [[1.59, 2], [1.69, 3.76], [1.56, 4.94], [0.69, 5.42], [0.46, 5.56]]);
  const halfway = walk(foot, [[0.46, 6.90]]);
  assert.ok(halfway.y > 2.7 && halfway.y < 3);
  const upper = walk(halfway, [[0.46, 8.46]]);
  assert.equal(upper.y, 4.11);
  const lower = walk(upper, [[0.46, 5.46]]);
  assert.equal(lower.y, start.y);
});

test('the dining room opens onto the kitchen and lower hall', () => {
  walk(start, [[1.59, 2], [1.68, 3.87], [2.17, 4.19], [2.18, 5.30],
    [3.35, 5.30], [3.35, 6.3], [3.35, 7.5]]);
  walk(start, [[1.59, 2], [1.69, 3.76], [1.56, 4.94], [1.43, 5.77],
    [1.48, 7.09], [1.47, 8.55], [1.51, 9.30]]);
});

test('upper doors connect each modeled room and the balcony', () => {
  const hall = walk(views[1], [[0.64, 8.50], [1.35, 8.48], [1.43, 8.11]]);
  walk(hall, [[2.73, 8.11], [3.09, 8.28]]);
  walk(hall, [[1.28, 8.79], [1.29, 10.90], [1.35, 11.49], [1.16, 12.67]]);
  walk(hall, [[1.46, 5], [2.58, 4.95]]);
  const vestibule = walk(hall, [[1.47, 5.02], [1.68, 4.09]]);
  walk(vestibule, [[2.61, 3.98]]);
  walk(vestibule, [[1.64, 3.13], [1.64, 2.05], [0.65, 2.05], [0.61, 0.86], [0.82, 0.86],
    [0.82, 0.36], [1.10, 0.36], [1.71, 0.32], [1.71, -0.70], [2.67, -0.70]]);
});

test('substeps stop at walls and guardrails while allowing sliding', () => {
  const slide = move(views[2], 0.8, 1);
  assert.ok(slide.x > 3.3 && slide.z > 0.91 && slide.z < 1);
  const foyer = { x: 1.56, y: 4.11, z: -6.2 };
  const rail = move(foyer, -2, 0);
  assert.ok(rail.x >= 1.13 && rail.x < 1.18);
  assert.equal(rail.y, foyer.y);
  const balcony = move(views[2], 0, 15);
  assert.ok(balcony.z > 0.91 && balcony.z < 1);
  assert.ok(move(start, -40, 0).x > 1);
});

test('garden threshold works in both directions, with walls on either side', () => {
  const outside = walk(start, [[1.94, 1], [1.94, -0.8], [1.94, -5.78], [2.04, -5.78]]);
  assert.ok(outside.y < start.y);
  assert.equal(walk(outside, [[1.94, -0.8], [1.94, 1]]).y, start.y);
  const bare = { ...defaults, permanent: false };
  for (const x of [1.4, 2.7]) assert.ok(move({ ...start, x }, 0, 2, bare).z < 0);
  assert.ok(move(outside, 0, 20, bare).z < 10.2);
});

test('objects block the viewer only while visible, independently of the structure', () => {
  const bare = { ...defaults, permanent: false };
  const festive = { ...defaults, christmas: true };
  const byTree = { ...start, x: 1.8, z: -3 };
  const insideTree = move(byTree, -1, 0);
  assert.ok(insideTree.x < 1);
  assert.ok(move(byTree, -1, 0, festive).x > 1.55);
  assert.equal(safePosition(insideTree, festive), start);
  const byTable = { ...start, x: 1.8, z: -1.8 };
  assert.ok(move(byTable, 1, 0).x < 2.2);
  assert.ok(move(byTable, 1, 0, bare).x > 2.7);
  assert.ok(move({ ...start, x: 2, z: -5 }, 0, -1, bare).z > -5.55);
  assert.ok(move({ ...start, x: 1.6, z: -7 }, 1.7, 0, bare).x < 2.2);
  assert.ok(move({ ...views[1], x: 1.6, z: -2.5 }, -1.7, 0, bare).x > 1.14);
});

test('fridge door swings clear of the viewer and blocks the end of the aisle', () => {
  const kitchen = views.find(view => view.name === 'Kitchen')!;
  const open = { ...defaults, fridgeOpen: true };
  assert.ok(nearFridge(kitchen));
  assert.ok(!nearFridge({ ...kitchen, y: views[1].y }));
  const atDoor = move(kitchen, 0, -1.8);
  assert.ok(atDoor.z < -8.15);
  assert.equal(safePosition(atDoor, open, true), kitchen);
  assert.ok(move(kitchen, 0, -1.8, open).z > -8.11);
});

test('every room shortcut lands clear of all visible obstacles', () => {
  for (const view of views) {
    assert.equal(safePosition(view, { ...defaults, christmas: true, fridgeOpen: true }), view, view.name);
  }
});

test('the new bath connects to the lower hall and its laundry closet', () => {
  const hall = { ...start, x: 1.52, z: -9.0 };
  const bath = walk(hall, [[1.52, 9.56], [2.04, 9.56], [3.4, 9.69]]);
  assert.ok(nearLaundry(bath));
  assert.ok(move(bath, 0, 2).z < -9.25);
  assert.ok(move(hall, 1, 0, { ...defaults, permanent: false }).x < 2.1);
  assert.ok(nearVitrine(views.find(view => view.name === 'Dining area')!));
});
