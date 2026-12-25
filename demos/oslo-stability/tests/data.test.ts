import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DataError, decodePoints, findUnit, readDataset, tallyFor, unitsOf } from '../src/core/data.ts';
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
  // The second street starts again from its own first point, not from where the first ended. It lies in
  // two postcodes ("pa" is 0, 1, 0), and its points are put together by postcode: two in 0881, then one in 0880.
  assert.deepEqual([...data.points.slice(8, 14)], [400, 600, 440, 600, 420, 600]);
  assert.deepEqual([...data.pointStreet], [0, 0, 0, 0, 1, 1, 1, 2, 2]);
  assert.deepEqual(data.runs, [
    { street: 0, area: '0880', first: 0, count: 4 },
    { street: 1, area: '0881', first: 4, count: 2 },
    { street: 1, area: '0880', first: 6, count: 1 },
    { street: 2, area: '0881', first: 7, count: 2 },
  ]);
  assert.deepEqual([...data.pointRun], [0, 0, 0, 0, 1, 1, 2, 3, 3]);
  assert.deepEqual([data.streets[1]!.firstRun, data.streets[1]!.runCount], [1, 2]);
  // 1 July 2006 to 17 August 2026.
  assert.equal(data.registerYears, 20);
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
  assert.deepEqual(tallyFor(alfa, 'all'), { h: [3, 2, 1, 0, 0, 4], o: 0 });
  assert.deepEqual(tallyFor(alfa, 'house'), { h: [2, 1, 1, 0, 0, 2], o: 0 });
  assert.equal(tallyFor(alfa, 'row'), null);
  const small = findUnit(data, 'streets', 'aasen-gata')!;
  assert.equal(tallyFor(small, 'all'), null);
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

test('homes with no transfer since 2006 are read with their group, for all and per type', () => {
  const raw = sampleRaw() as { streets: Record<string, unknown>[] };
  raw.streets[0] = { ...raw.streets[0], n: 17, o: 7, ot: { house: 3, row: 2 } };
  const street = readDataset(raw).streets[0]!;
  assert.deepEqual(tallyFor(street, 'all'), { h: [3, 2, 1, 0, 0, 4], o: 7 });
  assert.deepEqual(tallyFor(street, 'house'), { h: [2, 1, 1, 0, 0, 2], o: 3 });
  // A count for a type the unit has no histogram for is not kept.
  assert.deepEqual(street.ot, { house: 3 });
});

test('the shipped file reads, agrees with itself, and holds nothing about a single home', (t) => {
  const data = shipped();
  if (!data) return t.skip('public/data/oslo.json has not been built yet');
  assert.equal(data.streets.length, data.coverage.streets);
  assert.equal(data.points.length / 2, data.streets.reduce((sum, street) => sum + street.count, 0));
  assert.equal(data.points.length / 2, data.runs.reduce((sum, run) => sum + run.count, 0));
  assert.equal(data.all.n, data.coverage.homes);
  const { own, section, share } = data.coverage.kinds;
  assert.equal(own + section + share, data.coverage.homes);
  const sum = (h: readonly number[]) => h.reduce((total: number, value: number) => total + value, 0);
  const areas = new Set(data.areas.map((area) => area.id));
  for (const run of data.runs) assert.ok(areas.has(run.area), `a point lies in postcode ${run.area}, which is not listed`);
  for (const level of ['areas', 'streets', 'blocks'] as const) {
    for (const unit of unitsOf(data, level)) {
      if (unit.h) {
        assert.equal(sum(unit.h) + unit.o, unit.n, `${level} ${unit.id}: the histogram, the undated homes and n agree`);
        assert.ok(unit.n >= 5, `${level} ${unit.id} has a figure for fewer than five homes`);
      }
      for (const [type, h] of Object.entries(unit.t)) {
        assert.ok(unit.h, `${level} ${unit.id} has a figure for ${type} but none of its own`);
        assert.ok(sum(h) + (unit.ot[type as keyof typeof unit.ot] ?? 0) >= 5, `${level} ${unit.id}: fewer than five ${type}`);
      }
    }
  }
});
