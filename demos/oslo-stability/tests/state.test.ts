import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_STATE, parseQuery, resolveState, sameState, toQuery } from '../src/core/state.ts';
import { sample } from './fixtures.ts';

test('the whole selection is in the address, always in the same order', () => {
  assert.equal(toQuery(DEFAULT_STATE), '?level=areas&years=10&type=all&sort=stable&min=30&new=out');
  assert.equal(
    toQuery({ level: 'areas', years: 3, type: 'semi', sel: '0880', sort: 'turnover', min: 5, fresh: 'in' }),
    '?level=areas&years=3&type=semi&sort=turnover&min=5&new=in&sel=0880',
  );
  assert.equal(toQuery({ ...DEFAULT_STATE, level: 'blocks', sel: 'b-11_11' }), '?level=blocks&years=10&type=all&sort=stable&min=30&new=out&sel=b-11_11');
});

test('an address is read back into the same selection', () => {
  const data = sample();
  const states = [
    DEFAULT_STATE,
    { level: 'streets', years: 1, type: 'house', sel: 'alfaveien', sort: 'turnover', min: 5, fresh: 'in' },
    { level: 'areas', years: 20, type: 'all', sel: '0881', sort: 'stable', min: 30, fresh: 'out' },
    { level: 'blocks', years: 7, type: 'semi', sel: 'b1_0', sort: 'stable', min: 5, fresh: 'out' },
    { level: 'streets', years: 10, type: 'all', sel: 'aasen-gata', sort: 'stable', min: 10, fresh: 'out' },
  ] as const;
  for (const state of states) {
    const back = resolveState(parseQuery(toQuery(state)), data);
    assert.ok(sameState(back, state), toQuery(state));
  }
});

test('what an address gets wrong is ignored, not shown as an error', () => {
  assert.deepEqual(parseQuery(''), {});
  assert.deepEqual(parseQuery('?level=planets&years=ten&type=castle&sort=best&min=7&utm_source=x'), {});
  assert.deepEqual([parseQuery('?min=30').min, parseQuery('?min=10').min, parseQuery('?min=5').min, parseQuery('?min=1').min], [30, 10, 5, undefined]);
  assert.deepEqual(parseQuery('?LEVEL=areas'), {});
  assert.deepEqual(parseQuery('?level=Areas&type=ROW&sort=Turnover'), { level: 'areas', type: 'row', sort: 'turnover' });
  // The years stay inside the control's range.
  assert.equal(parseQuery('?years=0').years, 1);
  assert.equal(parseQuery('?years=1').years, 1);
  assert.equal(parseQuery('?years=20').years, 20);
  assert.equal(parseQuery('?years=99').years, 20);
  assert.equal(parseQuery('?years=-3').years, undefined);
  assert.equal(parseQuery('?years=7.5').years, undefined);
  assert.equal(parseQuery(`?sel=${'x'.repeat(200)}`).sel, undefined);
});

test('a selection is checked against the data', () => {
  const data = sample();
  // A type the data does not hold becomes "all"; an id of another level is dropped.
  assert.equal(resolveState({ type: 'flat' }, data).type, 'all');
  assert.equal(resolveState({ type: 'semi' }, data).type, 'semi');
  assert.equal(resolveState({ level: 'areas', sel: 'alfaveien' }, data).sel, null);
  assert.equal(resolveState({ level: 'streets', sel: 'alfaveien' }, data).sel, 'alfaveien');
  assert.equal(resolveState({ sel: 'gone-street' }, data).sel, null);
  assert.deepEqual(resolveState({}, data), DEFAULT_STATE);
});
