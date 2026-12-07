/**
 * Concrete examples for the detail panel. Loaded on demand: this is the only part of the
 * page that needs the romaniser (a 550 kB table) and the word lists.
 */
import {
  keyListFor,
  type ConceptExample,
  type ConceptsData,
  type DataLoader,
  type LanguageInfo,
  type ScriptMode,
  type SharedWordExample,
  conceptExamples,
  conceptList,
  sharedWordExamples,
} from '../core/index.ts';

export interface WordExamples {
  /** Different but similar spellings; empty unless near matches were asked for. */
  readonly near: readonly SharedWordExample[];
  /** Identical spellings once simplified. */
  readonly exact: readonly SharedWordExample[];
}

/** Lets the browser paint (the loading state) before a long computation. */
const nextPaint = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * The most common words two languages share. `a` is the selected language: its spelling
 * is `wordA` in every example.
 */
export async function loadWordExamples(
  loader: DataLoader,
  a: string,
  b: string,
  mode: ScriptMode,
  fuzzy: boolean,
): Promise<WordExamples> {
  const [listA, listB] = await Promise.all([loader.words(a), loader.words(b)]);
  await nextPaint();
  const exact = sharedWordExamples(listA, listB, mode, fuzzy ? 6 : 12);
  if (!fuzzy) return { near: [], exact };
  await nextPaint();
  const near = sharedWordExamples(listA, listB, mode, 8, { fuzzy: true }).filter((example) => !example.exact);
  return { near, exact };
}

export interface ConceptExamples {
  /** The closest pairs, most similar first. */
  readonly examples: readonly ConceptExample[];
  /** How many meanings both languages have a word for. */
  readonly shared: number;
}

export function buildConceptExamples(
  data: ConceptsData,
  a: LanguageInfo,
  b: LanguageInfo,
  mode: ScriptMode,
  limit: number,
): ConceptExamples {
  const listA = conceptList(data, a);
  const listB = conceptList(data, b);
  if (!listA || !listB) return { examples: [], shared: 0 };
  const all = conceptExamples(listA, listB, mode, Infinity);
  return { examples: all.slice(0, limit), shared: all.length };
}

/**
 * A few word pairs that show at a glance what "similar words" means: the same word in
 * two spellings. Near matches are taken only when neither word also exists unchanged in
 * the other language (Norwegian *være* next to Danish *været* would only confuse);
 * identical words spelled differently come next, plain identical words last.
 */
export async function loadShowcasePairs(
  loader: DataLoader,
  a: string,
  b: string,
  mode: ScriptMode,
  fuzzy: boolean,
  count: number,
): Promise<SharedWordExample[]> {
  const [listA, listB] = await Promise.all([loader.words(a), loader.words(b)]);
  await nextPaint();
  const exact = sharedWordExamples(listA, listB, mode, 40);
  const differing = exact.filter((example) => example.wordA.toLowerCase() !== example.wordB.toLowerCase());
  let near: SharedWordExample[] = [];
  if (fuzzy) {
    await nextPaint();
    const keysA = new Set(keyListFor(listA, mode).keys);
    const keysB = new Set(keyListFor(listB, mode).keys);
    near = sharedWordExamples(listA, listB, mode, 60, { fuzzy: true }).filter(
      (example) => !example.exact && !keysB.has(example.keyA) && !keysA.has(example.keyB),
    );
  }
  const out: SharedWordExample[] = [];
  for (const group of [near, differing, exact]) {
    for (const example of group) {
      if (out.length >= count) return out;
      if (!out.includes(example)) out.push(example);
    }
  }
  return out;
}
