import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cameraBasis } from '../src/camera.ts';
import { BODY_RADIUS, EYE_HEIGHT, SWIM_EYE, look, probes, setMode, step, type Controls, type Player, type Surroundings } from '../src/player.ts';

const still: Controls = { forward: 0, strafe: 0, rise: 0, fast: false, jump: false };
const limits = { ceiling: 2300 };
const open = (floor: number): Surroundings => ({ dist: 5, normal: [0, 1, 0], floor, ground: floor });
const walker = (): Player => ({ pos: [0, 10 + EYE_HEIGHT, 0], vel: [0, 0, 0], yaw: 0, pitch: 0, mode: 'walk', onGround: true });
const run = (p: Player, c: Controls, around: (p: Player) => Surroundings, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) step(p, c, around(p), 1 / 60, limits);
};

test('the camera frame: yaw 0 looks north with east on the right, and pitch looks up', () => {
  const whole = (v: number[]) => v.map((x) => Math.round(x) + 0);
  const north = cameraBasis(0, 0);
  assert.deepEqual(whole(north.forward), [0, 0, 1]);
  assert.deepEqual(whole(north.right), [1, 0, 0]);
  assert.deepEqual(whole(north.up), [0, 1, 0]);
  const east = cameraBasis(Math.PI / 2, 0);
  assert.deepEqual(whole(east.forward), [1, 0, 0]);
  assert.deepEqual(whole(east.right), [0, 0, -1], 'facing east, right is south');
  assert.ok(cameraBasis(0.3, 0.4).forward[1] > 0, 'positive pitch looks up');
  assert.ok(cameraBasis(1.1, 0.7).up[1] > 0, 'up stays up');
});

test('walking: forward follows the view, right is screen-right', () => {
  const p = walker();
  run(p, { ...still, forward: 1 }, () => open(10), 1);
  assert.ok(p.pos[2] > 3 && Math.abs(p.pos[0]) < 1e-6, 'forward at yaw 0 goes north');
  const q = walker();
  run(q, { ...still, strafe: 1 }, () => open(10), 1);
  assert.ok(q.pos[0] > 3 && Math.abs(q.pos[2]) < 1e-6, 'strafing right at yaw 0 goes east');
  const r = walker();
  look(r, Math.PI / 2, 0);
  run(r, { ...still, forward: 1 }, () => open(10), 1);
  assert.ok(r.pos[0] > 3 && Math.abs(r.pos[2]) < 1e-6, 'after turning right, forward goes east');
});

test('walking: the eye rides at eye height, falls, lands and jumps', () => {
  const p = walker();
  p.pos[1] = 40;
  p.onGround = false;
  run(p, still, () => open(10), 4);
  assert.ok(Math.abs(p.pos[1] - (10 + EYE_HEIGHT)) < 1e-6, 'lands on the floor');
  assert.ok(p.onGround);
  let top = 0;
  step(p, { ...still, jump: true }, open(10), 1 / 60, limits);
  for (let i = 0; i < 120; i++) {
    step(p, still, open(10), 1 / 60, limits);
    top = Math.max(top, p.pos[1]);
  }
  assert.ok(top > 10 + EYE_HEIGHT + 0.8, 'a jump leaves the ground');
  assert.ok(p.onGround && Math.abs(p.pos[1] - (10 + EYE_HEIGHT)) < 1e-6, 'and comes back');
});

test('walking: follows slopes both ways and never sinks into deep water', () => {
  const slope = (k: number) => (p: Player) => open(10 + k * p.pos[2]);
  const up = walker();
  run(up, { ...still, forward: 1 }, slope(0.3), 2);
  assert.ok(Math.abs(up.pos[1] - (10 + 0.3 * up.pos[2] + EYE_HEIGHT)) < 0.25, 'climbs');
  const down = walker();
  run(down, { ...still, forward: 1 }, slope(-0.3), 2);
  assert.ok(down.onGround, 'stays on the ground going downhill');
  assert.ok(Math.abs(down.pos[1] - (10 - 0.3 * down.pos[2] + EYE_HEIGHT)) < 0.25);
  const sea = walker();
  run(sea, still, () => open(-30), 5);
  assert.ok(Math.abs(sea.pos[1] - SWIM_EYE) < 1e-6, 'floats with the eye just above the water');
});

test('walking: a wall pushes the body back out and stops it', () => {
  const p = walker();
  // A wall facing south (normal -z) that the chest is 0.1 m inside of.
  const wall: Surroundings = { dist: BODY_RADIUS - 0.1, normal: [0, 0, -1], floor: 10, ground: 10 };
  p.vel = [0, 0, 5];
  step(p, { ...still, forward: 1 }, wall, 1 / 60, limits);
  assert.ok(p.vel[2] <= 1e-9, 'no speed into the wall');
  const before = walker();
  before.vel = [0, 0, 5];
  step(before, { ...still, forward: 1 }, open(10), 1 / 60, limits);
  assert.ok(p.pos[2] < before.pos[2] - 0.09, 'pushed back');
});

test('flying: climbs when looking up, rises on its own axis, respects ground and ceiling', () => {
  const p = walker();
  setMode(p, 'fly');
  look(p, 0, 0.6);
  run(p, { ...still, forward: 1 }, () => open(10), 2);
  assert.ok(p.pos[1] > 30 && p.pos[2] > 30, 'forward follows the view');
  const q = walker();
  setMode(q, 'fly');
  run(q, { ...still, rise: -1 }, () => open(10), 3);
  assert.ok(q.pos[1] >= 10 + 1.19, 'cannot sink into the ground');
  const r = walker();
  setMode(r, 'fly');
  r.pos[1] = 2290;
  run(r, { ...still, rise: 1 }, () => open(10), 3);
  assert.equal(r.pos[1], 2300);
  const [body, head] = probes(r);
  assert.deepEqual(body, head, 'when flying, both probes are at the eye');
});

test('looking: pitch stops short of straight up and down', () => {
  const p = walker();
  look(p, 0, 10);
  assert.ok(p.pitch < Math.PI / 2 && p.pitch > 1.5);
  look(p, 0, -20);
  assert.ok(p.pitch > -Math.PI / 2 && p.pitch < -1.5);
});
