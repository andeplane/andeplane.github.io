/**
 * Cleaner for the PanLex Swadesh corpus.
 *
 * A PanLex line holds the tab-separated expressions a language has for one concept. The
 * corpus is a union of many sources, so real words are mixed with phonetic codes
 * (`yEi`, `d3`, `5w~a`, `wo3`, `%boku`), grammatical notes (`1 sg.`, `dual`), affixes
 * (`-nywa`), glosses in brackets, romanisations inside non-Latin lists and whole
 * phrases. This module keeps what looks like an ordinary word of the language.
 */
import { MAX_SYNONYMS } from './concepts.ts';
import { foldNative } from './normalize.ts';
import { type ScriptCode, isWordInScript } from './scripts.ts';

/** Separators that pack several expressions into one PanLex cell. */
const CELL_SEPARATORS = /[,;/\uff0c\uff1b\u3001]+/u;
const BRACKETED = /\([^()]*\)|\[[^[\]]*\]|\uff08[^\uff08\uff09]*\uff09/gu;
const LEFTOVER_BRACKET = /[()[\]{}<>\uff08\uff09]/u;
/** Hyphens and dashes that mark affixes when they lead or trail. */
const EDGE_HYPHENS = /^[\s\-\u2010-\u2015]+|[\s\-\u2010-\u2015]+$/gu;
/** Question and exclamation marks around interrogatives (`who?`, `¿quién?`). */
const EDGE_QUESTION = /^[\u00bf\u00a1\s]+|[?!\uff1f\uff01\s]+$/gu;
/** Apostrophes and hyphens that may join the letters of one word (c'hwec'h, grand-mère). */
const WORD_JOINERS = /(?<=\p{L})['\u2019-](?=\p{L})/gu;
/** A final apostrophe is a letter in some orthographies (Maltese sema’). */
const FINAL_APOSTROPHE = /(?<=\p{L})['\u2019]$/u;
/** ʻokina (U+02BB) and saltillo (U+02BC) are letters wherever they stand (ʻai, oʻzbek, feddaʼ). */
const GLOTTAL_LETTERS = /[\u02bb\u02bc]/gu;
const INTERNAL_CAPITAL = /\p{L}\p{Lu}/u;
/** Markup that leaked into a few lists: everything from the first `<` on is dropped. */
const HTML_TAIL = /<.*$/su;

/** Latin letters that sources typed in place of the identical-looking Cyrillic ones. */
const CYRILLIC_LOOKALIKES: Readonly<Record<string, string>> = {
  a: 'а', c: 'с', e: 'е', i: 'і', o: 'о', p: 'р', x: 'х', y: 'у',
  A: 'А', C: 'С', E: 'Е', I: 'І', O: 'О', P: 'Р', X: 'Х', Y: 'У',
};
const HAS_CYRILLIC = /\p{Script=Cyrillic}/u;

/** In a word that is otherwise Cyrillic, turn Latin look-alike letters into Cyrillic (бiз → біз). */
export function fixCyrillicLookalikes(word: string): string {
  if (!HAS_CYRILLIC.test(word)) return word;
  return word.replace(/[aceiopxyACEIOPXY]/g, (ch) => CYRILLIC_LOOKALIKES[ch]!);
}

/** Half-open range of 0-based concept indexes that are verbs (92 "to drink" … 146 "to swell"). */
const VERB_RANGE: readonly [number, number] = [91, 146];
/** "to burn" sits apart from the other verbs. */
const EXTRA_VERBS: readonly number[] = [168];

export function isVerbConcept(index: number): boolean {
  return (index >= VERB_RANGE[0] && index < VERB_RANGE[1]) || EXTRA_VERBS.includes(index);
}

/**
 * Infinitive particles that some sources put in front of verbs ("to eat", "å spise").
 * Keyed by language id. Only dropped from two-word verb entries.
 */
export const INFINITIVE_PARTICLES: Readonly<Record<string, readonly string[]>> = {
  en: ['to'],
  nb: ['å'],
  nn: ['å'],
  da: ['at'],
  sv: ['att'],
  is: ['að'],
  fo: ['at'],
  de: ['zu'],
  nl: ['te'],
  ro: ['a'],
};

/** True when a single word looks like an ordinary word of the script. */
export function isCleanWord(word: string, script: ScriptCode): boolean {
  const bare = word.replace(GLOTTAL_LETTERS, '').replace(FINAL_APOSTROPHE, '').replace(WORD_JOINERS, '');
  if (!isWordInScript(bare, script)) return false;
  // "yEi", "SAMPA": capitals anywhere but at the start mark phonetic notation.
  if (INTERNAL_CAPITAL.test(bare)) return false;
  return true;
}

export interface CleanExpression {
  /** The cleaned expression; words separated by single spaces. */
  readonly text: string;
  readonly wordCount: number;
}

export interface CleanOptions {
  readonly script: ScriptCode;
  /** Infinitive particles of the language, if any (see `INFINITIVE_PARTICLES`). */
  readonly particles?: readonly string[];
  /** Whether the concept is a verb (enables particle dropping). */
  readonly verb?: boolean;
}

/**
 * Clean one expression. Returns null for junk. Bracketed parts, leading and trailing
 * hyphens and question marks are stripped; anything containing a digit, a symbol, a
 * letter of another script or an internal capital is rejected.
 */
export function cleanExpression(raw: string, options: CleanOptions): CleanExpression | null {
  let text = raw.normalize('NFC').replace(HTML_TAIL, '').replace(BRACKETED, ' ');
  if (LEFTOVER_BRACKET.test(text)) return null;
  text = text.replace(EDGE_QUESTION, '').replace(EDGE_HYPHENS, '').trim();
  if (!text) return null;
  let words = text.split(/\s+/u);
  if (options.script === 'Cyrl') words = words.map(fixCyrillicLookalikes);
  if (!words.every((w) => isCleanWord(w, options.script))) return null;
  if (
    options.verb &&
    options.particles &&
    words.length === 2 &&
    options.particles.includes(words[0]!.toLowerCase())
  ) {
    words = [words[1]!];
  }
  return { text: words.join(' '), wordCount: words.length };
}

export interface CleanLineOptions extends CleanOptions {
  /**
   * Frequency rank of a (lower-cased) word in the language, if known. Synonyms are then
   * ordered most frequent first before the cut to `MAX_SYNONYMS`, and synonyms the
   * frequency list has never seen are dropped whenever it knows at least one of them
   * (that removes most of the stray entries: 苯三酚 "phloroglucinol" under "one").
   */
  readonly rank?: (word: string) => number | undefined;
  /** A (lower-case) word that goes first when the line contains it: the headword. */
  readonly prefer?: string;
  /** Keep capital letters (German nouns). Default: everything is lower-cased. */
  readonly keepCase?: boolean;
  /** Phrases longer than this are never used (default 3 words). */
  readonly maxPhraseWords?: number;
}

/**
 * Clean one PanLex line (all expressions of one concept) into at most `MAX_SYNONYMS`
 * spellings. Spellings that differ only in case or optional diacritics count once.
 * Single words are preferred; phrases are only used when the concept has no single-word
 * expression at all (Vietnamese "con chó", Persian "نگاه کردن").
 */
export function cleanConceptLine(line: string, options: CleanLineOptions): string[] {
  const maxPhraseWords = options.maxPhraseWords ?? 3;
  interface Candidate {
    readonly text: string;
    readonly wordCount: number;
    readonly order: number;
    readonly rank: number | undefined;
  }
  const candidates = new Map<string, Candidate>();
  // Brackets and markup may contain separators ("we (incl., excl.)"), so they go first.
  const cells = line.split('\t').map((cell) => cell.normalize('NFC').replace(HTML_TAIL, '').replace(BRACKETED, ' '));
  for (const cell of cells) {
    for (const part of cell.split(CELL_SEPARATORS)) {
      const cleaned = cleanExpression(part, options);
      if (!cleaned || cleaned.wordCount > maxPhraseWords) continue;
      const lower = cleaned.text.toLowerCase();
      // Fold the way native mode does, so that أنت and أنْت are one entry.
      const id = foldNative(lower, options.script) || lower;
      const known = candidates.get(id);
      const candidate: Candidate = {
        text: options.keepCase ? cleaned.text : lower,
        wordCount: cleaned.wordCount,
        order: known?.order ?? candidates.size,
        rank: cleaned.wordCount === 1 ? options.rank?.(lower) : undefined,
      };
      // Of two spellings of the same word, keep the one the frequency list knows best.
      if (!known || (candidate.rank !== undefined && (known.rank === undefined || candidate.rank < known.rank))) {
        candidates.set(id, candidate);
      }
    }
  }
  const all = [...candidates.values()];
  let pool = all.filter((c) => c.wordCount === 1);
  if (pool.length === 0) pool = all;
  if (pool.some((c) => c.rank !== undefined)) pool = pool.filter((c) => c.rank !== undefined);
  const preferred = (c: Candidate) => (c.text.toLowerCase() === options.prefer ? 0 : 1);
  pool.sort(
    (a, b) =>
      preferred(a) - preferred(b) ||
      a.wordCount - b.wordCount ||
      (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
      a.order - b.order,
  );
  return pool.slice(0, MAX_SYNONYMS).map((c) => c.text);
}

/** Serbian Cyrillic → Serbian Latin (Gaj's alphabet); the mapping is one-to-one. */
const SERBIAN_LATIN: Readonly<Record<string, string>> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'đ', е: 'e', ж: 'ž', з: 'z', и: 'i',
  ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', ћ: 'ć', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'č', џ: 'dž', ш: 'š',
};

/** Transliterate Serbian Cyrillic text to the Serbian Latin alphabet (case preserved). */
export function serbianCyrillicToLatin(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFC')) {
    const lower = ch.toLowerCase();
    const mapped = SERBIAN_LATIN[lower];
    if (mapped === undefined) out += ch;
    else if (ch === lower) out += mapped;
    else out += mapped[0]!.toUpperCase() + mapped.slice(1);
  }
  return out;
}
