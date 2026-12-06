import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LANGUAGES,
  type ScoresData,
  bestMatch,
  bestMatchForCountry,
  countryLanguageCodes,
  countryLanguageIds,
  languageForCldrCode,
  pairScore,
  scoreMatrix,
} from '../src/core/index.ts';

const pop = (percent: number, status?: string) =>
  status ? { _populationPercent: String(percent), _officialStatus: status } : { _populationPercent: String(percent) };

test('official and de-facto official languages count, regional ones do not', () => {
  // Switzerland, abridged from CLDR.
  const switzerland = {
    de: pop(76, 'official'),
    en: pop(45),
    fr: pop(39, 'official'),
    gsw: pop(66, 'de_facto_official'),
    it: pop(15, 'official'),
    rm: pop(0.5, 'official_regional'),
  };
  assert.deepEqual(countryLanguageCodes(switzerland), ['de', 'gsw', 'fr', 'it']);
  // South Africa: only English is official nationwide in CLDR.
  const southAfrica = { af: pop(13, 'official_regional'), en: pop(31, 'official'), zu: pop(24, 'official_regional') };
  assert.deepEqual(countryLanguageCodes(southAfrica), ['en']);
});

test('languages are ordered by population share; ties keep the CLDR order', () => {
  const senegal = { ff: pop(21, 'official_regional'), fr: pop(26, 'official'), wo: pop(70, 'de_facto_official') };
  assert.deepEqual(countryLanguageCodes(senegal), ['wo', 'fr']);
  const norway = { nb: pop(100, 'official'), nn: pop(25, 'official'), no: pop(100, 'official'), se: pop(0.29, 'official_regional') };
  assert.deepEqual(countryLanguageCodes(norway), ['nb', 'no', 'nn']);
});

test('without an official language the most widely spoken one is used', () => {
  assert.deepEqual(countryLanguageCodes({ en: pop(99) }), ['en']);
  assert.deepEqual(countryLanguageCodes({ es: pop(43), ca: pop(51), fr: pop(6.8) }), ['ca']);
  assert.deepEqual(countryLanguageCodes({ und: pop(100) }), []);
  assert.deepEqual(countryLanguageCodes(undefined), []);
});

test('CLDR codes resolve to language ids without duplicates', () => {
  const norway = { nb: pop(100, 'official'), nn: pop(25, 'official'), no: pop(100, 'official') };
  assert.deepEqual(countryLanguageIds(norway), ['nb', 'nn']);
  const taiwan = { hak_Hant: pop(11, 'official'), nan_Hant: pop(57, 'official'), zh_Hant: pop(95, 'official') };
  assert.deepEqual(countryLanguageIds(taiwan), ['zh-Hant', 'nan', 'hak']);
  const serbia = { sr: pop(99, 'official'), sr_Latn: pop(99, 'official') };
  assert.deepEqual(countryLanguageIds(serbia), ['sr']);
  assert.deepEqual(countryLanguageIds({ zh: pop(90, 'official') }), ['zh-Hans']);
  assert.deepEqual(countryLanguageIds({ fil: pop(60, 'official'), en: pop(64, 'official') }), ['en', 'fil']);
  assert.throws(() => countryLanguageIds({ xx: pop(100, 'official') }), /not in the language table/);
});

test('the language table is consistent', () => {
  const ids = LANGUAGES.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
  const cldr = LANGUAGES.flatMap((l) => l.cldr);
  assert.equal(new Set(cldr).size, cldr.length, 'a CLDR code maps to one language only');
  for (const language of LANGUAGES) {
    assert.ok(language.name && language.nativeName, language.id);
    assert.equal(languageForCldrCode(language.id.replace('-', '_'))?.id, language.id);
  }
  assert.equal(languageForCldrCode('no')?.id, 'nb');
  assert.equal(languageForCldrCode('uz_Arab')?.id, 'uz'); // unknown script variant → base language
  assert.equal(languageForCldrCode('xx'), undefined);
});

test('best match takes the highest score and skips languages without one', () => {
  const scores = new Map<string, number | null>([['fr', 0.2], ['de', 0.6], ['it', 0.6], ['gsw', null]]);
  const score = (id: string) => scores.get(id) ?? null;
  assert.deepEqual(bestMatch(['de', 'gsw', 'fr', 'it'], score), { languageId: 'de', score: 0.6 });
  assert.deepEqual(bestMatch(['it', 'de'], score), { languageId: 'it', score: 0.6 }); // tie → listed first
  assert.deepEqual(bestMatch(['gsw', 'fr'], score), { languageId: 'fr', score: 0.2 });
  assert.equal(bestMatch(['gsw'], score), null);
  assert.equal(bestMatch([], score), null);
});

const matrix = (values: (number | null)[][]) => values;
const empty = matrix([[null, null, null], [null, null, null], [null, null, null]]);
const fixture: ScoresData = {
  languages: ['de', 'fr', 'ru'],
  words: {
    translit: {
      exactRaw: empty,
      exact: matrix([[1, 0.1, 0.02], [0.1, 1, 0.03], [0.02, 0.03, 1]]),
      fuzzyRaw: empty,
      fuzzy: matrix([[1, 0.3, 0.05], [0.3, 1, 0.04], [0.05, 0.04, 1]]),
    },
    native: {
      exactRaw: empty,
      exact: matrix([[1, 0.1, null], [0.1, 1, null], [null, null, 1]]),
      fuzzyRaw: empty,
      fuzzy: matrix([[1, 0.3, null], [0.3, 1, null], [null, null, 1]]),
    },
  },
  concepts: {
    translit: { raw: empty, calibrated: matrix([[1, 0.2, 0.15], [0.2, 1, 0.1], [0.15, 0.1, 1]]) },
    native: { raw: empty, calibrated: matrix([[1, 0.2, null], [0.2, 1, null], [null, null, 1]]) },
  },
};

test('pair scores are looked up by language id', () => {
  assert.equal(pairScore(fixture, 'words-exact', 'translit', 'de', 'fr'), 0.1);
  assert.equal(pairScore(fixture, 'words-fuzzy', 'translit', 'fr', 'de'), 0.3);
  assert.equal(pairScore(fixture, 'concepts', 'translit', 'ru', 'de'), 0.15);
  assert.equal(pairScore(fixture, 'concepts', 'native', 'ru', 'de'), null);
  assert.equal(pairScore(fixture, 'concepts', 'translit', 'de', 'xx'), null);
  assert.equal(scoreMatrix(fixture, 'words-exact', 'native'), fixture.words.native.exact);
});

test('best match for a country', () => {
  // Switzerland seen from Russian: German wins in the concepts metric, Swiss German has no data.
  const swiss = ['de', 'gsw', 'fr'];
  assert.deepEqual(bestMatchForCountry(fixture, swiss, 'ru', 'concepts', 'translit'), { languageId: 'de', score: 0.15 });
  assert.deepEqual(bestMatchForCountry(fixture, swiss, 'ru', 'words-exact', 'translit'), { languageId: 'fr', score: 0.03 });
  // Native mode: no Swiss language is written in Cyrillic.
  assert.equal(bestMatchForCountry(fixture, swiss, 'ru', 'concepts', 'native'), null);
  // The selected language itself scores 1.
  assert.deepEqual(bestMatchForCountry(fixture, swiss, 'fr', 'words-fuzzy', 'native'), { languageId: 'fr', score: 1 });
  assert.equal(bestMatchForCountry(fixture, ['gsw'], 'de', 'concepts', 'translit'), null);
  assert.equal(bestMatchForCountry(fixture, [], 'de', 'concepts', 'translit'), null);
});
