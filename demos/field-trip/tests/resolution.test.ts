import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Resolution } from '../src/resolution.ts';

const feed = (r: Resolution, ms: number, seconds: number) => {
  for (let t = 0; t < seconds * 1000; t += ms) r.frame(ms);
};

test('slow frames shrink the picture, down to the floor and no further', () => {
  const r = new Resolution(0.8);
  r.setRange(0.3, 1);
  feed(r, 40, 2);
  assert.ok(r.scale < 0.8);
  feed(r, 40, 30);
  assert.equal(r.scale, 0.3);
  assert.ok(r.atFloor);
  assert.ok(Math.abs(r.fps - 25) < 0.5);
});

test('fast frames grow it step by step, up to the ceiling', () => {
  const r = new Resolution(0.5);
  r.setRange(0.3, 1);
  feed(r, 16.7, 4);
  assert.ok(r.scale > 0.5 && r.scale < 0.7, `grows gently: ${r.scale}`);
  feed(r, 16.7, 60);
  assert.equal(r.scale, 1);
});

test('a step up that costs the frame rate is undone and not retried at once', () => {
  const r = new Resolution(0.5);
  r.setRange(0.3, 1);
  // The card manages 60 fps only up to a scale of 0.6.
  const cost = () => (r.scale > 0.6 ? 26 : 16.7);
  let changes = 0;
  let last = r.scale;
  for (let t = 0; t < 60000; ) {
    const ms = cost();
    r.frame(ms);
    t += ms;
    if (r.scale !== last) changes++;
    last = r.scale;
  }
  assert.ok(r.scale <= 0.66, `settles near what the card can do: ${r.scale}`);
  assert.ok(changes < 24, `does not flap: ${changes} changes in a minute`);
});

test('a pinned scale stays put and long gaps are ignored', () => {
  const r = new Resolution(0.5);
  r.fix(0.2);
  feed(r, 50, 5);
  assert.equal(r.scale, 0.2);
  const s = new Resolution(0.5);
  s.frame(5000);
  assert.equal(s.scale, 0.5);
});

test('a card that needs half a second per frame is still brought down to the floor', () => {
  const r = new Resolution(0.6);
  for (let i = 0; i < 12; i++) r.frame(500);
  assert.ok(r.fps < 3, `reports the real frame rate: ${r.fps}`);
  assert.ok(r.atFloor, `scale ${r.scale}`);
});
