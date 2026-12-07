import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LATIN_LETTER_FOLDS,
  SIMPLIFIED_ALPHABET_RULES,
  foldNative,
  romanize,
  simplifyLatin,
  translitKey,
  wordKey,
} from '../src/core/index.ts';

test('simplifyLatin lower-cases and strips diacritics', () => {
  assert.equal(simplifyLatin('Élève'), 'eleve');
  assert.equal(simplifyLatin('mañana'), 'manana');
  assert.equal(simplifyLatin('ÅR'), 'ar');
  assert.equal(simplifyLatin('Việt'), 'viet');
});

test('simplifyLatin folds the special letters', () => {
  assert.equal(simplifyLatin('æble'), 'aeble');
  assert.equal(simplifyLatin('øl'), 'ol');
  assert.equal(simplifyLatin('œuf'), 'oeuf');
  assert.equal(simplifyLatin('straße'), 'strase'); // ß→ss, then the doubled s collapses
  assert.equal(simplifyLatin('đi'), 'di');
  assert.equal(simplifyLatin('það'), 'thad');
  assert.equal(simplifyLatin('łódź'), 'lods');
  assert.equal(simplifyLatin('kız'), 'kis');
  for (const [from, to] of LATIN_LETTER_FOLDS) assert.equal(simplifyLatin(from), simplifyLatin(to));
});

test('simplifyLatin applies the simplified alphabet', () => {
  assert.equal(simplifyLatin('back'), 'bak'); // ck→k
  assert.equal(simplifyLatin('cat'), 'kat'); // c→k
  assert.equal(simplifyLatin('quiz'), 'kuis'); // q→k, z→s
  assert.equal(simplifyLatin('photo'), 'foto'); // ph→f
  assert.equal(simplifyLatin('water'), 'vater'); // w→v
  assert.equal(simplifyLatin('yes'), 'ies'); // y→i
  assert.equal(simplifyLatin('taxi'), 'taksi'); // x→ks
  for (const [from, to] of SIMPLIFIED_ALPHABET_RULES) assert.equal(simplifyLatin(from), to);
});

test('simplifyLatin collapses doubled letters, also ones the rules create', () => {
  assert.equal(simplifyLatin('ball'), 'bal');
  assert.equal(simplifyLatin('aaah'), 'ah');
  assert.equal(simplifyLatin('accord'), 'akord'); // cc→kk→k
  assert.equal(simplifyLatin('pizza'), 'pisa'); // zz→ss→s
});

test('simplifyLatin drops everything that is not a–z', () => {
  assert.equal(simplifyLatin("aujourd'hui"), 'aujourdhui');
  assert.equal(simplifyLatin('grand-mère'), 'grandmere');
  assert.equal(simplifyLatin('con chó'), 'konkho');
  assert.equal(simplifyLatin('r2d2'), 'rd');
  assert.equal(simplifyLatin('привет'), '');
  assert.match(simplifyLatin('Ünïcödé Ça va? 123'), /^[a-z]*$/);
});

test('the simplified alphabet makes cognate spellings meet', () => {
  assert.equal(simplifyLatin('nasjon'), 'nasjon');
  assert.equal(simplifyLatin('Quelle'), simplifyLatin('kvele').replace('v', 'u')); // qu→ku
  assert.equal(simplifyLatin('telefon'), simplifyLatin('Telephon'));
  assert.equal(simplifyLatin('musikk'), simplifyLatin('Musik'));
  assert.equal(simplifyLatin('vann'), simplifyLatin('wan'));
});

test('romanize gives lower-case ASCII for any script', () => {
  assert.equal(romanize('Привет'), 'privet');
  assert.equal(romanize('ελληνικά'), 'ellinika');
  assert.equal(romanize('我们'), 'women');
  assert.equal(romanize('あなた'), 'anata');
  assert.equal(romanize('한국어'), 'hangugeo');
  assert.match(romanize('العربية'), /^[\x00-\x7f]+$/);
});

test('translit keys are comparable across scripts', () => {
  assert.equal(translitKey('доктор'), translitKey('doktor'));
  assert.equal(translitKey('проблем'), translitKey('problem'));
  assert.equal(translitKey('я'), 'ia');
});

test('foldNative uses the simplified alphabet for Latin, so both modes agree', () => {
  for (const word of ['Straße', 'Việt', 'quiz', 'être', 'þú', 'ağaç', 'əlifba']) {
    assert.equal(foldNative(word, 'Latn'), translitKey(word));
    assert.equal(wordKey(word, 'Latn', 'native'), wordKey(word, 'Latn', 'translit'));
  }
});

test('foldNative for Cyrillic keeps the script and the letter й', () => {
  assert.equal(foldNative('Ёлка', 'Cyrl'), 'елка');
  assert.equal(foldNative('мой', 'Cyrl'), 'мой');
  assert.equal(foldNative('їжак', 'Cyrl'), 'їжак');
  assert.equal(foldNative('за\u0301мок', 'Cyrl'), 'замок'); // stress accent removed
  assert.equal(foldNative('пʼять', 'Cyrl'), 'пять'); // apostrophe letter dropped
});

test('foldNative for Arabic script strips vowel marks and merges letter variants', () => {
  assert.equal(foldNative('كِتَابٌ', 'Arab'), 'كتاب'); // harakat
  assert.equal(foldNative('كـتـاب', 'Arab'), 'كتاب'); // tatweel
  assert.equal(foldNative('أنا', 'Arab'), 'انا'); // hamza carrier
  assert.equal(foldNative('این', 'Arab'), foldNative('اين', 'Arab')); // Persian vs Arabic yeh
  assert.equal(foldNative('کتاب', 'Arab'), foldNative('كتاب', 'Arab')); // Persian vs Arabic kaf
  assert.equal(foldNative('هذﻩ', 'Arab'), 'هذه'); // presentation form
  assert.equal(foldNative('می\u200cخواهم', 'Arab'), 'ميخواهم'); // zero-width non-joiner
});

test('foldNative for Hebrew strips niqqud, for Greek accents and final sigma', () => {
  assert.equal(foldNative('שָׁלוֹם', 'Hebr'), 'שלום');
  assert.equal(foldNative('Ελληνικός', 'Grek'), 'ελληνικοσ');
});

test('foldNative leaves vowel signs of abugidas and Han characters alone', () => {
  assert.equal(foldNative('नहीं', 'Deva'), 'नहीं');
  assert.equal(foldNative('ไม่', 'Thai'), 'ไม่');
  assert.equal(foldNative('我們', 'Hant'), '我們');
  assert.equal(foldNative('ｱﾅﾀ', 'Jpan'), 'アナタ'); // half-width → full-width
  assert.equal(foldNative('한국어', 'Hang'), '한국어');
});

test('foldNative joins multi-word expressions', () => {
  assert.equal(foldNative('con chó', 'Latn'), 'konkho');
  assert.equal(foldNative('نگاه کردن', 'Arab'), 'نگاهكردن');
});
