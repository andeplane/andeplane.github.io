import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type WordList,
  buildFuzzyIndex,
  buildKeyList,
  exactWordScore,
  fuzzyJoin,
  fuzzyMaxDistance,
  fuzzyRate,
  isNearMatch,
  isUsableToken,
  levenshtein,
  minKeyLength,
  prepareScoringList,
  pseudoLexicon,
  sharedWordExamples,
  usesChanceBaseline,
  withinDistance,
  wordScores,
} from '../src/core/index.ts';

test('tokens with digits, punctuation or foreign letters are not usable', () => {
  assert.equal(isUsableToken('hello', 'Latn'), true);
  assert.equal(isUsableToken('été', 'Latn'), true);
  for (const token of ["'s", "l'", "aujourd'hui", 'uh-huh', 'r2d2', '42', '...', '', 'привет', '好']) {
    assert.equal(isUsableToken(token, 'Latn'), false, token);
  }
  assert.equal(isUsableToken('привет', 'Cyrl'), true);
  assert.equal(isUsableToken('the', 'Cyrl'), false); // English inside the Russian list
  assert.equal(isUsableToken('、', 'Jpan'), false);
  assert.equal(isUsableToken('ラーメン', 'Jpan'), true); // the length mark is not punctuation
  assert.equal(isUsableToken('我們', 'Hant'), true);
  assert.equal(isUsableToken('ぃ', 'Hant'), false); // kana inside the Chinese list
  assert.equal(isUsableToken('।', 'Deva'), false); // danda
  assert.equal(isUsableToken('नहीं', 'Deva'), true);
});

test('Thai mojibake is rejected, real Thai words are not', () => {
  for (const token of ['เธ', 'เน', 'เธฒเธ', 'เธญเธ']) assert.equal(isUsableToken(token, 'Thai'), false, token);
  for (const token of ['เธอ', 'ไม่', 'เนื้อ']) assert.equal(isUsableToken(token, 'Thai'), true, token);
});

test('minimum key lengths', () => {
  assert.equal(minKeyLength('abc', 'Latn', 'translit'), 3);
  assert.equal(minKeyLength('women', 'Hans', 'translit'), 3);
  assert.equal(minKeyLength('абв', 'Cyrl', 'native'), 3);
  assert.equal(minKeyLength('كتب', 'Arab', 'native'), 3);
  assert.equal(minKeyLength('नही', 'Deva', 'native'), 3);
  assert.equal(minKeyLength('한국', 'Hang', 'native'), 2);
  assert.equal(minKeyLength('我', 'Hans', 'native'), 1);
  assert.equal(minKeyLength('の', 'Jpan', 'native'), 2); // a lone kana is a particle
  assert.equal(minKeyLength('私', 'Jpan', 'native'), 1);
});

test('buildKeyList filters, deduplicates, keeps order and honours the limit', () => {
  const words = ['og', 'jeg', "'s", 'Jeg', 'water', 'vater', 'été', 'ete', 'x2', 'привет', 'taxi', 'hus'];
  const list = buildKeyList(words, 'Latn', 'translit');
  assert.deepEqual(list.keys, ['jeg', 'vater', 'ete', 'taksi', 'hus']);
  // The first spelling of each key is the one that is kept.
  assert.deepEqual(list.words, ['jeg', 'water', 'été', 'taxi', 'hus']);
  assert.deepEqual(buildKeyList(words, 'Latn', 'translit', 2).keys, ['jeg', 'vater']);
  assert.deepEqual(buildKeyList(words, 'Latn', 'native'), list);
});

test('buildKeyList handles the single characters of the Japanese list', () => {
  const words = ['、', '何', 'あ', 'あなた', '言', 'の', 'ああ', '彼女'];
  assert.deepEqual(buildKeyList(words, 'Jpan', 'native').keys, ['何', 'あなた', '言', 'ああ', '彼女']);
  // Romanised, a single kana is too short, a kanji is not ("he", "yan").
  assert.deepEqual(buildKeyList(words, 'Jpan', 'translit').words, ['あなた', '言', '彼女']);
});

test('exact score is the overlap relative to the smaller list', () => {
  assert.equal(exactWordScore(['abc', 'def', 'ghi', 'jkl'], ['def', 'jkl', 'xyz', 'uvw']), 0.5);
  assert.equal(exactWordScore(['abc', 'def'], ['abc', 'def', 'ghi', 'jkl']), 1);
  assert.equal(exactWordScore(['abc'], ['xyz']), 0);
  assert.equal(exactWordScore([], ['xyz']), null);
  const a = ['abc', 'def', 'ghi'];
  const b = ['ghi', 'zzz'];
  assert.equal(exactWordScore(a, b), exactWordScore(b, a));
  assert.equal(exactWordScore(a, a), 1);
});

test('fuzzy tolerance grows with length and is decided by the shorter key', () => {
  assert.deepEqual([3, 4, 5, 8, 9, 15].map(fuzzyMaxDistance), [0, 0, 1, 1, 2, 2]);
  assert.equal(isNearMatch('nation', 'nasjon'), false); // two substitutions in six letters
  assert.equal(isNearMatch('nasion', 'nasjon'), true);
  assert.equal(isNearMatch('hjelp', 'hjaelp'), true);
  assert.equal(isNearMatch('hus', 'mus'), false); // too short for any tolerance
  assert.equal(isNearMatch('kart', 'karte'), false); // the shorter key has four letters
  assert.equal(isNearMatch('informasjon', 'information'), true); // distance 2, length ≥ 9
  assert.equal(isNearMatch('universitet', 'universidad'), false); // three edits
  assert.equal(isNearMatch('abcdefgh', 'abcdefghij'), false); // 8 letters allow only one edit
  assert.equal(isNearMatch('same', 'same'), true);
});

test('distance helpers', () => {
  assert.equal(levenshtein('kitten', 'sitting'), 3);
  assert.equal(levenshtein('', 'abc'), 3);
  assert.equal(levenshtein('abc', 'abc'), 0);
  assert.equal(withinDistance('kitten', 'sitting', 3), true);
  assert.equal(withinDistance('kitten', 'sitting', 2), false);
});

/** Deterministic pseudo-random words over a small alphabet, so near matches are common. */
function randomKeys(count: number, seed: number, alphabet = 'abst', minLength = 3, maxLength = 11): string[] {
  let state = seed;
  const next = () => (state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = new Set<string>();
  while (keys.size < count) {
    const length = minLength + Math.floor(next() * (maxLength - minLength + 1));
    let key = '';
    for (let i = 0; i < length; i++) key += alphabet[Math.floor(next() * alphabet.length)];
    keys.add(key);
  }
  return [...keys];
}

test('the fuzzy index finds exactly the pairs a brute-force comparison finds', () => {
  const a = randomKeys(300, 1, 'ast', 4, 9);
  const b = randomKeys(300, 2, 'ast', 4, 9);
  const expectedA = a.map((x) => (b.some((y) => isNearMatch(x, y)) ? 1 : 0));
  const expectedB = b.map((y) => (a.some((x) => isNearMatch(x, y)) ? 1 : 0));
  const pairs = new Set<string>();
  const result = fuzzyJoin(buildFuzzyIndex(a), buildFuzzyIndex(b), (i, j) => pairs.add(`${i},${j}`));
  assert.deepEqual([...result.matchedA], expectedA);
  assert.deepEqual([...result.matchedB], expectedB);
  let brute = 0;
  a.forEach((x) => b.forEach((y) => (brute += isNearMatch(x, y) ? 1 : 0)));
  assert.equal(pairs.size, brute);
  assert.ok(brute > 50, 'the fixture should contain plenty of near matches');
  // Without a callback the counts are the same.
  const counts = fuzzyJoin(buildFuzzyIndex(a), buildFuzzyIndex(b));
  assert.equal(counts.countA, result.countA);
  assert.equal(counts.countB, result.countB);
});

test('fuzzy rate reduces to the exact formula when only exact matches exist', () => {
  assert.equal(fuzzyRate(2, 2, 4, 4), 0.5);
  assert.equal(fuzzyRate(2, 2, 2, 4), 1);
  assert.equal(fuzzyRate(5, 9, 5, 10), 1); // capped
});

test('pseudo-lexicons are reproducible, the right size and made of the same letters', () => {
  const keys = randomKeys(400, 3);
  const pseudo = pseudoLexicon(keys, 7);
  assert.deepEqual(pseudo, pseudoLexicon(keys, 7));
  assert.notDeepEqual(pseudo, pseudoLexicon(keys, 8));
  assert.equal(pseudo.length, keys.length);
  assert.equal(new Set(pseudo).size, pseudo.length);
  const lengths = keys.map((k) => k.length);
  for (const word of pseudo) {
    assert.match(word, /^[abst]+$/);
    assert.ok(word.length >= Math.min(...lengths) && word.length <= Math.max(...lengths));
  }
  assert.deepEqual(pseudoLexicon([], 1), []);
});

const NORWEGIAN = ['ikke', 'hvordan', 'kommer', 'hjelpe', 'unnskyld', 'tilbake', 'aldri', 'nasjon', 'huset', 'snakke'];
const DANISH = ['ikke', 'hvordan', 'kommer', 'hjaelpe', 'undskyld', 'tilbage', 'aldrig', 'nation', 'huset', 'snakke'];
const FINNISH = ['olen', 'mutta', 'kaikki', 'koska', 'hyvin', 'kiitos', 'anteeksi', 'takaisin', 'talo', 'puhua'];

test('word scores: related lists score high, unrelated ones zero', () => {
  const nb = prepareScoringList(NORWEGIAN, 1);
  const da = prepareScoringList(DANISH, 2);
  const fi = prepareScoringList(FINNISH, 3);
  const related = wordScores(nb, da)!;
  assert.equal(related.exactRaw, 0.5);
  assert.equal(related.fuzzyRaw, 0.9); // everything but nasjon/nation
  assert.ok(related.fuzzy > related.exact && related.exact > 0);
  const unrelated = wordScores(nb, fi)!;
  assert.equal(unrelated.exactRaw, 0);
  assert.equal(unrelated.exact, 0);
  assert.equal(unrelated.fuzzy, 0);
});

test('word scores are symmetric and 1 for a list against itself', () => {
  const nb = prepareScoringList(NORWEGIAN, 1);
  const da = prepareScoringList(DANISH, 2);
  assert.deepEqual(wordScores(nb, da), wordScores(da, nb));
  const self = wordScores(nb, nb)!;
  assert.equal(self.exactRaw, 1);
  assert.equal(self.exact, 1);
  assert.equal(self.fuzzyRaw, 1);
  assert.equal(self.fuzzy, 1);
  assert.equal(wordScores(nb, prepareScoringList([], 1)), null);
});

test('the chance baseline removes matches that the sound structure alone explains', () => {
  // Two "languages" that draw their words independently from the same tiny syllable
  // inventory: they share many keys, but only by chance.
  const a = randomKeys(600, 11);
  const b = randomKeys(600, 12);
  const score = wordScores(prepareScoringList(a, 1), prepareScoringList(b, 2))!;
  assert.ok(score.exactRaw > 0.1, `raw ${score.exactRaw}`);
  assert.ok(score.exact < 0.05, `calibrated ${score.exact}`);
  assert.ok(score.fuzzyRaw > 0.25, `raw ${score.fuzzyRaw}`);
  assert.ok(score.fuzzy < 0.05, `calibrated ${score.fuzzy}`);
  // A list against a copy with a few words replaced keeps a high score.
  const c = [...a.slice(0, 500), ...randomKeys(100, 13, 'kmor')];
  const close = wordScores(prepareScoringList(a, 1), prepareScoringList(c, 3))!;
  assert.ok(close.exact > 0.75 && close.exact <= close.exactRaw, `calibrated ${close.exact}`);
});

test('no chance baseline for Han characters compared natively', () => {
  assert.equal(usesChanceBaseline('Hans', 'native'), false);
  assert.equal(usesChanceBaseline('Jpan', 'native'), false);
  assert.equal(usesChanceBaseline('Hans', 'translit'), true);
  assert.equal(usesChanceBaseline('Cyrl', 'native'), true);
  const zh = prepareScoringList(['我', '你', '我们', '知道'], 1, false);
  const ja = prepareScoringList(['私', '我', '知', '人'], 2, false);
  const score = wordScores(zh, ja)!;
  assert.equal(score.exactBaseline, 0);
  assert.equal(score.exact, score.exactRaw);
  assert.equal(score.exact, 0.25);
});

const nbList: WordList = { id: 'nb', script: 'Latn', words: ['og', 'ikke', 'nasjon', 'hjelpe', 'huset', 'foto', 'været'] };
const daList: WordList = { id: 'da', script: 'Latn', words: ['ikke', 'photo', 'hjælpe', 'nasion', 'vejret', 'huset'] };
const ruList: WordList = { id: 'ru', script: 'Cyrl', words: ['доктор', 'привет', 'проблема'] };
const enList: WordList = { id: 'en', script: 'Latn', words: ['doctor', 'problem', 'hello'] };

test('shared word examples: exact matches by combined rank, original spellings', () => {
  const examples = sharedWordExamples(nbList, daList, 'translit', 10);
  assert.deepEqual(
    examples.map((e) => [e.wordA, e.wordB]),
    [
      ['ikke', 'ikke'],
      ['foto', 'photo'],
      ['huset', 'huset'],
    ],
  );
  assert.ok(examples.every((e) => e.exact && e.keyA === e.keyB));
  assert.deepEqual(examples[1], {
    wordA: 'foto',
    wordB: 'photo',
    keyA: 'foto',
    keyB: 'foto',
    rankA: 4,
    rankB: 1,
    exact: true,
  });
  assert.equal(sharedWordExamples(nbList, daList, 'translit', 1).length, 1);
});

test('shared word examples: near matches come first when asked for', () => {
  const examples = sharedWordExamples(nbList, daList, 'translit', 10, { fuzzy: true });
  assert.deepEqual(
    examples.map((e) => [e.wordA, e.wordB, e.exact]),
    [
      ['nasjon', 'nasion', false],
      ['hjelpe', 'hjælpe', false],
      ['ikke', 'ikke', true],
      ['foto', 'photo', true],
      ['huset', 'huset', true],
    ],
  );
  // Every word appears at most once.
  assert.equal(new Set(examples.map((e) => e.wordA)).size, examples.length);
  assert.equal(new Set(examples.map((e) => e.wordB)).size, examples.length);
});

test('shared word examples across scripts: only in translit mode', () => {
  assert.deepEqual(
    sharedWordExamples(ruList, enList, 'translit', 10).map((e) => [e.wordA, e.wordB]),
    [['доктор', 'doctor']],
  );
  assert.deepEqual(
    sharedWordExamples(ruList, enList, 'translit', 10, { fuzzy: true }).map((e) => [e.wordA, e.wordB]),
    [
      ['проблема', 'problem'],
      ['доктор', 'doctor'],
    ],
  );
  assert.deepEqual(sharedWordExamples(ruList, enList, 'native', 10), []);
  assert.deepEqual(sharedWordExamples(ruList, enList, 'native', 10, { fuzzy: true }), []);
});
