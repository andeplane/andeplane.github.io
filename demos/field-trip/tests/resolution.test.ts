import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Resolution } from '../src/resolution.ts';

// A pretend device: graphics work grows with the pixel count, and frames are shown on
// the display's rhythm (16.7 ms, or 33.3 ms where the browser holds the page back).
interface Device {
  /** Milliseconds of work at scale 1. */
  full: number;
  /** Fixed milliseconds per frame, whatever the resolution. */
  fixed?: number;
  tick?: number;
}
const work = (d: Device, scale: number) => (d.fixed ?? 0.8) + d.full * scale * scale;
const interval = (d: Device, w: number) => Math.max(1, Math.ceil(w / (d.tick ?? 16.7))) * (d.tick ?? 16.7);

function run(r: Resolution, d: Device, seconds: number): number {
  let changes = 0;
  let last = r.scale;
  for (let t = 0; t < seconds * 1000; ) {
    const w = work(d, r.scale);
    const dt = interval(d, w);
    r.frame(dt, w);
    t += dt;
    if (r.scale !== last) changes++;
    last = r.scale;
  }
  return changes;
}

const medium = (initial: number) => {
  const r = new Resolution(initial);
  r.setRange(0.4, 0.55, 1.25);
  return r;
};

test('a strong card is given the sharpest picture within three seconds', () => {
  const r = medium(0.6);
  run(r, { full: 4 }, 3);
  assert.equal(r.scale, 1.25);
  assert.equal(r.target, 60);
  assert.ok(Math.abs(r.fps - 60) < 1);
});

test('a middling card settles where it holds 60 frames per second, without flapping', () => {
  const r = medium(0.6);
  const d = { full: 22 };
  run(r, d, 5);
  const changes = run(r, d, 60);
  assert.equal(r.target, 60);
  assert.ok(r.scale >= 0.6 && r.scale < 0.74, `scale ${r.scale}`);
  assert.ok(work(d, r.scale) < 12.5, `work ${work(d, r.scale)}`);
  assert.ok(changes <= 2, `${changes} changes in a minute`);
});

test('a phone that would need a blurry picture for 60 gets a sharper one at 30 instead', () => {
  const r = new Resolution(0.45);
  r.setRange(0.35, 0.5, 0.8);
  const d = { full: 70 };
  run(r, d, 5);
  const changes = run(r, d, 60);
  assert.equal(r.target, 30);
  assert.ok(r.scale > 0.5 && r.scale < 0.62, `scale ${r.scale}`);
  assert.ok(Math.abs(r.fps - 30) < 1, `fps ${r.fps}`);
  assert.ok(changes <= 2, `${changes} changes in a minute`);
});

test('a page held at 30 frames per second by the browser is not mistaken for a slow card', () => {
  const r = medium(0.6);
  run(r, { full: 6, tick: 33.3 }, 4);
  assert.equal(r.scale, 1.25);
  assert.equal(r.target, 60);
});

test('a hopeless card goes to the floor at once, reports its real frame rate and says so', () => {
  const r = medium(0.6);
  run(r, { full: 3000 }, 6);
  assert.equal(r.scale, 0.4);
  assert.ok(r.atFloor);
  assert.ok(r.fps < 3, `fps ${r.fps}`);
});

test('when the scene gets cheaper again the picture sharpens again', () => {
  const r = medium(0.6);
  run(r, { full: 60 }, 6);
  const low = r.scale;
  run(r, { full: 10 }, 4);
  assert.ok(r.scale > low * 1.5, `${low} -> ${r.scale}`);
  assert.equal(r.target, 60);
});

test('work the measurement cannot see still brings the resolution down', () => {
  const r = medium(1);
  // The driver reports no work, but frames take 80 ms above scale 0.7.
  for (let t = 0; t < 8000; ) {
    const dt = r.scale > 0.7 ? 80 : 16.7;
    r.frame(dt, 0.5);
    t += dt;
  }
  assert.ok(r.scale < 0.95, `scale ${r.scale}`);
});

test('a pinned scale stays put and long gaps are ignored', () => {
  const r = new Resolution(0.5);
  r.fix(0.2);
  run(r, { full: 500 }, 5);
  assert.equal(r.scale, 0.2);
  const s = new Resolution(0.5);
  for (let i = 0; i < 20; i++) s.frame(5000, 5000);
  assert.equal(s.scale, 0.5);
});
