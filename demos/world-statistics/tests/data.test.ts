/**
 * Integrity of the committed language data under `public/data/language-similarity/` (and `public/data/countries.json`): the shapes the README promises,
 * consistency between the files, and a few results any reasonable method must give.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CONCEPT_COUNT,
  type ConceptsData,
  type CountriesData,
  LANGUAGES,
  type LanguageInfo,
  MAX_SYNONYMS,
  METRICS,
  SCRIPT_MODES,
  SWADESH_207,
  type ScoreMatrix,
  type ScoresData,
  type ScriptMode,
  WORD_LIST_SIZE,
  type WordsFile,
  bestMatchForCountry,
  conceptList,
  conceptScore,
  exactWordScore,
  keyListFor,
  pairScore,
  sameScriptGroup,
  scoreMatrix,
  wordListFromFile,
} from '../src/core/index.ts';

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'language-similarity');
const read = <T>(file: string): T => JSON.parse(readFileSync(join(dataDir, file), 'utf8')) as T;

const languages = read<LanguageInfo[]>('languages.json');
const countries = read<CountriesData>('../countries.json');
const scores = read<ScoresData>('scores.json');
const concepts = read<ConceptsData>('concepts.json');
const language = new Map(languages.map((l) => [l.id, l]));

const allMatrices: [string, ScoreMatrix][] = SCRIPT_MODES.flatMap((mode) => [
  ...Object.entries(scores.words[mode]).map(([name, m]) => [`words.${mode}.${name}`, m] as [string, ScoreMatrix]),
  ...Object.entries(scores.concepts[mode]).map(([name, m]) => [`concepts.${mode}.${name}`, m] as [string, ScoreMatrix]),
]);

test('languages.json lists every language of the table once, sorted by name', () => {
  assert.deepEqual(languages.map((l) => l.id).sort(), LANGUAGES.map((l) => l.id).sort());
  const names = languages.map((l) => l.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'en')));
  for (const l of languages) {
    assert.ok(l.name && l.nativeName && l.script, l.id);
    assert.equal(l.hasWords, l.wordCount > 0, l.id);
    assert.equal(l.hasConcepts, l.conceptCount > 0, l.id);
    assert.equal(l.hasWords, existsSync(join(dataDir, 'words', `${l.id}.json`)), l.id);
    assert.equal(l.hasConcepts, l.id in concepts.words || l.id in concepts.translitWords, l.id);
  }
  assert.ok(languages.filter((l) => l.hasWords).length >= 55);
  assert.ok(languages.filter((l) => l.hasConcepts).length >= 90);
});

test('scores.json covers exactly the languages with data, in languages.json order', () => {
  const withData = languages.filter((l) => l.hasWords || l.hasConcepts).map((l) => l.id);
  assert.deepEqual(scores.languages, withData);
  assert.deepEqual(Object.keys(scores.words).sort(), ['native', 'translit']);
  assert.deepEqual(Object.keys(scores.concepts).sort(), ['native', 'translit']);
  for (const mode of SCRIPT_MODES) {
    assert.deepEqual(Object.keys(scores.words[mode]).sort(), ['exact', 'exactRaw', 'fuzzy', 'fuzzyRaw']);
    assert.deepEqual(Object.keys(scores.concepts[mode]).sort(), ['calibrated', 'raw']);
  }
});

test('every matrix is square, symmetric, within [0, 1] and rounded to four decimals', () => {
  const n = scores.languages.length;
  for (const [name, matrix] of allMatrices) {
    assert.equal(matrix.length, n, name);
    for (let i = 0; i < n; i++) {
      assert.equal(matrix[i]!.length, n, name);
      for (let j = 0; j < n; j++) {
        const value = matrix[i]![j]!;
        assert.equal(value, matrix[j]![i], `${name} is not symmetric at ${i},${j}`);
        if (value === null) continue;
        assert.ok(value >= 0 && value <= 1, `${name}[${i}][${j}] = ${value}`);
        assert.equal(value, Math.round(value * 1e4) / 1e4, `${name}[${i}][${j}] = ${value}`);
      }
    }
  }
});

test('the diagonal is 1 where a language has data for the metric, null otherwise', () => {
  scores.languages.forEach((id, i) => {
    const info = language.get(id)!;
    for (const mode of SCRIPT_MODES) {
      for (const matrix of Object.values(scores.words[mode])) {
        assert.equal(matrix[i]![i], info.hasWords ? 1 : null, `words ${mode} ${id}`);
      }
      // Lao only has a transcription: no native-mode concept data.
      const hasConceptsInMode = mode === 'translit' ? info.hasConcepts : id in concepts.words;
      for (const matrix of Object.values(scores.concepts[mode])) {
        assert.equal(matrix[i]![i], hasConceptsInMode ? 1 : null, `concepts ${mode} ${id}`);
      }
    }
  });
});

test('null semantics: missing data, or scripts that cannot be compared', () => {
  scores.languages.forEach((a, i) => {
    scores.languages.forEach((b, j) => {
      const la = language.get(a)!;
      const lb = language.get(b)!;
      const comparable = sameScriptGroup(la.script, lb.script);
      const pair = `${a}/${b}`;
      // Words: a score exists exactly when both have words (and, natively, comparable scripts).
      assert.equal(scores.words.translit.exact[i]![j] !== null, la.hasWords && lb.hasWords, pair);
      assert.equal(scores.words.native.exact[i]![j] !== null, la.hasWords && lb.hasWords && comparable, pair);
      // Concepts: additionally needs enough shared concepts, so only one direction holds.
      if (scores.concepts.translit.calibrated[i]![j] !== null) assert.ok(la.hasConcepts && lb.hasConcepts, pair);
      if (scores.concepts.native.calibrated[i]![j] !== null) assert.ok(comparable, pair);
      for (const mode of SCRIPT_MODES) {
        assert.equal(scores.words[mode].exact[i]![j] === null, scores.words[mode].fuzzy[i]![j] === null, pair);
        assert.equal(scores.words[mode].exact[i]![j] === null, scores.words[mode].exactRaw[i]![j] === null, pair);
        assert.equal(scores.concepts[mode].raw[i]![j] === null, scores.concepts[mode].calibrated[i]![j] === null, pair);
      }
    });
  });
  // Different scripts: scored when romanised, not natively.
  assert.notEqual(pairScore(scores, 'words-exact', 'translit', 'ru', 'en'), null);
  assert.equal(pairScore(scores, 'words-exact', 'native', 'ru', 'en'), null);
  assert.equal(pairScore(scores, 'concepts', 'native', 'ru', 'en'), null);
  // Simplified, Traditional and Japanese are comparable natively.
  assert.notEqual(pairScore(scores, 'words-exact', 'native', 'zh-Hans', 'ja'), null);
  // A language without data never has a score.
  assert.equal(pairScore(scores, 'concepts', 'translit', 'en', 'am'), null);
});

test('calibrated scores never exceed raw ones; fuzzy raw is never below exact raw', () => {
  const n = scores.languages.length;
  for (const mode of SCRIPT_MODES) {
    const w = scores.words[mode];
    const c = scores.concepts[mode];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (w.exact[i]![j] !== null) {
          assert.ok(w.exact[i]![j]! <= w.exactRaw[i]![j]!);
          assert.ok(w.fuzzy[i]![j]! <= w.fuzzyRaw[i]![j]!);
          assert.ok(w.fuzzyRaw[i]![j]! >= w.exactRaw[i]![j]!);
        }
        if (c.raw[i]![j] !== null) assert.ok(c.calibrated[i]![j]! <= c.raw[i]![j]!);
      }
    }
  }
});

test('Latin-script languages have the same scores in both script modes', () => {
  const latin = scores.languages.filter((id) => language.get(id)!.script === 'Latn');
  assert.ok(latin.length > 40);
  for (const metric of METRICS) {
    for (const a of latin) {
      for (const b of latin) {
        assert.equal(pairScore(scores, metric, 'native', a, b), pairScore(scores, metric, 'translit', a, b), `${metric} ${a}/${b}`);
      }
    }
  }
});

test('countries.json: codes, names, numeric ids and resolvable languages', () => {
  const codes = Object.keys(countries);
  assert.ok(codes.length > 240);
  const numerics = new Set<string>();
  for (const [code, country] of Object.entries(countries)) {
    assert.match(code, /^[A-Z]{2}$/);
    assert.ok(country.name, code);
    if (country.numeric !== null) {
      assert.match(country.numeric, /^\d{3}$/, code);
      assert.ok(!numerics.has(country.numeric), `duplicate numeric ${country.numeric}`);
      numerics.add(country.numeric);
    }
    assert.equal(new Set(country.languages).size, country.languages.length, code);
    for (const id of country.languages) assert.ok(language.has(id), `${code}: unknown language ${id}`);
  }
  assert.deepEqual(countries.NO, { name: 'Norway', numeric: '578', languages: ['nb', 'nn'] });
  assert.deepEqual(countries.CH!.languages, ['de', 'gsw', 'fr', 'it']);
  assert.deepEqual(countries.US!.languages, ['en']);
  assert.deepEqual(countries.CN!.languages, ['zh-Hans']);
  assert.deepEqual(countries.TW!.languages, ['zh-Hant', 'nan', 'hak']);
  assert.deepEqual(countries.IN!.languages, ['hi', 'en']);
  assert.deepEqual(countries.BR!.languages, ['pt']);
  assert.equal(countries.AF!.numeric, '004');
  assert.deepEqual(countries.AQ!.languages, []);
});

test('countries join with the world-atlas map', () => {
  const atlas = JSON.parse(
    readFileSync(join(dataDir, '..', '..', '..', 'node_modules', 'world-atlas', 'countries-110m.json'), 'utf8'),
  ) as { objects: { countries: { geometries: { id?: string; properties: { name: string } }[] } } };
  const numerics = new Set(Object.values(countries).map((c) => c.numeric));
  const unmatched = atlas.objects.countries.geometries.filter((g) => g.id === undefined || !numerics.has(g.id));
  // The three features that world-atlas ships without an ISO id.
  assert.deepEqual(unmatched.map((g) => g.properties.name).sort(), ['Kosovo', 'N. Cyprus', 'Somaliland']);
});

test('concepts.json: glosses and at most three clean words per concept', () => {
  assert.deepEqual(concepts.glosses, SWADESH_207);
  assert.equal(concepts.glosses.length, CONCEPT_COUNT);
  for (const lists of [concepts.words, concepts.translitWords]) {
    for (const [id, words] of Object.entries(lists)) {
      assert.ok(language.get(id)?.hasConcepts, id);
      assert.equal(words.length, CONCEPT_COUNT, id);
      for (const synonyms of words) {
        assert.ok(synonyms.length <= MAX_SYNONYMS, id);
        for (const word of synonyms) {
          assert.ok(word.length > 0 && word === word.trim(), `${id}: "${word}"`);
          assert.doesNotMatch(word, /[\d()[\]<>%~?!.,;:/\\=+*_|{}]/u, `${id}: "${word}"`);
        }
      }
    }
  }
  assert.deepEqual(Object.keys(concepts.translitWords).sort(), ['ja', 'lo']);
  // The English list is led by the gloss headwords.
  assert.deepEqual(concepts.words.en!.slice(0, 5), [['i'], ['you', 'thou'], ['he', 'she'], ['we'], ['you', 'ye']]);
  assert.deepEqual(concepts.words.nb![46], ['hund']);
  assert.deepEqual(concepts.words.de![46], ['Hund']);
  assert.deepEqual(concepts.words.ru![149], ['вода']);
  assert.deepEqual(concepts.words['zh-Hans']![149], ['水']);
  assert.deepEqual(concepts.translitWords.ja![149], ['みず']);
  assert.deepEqual(concepts.words.sr![149], ['voda']); // transliterated from Cyrillic
  assert.equal(concepts.words.lo, undefined);
});

test('concept counts and scores can be recomputed from concepts.json', () => {
  for (const l of languages.filter((x) => x.hasConcepts)) {
    const words = concepts.words[l.id] ?? concepts.translitWords[l.id]!;
    assert.equal(l.conceptCount, words.filter((s) => s.length > 0).length, l.id);
  }
  const pairs: [string, string, ScriptMode][] = [
    ['nb', 'da', 'translit'],
    ['ru', 'uk', 'native'],
    ['ja', 'zh-Hans', 'translit'],
    ['ja', 'zh-Hans', 'native'],
    ['lo', 'th', 'translit'],
    ['en', 'fa', 'translit'],
  ];
  for (const [a, b, mode] of pairs) {
    const score = conceptScore(conceptList(concepts, language.get(a)!)!, conceptList(concepts, language.get(b)!)!, mode)!;
    assert.equal(Math.round(score.calibrated * 1e4) / 1e4, pairScore(scores, 'concepts', mode, a, b), `${a}/${b} ${mode}`);
  }
  assert.equal(conceptList(concepts, language.get('ur')!), null);
});

test('word files: the stored words reproduce the key lists exactly', () => {
  const files = readdirSync(join(dataDir, 'words')).sort();
  assert.deepEqual(files, languages.filter((l) => l.hasWords).map((l) => `${l.id}.json`).sort());
  const lists = new Map(
    files.map((file) => {
      const raw = read<WordsFile>(join('words', file));
      const info = language.get(raw.id)!;
      assert.equal(`${raw.id}.json`, file);
      assert.equal(raw.script, info.script);
      const list = wordListFromFile(raw);
      assert.equal(list.words.length, info.wordCount, raw.id);
      assert.equal(new Set(list.words).size, list.words.length, `${raw.id}: duplicate words`);
      return [raw.id, list] as const;
    }),
  );
  for (const [id, list] of lists) {
    for (const mode of SCRIPT_MODES) {
      const { keys, words } = keyListFor(list, mode);
      assert.ok(keys.length >= 500 && keys.length <= WORD_LIST_SIZE, `${id} ${mode}: ${keys.length} keys`);
      assert.equal(new Set(keys).size, keys.length);
      // Nothing stored is wasted: every word is used by at least one mode.
      assert.ok(words.length <= list.words.length);
    }
    const used = new Set([...keyListFor(list, 'translit').words, ...keyListFor(list, 'native').words]);
    assert.equal(used.size, list.words.length, `${id}: stored words that no mode uses`);
  }
  // The raw exact score is fully determined by the stored words.
  for (const [a, b, mode] of [['nb', 'da', 'translit'], ['ru', 'uk', 'native'], ['kk', 'tr', 'translit'], ['zh-Hans', 'ja', 'native']] as const) {
    const expected = exactWordScore(keyListFor(lists.get(a)!, mode).keys, keyListFor(lists.get(b)!, mode).keys)!;
    const i = scores.languages.indexOf(a);
    const j = scores.languages.indexOf(b);
    assert.equal(scores.words[mode].exactRaw[i]![j], Math.round(expected * 1e4) / 1e4, `${a}/${b}`);
  }
});

const C = (a: string, b: string, mode: ScriptMode = 'translit') => pairScore(scores, 'concepts', mode, a, b)!;
const W = (a: string, b: string) => pairScore(scores, 'words-exact', 'translit', a, b)!;
const F = (a: string, b: string) => pairScore(scores, 'words-fuzzy', 'translit', a, b)!;

test('sanity, same-meaning words: known relatives are closest', () => {
  // Scandinavian.
  assert.ok(C('nb', 'da') > C('nb', 'fi') + 0.5);
  assert.ok(C('nb', 'sv') > C('nb', 'fi') + 0.5);
  assert.ok(C('nb', 'nn') > 0.8);
  // Romance vs Germanic.
  assert.ok(C('es', 'pt') > C('es', 'de') + 0.4);
  assert.ok(C('es', 'it') > C('es', 'de') + 0.3);
  // Slavic.
  assert.ok(C('ru', 'uk') > C('ru', 'en') + 0.5);
  assert.ok(C('ru', 'uk', 'native') > 0.5);
  // Others.
  assert.ok(C('fi', 'et') > 0.4);
  assert.ok(C('tr', 'az') > 0.7);
  assert.ok(C('ar', 'mt') > 0.2 && C('ar', 'he') > 0.15);
  assert.ok(C('hi', 'bn') > 0.3);
  assert.ok(C('id', 'ms') > 0.7);
  assert.ok(C('zh-Hans', 'zh-Hant') > 0.95);
  assert.ok(C('zh-Hans', 'zh-Hant', 'native') < C('zh-Hans', 'zh-Hant'));
});

test('sanity, same-meaning words: unrelated languages are near zero', () => {
  assert.ok(C('en', 'zh-Hans') < 0.05);
  assert.ok(C('en', 'ja') < 0.05);
  assert.ok(C('fi', 'vi') < 0.05);
  assert.ok(C('ko', 'es') < 0.05);
  assert.ok(C('tr', 'is') < 0.05);
  // Japanese is read from kana, so it does not look Chinese when romanised…
  assert.ok(C('ja', 'zh-Hans') < 0.06);
  // …but it shares the characters.
  assert.ok(C('ja', 'zh-Hans', 'native') > 0.3);
});

test('sanity, shared words: relatives on top, unrelated languages near zero', () => {
  for (const score of [W, F]) {
    assert.ok(score('nb', 'da') > score('nb', 'sv'));
    assert.ok(score('nb', 'sv') > score('nb', 'de'));
    assert.ok(score('nb', 'de') > score('nb', 'fi'));
    assert.ok(score('es', 'pt') > score('es', 'it'));
    assert.ok(score('es', 'it') > score('es', 'de'));
    assert.ok(score('ru', 'uk') > score('ru', 'bg'));
    assert.ok(score('ru', 'bg') > score('ru', 'en'));
    assert.ok(score('cs', 'sk') > score('cs', 'pl'));
    assert.ok(score('cs', 'pl') > score('cs', 'de'));
    assert.ok(score('id', 'ms') > 0.5);
    assert.ok(score('hr', 'sr') > 0.7);
    for (const [a, b] of [['fi', 'vi'], ['tr', 'is'], ['ko', 'es'], ['en', 'ja'], ['hu', 'th'], ['en', 'vi']] as const) {
      assert.ok(score(a, b) < 0.06, `${a}/${b}: ${score(a, b)}`);
    }
  }
  // Near matches add most where spelling conventions differ.
  assert.ok(F('nb', 'sv') > W('nb', 'sv') + 0.1);
  assert.ok(F('es', 'it') > W('es', 'it') + 0.1);
});

test('best match on the real data', () => {
  // Switzerland seen from Italian: Italian itself.
  assert.deepEqual(bestMatchForCountry(scores, countries.CH!.languages, 'it', 'concepts', 'translit'), {
    languageId: 'it',
    score: 1,
  });
  // Finland seen from Norwegian: Swedish, not Finnish.
  for (const metric of METRICS) {
    assert.equal(bestMatchForCountry(scores, countries.FI!.languages, 'nb', metric, 'translit')?.languageId, 'sv', metric);
  }
  // Belarus seen from Ukrainian in native script.
  assert.ok(bestMatchForCountry(scores, countries.BY!.languages, 'uk', 'concepts', 'native')!.score > 0.5);
  // Nepal has no data at all; Japan has none in Latin script.
  assert.equal(bestMatchForCountry(scores, countries.NP!.languages, 'en', 'concepts', 'translit'), null);
  assert.equal(bestMatchForCountry(scores, countries.JP!.languages, 'en', 'concepts', 'native'), null);
  assert.equal(scoreMatrix(scores, 'concepts', 'translit'), scores.concepts.translit.calibrated);
});
