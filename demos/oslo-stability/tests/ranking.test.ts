import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOW_MIN, MINS, ends, fold, leftOut, mostlyNew, rank, search, searchIndex } from '../src/core/ranking.ts';

/** The tests rank from ten homes, one of the three settings. */
const DEFAULT_MIN = 10;
import { sample, sampleRaw } from './fixtures.ts';
import { readDataset } from '../src/core/data.ts';

/** Streets made for the purpose: `[name, changed within 10 years, homes]`. */
function streets(rows: [string, number, number][]) {
  const raw = sampleRaw();
  raw.streets = rows.map(([name, changed, n], index) => {
    const h = new Array(12).fill(0);
    h[0] = changed;
    h[11] = n - changed;
    return { id: `s${index}`, name, area: ['0880'], h: n >= 5 ? h : null, n, t: {}, addr: n, p: [index, index] };
  });
  return readDataset(raw).streets;
}

test('most stable first: by share, then more homes, then by name in Norwegian order', () => {
  const list = streets([
    ['Åsveien', 0, 12],
    ['Bakken', 0, 20],
    ['Ørnestien', 5, 10],
    ['Alfaveien', 0, 12],
    ['Dalen', 2, 16],
    ['Zoo', 1, 8],
    ['Liten', 1, 3],
  ]);
  const rows = rank(list, 'all', 10, DEFAULT_MIN, 'stable');
  assert.deepEqual(rows.map((row) => 'name' in row.unit && row.unit.name), ['Bakken', 'Alfaveien', 'Åsveien', 'Dalen', 'Ørnestien']);
  assert.deepEqual(rows.map((row) => row.place), [1, 1, 1, 4, 5]);
  assert.deepEqual(rows.map((row) => row.tied), [true, true, true, false, false]);
  assert.deepEqual(rows[3]!.reading, { changed: 2, n: 16, share: 0.125 });
});

test('most turnover first turns the shares round, not the tie-breaks', () => {
  const list = streets([
    ['A', 5, 10],
    ['B', 10, 20],
    ['C', 1, 10],
  ]);
  const rows = rank(list, 'all', 10, DEFAULT_MIN, 'turnover');
  assert.deepEqual(rows.map((row) => 'name' in row.unit && row.unit.name), ['B', 'A', 'C']);
  assert.deepEqual(rows.map((row) => row.place), [1, 1, 3]);
});

test('very small streets are skipped unless the minimum is lowered to 5, and never below it', () => {
  const list = streets([
    ['Stor', 1, 10],
    ['Middels', 0, 9],
    ['Fem', 5, 5],
    ['Fire', 4, 4],
  ]);
  assert.deepEqual(rank(list, 'all', 10, DEFAULT_MIN, 'stable').map((row) => row.reading.n), [10]);
  assert.deepEqual(rank(list, 'all', 10, LOW_MIN, 'stable').map((row) => row.reading.n), [9, 10, 5]);
  // No figure at all for fewer than five: nothing to rank, whatever the minimum.
  assert.equal(rank(list, 'all', 10, 1, 'stable').length, 3);
});

test('the ranking has three settings for its smallest unit', () => {
  assert.deepEqual([...MINS], [30, 10, 5]);
});

test('the years change the order', () => {
  const data = sample();
  const one = rank(data.streets, 'all', 1, 5, 'stable').map((row) => row.unit.id);
  const twenty = rank(data.streets, 'all', 20, 5, 'stable').map((row) => row.unit.id);
  assert.deepEqual(one, ['betaveien', 'alfaveien']);
  assert.deepEqual(twenty, ['betaveien', 'alfaveien']);
  assert.deepEqual(rank(data.streets, 'all', 11, 5, 'stable').map((row) => [row.reading.changed, row.reading.n]), [[5, 21], [10, 10]]);
  // A type filter keeps only units with a figure for the type.
  assert.deepEqual(rank(data.streets, 'house', 10, 5, 'stable').map((row) => [row.unit.id, row.reading.n]), [['alfaveien', 6]]);
});

test('the two ends are the same two streets whichever way the list is sorted', () => {
  const list = streets([
    ['A', 0, 10],
    ['B', 0, 30],
    ['C', 3, 10],
    ['D', 9, 10],
    ['E', 18, 20],
  ]);
  for (const sort of ['stable', 'turnover'] as const) {
    const both = ends(rank(list, 'all', 10, DEFAULT_MIN, sort), sort)!;
    assert.equal('name' in both.stable.row.unit && both.stable.row.unit.name, 'B', sort);
    assert.equal(both.stable.sharedBy, 2);
    assert.equal('name' in both.turnover.row.unit && both.turnover.row.unit.name, 'E', sort);
    assert.equal(both.turnover.sharedBy, 2);
  }
  // Nothing to tell apart: no ends.
  assert.equal(ends(rank(streets([['A', 1, 10], ['B', 2, 20]]), 'all', 10, DEFAULT_MIN, 'stable'), 'stable'), null);
  assert.equal(ends([], 'stable'), null);
});

test('search folds Norwegian letters and finds areas and blocks by their streets', () => {
  assert.equal(fold('Åmotveien'), 'amotveien');
  assert.equal(fold('Øvre Langås vei'), 'ovre langas vei');
  assert.equal(fold('  John Colletts allé '), 'john colletts alle');
  assert.equal(fold('Nils Lauritssøns vei 12'), 'nils lauritssons vei 12');
  const data = sample();
  const all = rank(data.streets, 'all', 10, 5, 'stable');
  const index = searchIndex(data, 'streets');
  assert.deepEqual(search(all, index, 'ALFA').map((row) => row.unit.id), ['alfaveien']);
  assert.deepEqual(search(all, index, '0880').map((row) => row.unit.id), ['betaveien', 'alfaveien']);
  assert.deepEqual(search(all, index, 'veien 0881').map((row) => row.unit.id), ['betaveien']);
  assert.equal(search(all, index, 'zzz').length, 0);
  assert.equal(search(all, index, '   ').length, 2);
  // A postcode is found by any street in it, a block by the streets through it.
  const areas = rank(data.areas, 'all', 10, 5, 'stable');
  assert.deepEqual(search(areas, searchIndex(data, 'areas'), 'åsen').map((row) => row.unit.id), ['0881']);
  const blocks = rank(data.blocks, 'all', 10, 5, 'stable');
  assert.deepEqual(search(blocks, searchIndex(data, 'blocks'), 'beta').map((row) => row.unit.id), ['b1_0']);
});

test('what the ranking leaves out is counted', () => {
  const data = sample();
  assert.deepEqual(leftOut(data, 'streets', 'all', 10), { tooSmall: 0, noFigure: 1, mostlyNew: 0 });
  assert.deepEqual(leftOut(data, 'streets', 'all', 11), { tooSmall: 1, noFigure: 1, mostlyNew: 0 });
  assert.deepEqual(leftOut(data, 'streets', 'house', 10), { tooSmall: 1, noFigure: 2, mostlyNew: 0 });
  assert.deepEqual(leftOut(data, 'blocks', 'all', 10), { tooSmall: 2, noFigure: 0, mostlyNew: 0 });
});

test('a street whose homes are mostly in new buildings is marked, and can be left out', () => {
  const raw = sampleRaw() as { streets: Record<string, unknown>[] };
  raw.streets[0] = { ...raw.streets[0], new: 5 }; // Alfaveien: 5 of its 10 homes
  raw.streets[1] = { ...raw.streets[1], new: 10 }; // Betaveien: 10 of 21
  const data = readDataset(raw);
  assert.deepEqual(data.streets.map(mostlyNew), [true, false, false]);
  assert.deepEqual(rank(data.streets, 'all', 10, 5, 'turnover').map((row) => row.unit.id), ['alfaveien', 'betaveien']);
  assert.deepEqual(rank(data.streets, 'all', 10, 5, 'turnover', true).map((row) => row.unit.id), ['betaveien']);
  assert.equal(leftOut(data, 'streets', 'all', 5).mostlyNew, 1);
});
