/**
 * Turn the raw downloads in `data-cache/` into the committed files under `public/data/language-similarity/`
 * (and the country table shared by all statistics, `public/data/countries.json`).
 *
 *   npm run build-data
 *
 * Deterministic: the same cache always produces byte-identical output. Run
 * `npm run fetch-data` first. See the README for the method and the file contract.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import * as OpenCC from 'opencc-js';
import {
  CONCEPT_COUNT,
  type CldrLanguagePopulation,
  type ConceptList,
  type ConceptWords,
  type ConceptsData,
  type CountryInfo,
  INFINITIVE_PARTICLES,
  LANGUAGES,
  type LanguageInfo,
  type LanguageSpec,
  SCRIPT_MODES,
  SWADESH_207,
  type ScoreMatrix,
  type ScoresData,
  type ScoringList,
  type ScriptCode,
  type ScriptMode,
  type WordsFile,
  buildKeyList,
  cleanConceptLine,
  conceptKeys,
  conceptScoreFromKeys,
  countryLanguageIds,
  hashString,
  isVerbConcept,
  prepareScoringList,
  sameScriptGroup,
  serbianCyrillicToLatin,
  usesChanceBaseline,
  wordScores,
} from '../src/core/index.ts';
import {
  type FrequencyEntry,
  MIN_LIST_KEYS,
  big5CommonCharacters,
  commonWords,
  estimateEnglishLeak,
  gb2312Characters,
  internationalNoiseKeys,
  parseFrequencyList,
  removeEnglishLeak,
  removeNoise,
  restrictToCharacters,
} from './frequency.ts';
import {
  CLDR_CODE_MAPPINGS,
  CLDR_TERRITORY_INFO,
  CLDR_TERRITORY_NAMES,
  PANLEX_ZIP,
  cacheDir,
  dataDir,
  frequencySource,
  outDir,
  panlexListEntry,
} from './sources.ts';
import { languagePreview, languagePreviewText } from './lib/language-preview.ts';

function cached(file: string): Buffer {
  const path = join(cacheDir, file);
  if (!existsSync(path)) {
    throw new Error(`${file} is not in data-cache/ — run \`npm run fetch-data\` first`);
  }
  return readFileSync(path);
}

const round4 = (value: number): number => Math.round(value * 1e4) / 1e4;

// ---------------------------------------------------------------------------------------
// 1. Frequency lists → word lists (metric W)
// ---------------------------------------------------------------------------------------

const wordLanguages = LANGUAGES.filter((l) => l.freq !== null);
/** Character sets the two Chinese lists are restricted to. */
const characterSets: Readonly<Record<string, ReadonlySet<string>>> = {
  'zh-Hans': gb2312Characters(),
  'zh-Hant': big5CommonCharacters(),
};
const rawLists = new Map<string, FrequencyEntry[]>();
for (const language of wordLanguages) {
  const list = parseFrequencyList(cached(frequencySource(language.freq!).file).toString('utf8'));
  const characters = characterSets[language.id];
  rawLists.set(language.id, characters ? restrictToCharacters(list, characters) : list);
}

// 1a. Remove untranslated English from the Latin-script lists, then keep the common words.
const english = rawLists.get('en')!;
const leakShare = new Map<string, number>();
const cleanedLists = new Map<string, string[]>();
for (const language of wordLanguages) {
  let list = rawLists.get(language.id)!;
  if (language.id !== 'en' && language.script === 'Latn') {
    const leak = estimateEnglishLeak(list, english);
    leakShare.set(language.id, leak);
    list = removeEnglishLeak(list, english, leak);
  }
  cleanedLists.set(language.id, commonWords(list, language.script));
}

// 1b. Remove international noise (names, interjections), judged on a first pass.
const firstPass = wordLanguages
  .map((l) => buildKeyList(cleanedLists.get(l.id)!, l.script, 'translit').keys)
  .filter((keys) => keys.length >= MIN_LIST_KEYS);
const noise = internationalNoiseKeys(firstPass);

// 1c. Final key lists per mode, and the words to store: the union of what the two modes
// keep, in frequency order. Running `buildKeyList` on that union reproduces both lists.
const storedWords = new Map<string, string[]>();
const keyLists = new Map<string, Record<ScriptMode, string[]>>();
const tooThin: string[] = [];
for (const language of wordLanguages) {
  const words = removeNoise(cleanedLists.get(language.id)!, noise);
  const translit = buildKeyList(words, language.script, 'translit');
  const native = buildKeyList(words, language.script, 'native');
  if (Math.min(translit.keys.length, native.keys.length) < MIN_LIST_KEYS) {
    tooThin.push(`${language.id} ${translit.keys.length}/${native.keys.length}`);
    continue;
  }
  const keep = new Set([...translit.words, ...native.words]);
  const stored = words.filter((word) => {
    // Keep the first occurrence only.
    if (!keep.has(word)) return false;
    keep.delete(word);
    return true;
  });
  for (const mode of SCRIPT_MODES) {
    const again = buildKeyList(stored, language.script, mode).keys;
    const expected = (mode === 'translit' ? translit : native).keys;
    if (again.length !== expected.length || again.some((key, i) => key !== expected[i])) {
      throw new Error(`${language.id}: stored words do not reproduce the ${mode} key list`);
    }
  }
  storedWords.set(language.id, stored);
  keyLists.set(language.id, { translit: translit.keys, native: native.keys });
}

// ---------------------------------------------------------------------------------------
// 2. PanLex Swadesh lists → concept words (metric C)
// ---------------------------------------------------------------------------------------

const hasConceptSource = (l: LanguageSpec) => l.panlex !== null || l.panlexTranslit !== undefined;
const conceptLanguages = LANGUAGES.filter(hasConceptSource);
const wantedEntries = new Set<string>();
for (const language of conceptLanguages) {
  if (language.panlex) wantedEntries.add(panlexListEntry(language.panlex));
  if (language.panlexTranslit) wantedEntries.add(panlexListEntry(language.panlexTranslit.uid));
}
// Only the wanted entries are inflated, and only into memory.
const zip = unzipSync(cached(PANLEX_ZIP.file), { filter: (file) => wantedEntries.has(file.name) });
const decoder = new TextDecoder('utf-8');

function panlexLines(uid: string): string[] {
  const bytes = zip[panlexListEntry(uid)];
  if (!bytes) throw new Error(`PanLex list ${uid} is not in the zip`);
  const lines = decoder.decode(bytes).split('\n');
  if (lines.length < CONCEPT_COUNT) throw new Error(`PanLex list ${uid} has ${lines.length} lines`);
  return lines.slice(0, CONCEPT_COUNT);
}

const toSimplified = OpenCC.Converter({ from: 'tw', to: 'cn' });
const toTraditional = OpenCC.Converter({ from: 'cn', to: 'tw' });

/** Per-language fix-ups of a raw PanLex line before cleaning. */
function preprocess(language: LanguageSpec, line: string): string {
  switch (language.id) {
    // The Mandarin list mixes both character sets; make one list of each.
    case 'zh-Hans':
      return toSimplified(line);
    case 'zh-Hant':
      return toTraditional(line);
    // The Serbian list is in Cyrillic, the subtitle list in Latin.
    case 'sr':
      return serbianCyrillicToLatin(line);
    default:
      return line;
  }
}

/** The headword of a gloss: "to lie (down)" → "lie". */
const headword = (gloss: string): string => gloss.replace(/\(.*\)/u, '').replace(/^to /u, '').trim().toLowerCase();

/** Languages that capitalise every noun; their lists keep the capitals. */
const KEEP_CASE = new Set(['de', 'lb']);

function cleanList(language: LanguageSpec, uid: string, script: ScriptCode): ConceptWords {
  const ranks = new Map<string, number>();
  for (const [rank, entry] of (rawLists.get(language.id) ?? []).entries()) {
    const word = entry.word.toLowerCase();
    if (!ranks.has(word)) ranks.set(word, rank);
  }
  return panlexLines(uid).map((line, concept) =>
    cleanConceptLine(preprocess(language, line), {
      script,
      particles: INFINITIVE_PARTICLES[language.id],
      verb: isVerbConcept(concept),
      rank: ranks.size > 0 ? (word) => ranks.get(word) : undefined,
      prefer: language.id === 'en' ? headword(SWADESH_207[concept]!) : undefined,
      keepCase: KEEP_CASE.has(language.id),
    }),
  );
}

const conceptWords: Record<string, ConceptWords> = {};
const conceptTranslitWords: Record<string, ConceptWords> = {};
const conceptLists = new Map<string, ConceptList>();
const NO_WORDS: ConceptWords = Array.from({ length: CONCEPT_COUNT }, () => []);
for (const language of conceptLanguages) {
  const words = language.panlex ? cleanList(language, language.panlex, language.script) : NO_WORDS;
  if (language.panlex) conceptWords[language.id] = words;
  const base = { id: language.id, script: language.script, glosses: SWADESH_207, words };
  if (language.panlexTranslit) {
    const { uid, script } = language.panlexTranslit;
    const translitWords = cleanList(language, uid, script);
    conceptTranslitWords[language.id] = translitWords;
    conceptLists.set(language.id, { ...base, translitWords });
  } else {
    conceptLists.set(language.id, base);
  }
}

// ---------------------------------------------------------------------------------------
// 3. Scores
// ---------------------------------------------------------------------------------------

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'en');
const sortedLanguages = [...LANGUAGES].sort(byName);
const scored = sortedLanguages.filter((l) => keyLists.has(l.id) || hasConceptSource(l));
const n = scored.length;

function emptyMatrix(): (number | null)[][] {
  return Array.from({ length: n }, () => Array<number | null>(n).fill(null));
}

function wordMatrices(mode: ScriptMode) {
  const exactRaw = emptyMatrix();
  const exact = emptyMatrix();
  const fuzzyRaw = emptyMatrix();
  const fuzzy = emptyMatrix();
  const prepared = new Map<string, ScoringList>();
  for (const language of scored) {
    const keys = keyLists.get(language.id)?.[mode];
    if (!keys) continue;
    prepared.set(
      language.id,
      prepareScoringList(
        keys,
        hashString(language.id),
        usesChanceBaseline(language.script, mode),
      ),
    );
  }
  for (let i = 0; i < n; i++) {
    const a = prepared.get(scored[i]!.id);
    if (!a) continue;
    for (let j = i; j < n; j++) {
      const b = prepared.get(scored[j]!.id);
      if (!b) continue;
      if (mode === 'native' && !sameScriptGroup(scored[i]!.script, scored[j]!.script)) continue;
      const s = i === j ? { exactRaw: 1, exact: 1, fuzzyRaw: 1, fuzzy: 1 } : wordScores(a, b);
      if (!s) continue;
      exactRaw[i]![j] = exactRaw[j]![i] = round4(s.exactRaw);
      exact[i]![j] = exact[j]![i] = round4(s.exact);
      fuzzyRaw[i]![j] = fuzzyRaw[j]![i] = round4(s.fuzzyRaw);
      fuzzy[i]![j] = fuzzy[j]![i] = round4(s.fuzzy);
    }
  }
  return { exactRaw, exact, fuzzyRaw, fuzzy };
}

function conceptMatrices(mode: ScriptMode) {
  const raw = emptyMatrix();
  const calibrated = emptyMatrix();
  const keys = new Map<string, string[][]>();
  for (const language of scored) {
    const list = conceptLists.get(language.id);
    if (list) keys.set(language.id, conceptKeys(list, mode));
  }
  for (let i = 0; i < n; i++) {
    const a = keys.get(scored[i]!.id);
    if (!a) continue;
    for (let j = i; j < n; j++) {
      const b = keys.get(scored[j]!.id);
      if (!b) continue;
      if (mode === 'native' && !sameScriptGroup(scored[i]!.script, scored[j]!.script)) continue;
      const s = conceptScoreFromKeys(a, b);
      if (!s) continue;
      raw[i]![j] = raw[j]![i] = round4(s.raw);
      calibrated[i]![j] = calibrated[j]![i] = round4(s.calibrated);
    }
  }
  return { raw, calibrated };
}

const scores: ScoresData = {
  languages: scored.map((l) => l.id),
  words: { translit: wordMatrices('translit'), native: wordMatrices('native') },
  concepts: { translit: conceptMatrices('translit'), native: conceptMatrices('native') },
};

// ---------------------------------------------------------------------------------------
// 4. Countries
// ---------------------------------------------------------------------------------------

interface TerritoryInfo {
  readonly languagePopulation?: Record<string, CldrLanguagePopulation>;
}
const territoryInfo = (
  JSON.parse(cached(CLDR_TERRITORY_INFO.file).toString('utf8')) as {
    supplemental: { territoryInfo: Record<string, TerritoryInfo> };
  }
).supplemental.territoryInfo;
const codeMappings = (
  JSON.parse(cached(CLDR_CODE_MAPPINGS.file).toString('utf8')) as {
    supplemental: { codeMappings: Record<string, { _numeric?: string }> };
  }
).supplemental.codeMappings;
const territoryNames = (
  JSON.parse(cached(CLDR_TERRITORY_NAMES.file).toString('utf8')) as {
    main: { en: { localeDisplayNames: { territories: Record<string, string> } } };
  }
).main.en.localeDisplayNames.territories;

/** Territories whose shorter CLDR name reads better on a map. */
const NAME_VARIANTS: Readonly<Record<string, string>> = {
  HK: 'HK-alt-short',
  MO: 'MO-alt-short',
  MM: 'MM-alt-short',
  PS: 'PS-alt-short',
  CD: 'CD-alt-variant',
  CG: 'CG-alt-variant',
};

const countries: Record<string, CountryInfo> = {};
for (const code of Object.keys(territoryInfo).sort()) {
  if (code === 'ZZ') continue; // "Unknown Region"
  const name = territoryNames[NAME_VARIANTS[code] ?? code] ?? territoryNames[code];
  if (!name) throw new Error(`no English name for territory ${code}`);
  countries[code] = {
    name,
    numeric: codeMappings[code]?._numeric?.padStart(3, '0') ?? null,
    languages: countryLanguageIds(territoryInfo[code]!.languagePopulation),
  };
}

// ---------------------------------------------------------------------------------------
// 5. Write
// ---------------------------------------------------------------------------------------

const languages: LanguageInfo[] = sortedLanguages.map((l) => ({
  id: l.id,
  name: l.name,
  nativeName: l.nativeName,
  script: l.script,
  hasWords: storedWords.has(l.id),
  hasConcepts: conceptLists.has(l.id),
  wordCount: storedWords.get(l.id)?.length ?? 0,
  conceptCount:
    (conceptWords[l.id] ?? conceptTranslitWords[l.id])?.filter((synonyms) => synonyms.length > 0).length ?? 0,
}));

const concepts: ConceptsData = {
  glosses: SWADESH_207,
  words: Object.fromEntries(scored.filter((l) => conceptWords[l.id]).map((l) => [l.id, conceptWords[l.id]!])),
  translitWords: conceptTranslitWords,
};

/** One row per line: compact, but still readable in a diff. */
function matrixJson(matrix: ScoreMatrix, indent: string): string {
  return '[\n' + matrix.map((row) => `${indent}  ${JSON.stringify(row)}`).join(',\n') + `\n${indent}]`;
}

function scoresJson(data: ScoresData): string {
  const group = (matrices: Record<string, ScoreMatrix>) =>
    '{\n' +
    Object.entries(matrices)
      .map(([name, matrix]) => `      ${JSON.stringify(name)}: ${matrixJson(matrix, '      ')}`)
      .join(',\n') +
    '\n    }';
  const section = (modes: Record<ScriptMode, Record<string, ScoreMatrix>>) =>
    '{\n' + SCRIPT_MODES.map((mode) => `    ${JSON.stringify(mode)}: ${group(modes[mode])}`).join(',\n') + '\n  }';
  return (
    '{\n' +
    `  "languages": ${JSON.stringify(data.languages)},\n` +
    `  "words": ${section(data.words as unknown as Record<ScriptMode, Record<string, ScoreMatrix>>)},\n` +
    `  "concepts": ${section(data.concepts as unknown as Record<ScriptMode, Record<string, ScoreMatrix>>)}\n` +
    '}\n'
  );
}

function conceptsJson(data: ConceptsData): string {
  const perLanguage = (lists: Readonly<Record<string, ConceptWords>>) =>
    '{\n' +
    Object.entries(lists)
      .map(([id, words]) => `    ${JSON.stringify(id)}: ${JSON.stringify(words)}`)
      .join(',\n') +
    (Object.keys(lists).length > 0 ? '\n  }' : '  }');
  return (
    '{\n' +
    `  "glosses": ${JSON.stringify(data.glosses)},\n` +
    `  "words": ${perLanguage(data.words)},\n` +
    `  "translitWords": ${perLanguage(data.translitWords)}\n` +
    '}\n'
  );
}

// Only this statistic's own directory is replaced; other statistics keep their files.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(join(outDir, 'words'), { recursive: true });
writeFileSync(
  join(outDir, 'languages.json'),
  '[\n' + languages.map((l) => `  ${JSON.stringify(l)}`).join(',\n') + '\n]\n',
);
// The country table is shared by every statistic of the atlas, so it sits one level up.
writeFileSync(
  join(dataDir, 'countries.json'),
  '{\n' +
    Object.entries(countries)
      .map(([code, info]) => `  ${JSON.stringify(code)}: ${JSON.stringify(info)}`)
      .join(',\n') +
    '\n}\n',
);
writeFileSync(join(outDir, 'scores.json'), scoresJson(scores));
writeFileSync(join(outDir, 'concepts.json'), conceptsJson(concepts));
// The gallery's thumbnail of this statistic.
writeFileSync(join(outDir, 'preview.json'), languagePreviewText(languagePreview(countries, scores)));
for (const language of wordLanguages) {
  if (!storedWords.has(language.id)) continue;
  const file: WordsFile = {
    id: language.id,
    script: language.script,
    words: storedWords.get(language.id)!.join(' '),
  };
  writeFileSync(join(outDir, 'words', `${language.id}.json`), JSON.stringify(file) + '\n');
}

// ---------------------------------------------------------------------------------------
// 6. Report
// ---------------------------------------------------------------------------------------

function directorySize(dir: string): number {
  let bytes = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    bytes += stat.isDirectory() ? directorySize(path) : stat.size;
  }
  return bytes;
}

const withWords = languages.filter((l) => l.hasWords);
const withConcepts = languages.filter((l) => l.hasConcepts);
const noData = languages.filter((l) => !l.hasWords && !l.hasConcepts);
const info = new Map(languages.map((l) => [l.id, l]));
const lacking = (has: (l: LanguageInfo) => boolean) =>
  Object.entries(countries)
    .filter(([, c]) => c.languages.length > 0 && !c.languages.some((id) => has(info.get(id)!)))
    .map(([code, c]) => `${code} ${c.name} (${c.languages.join(', ')})`);

console.log(`languages: ${languages.length} (${withWords.length} with words, ${withConcepts.length} with concepts, ${noData.length} without data)`);
console.log(`international noise keys removed: ${noise.size}`);
console.log(
  'English leak share: ' +
    [...leakShare].map(([id, share]) => `${id} ${(share * 100).toFixed(2)}%`).join(', '),
);
console.log(
  'short word lists: ' +
    (wordLanguages
      .filter((l) => keyLists.has(l.id) && SCRIPT_MODES.some((m) => keyLists.get(l.id)![m].length < 5000))
      .map((l) => `${l.id} ${keyLists.get(l.id)!.translit.length}/${keyLists.get(l.id)!.native.length}`)
      .join(', ') || 'none') +
    ' (translit/native keys)',
);
console.log(`frequency lists too thin to use: ${tooThin.join(', ') || 'none'}`);
console.log(
  'incomplete concept lists: ' +
    withConcepts
      .filter((l) => l.conceptCount < CONCEPT_COUNT)
      .map((l) => `${l.id} ${l.conceptCount}`)
      .join(', '),
);
console.log(`country languages without data: ${noData.map((l) => `${l.id} ${l.name}`).join(', ')}`);
console.log(`countries: ${Object.keys(countries).length}`);
console.log(`countries without language data: ${Object.entries(countries).filter(([, c]) => c.languages.length === 0).map(([code]) => code).join(', ')}`);
console.log(`countries where no language has words (${lacking((l) => l.hasWords).length}): ${lacking((l) => l.hasWords).join('; ')}`);
console.log(`countries where no language has concepts (${lacking((l) => l.hasConcepts).length}): ${lacking((l) => l.hasConcepts).join('; ')}`);
console.log(`public/data/language-similarity: ${(directorySize(outDir) / 1e6).toFixed(2)} MB`);
