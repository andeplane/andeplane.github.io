import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  defaultLanguage,
  defaultMetric,
  languageIdForLocale,
  metricAvailable,
  metricUnavailableReason,
  resolveMetric,
} from '../src/ui/defaults.ts';
import { type ViewState, hasDetail, parseQuery, resolveState, sameState, toQuery } from '../src/ui/state.ts';
import { countries, lang, languageMap } from './ui-fixtures.ts';

const context = (preferred: string[] = []) => ({ languages: languageMap, countries, preferred });

test('browser locales map to language ids', () => {
  const cases: [string, string | undefined][] = [
    ['nb-NO', 'nb'],
    ['no', 'nb'],
    ['nn-NO', 'nn'],
    ['en-US', 'en'],
    ['pt-BR', 'pt'],
    ['zh-CN', 'zh-Hans'],
    ['zh', 'zh-Hans'],
    ['zh-TW', 'zh-Hant'],
    ['zh-HK', 'zh-Hant'],
    ['zh-Hant-HK', 'zh-Hant'],
    ['zh-Hans-TW', 'zh-Hans'],
    ['sr-Cyrl-RS', 'sr'],
    ['iw', 'he'],
    ['in-ID', 'id'],
    ['tl', 'fil'],
    ['fil-PH', 'fil'],
    ['es-419', 'es'],
    ['tlh', undefined],
    ['', undefined],
  ];
  for (const [tag, id] of cases) assert.equal(languageIdForLocale(tag), id, tag);
});

test('the default language is the first preferred one with data, else English', () => {
  assert.equal(defaultLanguage(['nb-NO', 'en'], languageMap), 'nb');
  assert.equal(defaultLanguage(['tlh', 'sv-SE'], languageMap), 'sv');
  // Amharic is known but has no data; Swahili has concept data only and is fine.
  assert.equal(defaultLanguage(['am', 'fr'], languageMap), 'fr');
  assert.equal(defaultLanguage(['sw'], languageMap), 'sw');
  assert.equal(defaultLanguage([], languageMap), 'en');
  assert.equal(defaultLanguage(['xx', 'am'], languageMap), 'en');
});

test('the default metric is "Similar words" where there is a word list, else "Same meaning"', () => {
  assert.equal(defaultMetric(lang('nb')), 'words-fuzzy');
  assert.equal(defaultMetric(lang('sw')), 'concepts');
  assert.equal(defaultMetric(lang('ur')), 'words-fuzzy');
  assert.equal(defaultMetric(lang('am')), 'words-fuzzy');
});

test('a metric the language has no data for falls back to one it has', () => {
  assert.equal(resolveMetric('words-exact', lang('nb')), 'words-exact');
  assert.equal(resolveMetric('words-exact', lang('sw')), 'concepts');
  assert.equal(resolveMetric('words-fuzzy', lang('sw')), 'concepts');
  assert.equal(resolveMetric('concepts', lang('ur')), 'words-fuzzy');
  assert.equal(resolveMetric(undefined, lang('sw')), 'concepts');
  assert.equal(resolveMetric(undefined, lang('en')), 'words-fuzzy');
  // No data at all: the request stands, the map is all "no data".
  assert.equal(resolveMetric('concepts', lang('am')), 'concepts');

  assert.equal(metricAvailable('concepts', lang('ur')), false);
  assert.equal(metricUnavailableReason('words-fuzzy', lang('sw')), 'There is no word list for Swahili.');
  assert.equal(metricUnavailableReason('concepts', lang('ur')), 'There is no basic-meaning list for Urdu.');
  assert.equal(metricUnavailableReason('concepts', lang('nb')), null);
});

test('a state survives the round trip through the URL', () => {
  const states: ViewState[] = [
    { lang: 'nb', metric: 'words-fuzzy', mode: 'translit', via: null, country: null, detail: null },
    { lang: 'zh-Hant', metric: 'words-exact', mode: 'native', via: 'TW', country: 'JP', detail: 'ja' },
    { lang: 'sw', metric: 'concepts', mode: 'translit', via: 'TZ', country: null, detail: 'mt' },
    { lang: 'de', metric: 'concepts', mode: 'native', via: 'CH', country: 'CH', detail: 'fr' },
  ];
  for (const state of states) {
    const query = toQuery(state);
    assert.ok(query.startsWith('?lang='), query);
    assert.deepEqual(resolveState(parseQuery(query), context()), state, query);
  }
  assert.equal(
    toQuery(states[0]!),
    '?lang=nb&metric=similar&script=romanized',
  );
  assert.equal(toQuery(states[1]!), '?lang=zh-Hant&metric=identical&script=own&via=TW&country=JP&detail=ja');
});

test('the URL is read leniently', () => {
  assert.deepEqual(parseQuery(''), {});
  assert.deepEqual(parseQuery('?metric=bogus&script=&utm_source=x'), {});
  assert.deepEqual(parseQuery('?lang=sv&metric=MEANING&script=Own&country=no'), {
    lang: 'sv',
    metric: 'concepts',
    mode: 'native',
    country: 'NO',
  });
  // The internal metric names work too.
  assert.equal(parseQuery('?metric=words-exact').metric, 'words-exact');
  assert.equal(parseQuery('?script=translit').mode, 'translit');
});

test('an empty URL gives the visitor’s language with its default metric', () => {
  assert.deepEqual(resolveState({}, context(['nn-NO', 'en'])), {
    lang: 'nn',
    metric: 'concepts',
    mode: 'translit',
    via: null,
    country: null,
    detail: null,
  });
  assert.equal(resolveState({}, context(['fr-CA'])).metric, 'words-fuzzy');
});

test('unknown or inconsistent ids are dropped', () => {
  const state = resolveState(
    { lang: 'klingon', metric: 'words-exact', via: 'NO', country: 'ZZ', detail: 'sv' },
    context(['da']),
  );
  // via=NO does not list Danish; ZZ is no country; detail without a country is a language detail.
  assert.deepEqual(state, { lang: 'da', metric: 'words-exact', mode: 'translit', via: null, country: null, detail: 'sv' });

  // Language ids are matched whatever their case.
  assert.equal(resolveState({ lang: 'ZH-hans' }, context()).lang, 'zh-Hans');
  // A plain language tag in a hand-written address finds its language.
  assert.equal(resolveState({ lang: 'zh' }, context(['da'])).lang, 'zh-Hans');
  assert.equal(resolveState({ lang: 'no' }, context(['da'])).lang, 'nb');
  assert.equal(resolveState({ lang: 'pt-BR' }, context(['da'])).lang, 'pt');
  // A metric without data for the language is replaced.
  assert.equal(resolveState({ lang: 'sw', metric: 'words-exact' }, context()).metric, 'concepts');
  // via is kept only for a country that lists the language.
  assert.equal(resolveState({ lang: 'fr', via: 'CH' }, context()).via, 'CH');
  // With a country, the detail language must be one of its languages.
  assert.equal(resolveState({ lang: 'en', country: 'CH', detail: 'sv' }, context()).detail, null);
  assert.equal(resolveState({ lang: 'en', country: 'CH', detail: 'gsw' }, context()).detail, 'gsw');
  // A language detail cannot be the selected language or one without data.
  assert.equal(resolveState({ lang: 'en', detail: 'en' }, context()).detail, null);
  assert.equal(resolveState({ lang: 'en', detail: 'am' }, context()).detail, null);
  // A language without data can be linked to: the page then explains that it has none.
  assert.equal(resolveState({ lang: 'am' }, context()).lang, 'am');
});

test('state helpers', () => {
  const a = resolveState({ lang: 'en' }, context());
  assert.ok(sameState(a, { ...a }));
  assert.ok(!sameState(a, { ...a, country: 'NO' }));
  assert.equal(hasDetail(a), false);
  assert.equal(hasDetail({ ...a, country: 'NO' }), true);
  assert.equal(hasDetail({ ...a, detail: 'sv' }), true);
});
