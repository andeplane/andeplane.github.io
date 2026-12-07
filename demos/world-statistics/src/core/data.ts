/**
 * Shapes of the committed language data files under `public/data/language-similarity/`, and loaders for them.
 * See the README for the full contract.
 */
import { type ConceptList, type ConceptWords } from './concepts.ts';
import { type ScriptMode } from './normalize.ts';
import { type ScriptCode } from './scripts.ts';
import { type WordList } from './words.ts';

/** `languages.json`: every language, sorted by English name. */
export interface LanguageInfo {
  readonly id: string;
  readonly name: string;
  readonly nativeName: string;
  readonly script: ScriptCode;
  /** Has a frequency list, i.e. takes part in metric W and has `words/<id>.json`. */
  readonly hasWords: boolean;
  /** Has a Swadesh list, i.e. takes part in metric C and appears in `concepts.json`. */
  readonly hasConcepts: boolean;
  /** Number of words in `words/<id>.json` (0 without a frequency list). */
  readonly wordCount: number;
  /** Number of the 207 concepts the language has a word for (0 without a list). */
  readonly conceptCount: number;
}

/** One entry of `countries.json` (keyed by ISO 3166-1 alpha-2 code). */
export interface CountryInfo {
  readonly name: string;
  /** ISO 3166-1 numeric code as a 3-character string (world-atlas feature id), or null. */
  readonly numeric: string | null;
  /** Language ids, most widely spoken first. Every id exists in `languages.json`. */
  readonly languages: readonly string[];
}

export type CountriesData = Readonly<Record<string, CountryInfo>>;

/** A square matrix over `ScoresData.languages`; null where a pair has no score. */
export type ScoreMatrix = readonly (readonly (number | null)[])[];

export interface WordScoreMatrices {
  /** |KA ∩ KB| / min(|KA|, |KB|): the plain share of identical keys. */
  readonly exactRaw: ScoreMatrix;
  /** `exactRaw` with the share expected by chance removed. This is what the map shows. */
  readonly exact: ScoreMatrix;
  /** Share of keys with an identical or near-identical key in the other list. */
  readonly fuzzyRaw: ScoreMatrix;
  /** `fuzzyRaw` with the share expected by chance removed. This is what the map shows. */
  readonly fuzzy: ScoreMatrix;
}

export interface ConceptScoreMatrices {
  /** Mean spelling similarity of same-meaning words. */
  readonly raw: ScoreMatrix;
  /** Chance-corrected similarity. */
  readonly calibrated: ScoreMatrix;
}

/** `scores.json`. */
export interface ScoresData {
  /** Ids of the languages with any data; row and column order of every matrix. */
  readonly languages: readonly string[];
  readonly words: Readonly<Record<ScriptMode, WordScoreMatrices>>;
  readonly concepts: Readonly<Record<ScriptMode, ConceptScoreMatrices>>;
}

/** `concepts.json`. */
export interface ConceptsData {
  /** English glosses of the 207 concepts. */
  readonly glosses: readonly string[];
  /** Per language id: for each concept, up to three cleaned original spellings. */
  readonly words: Readonly<Record<string, ConceptWords>>;
  /**
   * Per language id: phonetic spellings that translit mode romanises instead of `words`
   * (Japanese kana; Lao, which has only this list and no entry in `words`).
   */
  readonly translitWords: Readonly<Record<string, ConceptWords>>;
}

/** `words/<id>.json`. */
export interface WordsFile {
  readonly id: string;
  readonly script: ScriptCode;
  /** Original spellings, most frequent first, separated by single spaces. */
  readonly words: string;
}

/** The scores the map can show. */
export type Metric = 'words-exact' | 'words-fuzzy' | 'concepts';

export const METRICS: readonly Metric[] = ['words-exact', 'words-fuzzy', 'concepts'];

/** The matrix the map shows for a metric and script mode. */
export function scoreMatrix(scores: ScoresData, metric: Metric, mode: ScriptMode): ScoreMatrix {
  switch (metric) {
    case 'words-exact':
      return scores.words[mode].exact;
    case 'words-fuzzy':
      return scores.words[mode].fuzzy;
    case 'concepts':
      return scores.concepts[mode].calibrated;
  }
}

const indexCache = new WeakMap<ScoresData, Map<string, number>>();

function languageIndex(scores: ScoresData): Map<string, number> {
  let index = indexCache.get(scores);
  if (!index) {
    index = new Map(scores.languages.map((id, i) => [id, i]));
    indexCache.set(scores, index);
  }
  return index;
}

/**
 * Score of a language pair, or null when there is none: a language without data for the
 * metric, too few shared concepts, or (native mode) scripts that cannot be compared.
 */
export function pairScore(
  scores: ScoresData,
  metric: Metric,
  mode: ScriptMode,
  a: string,
  b: string,
): number | null {
  const index = languageIndex(scores);
  const i = index.get(a);
  const j = index.get(b);
  if (i === undefined || j === undefined) return null;
  return scoreMatrix(scores, metric, mode)[i]?.[j] ?? null;
}

/** Concept data of one language in the shape the comparison functions take. */
export function conceptList(
  data: ConceptsData,
  language: Pick<LanguageInfo, 'id' | 'script'>,
): ConceptList | null {
  const translitWords = data.translitWords[language.id];
  const words = data.words[language.id] ?? (translitWords ? data.glosses.map(() => []) : undefined);
  if (!words) return null;
  const base = { id: language.id, script: language.script, glosses: data.glosses, words };
  return translitWords ? { ...base, translitWords } : base;
}

/** Turn a `words/<id>.json` file into a word list. */
export function wordListFromFile(file: WordsFile): WordList {
  return { id: file.id, script: file.script, words: file.words ? file.words.split(' ') : [] };
}

/**
 * Loads the language data files with `fetch`. `baseUrl` is the URL of their directory; in
 * the app it is `import.meta.env.BASE_URL + 'data/language-similarity/'`. The country
 * table is shared with the other statistics of the atlas and sits one level up.
 */
export class DataLoader {
  readonly baseUrl: string;
  private readonly wordLists = new Map<string, Promise<WordList>>();

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  }

  private async json<T>(file: string): Promise<T> {
    const response = await fetch(this.baseUrl + file);
    if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
    return (await response.json()) as T;
  }

  languages(): Promise<LanguageInfo[]> {
    return this.json('languages.json');
  }

  countries(): Promise<CountriesData> {
    return this.json('../countries.json');
  }

  scores(): Promise<ScoresData> {
    return this.json('scores.json');
  }

  concepts(): Promise<ConceptsData> {
    return this.json('concepts.json');
  }

  /**
   * Word list of a language with `hasWords`; fetched once, then cached. A failed fetch is
   * not cached, so calling again retries.
   */
  words(id: string): Promise<WordList> {
    let list = this.wordLists.get(id);
    if (!list) {
      const request = this.json<WordsFile>(`words/${id}.json`).then(wordListFromFile);
      list = request;
      this.wordLists.set(id, request);
      request.catch(() => {
        if (this.wordLists.get(id) === request) this.wordLists.delete(id);
      });
    }
    return list;
  }
}
