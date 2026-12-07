import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reportUsage } from '../src/ui/usage.ts';

test('an event goes to the site tracker with its name and its values', () => {
  const sent: unknown[][] = [];
  reportUsage((...args) => sent.push(args), 'Language Selected', {
    language: 'nb',
    how: 'picker',
    via_country: null,
    metric: 'words-fuzzy',
    mode: 'translit',
    picked: 'language',
    searched: true,
  });
  reportUsage((...args) => sent.push(args), 'How It Works Opened', {});
  assert.deepEqual(sent, [
    [
      'Language Selected',
      { language: 'nb', how: 'picker', via_country: null, metric: 'words-fuzzy', mode: 'translit', picked: 'language', searched: true },
    ],
    ['How It Works Opened', {}],
  ]);
});

test('without the tracker (local development) reporting does nothing', () => {
  assert.doesNotThrow(() => reportUsage(undefined, 'Ranking Expanded', { expanded: true, statistic: 'language-similarity', language: 'nb' }));
});

test('a tracker that fails never breaks the page', () => {
  const broken = () => {
    throw new Error('blocked');
  };
  assert.doesNotThrow(() => reportUsage(broken, 'Intro Finished', { outcome: 'skipped', seconds: 1 }));
});
