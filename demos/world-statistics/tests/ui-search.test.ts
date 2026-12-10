import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPickerIndex, foldSearch, matchRank, searchPicker } from '../src/ui/search.ts';
import { countries, languages } from './ui-fixtures.ts';

const index = buildPickerIndex(languages, countries);
const labels = (query: string, limit = 5) => searchPicker(index, query, limit).map((entry) => entry.label);
const first = (query: string) => searchPicker(index, query, 1)[0];

test('search text is folded: case, accents, special letters, punctuation', () => {
  assert.equal(foldSearch('Norwegian Bokmål'), 'norwegian bokmal');
  assert.equal(foldSearch('  Côte d’Ivoire '), 'cote d ivoire');
  assert.equal(foldSearch('Türkçe'), 'turkce');
  assert.equal(foldSearch('føroyskt'), 'foroyskt');
  assert.equal(foldSearch('Straße'), 'strasse');
  assert.equal(foldSearch('St. Kitts & Nevis'), 'st kitts nevis');
  assert.equal(foldSearch('Русский'), 'русский');
  assert.equal(foldSearch('日本語'), '日本語');
  // Marks in other scripts are part of the spelling and stay.
  assert.equal(foldSearch('हिन्दी'), 'हिन्दी');
  assert.equal(foldSearch('Ελληνικά'), 'ελληνικά');
  assert.equal(foldSearch('  '), '');
});

test('match ranks: whole key, prefix, word prefix, inside a word', () => {
  assert.equal(matchRank('norway', 'norway'), 0);
  assert.equal(matchRank('norway', 'nor'), 1);
  assert.equal(matchRank('norwegian bokmal', 'bok'), 2);
  assert.equal(matchRank('norwegian bokmal', 'weg'), 3);
  assert.equal(matchRank('norwegian bokmal', 'w'), null);
  assert.equal(matchRank('norway', 'sweden'), null);
});

test('the index holds every language and every country with a language', () => {
  assert.equal(index.filter((entry) => entry.kind === 'language').length, languages.length);
  const countryEntries = index.filter((entry) => entry.kind === 'country');
  assert.equal(countryEntries.length, Object.values(countries).filter((c) => c.languages.length > 0).length);
  assert.ok(!countryEntries.some((entry) => entry.id === 'AQ'));
  // Languages come first, each group in alphabetical order.
  assert.equal(index[0]!.label, 'Afrikaans');
  assert.equal(index[languages.length]!.kind, 'country');
});

test('languages and countries are found by English name, native name and alias', () => {
  assert.equal(first('Norwegian Bokmål')?.id, 'nb');
  assert.equal(first('norwegian bokmal')?.id, 'nb');
  assert.deepEqual(labels('norsk', 2), ['Norwegian Bokmål', 'Norwegian Nynorsk']);
  assert.equal(first('Norway')?.id, 'NO');
  assert.equal(first('Norway')?.kind, 'country');
  assert.equal(first('Brazil')?.id, 'BR');
  assert.equal(first('brasil'), undefined);
  assert.equal(first('espanol')?.id, 'es');
  assert.equal(first('ESPAÑOL')?.id, 'es');
  assert.equal(first('turkce')?.id, 'tr');
  assert.equal(first('русский')?.id, 'ru');
  assert.equal(first('日本')?.id, 'ja');
  assert.equal(first('Mandarin')?.id, 'zh-Hans');
  assert.equal(first('tagalog')?.id, 'fil');
  assert.equal(first('farsi')?.id, 'fa');
  assert.equal(first('cote d ivoire')?.id, 'CI');
  assert.equal(first("cote d'ivoire")?.id, 'CI');
  assert.equal(first('ivory coast')?.id, 'CI');
  assert.equal(first('usa')?.id, 'US');
  assert.equal(first('UK')?.id, 'GB');
  assert.equal(first('turkey')?.id, 'TR');
  assert.equal(first('curacao')?.id, 'CW');
});

test('results are ranked: exact, prefix, word prefix, then inside a word', () => {
  // "nor": the two Norwegians (languages first), then the countries starting with
  // "Nor…", the shortest name — the closest match — first.
  assert.deepEqual(labels('nor', 4), ['Norwegian Bokmål', 'Norwegian Nynorsk', 'Norway', 'North Korea']);
  // An exact name beats a prefix: "Georgia" the country, not "Georgian".
  assert.deepEqual(labels('georgia', 2), ['Georgia', 'Georgian']);
  // "chinese" lists the two Chinese word lists first, then names that contain it.
  assert.deepEqual(labels('chinese', 4), ['Chinese (Simplified)', 'Chinese (Traditional)', 'Hakka Chinese', 'Min Nan Chinese']);
  // A country code matches when typed in full.
  assert.equal(first('no')?.id, 'NO');
  assert.equal(first('us')?.id, 'US');
  // Inside-a-word matches come last: "ger" finds German and Germany before Algeria.
  assert.deepEqual(labels('ger', 2), ['German', 'Germany']);
  assert.ok(labels('ger', 10).includes('Algeria'));
});

test('a country selects its first language with data', () => {
  assert.equal(first('Switzerland')?.languageId, 'de');
  assert.equal(first('Switzerland')?.detail, 'German, Swiss German, French, Italian');
  assert.equal(first('Tanzania')?.languageId, 'sw');
  // Somalia: Somali has no data, Arabic does.
  assert.equal(first('Somalia')?.languageId, 'ar');
  assert.equal(first('Somalia')?.disabled, false);
});

test('entries without data are listed but cannot be chosen, and sort after usable ones', () => {
  const amharic = first('Amharic');
  assert.equal(amharic?.disabled, true);
  assert.equal(amharic?.languageId, null);
  const ethiopia = first('Ethiopia');
  assert.equal(ethiopia?.disabled, true);
  // "s" prefix: Swati/Sango/Shona/Somali (no data) come after the usable s-languages.
  const s = searchPicker(index, 's', 60).filter((entry) => entry.kind === 'language');
  const firstDisabled = s.findIndex((entry) => entry.disabled);
  assert.ok(firstDisabled > 0);
});

test('an empty query returns everything, an unknown one nothing', () => {
  assert.equal(searchPicker(index, '').length, index.length);
  assert.equal(searchPicker(index, '   ').length, index.length);
  assert.deepEqual(searchPicker(index, 'qqqq'), []);
  assert.deepEqual(searchPicker(index, '🙂'), index.slice());
});
