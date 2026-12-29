import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { reportUsage } from '../src/core/usage.ts';

test('an event is passed on with its properties', () => {
  const sent: unknown[] = [];
  reportUsage((event, properties) => sent.push([event, properties]), 'Level Changed', { level: 'areas', years: 10, type: 'all' });
  assert.deepEqual(sent, [['Level Changed', { level: 'areas', years: 10, type: 'all' }]]);
});

test('statistics never get in the way of the page', () => {
  assert.doesNotThrow(() => reportUsage(undefined, 'Map Shown', { level: 'streets', years: 10, type: 'all' }));
  assert.doesNotThrow(() =>
    reportUsage(
      () => {
        throw new Error('blocked');
      },
      'Error Shown',
      { error: 'data-load', http_status: 500 },
    ),
  );
});

test('the page sends the level, the years and the type, and never what is selected or typed', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const calls = [...main.matchAll(/\btrack\(\s*'([^']+)',\s*(viewProperties\(\)|\{[^}]*\})\)/g)];
  // Every call is of one of the two forms: none slips through with something else in it.
  assert.equal(calls.length, main.match(/\btrack\(/g)!.length, 'every track(…) call');
  assert.ok(calls.length >= 9, `${calls.length} calls found`);
  for (const [, name, properties] of calls) {
    if (name === 'Error Shown') assert.match(properties!, /^\{ error: '(data-load|share-link)'(, http_status: (response\.status|null))? \}$/, name);
    else assert.equal(properties, 'viewProperties()', name);
  }
  // The one place the properties of the view are put together names nothing but these three.
  const view = /function viewProperties\(\): ViewProperties \{\s*return \{([^}]+)\};/.exec(main)?.[1];
  assert.equal(view?.trim(), 'level: state.level, years: state.years, type: state.type');
  // No other way out: the tracker is touched in one place only.
  assert.equal(main.match(/siteTrack/g)?.length, 1);
  for (const file of ['view/detail.ts', 'view/map.ts', 'view/rows.ts', 'view/chart.ts', 'view/method.ts']) {
    assert.doesNotMatch(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), /siteTrack|reportUsage/, file);
  }
});
