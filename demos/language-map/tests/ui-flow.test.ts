import assert from 'node:assert/strict';
import { test } from 'node:test';
import { greatCircleKm, highlightsFor, insightSentence } from '../src/ui/highlights.ts';
import { countryForTimeZone, guessStart, mainLanguageOf, timeZoneCountryProvider } from '../src/ui/locate.ts';
import { STORAGE_KEY, readRemembered, remember, startRequest } from '../src/ui/memory.ts';
import { countriesByLanguage, homeCountry, rankLanguages, spokenIn } from '../src/ui/ranking.ts';
import { TIME_ZONE_TABLE } from '../src/ui/timezones.generated.ts';
import { countries, lang, languageMap, languages, scores } from './ui-fixtures.ts';

const byLanguage = countriesByLanguage(countries);
const rank = (id: string, metric: 'words-exact' | 'words-fuzzy' | 'concepts', mode: 'translit' | 'native' = 'translit') =>
  rankLanguages(languages, scores, id, metric, mode, byLanguage);

test('time zones map to countries, including the old names browsers still report', () => {
  const cases: [string, string | null][] = [
    ['Europe/Oslo', 'NO'],
    ['Europe/Berlin', 'DE'],
    ['America/Mexico_City', 'MX'],
    ['America/New_York', 'US'],
    ['Asia/Calcutta', 'IN'],
    ['Asia/Kolkata', 'IN'],
    ['Europe/Kiev', 'UA'],
    ['Europe/Kyiv', 'UA'],
    ['Africa/Dar_es_Salaam', 'TZ'],
    ['Africa/Nairobi', 'KE'],
    ['Asia/Singapore', 'SG'],
    ['Pacific/Auckland', 'NZ'],
    ['europe/oslo', 'NO'],
    [' Europe/Oslo ', 'NO'],
    ['UTC', null],
    ['Etc/GMT+5', null],
    ['Mars/Olympus_Mons', null],
    ['', null],
  ];
  for (const [zone, country] of cases) assert.equal(countryForTimeZone(zone), country, zone);
  assert.equal(countryForTimeZone(undefined), null);
  assert.equal(countryForTimeZone(null), null);
});

test('the time zone table is compact and only names countries the map knows', () => {
  assert.ok(TIME_ZONE_TABLE.length < 12_000, `${TIME_ZONE_TABLE.length} bytes`);
  const unknown = TIME_ZONE_TABLE.split(';')
    .map((group) => group.split(':')[0]!)
    .filter((code) => !countries[code]);
  assert.deepEqual(unknown, []);
});

test('the country provider never throws', async () => {
  assert.equal(await timeZoneCountryProvider(() => 'Europe/Oslo')(), 'NO');
  assert.equal(await timeZoneCountryProvider(() => undefined)(), null);
  assert.equal(
    await timeZoneCountryProvider(() => {
      throw new Error('Intl is missing');
    })(),
    null,
  );
});

test('the start is the browser language; the country only adds an alternative', () => {
  const guess = (preferred: string[], country: string | null) => guessStart(preferred, country, languageMap, countries);
  // At home: nothing to offer.
  assert.deepEqual(guess(['nb-NO', 'en'], 'NO'), { lang: 'nb', basis: 'browser', country: 'NO', alternative: null });
  // A Norwegian browser in Mexico: start from Norwegian, offer Spanish.
  assert.deepEqual(guess(['nb-NO'], 'MX'), {
    lang: 'nb',
    basis: 'browser',
    country: 'MX',
    alternative: { lang: 'es', country: 'MX' },
  });
  // An English browser in India or Canada: English is national there, no offer.
  assert.equal(guess(['en-GB'], 'IN').alternative, null);
  assert.equal(guess(['fr-CA'], 'CA').alternative, null);
  // An English browser in Sweden: offer Swedish.
  assert.deepEqual(guess(['en-US'], 'SE').alternative, { lang: 'sv', country: 'SE' });
  // No usable browser language: the country's main language.
  assert.deepEqual(guess(['tlh'], 'MX'), { lang: 'es', basis: 'country', country: 'MX', alternative: null });
  assert.deepEqual(guess([], 'TZ'), { lang: 'sw', basis: 'country', country: 'TZ', alternative: null });
  // A browser language without data (Amharic) in a country whose language has data.
  assert.equal(guess(['am'], 'DE').lang, 'de');
  // A country whose only language has no data (Ethiopia): the browser language, no offer.
  assert.deepEqual(guess(['en'], 'ET'), { lang: 'en', basis: 'browser', country: 'ET', alternative: null });
  // Nothing known, or an unknown country code: English.
  assert.deepEqual(guess([], null), { lang: 'en', basis: 'fallback', country: null, alternative: null });
  assert.deepEqual(guess(['tlh'], 'ZZ'), { lang: 'en', basis: 'fallback', country: null, alternative: null });
  assert.deepEqual(guess(['am'], 'ET'), { lang: 'en', basis: 'fallback', country: 'ET', alternative: null });

  assert.equal(mainLanguageOf('SO', countries, languageMap), 'ar');
  assert.equal(mainLanguageOf('ET', countries, languageMap), null);
  assert.equal(mainLanguageOf(null, countries, languageMap), null);
});

function fakeStore(initial: Record<string, string> = {}, broken = false) {
  const data = { ...initial };
  return {
    data,
    getItem(key: string) {
      if (broken) throw new Error('blocked');
      return data[key] ?? null;
    },
    setItem(key: string, value: string) {
      if (broken) throw new Error('blocked');
      data[key] = value;
    },
  };
}

test('the last view is remembered, and broken storage is harmless', () => {
  const store = fakeStore();
  assert.deepEqual(readRemembered(store), { view: null, introSeen: false });
  remember(store, { lang: 'sv', metric: 'concepts', mode: 'native', via: 'FI', country: 'NO', detail: 'nb' }, true);
  // The open detail is not part of what is remembered.
  assert.deepEqual(readRemembered(store), {
    view: { lang: 'sv', metric: 'concepts', mode: 'native', via: 'FI' },
    introSeen: true,
  });
  assert.deepEqual(readRemembered(fakeStore({ [STORAGE_KEY]: 'not json' })), { view: null, introSeen: false });
  assert.deepEqual(readRemembered(fakeStore({ [STORAGE_KEY]: '{"lang":7,"metric":"x","introSeen":"yes"}' })), {
    view: null,
    introSeen: false,
  });
  assert.deepEqual(readRemembered(fakeStore({ [STORAGE_KEY]: '{"introSeen":true}' })), { view: null, introSeen: true });
  assert.deepEqual(readRemembered(fakeStore({}, true)), { view: null, introSeen: false });
  assert.deepEqual(readRemembered(null), { view: null, introSeen: false });
  assert.doesNotThrow(() => remember(fakeStore({}, true), { lang: 'sv', metric: 'concepts', mode: 'native', via: null, country: null, detail: null }, true));
  assert.doesNotThrow(() => remember(null, { lang: 'sv', metric: 'concepts', mode: 'native', via: null, country: null, detail: null }, true));
});

test('the address wins over memory, and memory over the guess', () => {
  const guess = { lang: 'nb', basis: 'browser', country: 'NO' };
  const memory = { view: { lang: 'sv', metric: 'concepts' as const }, introSeen: true };
  assert.deepEqual(startRequest({ lang: 'fr', country: 'CH' }, memory, guess), {
    request: { lang: 'fr', country: 'CH' },
    source: 'url',
  });
  assert.deepEqual(startRequest({}, memory, guess), { request: { lang: 'sv', metric: 'concepts' }, source: 'memory' });
  assert.deepEqual(startRequest({}, { view: null, introSeen: false }, guess), { request: { lang: 'nb' }, source: 'guess' });
  // A guess from the country keeps the country, so its other languages are offered as chips.
  assert.deepEqual(startRequest({}, { view: null, introSeen: false }, { lang: 'es', basis: 'country', country: 'MX' }), {
    request: { lang: 'es', via: 'MX' },
    source: 'guess',
  });
  // An address with settings but no language keeps them on top of memory.
  assert.deepEqual(startRequest({ metric: 'words-exact' }, memory, guess).request, { lang: 'sv', metric: 'words-exact' });
});

test('the opening sentence states the nearest neighbour with its real number', () => {
  assert.equal(
    insightSentence(lang('nb'), rank('nb', 'words-fuzzy'), 'words-fuzzy', 'translit', true),
    'Danish is your closest neighbour: 66% of everyday words look alike.',
  );
  assert.equal(
    insightSentence(lang('nb'), rank('nb', 'words-exact'), 'words-exact', 'translit', false),
    'Danish is the closest language to Norwegian Bokmål: 45% of everyday words are spelled the same.',
  );
  assert.equal(
    insightSentence(lang('es'), rank('es', 'concepts'), 'concepts', 'translit', true),
    'Portuguese is your closest neighbour: words for basic things like water and two are 77% alike.',
  );
  // Nothing measurable: say so instead of crowning a neighbour.
  assert.match(insightSentence(lang('ko'), rank('ko', 'words-fuzzy'), 'words-fuzzy', 'translit', true), /^Nothing here comes close to Korean\. The nearest is \w+ at 1\.3%, which is no more than chance\.$/);
  assert.match(insightSentence(lang('hi'), rank('hi', 'words-exact', 'native'), 'words-exact', 'native', false), /Devanagari script/);
  assert.equal(insightSentence(lang('am'), [], 'words-fuzzy', 'translit', false), 'There is no data for Amharic yet.');
});

test('highlights: closest, unexpected, least alike', () => {
  // Arabic and Maltese: another script, a clear match on basic meanings.
  const arabic = highlightsFor(lang('ar'), rank('ar', 'concepts'), 'concepts', null);
  assert.deepEqual(arabic.map((h) => [h.kind, h.row.language.id]), [
    ['closest', 'mt'],
    ['surprise', 'he'],
    ['farthest', arabic[2]!.row.language.id],
  ]);
  assert.match(arabic[1]!.text, /Hebrew is written in the Hebrew script, and still words for basic things/);
  assert.ok(arabic[2]!.row.score < 0.05);

  // Russian: Slovak is written in Latin letters and shares 18% of look-alike words.
  const russian = highlightsFor(lang('ru'), rank('ru', 'words-fuzzy'), 'words-fuzzy', null);
  assert.equal(russian[1]!.row.language.id, 'sk');
  assert.equal(russian[1]!.label, 'Unexpected');

  // Norwegian: no other script is close; with distances, Afrikaans is the far-away match.
  const rows = rank('nb', 'words-fuzzy');
  assert.deepEqual(highlightsFor(lang('nb'), rows, 'words-fuzzy', null).map((h) => h.kind), ['closest', 'farthest']);
  const km = (a: string, b: string) => (a === 'nb' && b === 'af' ? 10400 : a === 'nb' && b === 'ro' ? 2100 : null);
  const withDistance = highlightsFor(lang('nb'), rows, 'words-fuzzy', km);
  assert.deepEqual(withDistance.map((h) => [h.kind, h.label, h.row.language.id]).slice(0, 2), [
    ['closest', 'Closest', 'da'],
    ['surprise', 'Far away', 'af'],
  ]);
  assert.equal(withDistance[1]!.text, 'Afrikaans is at home about 10,400 km away, and still 13% of everyday words look alike.');
  // The least-alike language is a national language somewhere and below the noise floor.
  const last = withDistance[2]!;
  assert.equal(last.kind, 'farthest');
  assert.ok(last.row.countryCodes.length > 0 && last.row.score < 0.05);

  // Nothing measurable, or no data: no highlights at all.
  assert.deepEqual(highlightsFor(lang('ko'), rank('ko', 'words-fuzzy'), 'words-fuzzy', km), []);
  assert.deepEqual(highlightsFor(lang('am'), [], 'concepts', null), []);
});

test('homes of languages, and distances', () => {
  assert.equal(homeCountry('nb', byLanguage), 'NO');
  assert.equal(homeCountry('en', byLanguage), 'GB');
  assert.equal(homeCountry('af', byLanguage), 'ZA');
  assert.equal(homeCountry('eo', byLanguage), null);
  assert.equal(spokenIn('sv', ['Sweden', 'Finland', 'Åland Islands'], 3), 'Sweden, Finland, Åland Islands');
  assert.equal(spokenIn('af', [], 3), 'a regional language of South Africa and Namibia');
  assert.equal(spokenIn('xx', [], 3), 'not a national language anywhere');
  // Oslo to Cape Town is a little over 10 000 km; a point to itself is 0.
  const km = greatCircleKm([10.75, 59.91], [18.42, -33.92]);
  assert.ok(km > 10300 && km < 10500, String(km));
  assert.equal(greatCircleKm([10, 60], [10, 60]), 0);
});

test('a view from a shared link does not replace the remembered one', () => {
  const store = fakeStore({});
  remember(store, { lang: 'sv', metric: 'concepts', mode: 'native', via: 'FI', country: null, detail: null }, false);
  remember(store, null, true);
  assert.deepEqual(readRemembered(store), {
    view: { lang: 'sv', metric: 'concepts', mode: 'native', via: 'FI' },
    introSeen: true,
  });
  const empty = fakeStore({});
  remember(empty, null, true);
  assert.deepEqual(readRemembered(empty), { view: null, introSeen: true });
});
