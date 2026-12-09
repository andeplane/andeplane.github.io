import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clockText, litFraction, moonDirection, skyState, sunDirection, transmittance } from '../src/sky.ts';

const len = (v: number[]) => Math.hypot(v[0], v[1], v[2]);

test('the sun rises in the east at 6, peaks at noon and sets in the west at 18', () => {
  const rise = sunDirection(6);
  const noon = sunDirection(12);
  const set = sunDirection(18);
  assert.ok(Math.abs(rise[1]) < 1e-9 && rise[0] > 0.8, 'rises on the horizon, to the east (+x)');
  assert.ok(Math.abs(set[1]) < 1e-9 && set[0] < -0.8, 'sets on the horizon, to the west (-x)');
  assert.ok(Math.abs((Math.asin(noon[1]) * 180) / Math.PI - 52) < 1e-6, 'climbs to 52 degrees');
  assert.ok(noon[2] < 0, 'stands over the sea, to the south, at noon');
  assert.ok(set[2] < 0, 'sets over the water, south of west');
  assert.ok(sunDirection(0)[1] < -0.7, 'is far below the horizon at midnight');
  for (let t = 0; t < 24; t += 0.37) {
    assert.ok(Math.abs(len(sunDirection(t)) - 1) < 1e-9);
    assert.ok(Math.abs(len(moonDirection(t)) - 1) < 1e-9);
  }
});

test('the moon is up through the night', () => {
  for (const t of [18, 20, 22, 0, 2, 4]) assert.ok(moonDirection(t)[1] > 0.05, `moon is up at ${t}:00`);
  assert.ok(moonDirection(12)[1] < 0, 'and down at noon');
});

test('air reddens low light and passes most of the light from overhead', () => {
  const high = transmittance([0, 1, 0]);
  const low = transmittance(sunDirection(17.9));
  assert.ok(high.every((v) => v > 0.6 && v <= 1), `overhead: ${high}`);
  assert.ok(low[0] > low[1] && low[1] > low[2], `low sun is red: ${low}`);
  assert.ok(low[0] < high[0], 'and dimmer');
  assert.deepEqual(transmittance([0, -1, 0]), [0, 0, 0], 'nothing comes through the planet');
});

test('the key light fades through zero when the sun hands over to the moon', () => {
  let previous = skyState(17);
  let handovers = 0;
  for (let t = 17; t <= 31; t += 0.004) {
    const s = skyState(t);
    const switched = s.keyDir[1] !== previous.keyDir[1] && Math.abs(s.keyDir[0] - previous.keyDir[0]) > 0.2;
    if (switched) {
      handovers++;
      const brightness = Math.max(...s.keyCol, ...previous.keyCol);
      assert.ok(brightness < 0.004, `light jumps at ${t.toFixed(2)} with brightness ${brightness}`);
    }
    assert.ok(s.keyCol.every((v) => v >= 0 && Number.isFinite(v)));
    if (Math.max(...s.keyCol) > 0) assert.ok(s.keyDir[1] > -0.05, 'a light that is on is not below the horizon');
    previous = s;
  }
  assert.equal(handovers, 2, 'sun to moon in the evening, moon to sun in the morning');
});

test('day is bright, night is dark, lamps and exposure follow', () => {
  const noon = skyState(12);
  const midnight = skyState(0);
  assert.equal(noon.night, 0);
  assert.equal(midnight.night, 1);
  assert.equal(noon.lamps, 0);
  assert.equal(midnight.lamps, 1);
  assert.ok(noon.keyCol[1] > 100 * midnight.keyCol[1], 'sunlight dwarfs moonlight');
  assert.ok(midnight.exposure > 8 * noon.exposure, 'the camera opens up at night');
  // Exposure never jumps.
  let last = skyState(0).exposure;
  for (let t = 0.01; t <= 24; t += 0.01) {
    const e = skyState(t).exposure;
    assert.ok(Math.abs(e - last) / last < 0.06, `exposure jumps at ${t}`);
    last = e;
  }
});

test('windows: more are lit in the evening than in the small hours, with no jump at midnight', () => {
  assert.ok(litFraction(20) > litFraction(3) + 0.3);
  assert.ok(litFraction(7) > litFraction(4));
  assert.ok(Math.abs(litFraction(23.999) - litFraction(0)) < 0.01);
  assert.ok(Math.abs(litFraction(11.999) - litFraction(12)) < 0.01);
  for (let t = 0; t < 24; t += 0.1) assert.ok(litFraction(t) > 0 && litFraction(t) < 1);
});

test('the clock reads hours and minutes and wraps', () => {
  assert.equal(clockText(0), '00:00');
  assert.equal(clockText(17.5), '17:30');
  assert.equal(clockText(24.25), '00:15');
  assert.equal(clockText(-1), '23:00');
});
