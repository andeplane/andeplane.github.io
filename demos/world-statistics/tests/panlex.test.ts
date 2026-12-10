import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  INFINITIVE_PARTICLES,
  cleanConceptLine,
  cleanExpression,
  fixCyrillicLookalikes,
  isCleanWord,
  isVerbConcept,
  serbianCyrillicToLatin,
} from '../src/core/index.ts';

const latin = { script: 'Latn' } as const;
const clean = (raw: string) => cleanExpression(raw, latin)?.text ?? null;

test('phonetic codes and symbols are rejected', () => {
  // Real entries of the PanLex Swadesh lists.
  for (const junk of ['yEi', 'd3', '5w~a', 'wo3', '%boku', 'we₁', 'haga7', 'kaNhelon', 'ngai11', 'ìkuːkuː']) {
    assert.equal(clean(junk), null, junk);
  }
});

test('grammatical notes are rejected', () => {
  for (const junk of ['1 sg.', '2 sg', '1 pl. inc.', 'fly v.', 'ħa nifs i.e.']) {
    assert.equal(clean(junk), null, junk);
  }
});

test('bracketed parts, hyphens and question marks are stripped', () => {
  assert.equal(clean('-nywa'), 'nywa');
  assert.equal(clean('ku-'), 'ku');
  assert.equal(clean('mtu (watu)'), 'mtu');
  assert.equal(clean('who?'), 'who');
  assert.equal(clean('¿quién?'), 'quién');
  assert.equal(clean('hund [dog]'), 'hund');
  assert.equal(clean('(نحْنﹸ (بﻻكُم'), null); // unbalanced bracket
  assert.equal(clean('()'), null);
});

test('letters that look like punctuation stay', () => {
  assert.equal(clean("c'hwec'h"), "c'hwec'h"); // Breton
  assert.equal(clean('oʻzbek'), 'oʻzbek');
  assert.equal(clean('ʻai'), 'ʻai'); // Hawaiian
  assert.equal(clean('feddaʼ'), 'feddaʼ'); // Chamorro
  assert.equal(clean('sema’'), 'sema’'); // Maltese
  assert.equal(clean('grand-mère'), 'grand-mère');
});

test('markup that leaked into a list is cut off', () => {
  const burmese = cleanExpression('မိန်းမ<sup id=cite_ref-8 class=reference>9<', { script: 'Mymr' });
  assert.equal(burmese?.text, 'မိန်းမ');
});

test('words must be in the script of the language', () => {
  assert.equal(isCleanWord('собака', 'Cyrl'), true);
  assert.equal(isCleanWord('sobaka', 'Cyrl'), false);
  assert.equal(isCleanWord('Noh', 'Hant'), false); // romanisation inside the Cantonese list
  assert.equal(isCleanWord('dual', 'Arab'), false); // note inside the Arabic list
  assert.equal(isCleanWord('أنْتُمْ', 'Arab'), true);
  assert.equal(isCleanWord('わたし', 'Jpan'), true);
  assert.equal(isCleanWord('2個', 'Jpan'), false);
});

test('Latin look-alikes inside Cyrillic words are repaired', () => {
  // The Kazakh list writes і with the Latin letter.
  assert.equal(fixCyrillicLookalikes('бiз'), 'біз');
  assert.equal(cleanExpression('кiм', { script: 'Cyrl' })?.text, 'кім');
  assert.equal(fixCyrillicLookalikes('biz'), 'biz');
});

test('infinitive particles are dropped from verbs only', () => {
  const verb = { script: 'Latn', verb: true } as const;
  assert.equal(cleanExpression('to eat', { ...verb, particles: INFINITIVE_PARTICLES.en })?.text, 'eat');
  assert.equal(cleanExpression('å spise', { ...verb, particles: INFINITIVE_PARTICLES.nb })?.text, 'spise');
  assert.equal(cleanExpression('a mânca', { ...verb, particles: INFINITIVE_PARTICLES.ro })?.text, 'mânca');
  // Not a verb concept: the phrase stays a phrase.
  assert.equal(cleanExpression('to eat', { script: 'Latn', particles: ['to'] })?.wordCount, 2);
  // Three words: not obviously particle + verb.
  assert.equal(cleanExpression('to be afraid', { ...verb, particles: ['to'] })?.wordCount, 3);
  assert.equal(isVerbConcept(91), true); // to drink
  assert.equal(isVerbConcept(145), true); // to swell
  assert.equal(isVerbConcept(168), true); // to burn
  assert.equal(isVerbConcept(146), false); // sun
  assert.equal(isVerbConcept(90), false); // liver
});

test('a line keeps at most three single words, lower-cased and deduplicated', () => {
  // Norwegian "I" and "one" as they are in the corpus.
  assert.deepEqual(cleanConceptLine('jeg\tyEi\tyeg', latin), ['jeg', 'yeg']);
  assert.deepEqual(cleanConceptLine('En\tEt\tei\ten\tett', latin), ['en', 'et', 'ei']);
  // English "we" and "who".
  assert.deepEqual(cleanConceptLine('1 pl. inc.\twe\twe₁', latin), ['we']);
  assert.deepEqual(cleanConceptLine('who\twho?', latin), ['who']);
  assert.deepEqual(cleanConceptLine('', latin), []);
  assert.deepEqual(cleanConceptLine('d3\t%boku', latin), []);
});

test('capitals are kept on request (German nouns)', () => {
  assert.deepEqual(cleanConceptLine('Hund', { script: 'Latn', keepCase: true }), ['Hund']);
  assert.deepEqual(cleanConceptLine('Hund', latin), ['hund']);
});

test('single words win over phrases; phrases are the fallback', () => {
  assert.deepEqual(cleanConceptLine('be afraid\tfear\tfright', latin), ['fear', 'fright']);
  // Vietnamese "dog" and "sun" only exist as two-syllable expressions.
  assert.deepEqual(cleanConceptLine('con chó', latin), ['con chó']);
  assert.deepEqual(cleanConceptLine('ông mặt trời\tmặt trời', latin), ['mặt trời', 'ông mặt trời']);
  // Longer than three words: never used.
  assert.deepEqual(cleanConceptLine('the day before the day', latin), []);
});

test('cells that pack several expressions are split', () => {
  assert.deepEqual(cleanConceptLine('他们\t他门，她们，它门', { script: 'Hans' }), ['他们', '他门', '她们']);
  assert.deepEqual(cleanConceptLine('big, large; great', latin), ['big', 'large', 'great']);
});

test('spellings that differ only in optional marks count once', () => {
  assert.deepEqual(cleanConceptLine('أنت\tأنْت\tأنْتِ\tانت', { script: 'Arab' }), ['أنت']);
  assert.deepEqual(cleanConceptLine('dual\tهم\tهما\tهن\tهُما\tهُمْ', { script: 'Arab' }), ['هم', 'هما', 'هن']);
});

test('a frequency list orders the synonyms and removes the ones it never saw', () => {
  const ranks = new Map([['the', 0], ['that', 5], ['one', 20], ['single', 900]]);
  const rank = (word: string) => ranks.get(word);
  // English "one" in the corpus: adulterous, one, single, that, the, unprincipled.
  const line = 'adulterous\tone\tsingle\tthat\tthe\tunprincipled';
  assert.deepEqual(cleanConceptLine(line, { script: 'Latn', rank }), ['the', 'that', 'one']);
  assert.deepEqual(cleanConceptLine(line, { script: 'Latn', rank, prefer: 'one' }), ['one', 'the', 'that']);
  // Mandarin "one": the stray chemical name goes, the unknown-only line is kept as is.
  const zh = (word: string) => (word === '一' ? 3 : undefined);
  assert.deepEqual(cleanConceptLine('一\t毐\t苯三酚\t衿', { script: 'Hans', rank: zh }), ['一']);
  assert.deepEqual(cleanConceptLine('毐\t苯三酚', { script: 'Hans', rank: zh }), ['毐', '苯三酚']);
});

test('Serbian Cyrillic is transliterated letter by letter', () => {
  assert.equal(serbianCyrillicToLatin('љубав'), 'ljubav');
  assert.equal(serbianCyrillicToLatin('Њујорк'), 'Njujork');
  assert.equal(serbianCyrillicToLatin('џеп ђак ћуп чаша шума жена'), 'džep đak ćup čaša šuma žena');
  assert.equal(serbianCyrillicToLatin('шта\tшто'), 'šta\tšto');
});
