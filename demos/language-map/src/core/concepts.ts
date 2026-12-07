/**
 * Metric C, "same-meaning words": for the 207 concepts of the Swadesh list, how close
 * are the spellings of two languages' words for the same concept?
 */
import { similarity } from './distance.ts';
import { type ScriptMode, wordKey } from './normalize.ts';
import { type ScriptCode, sameScriptGroup } from './scripts.ts';

/** Number of concepts in the Swadesh-207 list. */
export const CONCEPT_COUNT = 207;

/** At most this many synonyms are kept per concept and language. */
export const MAX_SYNONYMS = 3;

/** A pair of languages needs at least this many concepts in common to get a score. */
export const MIN_SHARED_CONCEPTS = 100;

/**
 * Offsets used for the chance baseline: concept i of one language is compared with
 * concept i ± k of the other. The offsets are large because neighbours in the Swadesh
 * list are related in meaning and often in form (I/you/he, this/that, two/three).
 */
export const BASELINE_SHIFTS: readonly number[] = [17, 37, 59, 83, 101];

/** The words of one language: for each concept, up to `MAX_SYNONYMS` spellings. */
export type ConceptWords = readonly (readonly string[])[];

/** Concept data of one language, as needed to compare it with another. */
export interface ConceptList {
  readonly id: string;
  readonly script: ScriptCode;
  /** English gloss of each concept (shared by all languages). */
  readonly glosses: readonly string[];
  /** Cleaned original spellings per concept. */
  readonly words: ConceptWords;
  /**
   * Optional phonetic spellings of the same concepts; when present, translit mode
   * romanises these instead of `words` (Japanese kana).
   */
  readonly translitWords?: ConceptWords;
}

export interface ConceptScore {
  /** Mean best-synonym similarity over the shared concepts. */
  readonly raw: number;
  /** Mean similarity between words of different concepts (what chance alone gives). */
  readonly baseline: number;
  /** max(0, (raw − baseline) / (1 − baseline)). This is what the map shows. */
  readonly calibrated: number;
  /** Number of concepts both languages have a word for. */
  readonly shared: number;
}

/** The spellings that a script mode compares (translit prefers the phonetic list). */
export function conceptWordsFor(list: ConceptList, mode: ScriptMode): ConceptWords {
  return mode === 'translit' && list.translitWords ? list.translitWords : list.words;
}

/** Comparison keys per concept; synonyms whose key is empty are dropped. */
export function conceptKeys(list: ConceptList, mode: ScriptMode): string[][] {
  return conceptWordsFor(list, mode).map((synonyms) => {
    const keys: string[] = [];
    for (const word of synonyms) {
      const key = wordKey(word, list.script, mode);
      if (key && !keys.includes(key)) keys.push(key);
    }
    return keys;
  });
}

/** Best similarity over all synonym pairs (0 when either side has no key). */
export function bestSynonymSimilarity(a: readonly string[], b: readonly string[]): number {
  let best = 0;
  for (const x of a) {
    for (const y of b) {
      const s = similarity(x, y);
      if (s > best) best = s;
    }
  }
  return best;
}

export function calibrate(raw: number, baseline: number): number {
  if (baseline >= 1) return raw >= 1 ? 1 : 0;
  return Math.max(0, (raw - baseline) / (1 - baseline));
}

/**
 * Metric C on precomputed keys. Returns null when the two languages share fewer than
 * `MIN_SHARED_CONCEPTS` concepts. Symmetric in its arguments.
 */
export function conceptScoreFromKeys(
  keysA: readonly (readonly string[])[],
  keysB: readonly (readonly string[])[],
): ConceptScore | null {
  const n = Math.min(keysA.length, keysB.length);
  let shared = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (keysA[i]!.length === 0 || keysB[i]!.length === 0) continue;
    shared++;
    sum += bestSynonymSimilarity(keysA[i]!, keysB[i]!);
  }
  if (shared < MIN_SHARED_CONCEPTS) return null;
  const raw = sum / shared;

  let baseSum = 0;
  let baseCount = 0;
  for (let i = 0; i < n; i++) {
    if (keysA[i]!.length === 0) continue;
    for (const k of BASELINE_SHIFTS) {
      for (const j of [(i + k) % n, (i - k + n) % n]) {
        if (keysB[j]!.length === 0) continue;
        baseSum += bestSynonymSimilarity(keysA[i]!, keysB[j]!);
        baseCount++;
      }
    }
  }
  const baseline = baseCount > 0 ? baseSum / baseCount : 0;
  return { raw, baseline, calibrated: calibrate(raw, baseline), shared };
}

/**
 * Metric C for two languages. Null when they share too few concepts, or, in native
 * mode, when their scripts are not comparable.
 */
export function conceptScore(a: ConceptList, b: ConceptList, mode: ScriptMode): ConceptScore | null {
  if (mode === 'native' && !sameScriptGroup(a.script, b.script)) return null;
  return conceptScoreFromKeys(conceptKeys(a, mode), conceptKeys(b, mode));
}

export interface ConceptExample {
  /** 0-based index into the gloss list. */
  readonly concept: number;
  readonly gloss: string;
  /** Original spellings of the best-matching synonym pair. */
  readonly wordA: string;
  readonly wordB: string;
  /** The keys that were compared. */
  readonly keyA: string;
  readonly keyB: string;
  readonly similarity: number;
}

/**
 * The concepts whose words are closest in the two languages, most similar first (ties
 * in list order). Pass `Infinity` as the limit to get every shared concept.
 * Empty when the pair has no score in this mode because of different scripts.
 */
export function conceptExamples(
  a: ConceptList,
  b: ConceptList,
  mode: ScriptMode,
  limit: number,
): ConceptExample[] {
  if (mode === 'native' && !sameScriptGroup(a.script, b.script)) return [];
  const wordsA = conceptWordsFor(a, mode);
  const wordsB = conceptWordsFor(b, mode);
  const out: ConceptExample[] = [];
  const n = Math.min(wordsA.length, wordsB.length);
  for (let i = 0; i < n; i++) {
    let best: ConceptExample | null = null;
    for (const wordA of wordsA[i]!) {
      const keyA = wordKey(wordA, a.script, mode);
      if (!keyA) continue;
      for (const wordB of wordsB[i]!) {
        const keyB = wordKey(wordB, b.script, mode);
        if (!keyB) continue;
        const s = similarity(keyA, keyB);
        if (!best || s > best.similarity) {
          best = { concept: i, gloss: a.glosses[i] ?? '', wordA, wordB, keyA, keyB, similarity: s };
        }
      }
    }
    if (best) out.push(best);
  }
  out.sort((x, y) => y.similarity - x.similarity || x.concept - y.concept);
  return out.slice(0, limit);
}
