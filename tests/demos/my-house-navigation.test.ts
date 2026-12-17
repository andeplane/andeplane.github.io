import assert from 'node:assert/strict';
import { test } from 'node:test';
import { move, start, views } from '../../demos/my-house/navigation.js';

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
  walk(hall, [[1.28, 8.79], [1.29, 10.90], [1.35, 11.49], [1.34, 12.67]]);
  walk(hall, [[1.46, 5], [2.58, 4.95]]);
  const vestibule = walk(hall, [[1.47, 5.02], [1.68, 4.09]]);
  walk(vestibule, [[2.61, 3.98]]);
  walk(vestibule, [[1.64, 3.13], [0.65, 2.49], [0.61, 0.86], [0.82, 0.86],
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
