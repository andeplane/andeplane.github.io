import assert from 'node:assert/strict';
import { test } from 'node:test';
import { METRICS, SCRIPT_MODES, pairScore, sameScriptGroup } from '../src/core/index.ts';
import { lowConfidence, pairNotes, selectionNotes } from '../src/ui/caveats.ts';
import { metricAvailable } from '../src/ui/defaults.ts';
import {
  LEAD_COUNTRIES,
  countriesByLanguage,
  countryLanguageRows,
  countryShade,
  detailLanguage,
  noScoreReason,
  noScoreText,
  rankLanguages,
  shadeCountries,
  summarizeNames,
} from '../src/ui/ranking.ts';
import { countries, lang, languageMap, languages, scores } from './ui-fixtures.ts';

const byLanguage = countriesByLanguage(countries);

test('a country that speaks the selected language is "your language"', () => {
  assert.deepEqual(countryShade(countries.NO!, 'nb', scores, 'words-fuzzy', 'translit').shade, { kind: 'self' });
  // Also where it is not the first language, and whatever the metric.
  assert.deepEqual(countryShade(countries.IN!, 'en', scores, 'concepts', 'native').shade, { kind: 'self' });
  // Also when the selected language has no data for the metric (Swahili has no word list).
  const tanzania = countryShade(countries.TZ!, 'sw', scores, 'words-exact', 'translit');
  assert.deepEqual(tanzania.shade, { kind: 'self' });
  // … and when it has no data at all.
  assert.deepEqual(countryShade(countries.ET!, 'am', scores, 'concepts', 'translit').shade, { kind: 'self' });
});

test('other countries take the class of their best language, or "no data"', () => {
  const sweden = countryShade(countries.SE!, 'nb', scores, 'words-fuzzy', 'translit');
  assert.equal(sweden.best?.languageId, 'sv');
  assert.deepEqual(sweden.shade, { kind: 'class', index: 4 });
  // Finland: Finnish and Swedish; Swedish is the closer one to Norwegian.
  assert.equal(countryShade(countries.FI!, 'nb', scores, 'words-fuzzy', 'translit').best?.languageId, 'sv');
  // Ethiopia has only Amharic, which has no data.
  assert.deepEqual(countryShade(countries.ET!, 'nb', scores, 'concepts', 'translit'), { shade: { kind: 'none' }, best: null });
  // Own-script mode: Russia has no score against a Latin-script language.
  assert.deepEqual(countryShade(countries.RU!, 'nb', scores, 'words-fuzzy', 'native').shade, { kind: 'none' });
  assert.deepEqual(countryShade(countries.BG!, 'ru', scores, 'words-fuzzy', 'native').shade.kind, 'class');
  // Antarctica has no languages.
  assert.deepEqual(countryShade(countries.AQ!, 'en', scores, 'words-fuzzy', 'translit').shade, { kind: 'none' });

  const shades = shadeCountries(countries, 'nb', scores, 'words-fuzzy', 'translit');
  assert.equal(shades.size, Object.keys(countries).length);
  assert.deepEqual(shades.get('DK')?.shade, { kind: 'class', index: 4 });
});

test('countries are grouped by language: lead countries, then primary-language countries', () => {
  assert.deepEqual(byLanguage.get('nb'), ['NO', 'SJ', 'BV']);
  assert.deepEqual(byLanguage.get('en')!.slice(0, 3), ['GB', 'US', 'IN']);
  assert.deepEqual(byLanguage.get('sv'), ['SE', 'FI', 'AX']);
  // Without a lead list: countries that list the language first, then the others, by name.
  assert.deepEqual(byLanguage.get('hr'), ['HR', 'BA']);
  // Every lead country really lists the language.
  for (const [id, codes] of Object.entries(LEAD_COUNTRIES)) {
    for (const code of codes) assert.ok(countries[code]?.languages.includes(id), `${id} in ${code}`);
  }
  assert.deepEqual(byLanguage.get('nn'), ['NO']);
  const english = byLanguage.get('en')!;
  assert.ok(english.length > 50);
  // Kenya lists Swahili first, so it comes after every country that lists English first.
  assert.ok(english.indexOf('KE') > english.indexOf('ZA'));
  assert.equal(byLanguage.get('eo'), undefined);

  assert.equal(summarizeNames([], 3, 'nowhere'), 'nowhere');
  assert.equal(summarizeNames(['Norway'], 3, '-'), 'Norway');
  assert.equal(summarizeNames(['A', 'B', 'C'], 3, '-'), 'A, B, C');
  assert.equal(summarizeNames(['A', 'B', 'C', 'D', 'E'], 3, '-'), 'A, B, C and 2 more');
});

test('the ranking lists every scored language, most similar first', () => {
  const rows = rankLanguages(languages, scores, 'nb', 'words-fuzzy', 'translit', byLanguage);
  assert.deepEqual(rows.slice(0, 3).map((row) => row.language.id), ['da', 'sv', 'nl']);
  assert.equal(rows.length, languages.filter((l) => l.hasWords).length - 1);
  assert.ok(!rows.some((row) => row.language.id === 'nb'));
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i]!.score <= rows[i - 1]!.score);
  assert.deepEqual(rows[0]!.shade, { kind: 'class', index: 4 });
  assert.deepEqual(rows[0]!.countryCodes.slice(0, 1), ['DK']);
  assert.deepEqual(rows[1]!.countryCodes, ['SE', 'FI', 'AX']);

  // Concept data covers more languages; Nynorsk is the closest to Bokmål.
  const concepts = rankLanguages(languages, scores, 'nb', 'concepts', 'translit', byLanguage);
  assert.equal(concepts[0]!.language.id, 'nn');
  assert.ok(concepts.length > rows.length);

  // Own-script mode keeps only languages in the same script group.
  const cyrillic = rankLanguages(languages, scores, 'ru', 'words-exact', 'native', byLanguage);
  assert.deepEqual(cyrillic.map((row) => row.language.id), ['uk', 'bg', 'mk', 'kk']);

  // No data for the metric: an empty ranking.
  assert.deepEqual(rankLanguages(languages, scores, 'sw', 'words-exact', 'translit', byLanguage), []);
  assert.deepEqual(rankLanguages(languages, scores, 'am', 'concepts', 'translit', byLanguage), []);
});

test('every missing score has an explanation that matches the data', () => {
  for (const metric of METRICS) {
    for (const mode of SCRIPT_MODES) {
      for (const a of ['nb', 'ru', 'sw', 'ur', 'am', 'lo', 'fa', 'zh-Hans']) {
        for (const other of languages) {
          if (other.id === a) continue;
          const score = pairScore(scores, metric, mode, a, other.id);
          if (score !== null) continue;
          const reason = noScoreReason(lang(a), other, metric, mode);
          if (reason === 'no-data') assert.ok(!metricAvailable(metric, other));
          if (reason === 'no-data-selected') assert.ok(!metricAvailable(metric, lang(a)));
          if (reason === 'different-script') {
            assert.equal(mode, 'native');
            assert.ok(!sameScriptGroup(lang(a).script, other.script));
          }
          // Word scores are only ever missing for a stated reason.
          if (reason === 'too-few-concepts') assert.equal(metric, 'concepts', `${a}-${other.id} ${mode}`);
        }
      }
    }
  }
  assert.equal(noScoreReason(lang('nb'), lang('am'), 'concepts', 'translit'), 'no-data');
  assert.equal(noScoreReason(lang('sw'), lang('nb'), 'words-exact', 'translit'), 'no-data-selected');
  assert.equal(noScoreReason(lang('nb'), lang('ru'), 'words-exact', 'native'), 'different-script');
  assert.equal(noScoreText('no-data', 'concepts', 'Swahili'), 'no data');
  assert.equal(noScoreText('no-data-selected', 'words-exact', 'Swahili'), 'no data for Swahili');
  assert.equal(noScoreText('different-script', 'words-exact', 'Swahili'), 'different script');
});

test('a country detail lists its languages with scores and marks the best one', () => {
  const rows = countryLanguageRows(countries.CH!, 'nb', languageMap, scores, 'words-fuzzy', 'translit');
  assert.deepEqual(rows.map((row) => row.language.id), ['de', 'gsw', 'fr', 'it']);
  assert.deepEqual(rows.map((row) => row.isBest), [true, false, false, false]);
  assert.equal(rows[1]!.score, null);
  assert.equal(rows[1]!.reason, 'no-data');
  assert.deepEqual(rows[1]!.shade, { kind: 'none' });
  assert.equal(rows[0]!.reason, null);
  assert.equal(detailLanguage(rows, null)?.language.id, 'de');
  assert.equal(detailLanguage(rows, 'fr')?.language.id, 'fr');
  assert.equal(detailLanguage(rows, 'sv')?.language.id, 'de');

  // The selected language itself is marked and is not the example language when
  // the country has another scored language.
  const india = countryLanguageRows(countries.IN!, 'en', languageMap, scores, 'words-fuzzy', 'translit');
  assert.deepEqual(india.map((row) => [row.language.id, row.isSelected, row.isBest]), [
    ['hi', false, false],
    ['en', true, true],
  ]);
  assert.deepEqual(india[1]!.shade, { kind: 'self' });
  assert.equal(detailLanguage(india, null)?.language.id, 'hi');
  // A country that speaks only the selected language: that language.
  const us = countryLanguageRows(countries.US!, 'en', languageMap, scores, 'words-fuzzy', 'translit');
  assert.equal(detailLanguage(us, null)?.language.id, 'en');
  // No data at all: the first language, and nothing for an empty country.
  const ethiopia = countryLanguageRows(countries.ET!, 'en', languageMap, scores, 'concepts', 'translit');
  assert.equal(detailLanguage(ethiopia, null)?.language.id, 'am');
  assert.equal(detailLanguage(countryLanguageRows(countries.AQ!, 'en', languageMap, scores, 'concepts', 'translit'), null), null);
});

test('caveats appear for the pairs and languages they are about', () => {
  // Japanese–Chinese on the word metrics, romanised: the kanji-reading artefact.
  assert.match(pairNotes('ja', 'zh-Hans', 'words-fuzzy', 'translit')[0]!, /kanji their Chinese readings/);
  assert.match(pairNotes('zh-Hant', 'ja', 'words-exact', 'translit')[0]!, /kanji/);
  assert.match(pairNotes('ja', 'zh-Hans', 'words-exact', 'native')[0]!, /written characters/);
  assert.deepEqual(pairNotes('ja', 'zh-Hans', 'concepts', 'translit'), []);
  assert.match(selectionNotes(lang('ja'), 'words-fuzzy', 'translit').join(' '), /kanji/);
  assert.match(selectionNotes(lang('zh-Hans'), 'words-fuzzy', 'translit').join(' '), /kanji/);

  // Hindi–Urdu on the word metrics.
  assert.match(pairNotes('hi', 'ur', 'words-exact', 'translit')[0]!, /romanize differently/);
  assert.match(selectionNotes(lang('ur'), 'words-fuzzy', 'translit').join(' '), /romanize differently/);
  assert.match(selectionNotes(lang('hi'), 'words-fuzzy', 'translit').join(' '), /romanize differently/);
  assert.deepEqual(pairNotes('hi', 'ur', 'concepts', 'translit'), []);

  assert.match(pairNotes('yue', 'zh-Hans', 'concepts', 'translit')[0]!, /Mandarin sounds/);
  assert.match(pairNotes('en', 'fil', 'words-exact', 'translit')[0]!, /English/);
  assert.deepEqual(pairNotes('nb', 'sv', 'words-fuzzy', 'translit'), []);

  // Short and noisy lists are flagged on the word metrics only.
  assert.match(lowConfidence(lang('vi'), 'words-fuzzy')!, /572/);
  assert.match(lowConfidence(lang('ur'), 'words-exact')!, /short/);
  assert.match(lowConfidence(lang('br'), 'words-exact')!, /short/);
  assert.match(lowConfidence(lang('kk'), 'words-exact')!, /small set of subtitles/);
  assert.match(lowConfidence(lang('th'), 'words-exact')!, /phrases/);
  assert.equal(lowConfidence(lang('nb'), 'words-fuzzy'), null);
  assert.equal(lowConfidence(lang('vi'), 'concepts'), null);
  assert.equal(lowConfidence(lang('sw'), 'words-fuzzy'), null);
  assert.match(lowConfidence(lang('fa'), 'concepts')!, /121 of the 207/);
  assert.match(lowConfidence(lang('lo'), 'concepts')!, /Romanized mode only/);
  assert.deepEqual(selectionNotes(lang('nb'), 'words-fuzzy', 'translit'), []);
});
