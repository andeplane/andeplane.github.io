/**
 * Spelling normalisation: turns a word into the comparison key used by both metrics.
 *
 * Two script modes:
 *  - `translit`: romanise everything to ASCII, then reduce it to a simplified alphabet,
 *    so that every language is comparable with every other one.
 *  - `native`: keep the word in its own script and only fold away spelling noise
 *    (case, optional diacritics, encoding variants).
 *
 * Pure functions, no Node or DOM dependencies. The rule tables are exported so the UI can
 * show exactly what was done to the words.
 */
import anyAscii from 'any-ascii';
import { type ScriptCode } from './scripts.ts';

export type ScriptMode = 'translit' | 'native';

export const SCRIPT_MODES: readonly ScriptMode[] = ['translit', 'native'];

/** A replacement rule: every occurrence of `from` becomes `to`. */
export type FoldRule = readonly [from: string, to: string];

/**
 * Latin letters that are not "base letter + combining mark" and therefore survive Unicode
 * decomposition. Folded explicitly, before the simplified alphabet is applied.
 */
export const LATIN_LETTER_FOLDS: readonly FoldRule[] = [
  ['æ', 'ae'],
  ['œ', 'oe'],
  ['ø', 'o'],
  ['ß', 'ss'],
  ['đ', 'd'],
  ['ð', 'd'],
  ['þ', 'th'],
  ['ł', 'l'],
  ['ı', 'i'],
  ['ħ', 'h'],
  ['ŧ', 't'],
  ['ŋ', 'n'],
  ['ə', 'e'],
  ['ɛ', 'e'],
  ['ɔ', 'o'],
  ['ĳ', 'ij'],
  ['ĸ', 'k'],
  ['ſ', 's'],
];

/**
 * The simplified alphabet: letters and digraphs that different orthographies use for
 * (roughly) the same sound are merged. Applied in this order, on a–z text.
 */
export const SIMPLIFIED_ALPHABET_RULES: readonly FoldRule[] = [
  ['ck', 'k'],
  ['ph', 'f'],
  ['c', 'k'],
  ['q', 'k'],
  ['w', 'v'],
  ['y', 'i'],
  ['z', 's'],
  ['x', 'ks'],
];

/** Human-readable summary of `simplifyLatin`, in application order, for the UI. */
export const SIMPLIFY_LATIN_STEPS: readonly string[] = [
  'lower-case',
  'strip accents and other diacritics (é→e, ñ→n, å→a, ö→o, č→c)',
  'fold special letters (' + LATIN_LETTER_FOLDS.map(([a, b]) => `${a}→${b}`).join(', ') + ')',
  'drop everything that is not a–z',
  'merge look-alike spellings (' +
    SIMPLIFIED_ALPHABET_RULES.map(([a, b]) => `${a}→${b}`).join(', ') +
    ')',
  'collapse doubled letters (ll→l, ss→s)',
];

const COMBINING_MARKS = /\p{M}+/gu;
const NOT_A_TO_Z = /[^a-z]+/g;
const DOUBLED = /(.)\1+/g;

function applyRules(text: string, rules: readonly FoldRule[]): string {
  let out = text;
  for (const [from, to] of rules) {
    if (out.includes(from)) out = out.split(from).join(to);
  }
  return out;
}

/**
 * Romanise a word in any script to lower-case ASCII with `any-ascii`.
 *
 * Limitations inherited from any-ascii: Han characters get toneless Mandarin readings
 * (also inside Japanese words), Arabic and Hebrew stay vowel-less, and Indic scripts lose
 * their inherent vowel (नहीं → "nhim").
 */
export function romanize(word: string): string {
  return anyAscii(word).toLowerCase();
}

/**
 * Reduce a Latin-script word to the simplified alphabet. The result only contains a–z
 * and never has the same letter twice in a row.
 */
export function simplifyLatin(word: string): string {
  let s = word.toLowerCase().normalize('NFD').replace(COMBINING_MARKS, '');
  s = applyRules(s, LATIN_LETTER_FOLDS);
  s = s.replace(NOT_A_TO_Z, '');
  s = applyRules(s, SIMPLIFIED_ALPHABET_RULES);
  return s.replace(DOUBLED, '$1');
}

/** Translit-mode key: romanise, then simplify. Works for every script. */
export function translitKey(word: string): string {
  return simplifyLatin(romanize(word));
}

/** Cyrillic: ё is routinely written е; й, ї, ў etc. are separate letters and are kept. */
export const CYRILLIC_LETTER_FOLDS: readonly FoldRule[] = [['ё', 'е']];

/** Greek: the word-final sigma is the same letter as σ. */
export const GREEK_LETTER_FOLDS: readonly FoldRule[] = [['ς', 'σ']];

/**
 * Arabic script: fold the hamza carriers and the letter shapes that Arabic, Persian and
 * Urdu keyboards encode differently although readers treat them as the same letter.
 */
export const ARABIC_LETTER_FOLDS: readonly FoldRule[] = [
  ['أ', 'ا'],
  ['إ', 'ا'],
  ['آ', 'ا'],
  ['ٱ', 'ا'],
  ['ى', 'ي'],
  ['ی', 'ي'],
  ['ے', 'ي'],
  ['ئ', 'ي'],
  ['ؤ', 'و'],
  ['ک', 'ك'],
  ['ة', 'ه'],
  ['ۀ', 'ه'],
  ['ہ', 'ه'],
  ['ھ', 'ه'],
  ['ۃ', 'ه'],
];

/** Arabic short-vowel marks (harakat), Quranic annotation marks and the tatweel. */
const ARABIC_OPTIONAL = /[\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g;
/** Hebrew cantillation marks and vowel points (niqqud). */
const HEBREW_OPTIONAL = /[\u0591-\u05c7]/g;
/** Stress accents and similar marks that stay separate after NFC. */
const FREE_COMBINING = /[\u0300-\u036f]/g;
const NOT_LETTER_OR_MARK = /[^\p{L}\p{M}]+/gu;
/** Modifier-letter apostrophes (U+02BB, U+02BC); Ukrainian writes one inside words. */
const APOSTROPHE_LETTERS = /[\u02bb\u02bc]/g;

/** Human-readable summary of `foldNative` per script, for the UI. */
export const FOLD_NATIVE_NOTES: Readonly<Partial<Record<ScriptCode, string>>> = {
  Latn: 'same simplified alphabet as in romanised mode',
  Cyrl: 'lower-case, stress accents and apostrophes removed, ё→е (й, ї, ў stay separate letters)',
  Grek: 'lower-case, accents removed, ς→σ',
  Arab:
    'short-vowel marks and tatweel removed; letter variants merged (' +
    ARABIC_LETTER_FOLDS.map(([a, b]) => `${a}→${b}`).join(', ') +
    ')',
  Hebr: 'vowel points (niqqud) and cantillation marks removed',
  Hans: 'characters compared as written (no Simplified↔Traditional conversion)',
  Hant: 'characters compared as written (no Simplified↔Traditional conversion)',
  Jpan: 'characters compared as written (kanji and kana)',
};

/**
 * Native-mode key: the word stays in its own script; only case, optional diacritics and
 * encoding variants are folded away. Spaces and punctuation are dropped, so a multi-word
 * expression becomes one string.
 *
 * For Latin-script languages this is exactly the translit key, so that the two modes
 * agree for them by construction.
 */
export function foldNative(word: string, script: ScriptCode): string {
  switch (script) {
    case 'Latn':
      return translitKey(word);
    case 'Cyrl': {
      const s = word.toLowerCase().normalize('NFC').replace(FREE_COMBINING, '');
      return applyRules(s, CYRILLIC_LETTER_FOLDS)
        .replace(APOSTROPHE_LETTERS, '')
        .replace(NOT_LETTER_OR_MARK, '');
    }
    case 'Grek': {
      const s = word.toLowerCase().normalize('NFD').replace(COMBINING_MARKS, '').normalize('NFC');
      return applyRules(s, GREEK_LETTER_FOLDS).replace(NOT_LETTER_OR_MARK, '');
    }
    case 'Arab': {
      // NFKC turns presentation forms (ﻩ, ﺫ, ﻻ) into ordinary letters.
      const s = word.normalize('NFKC').replace(ARABIC_OPTIONAL, '');
      return applyRules(s, ARABIC_LETTER_FOLDS).replace(NOT_LETTER_OR_MARK, '');
    }
    case 'Hebr':
      return word.normalize('NFKC').replace(HEBREW_OPTIONAL, '').replace(NOT_LETTER_OR_MARK, '');
    case 'Hans':
    case 'Hant':
    case 'Jpan':
      // NFKC folds full-width and half-width forms.
      return word.normalize('NFKC').toLowerCase().replace(NOT_LETTER_OR_MARK, '');
    default:
      // Armenian, Georgian, Hangul and the abugidas: their combining marks are vowel
      // signs, i.e. part of the spelling, so nothing but case is folded.
      return word.toLowerCase().normalize('NFC').replace(NOT_LETTER_OR_MARK, '');
  }
}

/** The comparison key of a word in the given script mode. */
export function wordKey(word: string, script: ScriptCode, mode: ScriptMode): string {
  return mode === 'translit' ? translitKey(word) : foldNative(word, script);
}
