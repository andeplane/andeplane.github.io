/**
 * Writing systems known to the demo.
 *
 * Pure data + predicates, no Node or DOM dependencies: imported by the data tools, the
 * tests and the browser UI alike.
 */

/** ISO 15924 codes of the scripts used by the languages in `languages.ts`. */
export type ScriptCode =
  | 'Latn'
  | 'Cyrl'
  | 'Grek'
  | 'Armn'
  | 'Geor'
  | 'Arab'
  | 'Hebr'
  | 'Deva'
  | 'Beng'
  | 'Taml'
  | 'Telu'
  | 'Mlym'
  | 'Sinh'
  | 'Thai'
  | 'Laoo'
  | 'Khmr'
  | 'Mymr'
  | 'Hang'
  | 'Hans'
  | 'Hant'
  | 'Jpan'
  | 'Ethi'
  | 'Thaa'
  | 'Tibt';

/**
 * How a script encodes sound. It decides the minimum length of a native-mode key
 * (see `minKeyLength` in `words.ts`).
 */
export type ScriptKind = 'alphabet' | 'abjad' | 'abugida' | 'syllabary' | 'logographic';

export interface ScriptInfo {
  /** English name for the UI. */
  readonly name: string;
  readonly kind: ScriptKind;
  /**
   * Native-mode comparability group. Two languages get a native-mode score only when
   * their scripts are in the same group. Every script is its own group, except that
   * Simplified Chinese, Traditional Chinese and Japanese all share the `Hani` group:
   * they share thousands of Han characters, so a native comparison is meaningful.
   */
  readonly group: string;
  /** Unicode `Script=` property names a word of this script may be written with. */
  readonly unicode: readonly string[];
}

export const SCRIPTS: Readonly<Record<ScriptCode, ScriptInfo>> = {
  Latn: { name: 'Latin', kind: 'alphabet', group: 'Latn', unicode: ['Latin'] },
  Cyrl: { name: 'Cyrillic', kind: 'alphabet', group: 'Cyrl', unicode: ['Cyrillic'] },
  Grek: { name: 'Greek', kind: 'alphabet', group: 'Grek', unicode: ['Greek'] },
  Armn: { name: 'Armenian', kind: 'alphabet', group: 'Armn', unicode: ['Armenian'] },
  Geor: { name: 'Georgian', kind: 'alphabet', group: 'Geor', unicode: ['Georgian'] },
  Arab: { name: 'Arabic', kind: 'abjad', group: 'Arab', unicode: ['Arabic'] },
  Hebr: { name: 'Hebrew', kind: 'abjad', group: 'Hebr', unicode: ['Hebrew'] },
  Deva: { name: 'Devanagari', kind: 'abugida', group: 'Deva', unicode: ['Devanagari'] },
  Beng: { name: 'Bengali', kind: 'abugida', group: 'Beng', unicode: ['Bengali'] },
  Taml: { name: 'Tamil', kind: 'abugida', group: 'Taml', unicode: ['Tamil'] },
  Telu: { name: 'Telugu', kind: 'abugida', group: 'Telu', unicode: ['Telugu'] },
  Mlym: { name: 'Malayalam', kind: 'abugida', group: 'Mlym', unicode: ['Malayalam'] },
  Sinh: { name: 'Sinhala', kind: 'abugida', group: 'Sinh', unicode: ['Sinhala'] },
  Thai: { name: 'Thai', kind: 'abugida', group: 'Thai', unicode: ['Thai'] },
  Laoo: { name: 'Lao', kind: 'abugida', group: 'Laoo', unicode: ['Lao'] },
  Khmr: { name: 'Khmer', kind: 'abugida', group: 'Khmr', unicode: ['Khmer'] },
  Mymr: { name: 'Myanmar', kind: 'abugida', group: 'Mymr', unicode: ['Myanmar'] },
  Hang: { name: 'Hangul', kind: 'syllabary', group: 'Hang', unicode: ['Hangul'] },
  Hans: { name: 'Han (Simplified)', kind: 'logographic', group: 'Hani', unicode: ['Han'] },
  Hant: { name: 'Han (Traditional)', kind: 'logographic', group: 'Hani', unicode: ['Han'] },
  Jpan: {
    name: 'Japanese (Han + kana)',
    kind: 'logographic',
    group: 'Hani',
    unicode: ['Han', 'Hiragana', 'Katakana'],
  },
  // The three below are only used by languages we have no word data for.
  Ethi: { name: 'Ethiopic', kind: 'abugida', group: 'Ethi', unicode: ['Ethiopic'] },
  Thaa: { name: 'Thaana', kind: 'abugida', group: 'Thaa', unicode: ['Thaana'] },
  Tibt: { name: 'Tibetan', kind: 'abugida', group: 'Tibt', unicode: ['Tibetan'] },
};

/** True when two scripts can be compared in native mode (same script group). */
export function sameScriptGroup(a: ScriptCode, b: ScriptCode): boolean {
  return SCRIPTS[a].group === SCRIPTS[b].group;
}

/** Letters and combining marks only (plus the zero-width joiners some scripts need). */
const LETTERS_ONLY = /^[\p{L}\p{M}\u200c\u200d]+$/u;
const HAS_LETTER = /\p{L}/u;

const scriptPatterns = new Map<ScriptCode, RegExp>();

function scriptPattern(script: ScriptCode): RegExp {
  let re = scriptPatterns.get(script);
  if (!re) {
    const classes = SCRIPTS[script].unicode.map((s) => `\\p{Script=${s}}`).join('');
    // Inherited = combining marks shared between scripts; U+30FC is the kana length mark,
    // which Unicode files under Script=Common.
    const extra = script === 'Jpan' ? '\\u30fc' : '';
    re = new RegExp(`^[${classes}\\p{Script=Inherited}\\u200c\\u200d${extra}]+$`, 'u');
    scriptPatterns.set(script, re);
  }
  return re;
}

/**
 * True when `word` consists only of letters (and combining marks) of the given script:
 * no digits, no punctuation, no spaces, no letters of another script.
 */
export function isWordInScript(word: string, script: ScriptCode): boolean {
  return LETTERS_ONLY.test(word) && HAS_LETTER.test(word) && scriptPattern(script).test(word);
}

const HAN = /\p{Script=Han}/u;

/** True when the string contains at least one Han character. */
export function containsHan(text: string): boolean {
  return HAN.test(text);
}
