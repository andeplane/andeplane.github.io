import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bars, changedWithin, homes, median, oneMore, percent, reading } from '../src/core/measure.ts';
import { firstEdition } from './fixtures.ts';

test('homes that changed hands within N years are the first N bins', () => {
  const h = [3, 2, 1, 0, 0, 4];
  assert.equal(homes(h), 10);
  assert.equal(changedWithin(h, 1), 3);
  assert.equal(changedWithin(h, 3), 6);
  assert.equal(changedWithin(h, 5), 6);
  assert.equal(changedWithin(h, 6), 10);
  // The histogram's trailing zeros are cut: looking further back than it reaches adds nothing.
  assert.equal(changedWithin(h, 20), 10);
  assert.deepEqual(reading({ h, o: 0 }, 3), { changed: 6, n: 10, share: 0.6 });
  assert.equal(reading(null, 3), null);
  assert.equal(reading({ h: [], o: 0 }, 3), null);
  assert.equal(reading({ h: [0, 0], o: 0 }, 3), null);
  // Homes with no transfer since 2006 are in the count and never among those that changed hands.
  assert.deepEqual(reading({ h, o: 10 }, 3), { changed: 6, n: 20, share: 0.3 });
  assert.deepEqual(reading({ h, o: 10 }, 20), { changed: 10, n: 20, share: 0.5 });
  assert.deepEqual(reading({ h: [], o: 7 }, 20), { changed: 0, n: 7, share: 0 });
});

test('the median is interpolated inside the year that holds the middle home', () => {
  // Ten homes, all in year 4: the middle is half-way through it.
  assert.deepEqual(median({ h: [0, 0, 0, 0, 10], o: 0 }, 20), { years: 4.5, open: false });
  // 4 homes in year 0 and 4 in year 10: the 4th home ends year 0.
  assert.deepEqual(median({ h: [4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], o: 0 }, 20), { years: 1, open: false });
  // 2 + 6 + 2: the middle (5 of 10) is half-way through the six of year 1.
  assert.deepEqual(median({ h: [2, 6, 2], o: 0 }, 20), { years: 1.5, open: false });
  assert.equal(median(null, 20), null);
  assert.equal(median({ h: [], o: 0 }, 20), null);
});

test('a median in the open last bin is "60 or more"', () => {
  const h = new Array(61).fill(0);
  h[60] = 7;
  h[3] = 2;
  assert.deepEqual(median({ h, o: 0 }, 20), { years: 60, open: true });
});

test('a median among the homes with no transfer since the register began is "more than"', () => {
  // 10 dated homes, all within 5 years, and 12 with no transfer since 2006: the middle home is one of the 12.
  assert.deepEqual(median({ h: [2, 2, 2, 2, 2], o: 12 }, 20), { years: 20, open: true });
  // With 8 of them the middle (9 of 18) is a dated home.
  assert.deepEqual(median({ h: [2, 2, 2, 2, 2], o: 8 }, 20), { years: 4.5, open: false });
  // Dated homes older than the register's start do not help: where the undated ones stand among them is unknown.
  const h = new Array(31).fill(0);
  h[1] = 4;
  h[30] = 5;
  assert.deepEqual(median({ h, o: 1 }, 20), { years: 20, open: true });
  assert.deepEqual(median({ h, o: 0 }, 20), { years: 30.1, open: false });
  // Without any such home the register plays no part.
  assert.deepEqual(median({ h: [0, 0, 0, 0, 10], o: 0 }, 2), { years: 4.5, open: false });
});

test('one more transfer: the honest line on small numbers', () => {
  assert.deepEqual(oneMore(5, 35), { from: 14, to: 17, direction: 'more' });
  assert.deepEqual(oneMore(2, 16), { from: 13, to: 19, direction: 'more' });
  // Every home already counted: the sentence turns round.
  assert.deepEqual(oneMore(6, 6), { from: 100, to: 83, direction: 'fewer' });
  assert.equal(oneMore(0, 0), null);
  assert.equal(percent(0.334), 33);
});

test('the chart has twelve five-year bars and the open one, and splits the bar the years cut through', () => {
  const h = [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4];
  const seven = bars(h, 7);
  assert.equal(seven.length, 13);
  assert.deepEqual(seven[0], { from: 0, to: 5, homes: 5, within: 5 });
  assert.deepEqual(seven[1], { from: 5, to: 10, homes: 10, within: 4 });
  assert.deepEqual(seven[12], { from: 60, to: null, homes: 4, within: 0 });
  assert.equal(seven.reduce((sum, bar) => sum + bar.homes, 0), homes(h));
  assert.equal(seven.reduce((sum, bar) => sum + bar.within, 0), changedWithin(h, 7));
});

test('the first edition gives the independently computed check values (55 streets, 17 August 2026)', () => {
  const first = firstEdition();
  const all = first.all!;
  assert.equal(homes(all), 1220);
  // Share within 3, 5, 10 and 20 years: 9.5, 17.9, 33.4 and 63.4 %.
  for (const [years, expected] of [[3, 9.5], [5, 17.9], [10, 33.4], [20, 63.4]] as const) {
    const value = reading({ h: all, o: 0 }, years)!;
    assert.equal(Math.round(value.share * 1000) / 10, expected, `within ${years} years`);
  }
  // The exact median is 15.2 years; from whole years it comes out within a month or two of it.
  const middle = median({ h: all, o: 0 }, 20)!;
  assert.ok(Math.abs(middle.years - 15.2) < 0.15, `median ${middle.years}`);
  const within10 = (id: string) => {
    const value = reading({ h: first[id]!, o: 0 }, 10)!;
    return [value.changed, value.n];
  };
  assert.deepEqual(within10('aamotveien'), [5, 35]);
  assert.deepEqual(within10('staudeveien'), [2, 16]);
  assert.deepEqual(within10('lersolveien'), [9, 14]);
  assert.deepEqual(within10('0880'), [74, 241]);
  assert.deepEqual(within10('0855'), [36, 88]);
});
