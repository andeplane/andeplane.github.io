/**
 * The rule tables of the spelling normalisation, and the two script modes.
 *
 * Kept apart from `normalize.ts` (which applies them) so that a page can show the rules
 * without loading the romaniser. Pure data, no dependencies beyond the script codes.
 */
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

/** Human-readable summary of `foldNative` per script, for the UI. */
export const FOLD_NATIVE_NOTES: Readonly<Partial<Record<ScriptCode, string>>> = {
  Latn: 'same simplified alphabet as in Romanized mode',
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
