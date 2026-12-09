// The world's layout lives in the shaders; the page mirrors a few of its numbers.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { BLOCK, CEILING, CITY_LEVEL } from '../src/world.ts';

const shader = (name: string) => readFileSync(new URL(`../src/shaders/${name}`, import.meta.url), 'utf8');
const constant = (src: string, name: string) => {
  const m = src.match(new RegExp(`const float ${name} = ([0-9.]+);`));
  assert.ok(m, `${name} not found`);
  return Number(m[1]);
};

test('constants mirrored in world.ts match the shaders', () => {
  const terrain = shader('terrain.glsl');
  assert.equal(constant(terrain, 'BLK'), BLOCK);
  assert.equal(constant(terrain, 'CITY_Y'), CITY_LEVEL);
  assert.ok(CEILING < constant(shader('sky.glsl'), 'CLOUD_Y'), 'the player stays under the cloud deck');
  assert.ok(CEILING > constant(terrain, 'WORLD_TOP'), 'and can fly over every summit');
});

test('traffic takes turns: platoons on crossing streets never share a junction', () => {
  const cars = shader('cars.glsl');
  const slot = constant(cars, 'SLOT');
  const lane = constant(cars, 'LANE');
  // A platoon is four slots long; cars are 4.7 m long and the roadway is 14 m wide.
  const carHalf = 2.35;
  const roadHalf = 7;
  const first = slot / 2 - carHalf;
  const last = 3.5 * slot + carHalf;
  const busy = last - first + 2 * roadHalf;
  assert.ok(busy < BLOCK / 2, `a platoon occupies a junction for ${busy} m of travel, and has ${BLOCK / 2}`);
  assert.ok(lane > 0.95 + 0.9, 'lanes are wide enough for cars to pass each other');
});

test('shaders avoid words that GLSL ES reserves', () => {
  const reserved = ['half', 'input', 'output', 'filter', 'sample', 'common', 'active', 'fixed', 'long', 'short', 'double', 'cast', 'namespace', 'using', 'patch', 'resource', 'packed', 'union', 'enum', 'class', 'template', 'this', 'goto', 'inline', 'public', 'static', 'extern', 'interface', 'asm', 'superp', 'partition', 'volatile', 'external', 'noinline', 'typedef', 'unsigned', 'sizeof'];
  const dir = new URL('../src/shaders/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const code = readFileSync(new URL(file, dir), 'utf8').replace(/\/\/[^\n]*/g, '');
    for (const word of reserved) {
      assert.ok(!new RegExp(`\\b(float|int|vec[234]|bool|mat[234])\\s+${word}\\b`).test(code), `${file} declares a variable named "${word}"`);
    }
  }
});
