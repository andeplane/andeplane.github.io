/**
 * Metric W, "shared words": how much do the most common words of two languages overlap
 * once their spellings are reduced to comparison keys?
 *
 * Two variants:
 *  - exact: a word is shared when both lists contain the same key;
 *  - fuzzy: a word is also shared when the other list contains a near-identical key
 *    (search-engine style typo tolerance).
 *
 * Both are reported raw and with a chance baseline removed. The baseline is what the
 * same comparison gives against a pseudo-lexicon: made-up words with the sound structure
 * of the other language (see `pseudoLexicon`).
 */
import { calibrate } from './concepts.ts';
import { withinDistance } from './distance.ts';
import { type ScriptMode, wordKey } from './normalize.ts';
import { SCRIPTS, type ScriptCode, containsHan, isWordInScript, sameScriptGroup } from './scripts.ts';

/** Each language contributes at most this many distinct keys (its most frequent words). */
export const WORD_LIST_SIZE = 5000;

/**
 * Mis-decoded bytes that survive in some subtitle lists and happen to consist of letters
 * of the right script. Thai: UTF-8 read as TIS-620 always produces เธ/เน followed by a
 * consonant from the first half of the alphabet.
 */
const MOJIBAKE: Readonly<Partial<Record<ScriptCode, RegExp>>> = {
  Thai: /^(?:เ[ธน][ก-ฟ]?)+$/u,
};

/**
 * True when a frequency-list token is a plain word of the language's script: no digits,
 * no punctuation (so no clitic fragments such as `'s` or `l'`), no foreign-script
 * letters, no known mojibake.
 */
export function isUsableToken(token: string, script: ScriptCode): boolean {
  if (!isWordInScript(token, script)) return false;
  const junk = MOJIBAKE[script];
  return !(junk && junk.test(token));
}

/**
 * Minimum key length, chosen so that the number of possible keys of that length is
 * comfortably larger than the list size (otherwise most "shared words" would be
 * coincidences between particles):
 *  - translit mode, and native alphabets and abjads (20–35 letters): 3 letters
 *    (≥ 8 000 possible keys; two letters would allow only a few hundred);
 *  - abugidas (Devanagari, Thai, …): 3 code points, i.e. more than one bare syllable;
 *  - Hangul: 2 syllable blocks (single blocks are mostly particles and endings);
 *  - Han: 1 character when the token contains a Han character, because one character is
 *    a whole morpheme, not a sound; kana-only tokens (Japanese) need 2, which also
 *    discards the single-kana fragments of the poorly tokenised Japanese list.
 */
export function minKeyLength(key: string, script: ScriptCode, mode: ScriptMode): number {
  if (mode === 'translit') return 3;
  switch (SCRIPTS[script].kind) {
    case 'logographic':
      return containsHan(key) ? 1 : 2;
    case 'syllabary':
      return 2;
    default:
      return 3;
  }
}

/** A language's word list reduced to distinct keys, most frequent first. */
export interface KeyList {
  /** Distinct comparison keys. */
  readonly keys: string[];
  /** `words[i]` is the most frequent original spelling that produced `keys[i]`. */
  readonly words: string[];
}

/**
 * Walk a frequency-ordered word list and keep the first `limit` distinct keys that are
 * long enough. Deterministic, so the browser reproduces the build exactly from the
 * words stored in `words/<id>.json`.
 *
 * Note for Japanese in translit mode: kanji are romanised with their Chinese readings
 * (all the romaniser knows), so a word shared with Chinese in writing also matches when
 * romanised, although it is pronounced differently. Restricting the list to kana-only
 * words was tried and leaves fewer than 400 keys, too few to score.
 */
export function buildKeyList(
  words: Iterable<string>,
  script: ScriptCode,
  mode: ScriptMode,
  limit: number = WORD_LIST_SIZE,
): KeyList {
  const keys: string[] = [];
  const kept: string[] = [];
  const seen = new Set<string>();
  for (const word of words) {
    if (keys.length >= limit) break;
    if (!isUsableToken(word, script)) continue;
    const key = wordKey(word, script, mode);
    if (key.length < minKeyLength(key, script, mode) || seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
    kept.push(word);
  }
  return { keys, words: kept };
}

/** Exact metric W: |KA ∩ KB| / min(|KA|, |KB|). Null when either list is empty. */
export function exactWordScore(keysA: readonly string[], keysB: readonly string[]): number | null {
  if (keysA.length === 0 || keysB.length === 0) return null;
  const [small, large] = keysA.length <= keysB.length ? [keysA, keysB] : [keysB, keysA];
  const set = new Set(large);
  let shared = 0;
  for (const key of small) if (set.has(key)) shared++;
  return shared / small.length;
}

// ---------------------------------------------------------------------------------------
// Fuzzy matching
// ---------------------------------------------------------------------------------------

/**
 * Edit distance tolerated for a key of the given length: none below 5 letters, 1 for
 * 5–8 letters, 2 from 9 letters. Short keys must match exactly because almost every
 * short string has a one-letter neighbour somewhere in a 5 000-word list.
 */
export function fuzzyMaxDistance(length: number): number {
  if (length < 5) return 0;
  return length < 9 ? 1 : 2;
}

/**
 * True when two keys count as the same word in the fuzzy metric: their Levenshtein
 * distance is within the tolerance of the SHORTER key. Symmetric.
 */
export function isNearMatch(a: string, b: string): boolean {
  return withinDistance(a, b, fuzzyMaxDistance(Math.min(a.length, b.length)));
}

/**
 * Deletion-neighbourhood index of a key list (the SymSpell idea): every key is filed
 * under itself and under each string obtained by deleting up to `fuzzyMaxDistance`
 * letters. Two keys within distance d always share such a string, so near matches are
 * found by joining two indexes instead of comparing all 25 million key pairs.
 *
 * The strings are stored as 32-bit hashes, sorted. Hash collisions only produce extra
 * candidates, and every candidate is verified with a real edit distance.
 */
export interface FuzzyIndex {
  readonly keys: readonly string[];
  /** Sorted variant hashes. */
  readonly hashes: Uint32Array;
  /** `owners[i]` is the index of the key that produced `hashes[i]`. */
  readonly owners: Uint32Array;
}

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** FNV-1a hash of `key` with the characters at positions `skipA` and `skipB` left out. */
function hashSkipping(key: string, skipA: number, skipB: number): number {
  let h = FNV_OFFSET;
  for (let i = 0; i < key.length; i++) {
    if (i === skipA || i === skipB) continue;
    h = Math.imul(h ^ key.charCodeAt(i), FNV_PRIME);
  }
  return h >>> 0;
}

export function buildFuzzyIndex(keys: readonly string[]): FuzzyIndex {
  // Pack (hash, owner) into one float so that a native numeric sort orders by hash.
  const OWNER_RANGE = 2 ** 20;
  if (keys.length > OWNER_RANGE) throw new Error('key list too long for the fuzzy index');
  const packed: number[] = [];
  for (let owner = 0; owner < keys.length; owner++) {
    const key = keys[owner]!;
    const max = fuzzyMaxDistance(key.length);
    packed.push(hashSkipping(key, -1, -1) * OWNER_RANGE + owner);
    if (max >= 1) {
      for (let i = 0; i < key.length; i++) {
        packed.push(hashSkipping(key, i, -1) * OWNER_RANGE + owner);
      }
    }
    if (max >= 2) {
      for (let i = 0; i < key.length; i++) {
        for (let j = i + 1; j < key.length; j++) {
          packed.push(hashSkipping(key, i, j) * OWNER_RANGE + owner);
        }
      }
    }
  }
  const sorted = Float64Array.from(packed).sort();
  const hashes = new Uint32Array(sorted.length);
  const owners = new Uint32Array(sorted.length);
  for (let i = 0; i < sorted.length; i++) {
    const hash = Math.floor(sorted[i]! / OWNER_RANGE);
    hashes[i] = hash;
    owners[i] = sorted[i]! - hash * OWNER_RANGE;
  }
  return { keys, hashes, owners };
}

export interface FuzzyMatchResult {
  /** `matchedA[i]` is 1 when key i of A has an exact or near match in B. */
  readonly matchedA: Uint8Array;
  readonly matchedB: Uint8Array;
  /** Number of keys of A with a match in B, and vice versa. */
  readonly countA: number;
  readonly countB: number;
}

/**
 * Join two fuzzy indexes. `onPair`, when given, is called once or more for every
 * matching pair of key indexes (duplicates are possible; exact matches included).
 */
export function fuzzyJoin(
  a: FuzzyIndex,
  b: FuzzyIndex,
  onPair?: (indexA: number, indexB: number) => void,
): FuzzyMatchResult {
  const matchedA = new Uint8Array(a.keys.length);
  const matchedB = new Uint8Array(b.keys.length);
  const ha = a.hashes;
  const hb = b.hashes;
  let i = 0;
  let j = 0;
  while (i < ha.length && j < hb.length) {
    const x = ha[i]!;
    const y = hb[j]!;
    if (x < y) {
      i++;
    } else if (x > y) {
      j++;
    } else {
      let iEnd = i + 1;
      while (iEnd < ha.length && ha[iEnd] === x) iEnd++;
      let jEnd = j + 1;
      while (jEnd < hb.length && hb[jEnd] === x) jEnd++;
      for (let p = i; p < iEnd; p++) {
        const ia = a.owners[p]!;
        const keyA = a.keys[ia]!;
        for (let q = j; q < jEnd; q++) {
          const ib = b.owners[q]!;
          if (!onPair && matchedA[ia] && matchedB[ib]) continue;
          if (isNearMatch(keyA, b.keys[ib]!)) {
            matchedA[ia] = 1;
            matchedB[ib] = 1;
            if (onPair) onPair(ia, ib);
          }
        }
      }
      i = iEnd;
      j = jEnd;
    }
  }
  let countA = 0;
  let countB = 0;
  for (const m of matchedA) countA += m;
  for (const m of matchedB) countB += m;
  return { matchedA, matchedB, countA, countB };
}

/**
 * Raw fuzzy score from the two directed match counts. It is the exact formula with the
 * size of the intersection replaced by the mean of "keys of A with a match in B" and
 * "keys of B with a match in A" (capped at 1), so it is symmetric, never below the exact
 * score, and 1 for a list compared with itself.
 */
export function fuzzyRate(countA: number, countB: number, sizeA: number, sizeB: number): number {
  return Math.min(1, (countA + countB) / (2 * Math.min(sizeA, sizeB)));
}

// ---------------------------------------------------------------------------------------
// Chance baseline
// ---------------------------------------------------------------------------------------

/** Number of preceding letters the pseudo-word generator conditions on. */
export const NULL_MODEL_ORDER = 2;

/** Number of pseudo-lexicons averaged per language (reduces sampling noise). */
export const NULL_MODEL_REPLICAS = 4;

/** Small deterministic PRNG (mulberry32), so that builds are reproducible. */
export function seededRandom(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit hash of a string, for deriving seeds from language ids. */
export function hashString(text: string): number {
  return hashSkipping(text, -1, -1);
}

/**
 * A pseudo-lexicon: as many distinct made-up keys as the real list has, generated letter
 * by letter from the real keys' own statistics (each letter is drawn given the two
 * letters before it, including word start and end). The result sounds like the language
 * (same letter combinations, similar word lengths) but its words carry no meaning, so
 * whatever a real word list shares with it is shared by chance.
 *
 * Short pseudo-words are often real words, because a language uses up most of its short
 * pronounceable strings. That is intended: sharing such a word is weak evidence.
 */
export function pseudoLexicon(keys: readonly string[], seed: number): string[] {
  if (keys.length === 0) return [];
  const order = NULL_MODEL_ORDER;
  const START = '\u0002';
  const END = '\u0003';
  const model = new Map<string, string[]>();
  let minLength = Infinity;
  let maxLength = 0;
  for (const key of keys) {
    const chars = Array.from(key);
    minLength = Math.min(minLength, chars.length);
    maxLength = Math.max(maxLength, chars.length);
    const padded = [...Array<string>(order).fill(START), ...chars, END];
    for (let i = order; i < padded.length; i++) {
      const context = padded.slice(i - order, i).join('');
      let next = model.get(context);
      if (!next) model.set(context, (next = []));
      next.push(padded[i]!);
    }
  }
  const random = seededRandom(seed);
  const out = new Set<string>();
  // The attempt limit only matters for degenerate inputs (e.g. a single key).
  for (let attempt = 0; out.size < keys.length && attempt < keys.length * 100; attempt++) {
    const chars = Array<string>(order).fill(START);
    for (;;) {
      const next = model.get(chars.slice(-order).join(''))!;
      const ch = next[Math.floor(random() * next.length)]!;
      if (ch === END) break;
      chars.push(ch);
      if (chars.length - order > maxLength) break;
    }
    const length = chars.length - order;
    if (length >= minLength && length <= maxLength) out.add(chars.slice(order).join(''));
  }
  return [...out];
}

/**
 * Whether a chance baseline is subtracted for this script and mode. It is, except for
 * Han characters compared natively: a character is a unit of meaning, not of sound, so
 * two lists do not share characters "by chance" the way they share letter sequences
 * (and a generator trained on one- and two-character words would simply reproduce them).
 */
export function usesChanceBaseline(script: ScriptCode, mode: ScriptMode): boolean {
  return mode === 'translit' || SCRIPTS[script].kind !== 'logographic';
}

/** A key list prepared for scoring: its fuzzy index plus its pseudo-lexicons. */
export interface ScoringList {
  readonly index: FuzzyIndex;
  /** Empty when no chance baseline applies. */
  readonly pseudo: readonly FuzzyIndex[];
}

/**
 * Prepare a key list for `wordScores`. `seed` makes the pseudo-lexicons reproducible;
 * pass `baseline: false` where `usesChanceBaseline` says so.
 */
export function prepareScoringList(keys: readonly string[], seed: number, baseline = true): ScoringList {
  const pseudo: FuzzyIndex[] = [];
  if (baseline) {
    for (let r = 0; r < NULL_MODEL_REPLICAS; r++) {
      pseudo.push(buildFuzzyIndex(pseudoLexicon(keys, seed + r)));
    }
  }
  return { index: buildFuzzyIndex(keys), pseudo };
}

export interface WordScores {
  /** |KA ∩ KB| / min(|KA|, |KB|). */
  readonly exactRaw: number;
  /** The same against pseudo-lexicons: the share of exact matches expected by chance. */
  readonly exactBaseline: number;
  /** max(0, (exactRaw − exactBaseline) / (1 − exactBaseline)). */
  readonly exact: number;
  /** Share of keys with an exact or near match in the other list. */
  readonly fuzzyRaw: number;
  readonly fuzzyBaseline: number;
  /** max(0, (fuzzyRaw − fuzzyBaseline) / (1 − fuzzyBaseline)). */
  readonly fuzzy: number;
}

function exactCount(a: FuzzyIndex, b: FuzzyIndex): number {
  const [small, large] = a.keys.length <= b.keys.length ? [a.keys, b.keys] : [b.keys, a.keys];
  const set = new Set(large);
  let shared = 0;
  for (const key of small) if (set.has(key)) shared++;
  return shared;
}

function rawScores(a: FuzzyIndex, b: FuzzyIndex): { exact: number; fuzzy: number } {
  const sizeA = a.keys.length;
  const sizeB = b.keys.length;
  const join = fuzzyJoin(a, b);
  return {
    exact: exactCount(a, b) / Math.min(sizeA, sizeB),
    fuzzy: fuzzyRate(join.countA, join.countB, sizeA, sizeB),
  };
}

/**
 * Both variants of metric W for two prepared lists, raw and chance-corrected. Null when
 * either list is empty. Symmetric; a list compared with itself scores 1.
 *
 * The baseline is the mean of "A against the pseudo-lexicons of B" and "the
 * pseudo-lexicons of A against B".
 */
export function wordScores(a: ScoringList, b: ScoringList): WordScores | null {
  if (a.index.keys.length === 0 || b.index.keys.length === 0) return null;
  const raw = rawScores(a.index, b.index);
  // Summed per side and then combined, so that swapping the arguments gives bit-identical
  // results.
  const sum = (runs: { exact: number; fuzzy: number }[]) =>
    runs.reduce((acc, run) => ({ exact: acc.exact + run.exact, fuzzy: acc.fuzzy + run.fuzzy }), {
      exact: 0,
      fuzzy: 0,
    });
  const againstB = sum(b.pseudo.map((pseudo) => rawScores(a.index, pseudo)));
  const againstA = sum(a.pseudo.map((pseudo) => rawScores(b.index, pseudo)));
  const runs = a.pseudo.length + b.pseudo.length;
  const exactBaseline = runs > 0 ? (againstA.exact + againstB.exact) / runs : 0;
  const fuzzyBaseline = runs > 0 ? (againstA.fuzzy + againstB.fuzzy) / runs : 0;
  return {
    exactRaw: raw.exact,
    exactBaseline,
    exact: calibrate(raw.exact, exactBaseline),
    fuzzyRaw: raw.fuzzy,
    fuzzyBaseline,
    fuzzy: calibrate(raw.fuzzy, fuzzyBaseline),
  };
}

// ---------------------------------------------------------------------------------------
// Examples for the detail panel
// ---------------------------------------------------------------------------------------

/** A language's stored word list (`words/<id>.json`). */
export interface WordList {
  readonly id: string;
  readonly script: ScriptCode;
  /** Original spellings, most frequent first. */
  readonly words: readonly string[];
}

const keyListCache = new WeakMap<WordList, Partial<Record<ScriptMode, KeyList>>>();

/** The key list of a stored word list (cached per list object and mode). */
export function keyListFor(list: WordList, mode: ScriptMode): KeyList {
  let perMode = keyListCache.get(list);
  if (!perMode) {
    perMode = {};
    keyListCache.set(list, perMode);
  }
  return (perMode[mode] ??= buildKeyList(list.words, list.script, mode));
}

export interface SharedWordExample {
  /** Original spellings. */
  readonly wordA: string;
  readonly wordB: string;
  /** Comparison keys (equal for an exact match). */
  readonly keyA: string;
  readonly keyB: string;
  /** 0-based frequency ranks within each language's key list. */
  readonly rankA: number;
  readonly rankB: number;
  /** True when the keys are identical. */
  readonly exact: boolean;
}

export interface SharedWordOptions {
  /**
   * Also return near matches (different but similar keys, e.g. nation / nasjon). Near
   * matches then come first, because they are the interesting ones, followed by exact
   * matches; both groups are ordered by combined frequency rank.
   */
  readonly fuzzy?: boolean;
}

/**
 * The most frequent words two languages share: lowest combined rank first. Every word
 * appears in at most one example. Empty when the pair has no score in this mode
 * because of different scripts.
 */
export function sharedWordExamples(
  a: WordList,
  b: WordList,
  mode: ScriptMode,
  limit: number,
  options: SharedWordOptions = {},
): SharedWordExample[] {
  if (mode === 'native' && !sameScriptGroup(a.script, b.script)) return [];
  const listA = keyListFor(a, mode);
  const listB = keyListFor(b, mode);
  const example = (i: number, j: number): SharedWordExample => ({
    wordA: listA.words[i]!,
    wordB: listB.words[j]!,
    keyA: listA.keys[i]!,
    keyB: listB.keys[j]!,
    rankA: i,
    rankB: j,
    exact: listA.keys[i] === listB.keys[j],
  });
  const byRank = (x: SharedWordExample, y: SharedWordExample) =>
    x.rankA + x.rankB - (y.rankA + y.rankB) || x.rankA - y.rankA;

  const rankB = new Map<string, number>();
  listB.keys.forEach((key, j) => rankB.set(key, j));
  const exact: SharedWordExample[] = [];
  listA.keys.forEach((key, i) => {
    const j = rankB.get(key);
    if (j !== undefined) exact.push(example(i, j));
  });
  exact.sort(byRank);
  if (!options.fuzzy) return exact.slice(0, limit);

  const near: SharedWordExample[] = [];
  const seen = new Set<number>();
  fuzzyJoin(buildFuzzyIndex(listA.keys), buildFuzzyIndex(listB.keys), (i, j) => {
    if (listA.keys[i] === listB.keys[j]) return;
    const id = i * listB.keys.length + j;
    if (seen.has(id)) return;
    seen.add(id);
    near.push(example(i, j));
  });
  near.sort(byRank);
  // Greedy one-to-one pairing, most frequent pairs first.
  const usedA = new Set<number>();
  const usedB = new Set<number>();
  const out: SharedWordExample[] = [];
  for (const group of [near, exact]) {
    for (const ex of group) {
      if (out.length >= limit) return out;
      if (usedA.has(ex.rankA) || usedB.has(ex.rankB)) continue;
      usedA.add(ex.rankA);
      usedB.add(ex.rankB);
      out.push(ex);
    }
  }
  return out;
}
