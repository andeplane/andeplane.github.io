import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findUnit } from '../src/core/data.ts';
import { DEFAULT_STATE } from '../src/core/state.ts';
import { derive, unitClass, unitReading } from '../src/core/view.ts';
import { sample } from './fixtures.ts';

test('a selection gives the figure for everything, the boundaries, the colours and the ranking', () => {
  const data = sample();
  const view = derive(data, { ...DEFAULT_STATE, level: 'streets', min: 5 });
  // 3 + 2 + 1 + 4 of 33 homes within 10 years.
  assert.deepEqual(view.overall, { changed: 10, n: 33, share: 10 / 33 });
  assert.deepEqual(view.bounds, [10, 20, 30, 40, 50]);
  // Alfaveien 10 of 10 (top class), Betaveien 0 of 21 (lowest), Åsen gata no figure.
  // One colour per run of points: Alfaveien, Betaveien's two stretches, Åsen gata.
  assert.deepEqual([...view.runClass], [5, 0, 0, -1]);
  assert.deepEqual(view.rows.map((row) => row.unit.id), ['betaveien', 'alfaveien']);
  assert.ok(view.overallMedian && !view.overallMedian.open);
});

test('on the Areas level every dot takes the colour of its own postcode', () => {
  const data = sample();
  const view = derive(data, { ...DEFAULT_STATE, level: 'areas' });
  // 0880: 10 of 20 = 50 % (top class); 0881: 0 of 13 (lowest). Betaveien has a stretch in each.
  assert.deepEqual([...view.runClass], [5, 0, 5, 0]);
  assert.deepEqual([...view.blockClass], [-1, -1]);
  const blocks = derive(data, { ...DEFAULT_STATE, level: 'blocks' });
  // The first block 6 of 6, the second 4 of 9 (44 %).
  assert.deepEqual([...blocks.blockClass], [5, 4]);
  assert.deepEqual([...blocks.runClass], [-1, -1, -1, -1]);
});

test('the years and the type move the figures, and the colours follow', () => {
  const data = sample();
  const one = derive(data, { ...DEFAULT_STATE, years: 1 });
  assert.deepEqual(one.overall, { changed: 3, n: 33, share: 3 / 33 });
  assert.deepEqual(one.bounds, [5, 10, 15, 20, 25]);
  const houses = derive(data, { ...DEFAULT_STATE, level: 'streets', type: 'house', min: 5 });
  assert.equal(houses.overall!.n, 13);
  assert.deepEqual([...houses.runClass], [5, -1, -1, -1]);
  const alfa = findUnit(data, 'streets', 'alfaveien')!;
  assert.deepEqual(unitReading(alfa, { type: 'house', years: 3 }), { changed: 4, n: 6, share: 4 / 6 });
  assert.equal(unitClass(findUnit(data, 'streets', 'aasen-gata')!, DEFAULT_STATE, [10, 20, 30, 40, 50]), -1);
});
