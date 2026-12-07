/** The gallery, the address of the atlas (with the old addresses), and what is remembered. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATEGORIES } from '../src/stats/categories.ts';
import {
  GALLERY_TOOLS_FROM,
  adjacentStatistics,
  galleryHasTools,
  gallerySections,
  newStatistic,
  populatedCategories,
  searchStatistics,
} from '../src/stats/gallery.ts';
import { ATLAS_KEY, readAtlasMemory, writeAtlasMemory } from '../src/stats/memory.ts';
import { STATISTICS, findStatistic, newestFirst } from '../src/stats/registry.ts';
import { galleryQuery, parseAtlasQuery, resolveRoute, switchQuery, valueQuery, withStatistic } from '../src/stats/state.ts';
import { STORAGE_KEY } from '../src/ui/memory.ts';
import { parseQuery, toQuery } from '../src/ui/state.ts';
import { fixtureStatistics, sampleStatistic } from './stats-fixtures.ts';

const many = fixtureStatistics(40);
const few = [sampleStatistic({ id: 'a', title: 'Life expectancy', category: 'health', added: '2026-12-07', tags: ['mortality'] }), sampleStatistic({ id: 'b', title: 'Language similarity', category: 'language-culture', added: '2026-12-06' })];

test('the gallery is newest first, and statistics of one day keep their order', () => {
  assert.deepEqual(newestFirst(STATISTICS).map((stat) => stat.id), ['life-expectancy', 'language-similarity']);
  const sameDay = [sampleStatistic({ id: 'x' }), sampleStatistic({ id: 'y' }), sampleStatistic({ id: 'z', added: '2026-06-01' })];
  assert.deepEqual(newestFirst(sameDay).map((stat) => stat.id), ['z', 'x', 'y']);
});

test('filters and search appear only once there are enough statistics', () => {
  assert.equal(galleryHasTools(STATISTICS), false);
  assert.equal(galleryHasTools(fixtureStatistics(GALLERY_TOOLS_FROM - 1)), false);
  assert.equal(galleryHasTools(fixtureStatistics(GALLERY_TOOLS_FROM)), true);
});

test('only categories with a statistic are offered, in the fixed order, with counts', () => {
  assert.deepEqual(populatedCategories(few).map((entry) => [entry.category.id, entry.count]), [['health', 1], ['language-culture', 1]]);
  const all = populatedCategories(many);
  assert.deepEqual(all.map((entry) => entry.category.id), CATEGORIES.map((category) => category.id));
  assert.equal(all.reduce((sum, entry) => sum + entry.count, 0), 40);
  assert.deepEqual(populatedCategories([]), []);
});

test('few statistics: one list, newest first; a category in the address still narrows it', () => {
  assert.deepEqual(gallerySections(few, { category: null, query: '' }), [{ category: null, stats: few }]);
  const health = gallerySections(few, { category: 'health', query: '' });
  assert.equal(health.length, 1);
  assert.equal(health[0]!.category?.id, 'health');
  assert.deepEqual(health[0]!.stats.map((stat) => stat.id), ['a']);
  // An unknown category counts as all; an empty one gives nothing to show.
  assert.equal(gallerySections(few, { category: 'sports', query: '' })[0]!.stats.length, 2);
  assert.deepEqual(gallerySections(few, { category: 'economy', query: '' }), []);
});

test('many statistics: sections per category in the fixed order; a search gives one list', () => {
  const sections = gallerySections(many, { category: null, query: '' });
  assert.deepEqual(sections.map((section) => section.category?.id), CATEGORIES.map((category) => category.id));
  assert.equal(sections.reduce((sum, section) => sum + section.stats.length, 0), 40);
  for (const section of sections) {
    assert.ok(section.stats.every((stat) => stat.category === section.category!.id));
    const dates = section.stats.map((stat) => stat.added);
    assert.deepEqual(dates, [...dates].sort().reverse(), 'newest first inside a section');
  }
  const found = gallerySections(many, { category: null, query: 'forest' });
  assert.equal(found.length, 1);
  assert.equal(found[0]!.category, null);
  assert.ok(found[0]!.stats.length >= 2 && found[0]!.stats.every((stat) => stat.title.includes('Forest')));
  const both = gallerySections(many, { category: found[0]!.stats[0]!.category, query: 'forest' });
  assert.ok(both[0]!.stats.length >= 1 && both[0]!.stats.length <= found[0]!.stats.length);
  assert.deepEqual(gallerySections(many, { category: null, query: 'zzz' }), []);
});

test('search looks at title, question, hook, tags, category and source, ignoring case and accents', () => {
  assert.deepEqual(searchStatistics(few, 'LIFE').map((stat) => stat.id), ['a']);
  assert.deepEqual(searchStatistics(few, 'mortality').map((stat) => stat.id), ['a']);
  assert.deepEqual(searchStatistics(few, 'culture').map((stat) => stat.id), ['b']);
  assert.deepEqual(searchStatistics(few, 'sample data').map((stat) => stat.id), ['a', 'b']);
  assert.deepEqual(searchStatistics(few, 'life similarity'), []);
  assert.deepEqual(searchStatistics([sampleStatistic({ title: 'Économie' })], 'economie').length, 1);
  assert.deepEqual(searchStatistics(few, '   ').map((stat) => stat.id), ['a', 'b']);
});

test('the newest statistic is "New" for a month, and only it', () => {
  assert.equal(newStatistic(few, '2026-12-07')?.id, 'a');
  assert.equal(newStatistic(few, '2027-01-06')?.id, 'a');
  assert.equal(newStatistic(few, '2027-01-07'), null);
  assert.equal(newStatistic(few, '2026-12-01'), null, 'a date before it was added');
  assert.equal(newStatistic([], '2026-12-07'), null);
});

test('next and previous follow the gallery order and wrap around', () => {
  assert.deepEqual(adjacentStatistics(few, 'a'), { previous: few[1], next: few[1] });
  const three = fixtureStatistics(3);
  assert.equal(adjacentStatistics(three, 'sample-1')!.next.id, 'sample-2');
  assert.equal(adjacentStatistics(three, 'sample-1')!.previous.id, 'sample-3');
  assert.equal(adjacentStatistics(three, 'sample-3')!.next.id, 'sample-1');
  assert.equal(adjacentStatistics(three, 'nope'), null);
  assert.equal(adjacentStatistics([few[0]!], 'a'), null);
});

test('the address: gallery, category, statistic, country', () => {
  assert.deepEqual(parseAtlasQuery(''), { stat: null, category: null, country: null, legacy: false });
  assert.deepEqual(parseAtlasQuery('?category=Health'), { stat: null, category: 'health', country: null, legacy: false });
  assert.deepEqual(parseAtlasQuery('?stat=Life-Expectancy&country=mx&utm_source=x'), { stat: 'life-expectancy', category: null, country: 'MX', legacy: false });
  assert.deepEqual(resolveRoute(parseAtlasQuery(''), STATISTICS), { view: 'gallery', category: null, missing: null });
  assert.deepEqual(resolveRoute(parseAtlasQuery('?category=health'), STATISTICS), { view: 'gallery', category: 'health', missing: null });
  assert.deepEqual(resolveRoute(parseAtlasQuery('?category=sports'), STATISTICS), { view: 'gallery', category: null, missing: null });
  const route = resolveRoute(parseAtlasQuery('?stat=life-expectancy&country=MX'), STATISTICS);
  assert.equal(route.view, 'stat');
  assert.equal(route.view === 'stat' && route.stat.id, 'life-expectancy');
  assert.equal(route.view === 'stat' && route.country, 'MX');
});

test('an unknown or retired statistic leads to the gallery, which is told what was asked for', () => {
  assert.deepEqual(resolveRoute(parseAtlasQuery('?stat=gdp-per-person&country=NO'), STATISTICS), { view: 'gallery', category: null, missing: 'gdp-per-person' });
  assert.equal(findStatistic('LIFE-EXPECTANCY ')?.id, 'life-expectancy');
  assert.equal(findStatistic(''), undefined);
  assert.equal(findStatistic(null), undefined);
});

test('addresses of the old Language Similarity Map open the language map with everything kept', () => {
  const old = '?lang=nb&metric=similar&script=romanized&via=NO&country=SE&detail=sv';
  const request = parseAtlasQuery(old);
  assert.deepEqual(request, { stat: 'language-similarity', category: null, country: 'SE', legacy: true });
  const route = resolveRoute(request, STATISTICS);
  assert.equal(route.view === 'stat' && route.stat.kind, 'language-similarity');
  // The language map's own parameters are read by its own parser, whatever else is in the address.
  assert.deepEqual(parseQuery(old), { lang: 'nb', metric: 'words-fuzzy', mode: 'translit', via: 'NO', country: 'SE', detail: 'sv' });
  assert.deepEqual(parseQuery(`?stat=language-similarity&${old.slice(1)}`), parseQuery(old));
  // A bare old address, or one with the measure only, is not mistaken for the language map.
  assert.equal(parseAtlasQuery('?metric=meaning').stat, null);
});

test('the address written for each kind reads back to the same view', () => {
  assert.equal(galleryQuery(null), '');
  assert.equal(galleryQuery('health'), '?category=health');
  assert.equal(galleryQuery('sports'), '');
  assert.equal(valueQuery('life-expectancy', null), '?stat=life-expectancy');
  assert.equal(valueQuery('life-expectancy', 'MX'), '?stat=life-expectancy&country=MX');
  assert.deepEqual(parseAtlasQuery(valueQuery('life-expectancy', 'MX')), { stat: 'life-expectancy', category: null, country: 'MX', legacy: false });
  const view = { lang: 'zh-Hans', metric: 'concepts', mode: 'native', via: 'CN', country: 'JP', detail: 'ja' } as const;
  const query = withStatistic('language-similarity', toQuery(view));
  assert.equal(query, '?stat=language-similarity&lang=zh-Hans&metric=meaning&script=own&via=CN&country=JP&detail=ja');
  assert.deepEqual(parseAtlasQuery(query), { stat: 'language-similarity', category: null, country: 'JP', legacy: false });
  assert.deepEqual(parseQuery(query), { lang: 'zh-Hans', metric: 'concepts', mode: 'native', via: 'CN', country: 'JP', detail: 'ja' });
  // Switching statistic keeps the focused country and nothing else.
  assert.equal(switchQuery(STATISTICS[0]!, 'JP'), '?stat=life-expectancy&country=JP');
  assert.equal(switchQuery(STATISTICS[1]!, null), '?stat=language-similarity');
});

function fakeStore(initial: Record<string, string> = {}, broken = false) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem(key: string) {
      if (broken) throw new Error('blocked');
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (broken) throw new Error('blocked');
      data.set(key, value);
    },
  };
}

test('the atlas remembers the last statistic, the chosen country and the opening', () => {
  const store = fakeStore();
  assert.deepEqual(readAtlasMemory(store), { last: null, home: null, introSeen: false });
  writeAtlasMemory(store, { last: 'life-expectancy' });
  writeAtlasMemory(store, { home: 'MX', introSeen: true });
  assert.deepEqual(readAtlasMemory(store), { last: 'life-expectancy', home: 'MX', introSeen: true });
  writeAtlasMemory(store, { home: null });
  assert.deepEqual(readAtlasMemory(store), { last: 'life-expectancy', home: null, introSeen: true });
  assert.deepEqual(readAtlasMemory(fakeStore({ [ATLAS_KEY]: 'not json' })), { last: null, home: null, introSeen: false });
  assert.deepEqual(readAtlasMemory(fakeStore({ [ATLAS_KEY]: '{"last":5,"home":"mexico","introSeen":"yes"}' })), { last: null, home: null, introSeen: false });
  assert.deepEqual(readAtlasMemory(fakeStore({}, true)), { last: null, home: null, introSeen: false });
  assert.deepEqual(readAtlasMemory(null), { last: null, home: null, introSeen: false });
  assert.doesNotThrow(() => writeAtlasMemory(fakeStore({}, true), { last: 'x' }));
  assert.doesNotThrow(() => writeAtlasMemory(null, { last: 'x' }));
});

test('a visitor of the old Language Similarity Map continues with the language map, intro already seen', () => {
  const old = fakeStore({ [STORAGE_KEY]: '{"lang":"sv","metric":"concepts","mode":"native","via":null,"introSeen":true}' });
  assert.deepEqual(readAtlasMemory(old), { last: 'language-similarity', home: null, introSeen: true });
  // Once the atlas has stored something of its own, that wins.
  writeAtlasMemory(old, { last: 'life-expectancy' });
  assert.deepEqual(readAtlasMemory(old), { last: 'life-expectancy', home: null, introSeen: true });
  assert.equal(STORAGE_KEY, 'language-map:v1', 'the language map keeps the key its visitors already have');
});
