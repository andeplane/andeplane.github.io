/**
 * Cleaning of the raw frequency lists before they are reduced to key lists. Pure
 * functions; the file reading lives in `build-data.ts`.
 *
 * The lists are word counts from film and TV subtitles (OpenSubtitles 2018). Two kinds
 * of noise would otherwise dominate the "shared words" of unrelated languages:
 *
 *  1. Untranslated English lines. Most of the films are English-language, and every
 *     subtitle corpus contains some lines that were left in English.
 *  2. Personal names, place names and interjections, which subtitles in every language
 *     repeat unchanged (john, maria, new york, okay).
 */
import { type ScriptCode } from '../src/core/scripts.ts';
import { isUsableToken } from '../src/core/words.ts';
import { translitKey } from '../src/core/normalize.ts';

export interface FrequencyEntry {
  readonly word: string;
  readonly count: number;
}

/** Parse a FrequencyWords file: one `word count` pair per line, most frequent first. */
export function parseFrequencyList(text: string): FrequencyEntry[] {
  const entries: FrequencyEntry[] = [];
  for (const line of text.split('\n')) {
    const space = line.lastIndexOf(' ');
    if (space <= 0) continue;
    const count = Number(line.slice(space + 1));
    if (Number.isFinite(count) && count > 0) entries.push({ word: line.slice(0, space), count });
  }
  return entries;
}

/** Number of the most frequent English words used to measure the leak. */
export const LEAK_PROBE_SIZE = 100;

/**
 * A word is attributed to the leak when its relative frequency is below this many times
 * what the leak alone would produce. The margin is wide because leaked lines are not a
 * random sample of English (song lyrics, sound descriptions), so individual words stray
 * far from the average.
 */
export const LEAK_MARGIN = 30;

/**
 * Estimate ε, the share of a Latin-script list that is untranslated English.
 *
 * If a fraction ε of the corpus is English text, every English word w shows up with
 * relative frequency of about ε·p_en(w) unless the language also uses the word itself.
 * So the ratio p_list(w) / p_en(w), taken over the most common English words, clusters
 * at ε; the median ignores the minority of words the language really shares with English
 * (Dutch "in", "is", "was").
 */
export function estimateEnglishLeak(
  list: readonly FrequencyEntry[],
  english: readonly FrequencyEntry[],
): number {
  const listTotal = totalCount(list);
  const englishTotal = totalCount(english);
  if (listTotal === 0 || englishTotal === 0) return 0;
  const counts = new Map(list.map((e) => [e.word, e.count]));
  const ratios: number[] = [];
  for (const entry of english) {
    if (ratios.length >= LEAK_PROBE_SIZE) break;
    if (entry.word.length < 2 || !isUsableToken(entry.word, 'Latn')) continue;
    ratios.push((counts.get(entry.word) ?? 0) / listTotal / (entry.count / englishTotal));
  }
  if (ratios.length === 0) return 0;
  ratios.sort((a, b) => a - b);
  return ratios[Math.floor(ratios.length / 2)]!;
}

export function totalCount(list: readonly FrequencyEntry[]): number {
  let total = 0;
  for (const entry of list) total += entry.count;
  return total;
}

/**
 * Drop the entries that the English leak explains: words that also occur in the English
 * list and are no more frequent here than `LEAK_MARGIN`·ε times their English frequency.
 * Words the language really uses are far more frequent than that and stay.
 */
export function removeEnglishLeak(
  list: readonly FrequencyEntry[],
  english: readonly FrequencyEntry[],
  leak: number = estimateEnglishLeak(list, english),
): FrequencyEntry[] {
  if (leak <= 0) return [...list];
  const listTotal = totalCount(list);
  const englishTotal = totalCount(english);
  const englishShare = new Map(english.map((e) => [e.word, e.count / englishTotal]));
  return list.filter((entry) => {
    const share = englishShare.get(entry.word);
    return share === undefined || entry.count / listTotal > LEAK_MARGIN * leak * share;
  });
}

/**
 * A key is "international noise" when it is among the top keys of at least this share
 * of all languages. No language family in the data comes close to a quarter of the
 * lists (the largest, Slavic, has 11 of 59), so a key can only get there by being a
 * name, an interjection, an English leftover or a word that is the same everywhere
 * (taxi, radio) — none of which says which languages are close to each other.
 */
export const NOISE_SHARE = 0.25;

/**
 * Keys (translit mode) that appear in the key lists of at least `NOISE_SHARE` of the
 * languages.
 */
export function internationalNoiseKeys(keyLists: readonly (readonly string[])[]): Set<string> {
  const threshold = Math.ceil(keyLists.length * NOISE_SHARE);
  const seenIn = new Map<string, number>();
  for (const keys of keyLists) {
    for (const key of new Set(keys)) seenIn.set(key, (seenIn.get(key) ?? 0) + 1);
  }
  const noise = new Set<string>();
  for (const [key, count] of seenIn) if (count >= threshold) noise.add(key);
  return noise;
}

/**
 * The common words stop where the words so far make up this share of all running words.
 * Past that point a list holds little but names. Only languages with few distinct word
 * forms get there before 5 000 keys: Vietnamese above all, whose words are single
 * syllables (about 800 of them cover 95 % of the text; the 4 000 "words" after that are
 * almost all character names), and the lists from very small corpora.
 */
export const COVERAGE = 0.95;

/** Lists that end up with fewer keys than this are too thin to score. */
export const MIN_LIST_KEYS = 500;

/**
 * The usable words of a list (right script, no digits or punctuation), most frequent
 * first, up to the point where they cover `coverage` of the usable running words.
 */
export function commonWords(
  list: readonly FrequencyEntry[],
  script: ScriptCode,
  coverage: number = COVERAGE,
): string[] {
  const usable = list.filter((entry) => isUsableToken(entry.word, script));
  const target = totalCount(usable) * coverage;
  const words: string[] = [];
  let covered = 0;
  for (const entry of usable) {
    if (covered >= target) break;
    covered += entry.count;
    words.push(entry.word);
  }
  return words;
}

/** Remove the words whose translit key is international noise. */
export function removeNoise(words: readonly string[], noise: ReadonlySet<string>): string[] {
  return words.filter((word) => !noise.has(translitKey(word)));
}

/**
 * The Han characters of a legacy double-byte character set, read off Node's own decoder.
 * `rows` are inclusive lead-byte and trail-byte ranges.
 */
function legacyHanCharacters(
  encoding: string,
  rows: readonly (readonly [number, number, number, number])[],
  expected: number,
): Set<string> {
  const decoder = new TextDecoder(encoding);
  const han = /^\p{Script=Han}$/u;
  const characters = new Set<string>();
  for (const [leadFrom, leadTo, trailFrom, trailTo] of rows) {
    for (let lead = leadFrom; lead <= leadTo; lead++) {
      for (let trail = trailFrom; trail <= trailTo; trail++) {
        const text = decoder.decode(new Uint8Array([lead, trail]));
        if (han.test(text)) characters.add(text);
      }
    }
  }
  if (characters.size !== expected) {
    throw new Error(`${encoding}: expected ${expected} Han characters, decoded ${characters.size}`);
  }
  return characters;
}

/** The 6 763 characters of GB 2312: the everyday Simplified Chinese character set. */
export function gb2312Characters(): Set<string> {
  return legacyHanCharacters('gb2312', [[0xb0, 0xf7, 0xa1, 0xfe]], 6763);
}

/** The 5 401 "frequently used" characters of Big5 (level 1): everyday Traditional Chinese. */
export function big5CommonCharacters(): Set<string> {
  return legacyHanCharacters(
    'big5',
    [
      [0xa4, 0xc6, 0x40, 0x7e],
      [0xa4, 0xc6, 0xa1, 0xfe],
    ],
    5401,
  );
}

/**
 * Keep the entries written entirely with the given characters. Used for the two Chinese
 * lists: each contains words in the other character set, and the Traditional list also
 * contains text decoded with the wrong encoding, which shows up as rare characters
 * (琌 for 是, 硂 for 這). About 3 % and 5 % of the running words go.
 */
export function restrictToCharacters(
  list: readonly FrequencyEntry[],
  characters: ReadonlySet<string>,
): FrequencyEntry[] {
  return list.filter((entry) => {
    for (const ch of entry.word) if (!characters.has(ch)) return false;
    return true;
  });
}
