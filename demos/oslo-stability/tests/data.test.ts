import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DataError, decodePoints, findUnit, histogramFor, readDataset, unitsOf } from '../src/core/data.ts';
import { sample, sampleRaw, shipped } from './fixtures.ts';

test('points are decoded from their steps', () => {
  const out = new Int32Array(10);
  decodePoints([100, 200, 10, 5, 10, 5, -30, 2], out, 2);
  assert.deepEqual([...out], [0, 0, 100, 200, 110, 205, 120, 210, 90, 212]);
});

test('every street keeps its own run of points, and each point knows its street', () => {
  const data = sample();
  assert.equal(data.points.length, 2 * (4 + 3 + 2));
  assert.deepEqual(data.streets.map((street) => [street.first, street.count]), [[0, 4], [4, 3], [7, 2]]);
  // The second street starts again from its own first point, not from where the first ended.
  assert.deepEqual([...data.points.slice(8, 14)], [400, 600, 420, 600, 440, 600]);
  assert.deepEqual([...data.pointStreet], [0, 0, 0, 0, 1, 1, 1, 2, 2]);
});

test('only types that occur among everything covered are offered', () => {
  const data = sample();
  assert.deepEqual(data.types, ['house', 'semi']);
  const raw = sampleRaw();
  (raw as { types: string[] }).types = ['semi'];
  assert.deepEqual(readDataset(raw).types, ['semi']);
});

test('a filter leaves the histogram of the type, or nothing', () => {
  const data = sample();
  const alfa = findUnit(data, 'streets', 'alfaveien')!;
  assert.deepEqual(histogramFor(alfa, 'all'), [3, 2, 1, 0, 0, 4]);
  assert.deepEqual(histogramFor(alfa, 'house'), [2, 1, 1, 0, 0, 2]);
  assert.equal(histogramFor(alfa, 'row'), null);
  const small = findUnit(data, 'streets', 'aasen-gata')!;
  assert.equal(histogramFor(small, 'all'), null);
  assert.equal(small.n, 2);
  assert.equal(findUnit(data, 'streets', 'nowhere'), null);
  assert.equal(findUnit(data, 'areas', null), null);
  assert.equal(unitsOf(data, 'blocks').length, 2);
});

test('a file in another form is refused, with a reason', () => {
  const broken: [string, (raw: Record<string, any>) => void][] = [
    ['asOf', (raw) => (raw.asOf = 'yesterday')],
    ['coverage', (raw) => delete raw.coverage],
    ['origin', (raw) => (raw.origin = [10.75])],
    ['all', (raw) => (raw.all.h = null)],
    ['streets', (raw) => delete raw.streets],
    ['pairs', (raw) => raw.streets[0].p.push(3)],
    ['whole number', (raw) => (raw.streets[0].p[0] = 1.5)],
    ['histogram', (raw) => (raw.streets[0].h = [1, -1])],
    ['twice', (raw) => (raw.streets[1].id = 'alfaveien')],
    ['point', (raw) => (raw.blocks[0].c = 'here')],
  ];
  for (const [what, change] of broken) {
    const raw = sampleRaw();
    change(raw);
    assert.throws(() => readDataset(raw), DataError, what);
  }
  assert.throws(() => readDataset(null), DataError);
  assert.throws(() => readDataset([]), DataError);
});

test('the shipped file reads, and holds nothing about a single home', (t) => {
  const data = shipped();
  if (!data) return t.skip('public/data/oslo.json has not been built yet');
  assert.equal(data.streets.length, data.coverage.streets);
  assert.equal(data.points.length / 2, data.streets.reduce((sum, street) => sum + street.count, 0));
  for (const level of ['areas', 'streets', 'blocks'] as const) {
    for (const unit of unitsOf(data, level)) {
      if (unit.h) {
        const n: number = unit.h.reduce((sum: number, value: number) => sum + value, 0);
        assert.equal(n, unit.n, `${level} ${unit.id}: the histogram and n agree`);
        assert.ok(n >= 5, `${level} ${unit.id} has a figure for fewer than five homes`);
      }
      for (const [type, h] of Object.entries(unit.t)) {
        assert.ok(unit.h, `${level} ${unit.id} has a figure for ${type} but none of its own`);
        assert.ok(h.reduce((sum, value) => sum + value, 0) >= 5, `${level} ${unit.id}: fewer than five ${type}`);
      }
    }
  }
});
