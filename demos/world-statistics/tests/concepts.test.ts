import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BASELINE_SHIFTS,
  type ConceptList,
  MIN_SHARED_CONCEPTS,
  bestSynonymSimilarity,
  calibrate,
  conceptExamples,
  conceptKeys,
  conceptScore,
  conceptScoreFromKeys,
  similarity,
} from '../src/core/index.ts';

test('similarity is 1 − distance / longer length', () => {
  assert.equal(similarity('hund', 'hund'), 1);
  assert.equal(similarity('hund', 'hunt'), 0.75);
  assert.equal(similarity('ab', 'abcd'), 0.5);
  assert.equal(similarity('abc', 'xyz'), 0);
  assert.equal(similarity('', ''), 0);
  assert.equal(similarity('', 'a'), 0);
  assert.equal(similarity('vand', 'vann'), similarity('vann', 'vand'));
});

test('the best synonym pair counts', () => {
  assert.equal(bestSynonymSimilarity(['stor', 'diger'], ['gros', 'stor']), 1);
  assert.equal(bestSynonymSimilarity(['hund'], ['kat', 'hunt']), 0.75);
  assert.equal(bestSynonymSimilarity([], ['kat']), 0);
});

test('calibrate maps the baseline to 0 and identity to 1', () => {
  assert.equal(calibrate(0.2, 0.2), 0);
  assert.equal(calibrate(0.1, 0.2), 0);
  assert.equal(calibrate(1, 0.2), 1);
  assert.ok(Math.abs(calibrate(0.6, 0.2) - 0.5) < 1e-12);
});

const CONSONANTS = 'bdfghjklmnprstv';
const VOWELS = 'aeiou';

/** A made-up language: `count` pronounceable words from a seeded generator. */
function inventWords(count: number, seed: number): string[] {
  let state = seed;
  const next = () => (state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pick = (letters: string) => letters[Math.floor(next() * letters.length)]!;
  return Array.from({ length: count }, () => {
    let word = '';
    const syllables = 1 + Math.floor(next() * 3);
    for (let i = 0; i < syllables; i++) word += pick(CONSONANTS) + pick(VOWELS);
    return word + (next() < 0.5 ? pick(CONSONANTS) : '');
  });
}

function list(id: string, words: readonly string[], script: ConceptList['script'] = 'Latn'): ConceptList {
  return { id, script, glosses: words.map((_, i) => `concept ${i}`), words: words.map((w) => (w ? [w] : [])) };
}

const COUNT = 150;
const base = inventWords(COUNT, 1);
/** A sister language: every third word replaced, the rest with the last vowel shifted. */
const sister = base.map((word, i) => (i % 3 === 0 ? inventWords(1, 1000 + i)[0]! : word.replace(/[aeiou](?=[^aeiou]*$)/, 'y')));
const stranger = inventWords(COUNT, 2);

test('concept score: identical lists score 1, related high, unrelated near 0', () => {
  const a = list('a', base);
  const self = conceptScore(a, a, 'translit')!;
  assert.equal(self.raw, 1);
  assert.equal(self.calibrated, 1);
  assert.equal(self.shared, COUNT);
  assert.ok(self.baseline > 0 && self.baseline < 0.4);

  const related = conceptScore(a, list('b', sister), 'translit')!;
  const unrelated = conceptScore(a, list('c', stranger), 'translit')!;
  assert.ok(related.calibrated > 0.4, `related ${related.calibrated}`);
  assert.ok(unrelated.calibrated < 0.06, `unrelated ${unrelated.calibrated}`);
  assert.ok(unrelated.raw > 0.05, `random words still look a little alike: ${unrelated.raw}`);
  assert.ok(Math.abs(unrelated.raw - unrelated.baseline) < 0.06);
});

test('concept score is symmetric', () => {
  const a = list('a', base);
  const b = list('b', sister);
  const ab = conceptScore(a, b, 'translit')!;
  const ba = conceptScore(b, a, 'translit')!;
  assert.equal(ab.shared, ba.shared);
  assert.ok(Math.abs(ab.raw - ba.raw) < 1e-12);
  assert.ok(Math.abs(ab.baseline - ba.baseline) < 1e-12);
  assert.ok(Math.abs(ab.calibrated - ba.calibrated) < 1e-12);
});

test('concept score needs enough shared concepts', () => {
  const a = list('a', base);
  const sparse = list('b', base.map((word, i) => (i < MIN_SHARED_CONCEPTS - 1 ? word : '')));
  assert.equal(conceptScore(a, sparse, 'translit'), null);
  const enough = list('b', base.map((word, i) => (i < MIN_SHARED_CONCEPTS ? word : '')));
  const score = conceptScore(a, enough, 'translit')!;
  assert.equal(score.shared, MIN_SHARED_CONCEPTS);
  assert.equal(score.raw, 1);
});

test('native mode: no score across scripts, and Latin agrees with translit', () => {
  const latin = list('a', base);
  const cyrillic = list('ru', base.map(() => 'вода'), 'Cyrl');
  assert.equal(conceptScore(latin, cyrillic, 'native'), null);
  assert.notEqual(conceptScore(latin, cyrillic, 'translit'), null);
  assert.deepEqual(conceptScore(latin, list('b', sister), 'native'), conceptScore(latin, list('b', sister), 'translit'));
  // Simplified, Traditional and Japanese are one comparability group.
  const hans = list('zh-Hans', base.map(() => '水'), 'Hans');
  const jpan = list('ja', base.map(() => '水'), 'Jpan');
  assert.equal(conceptScore(hans, jpan, 'native')!.raw, 1);
});

test('translit mode romanises the phonetic list when there is one', () => {
  const kanji: ConceptList = { ...list('ja', base.map(() => '水'), 'Jpan'), translitWords: base.map(() => ['みず']) };
  assert.deepEqual(conceptKeys(kanji, 'translit')[0], ['misu']);
  assert.deepEqual(conceptKeys(kanji, 'native')[0], ['水']);
  // Only a phonetic list: nothing to compare natively.
  const lao: ConceptList = { ...list('lo', base.map(() => ''), 'Laoo'), translitWords: base.map(() => ['nâm']) };
  assert.deepEqual(conceptKeys(lao, 'translit')[0], ['nam']);
  assert.equal(conceptScore(lao, lao, 'native'), null);
  assert.equal(conceptScore(lao, lao, 'translit')!.raw, 1);
});

test('keys: synonyms with an empty or duplicate key are dropped', () => {
  const l: ConceptList = { id: 'x', script: 'Latn', glosses: ['a', 'b'], words: [['Hund', 'hund', '!!'], []] };
  assert.deepEqual(conceptKeys(l, 'translit'), [['hund'], []]);
});

test('the baseline compares different concepts, far apart in the list', () => {
  assert.ok(BASELINE_SHIFTS.every((k) => k >= 10));
  // Every concept has the same word in A; B has that word only at concept 0. Then the
  // same-concept mean is low but the different-concept mean equals it: nothing is left.
  const keysA = base.map(() => ['bada']);
  const keysB = base.map((_, i) => [i === 0 ? 'bada' : 'kiku']);
  const score = conceptScoreFromKeys(keysA, keysB)!;
  assert.ok(score.raw < 0.05);
  assert.equal(score.calibrated < 0.05, true);
});

test('concept examples: closest pairs first, with gloss and original spellings', () => {
  const a: ConceptList = { id: 'nb', script: 'Latn', glosses: ['dog', 'water', 'big', 'sun'], words: [['hund'], ['vann'], ['stor', 'svær'], []] };
  const b: ConceptList = { id: 'de', script: 'Latn', glosses: ['dog', 'water', 'big', 'sun'], words: [['Hund'], ['Wasser'], ['groß', 'schwer'], ['Sonne']] };
  const examples = conceptExamples(a, b, 'translit', 10);
  assert.deepEqual(
    examples.map((e) => [e.gloss, e.wordA, e.wordB]),
    [
      ['dog', 'hund', 'Hund'],
      ['big', 'svær', 'schwer'],
      ['water', 'vann', 'Wasser'],
    ],
  );
  assert.equal(examples[0]!.similarity, 1);
  assert.equal(examples[0]!.concept, 0);
  assert.equal(examples[1]!.keyA, 'svaer');
  assert.ok(examples[1]!.similarity > examples[2]!.similarity);
  assert.equal(conceptExamples(a, b, 'translit', 1).length, 1);
  const cyrillic: ConceptList = { ...b, id: 'ru', script: 'Cyrl' };
  assert.deepEqual(conceptExamples(a, cyrillic, 'native', 10), []);
});
