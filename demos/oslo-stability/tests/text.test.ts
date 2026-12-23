import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { reading } from '../src/core/measure.ts';
import {
  comparison,
  coversAll,
  exclusions,
  formatCount,
  formatDate,
  formatMedian,
  formatShare,
  headline,
  lastYears,
  listOf,
  medianSentence,
  noFigure,
  ordinal,
  placeSentence,
  scopeText,
  smallNumbers,
  unitTitle,
  unitWhere,
} from '../src/core/text.ts';
import { firstEdition, sample } from './fixtures.ts';

test('the headline always gives the count behind the percentage', () => {
  assert.equal(headline({ changed: 5, n: 35, share: 5 / 35 }, 10, 'all'), '5 of 35 homes changed hands in the last 10 years');
  assert.equal(headline({ changed: 0, n: 16, share: 0 }, 1, 'house'), '0 of 16 detached houses changed hands in the last year');
  assert.equal(headline({ changed: 408, n: 1220, share: 408 / 1220 }, 10, 'all'), '408 of 1,220 homes changed hands in the last 10 years');
  assert.equal(formatShare(5 / 35), '14%');
  assert.equal(lastYears(1), 'the last year');
  assert.equal(lastYears(20), 'the last 20 years');
});

test('the small-numbers sentence says what one more transfer would do', () => {
  assert.equal(smallNumbers(5, 35), 'One more transfer would move this from 14% to 17%.');
  assert.equal(smallNumbers(9, 14), 'One more transfer would move this from 64% to 71%.');
  assert.equal(smallNumbers(6, 6), 'One transfer fewer would move this from 100% to 83%.');
  // A large group: one home does not show in whole percent, and the sentence says so.
  assert.equal(smallNumbers(400, 1220), 'One more transfer would not change the rounded figure of 33%.');
  assert.equal(smallNumbers(0, 0), '');
});

test('the median is told in whole years, with "about"', () => {
  assert.equal(formatMedian({ years: 15.12, open: false }), 'about 15 years');
  assert.equal(formatMedian({ years: 1.2, open: false }), 'about 1 year');
  assert.equal(formatMedian({ years: 0.3, open: false }), 'less than a year');
  assert.equal(formatMedian({ years: 60, open: true }), '60 years or more');
  assert.equal(medianSentence({ years: 20.6, open: false }, 'all'), 'Half of the homes last changed hands about 21 years ago or longer.');
  assert.equal(medianSentence({ years: 60, open: true }, 'row'), 'Half of the row houses last changed hands 60 years ago or longer.');
  assert.equal(medianSentence({ years: 0.2, open: false }, 'flat'), 'Half of the flats last changed hands less than a year ago.');
});

test('place and comparison', () => {
  assert.equal(placeSentence(3, false, 39, 'streets', 'stable', 10), '3rd most stable of 39 streets with at least 10 homes.');
  assert.equal(placeSentence(1, true, 12, 'areas', 'stable', 5), 'Joint 1st most stable of 12 postcodes with at least 5 homes.');
  assert.equal(placeSentence(22, false, 1204, 'blocks', 'turnover', 10), '22nd for turnover among 1,204 blocks with at least 10 homes.');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th']);
  const all = { changed: 408, n: 1220, share: 408 / 1220 };
  assert.equal(comparison({ changed: 5, n: 35, share: 5 / 35 }, all, 'all'), '19 points below the figure for all 1,220 homes covered (33%).');
  assert.equal(comparison({ changed: 9, n: 14, share: 9 / 14 }, all, 'all'), '31 points above the figure for all 1,220 homes covered (33%).');
  assert.equal(comparison({ changed: 1, n: 3, share: 1 / 3 }, all, 'all'), 'The same as for all 1,220 homes covered (33%).');
  assert.equal(comparison({ changed: 34, n: 100, share: 0.34 }, all, 'semi'), '1 point above the figure for all 1,220 semi-detached homes covered (33%).');
});

test('names, dates and lists', () => {
  assert.equal(formatCount(1220), '1,220');
  assert.equal(formatDate('2026-08-17'), '17 August 2026');
  assert.equal(listOf(['A']), 'A');
  assert.equal(listOf(['A', 'B']), 'A and B');
  assert.equal(listOf(['A', 'B', 'C']), 'A, B and C');
  const data = sample();
  assert.equal(unitTitle('streets', data.streets[0]!), 'Alfaveien');
  assert.equal(unitTitle('areas', data.areas[0]!), 'Postcode 0880');
  assert.equal(unitTitle('blocks', data.blocks[1]!), 'Block at Betaveien');
  assert.equal(unitWhere('streets', data.streets[1]!, 75), 'Street in postcodes 0881 and 0880');
  assert.equal(unitWhere('areas', data.areas[0]!, 75), 'Around Alfaveien and Betaveien');
  assert.equal(unitWhere('blocks', data.blocks[1]!, 75), 'A hexagon 150 m across, also touching Alfaveien');
});

test('a unit without a figure says why', () => {
  assert.match(noFigure('streets', 'Åsen gata', 2, 'all', false, 5), /^Åsen gata has 2 counted homes\. With fewer than 5 there is no figure/);
  assert.match(noFigure('streets', 'Ugleveien', 5, 'all', false, 5), /has 5 counted homes, but its figure is held back/);
  assert.match(noFigure('areas', 'Postcode 0462', 0, 'all', false, 5), /has no counted homes/);
  assert.match(noFigure('streets', 'Alfaveien', 10, 'row', true, 5), /too few row houses in this street/);
});

test('coverage is said from the file: the first streets, or the whole city', () => {
  const data = sample();
  assert.equal(coversAll(data.coverage), false);
  assert.equal(scopeText(data.coverage), '3 streets so far, not all of Oslo');
  const whole = { ...data.coverage, scope: 'all Oslo', streets: 2512 };
  assert.equal(coversAll(whole), true);
  assert.equal(scopeText(whole), 'all of Oslo (2,512 streets)');
  // What is left out: only groups that occur, largest first, each with its count.
  assert.deepEqual(exclusions(data.coverage).map((line) => line.count), [4, 2, 1]);
  assert.deepEqual(exclusions({ ...data.coverage, excluded: { sectioned: 0, shared: 0, type: 0, undated: 0 } }), []);
  const first = firstEdition();
  if (first) {
    assert.equal(scopeText(first.coverage), '55 streets so far, not all of Oslo');
    assert.deepEqual(exclusions(first.coverage).map((line) => line.count), [672, 296, 205, 33]);
    const { sectioned, shared, type, undated } = first.coverage.excluded;
    assert.equal(sectioned + shared + type + undated + first.coverage.homes, first.coverage.addresses);
  }
});

test('no text in the page hardcodes how much is covered or a figure from the data', () => {
  const root = new URL('../', import.meta.url);
  const files = ['index.html', ...readdirSync(new URL('src/', root), { recursive: true }).map((name) => `src/${name}`)].filter((name) => /\.(html|ts|css)$/.test(name));
  assert.ok(files.length > 10);
  const first = firstEdition();
  const forbidden = [/\b55 streets\b/, /\b2,426\b/, /\b1,220\b/, /\bcovers all of Oslo\b/];
  if (first) {
    const all = reading(first.all.h, 10)!;
    forbidden.push(new RegExp(`\\b${all.changed} of\\b`));
  }
  for (const name of files) {
    // What reaches the page, not the comments about it.
    const text = readFileSync(new URL(name, root), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const pattern of forbidden) assert.doesNotMatch(text, pattern, `${name} hardcodes ${pattern}`);
  }
});
