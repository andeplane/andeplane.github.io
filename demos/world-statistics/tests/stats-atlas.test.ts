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
import {
  allSelections,
  defaultSelection,
  defaultSeries,
  filterHint,
  nearbySelections,
  selectionFromQuery,
  selectionLabel,
  selectionParams,
  seriesFile,
  seriesKey,
  seriesOf,
} from '../src/stats/series.ts';
import type { ValueStatistic } from '../src/stats/types.ts';
import { filteredStatistic, fixtureStatistics, sampleStatistic } from './stats-fixtures.ts';

const many = fixtureStatistics(40);
const few = [sampleStatistic({ id: 'a', title: 'Life expectancy', category: 'health', added: '2026-12-07', tags: ['mortality'] }), sampleStatistic({ id: 'b', title: 'Language similarity', category: 'language-culture', added: '2026-12-06' })];

test('the gallery is newest first, and statistics of one day keep their order', () => {
  // The registry, whatever it holds: no statistic after one added later.
  const order = newestFirst(STATISTICS);
  assert.equal(order.length, STATISTICS.length);
  for (let i = 1; i < order.length; i++) assert.ok(order[i - 1]!.added >= order[i]!.added, `${order[i - 1]!.id} before ${order[i]!.id}`);
  assert.ok(order.indexOf(findStatistic('life-expectancy')!) < order.indexOf(findStatistic('language-similarity')!));
  const sameDay = [sampleStatistic({ id: 'x' }), sampleStatistic({ id: 'y' }), sampleStatistic({ id: 'z', added: '2026-06-01' })];
  assert.deepEqual(newestFirst(sameDay).map((stat) => stat.id), ['z', 'x', 'y']);
});

test('filters and search appear only once there are enough statistics', () => {
  assert.equal(galleryHasTools(STATISTICS), STATISTICS.length >= GALLERY_TOOLS_FROM);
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
  assert.equal(adjacentStatistics(three, 'sample-1')!.next.id, 'sample-energy');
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
  assert.deepEqual(resolveRoute(parseAtlasQuery('?stat=no-such-map&country=NO'), STATISTICS), { view: 'gallery', category: null, missing: 'no-such-map' });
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
  assert.equal(switchQuery(findStatistic('life-expectancy')!, 'JP'), '?stat=life-expectancy&country=JP');
  assert.equal(switchQuery(findStatistic('language-similarity')!, null), '?stat=language-similarity');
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

const life = STATISTICS.find((stat) => stat.id === 'life-expectancy') as ValueStatistic;
const energy = filteredStatistic();

test('filters: the selection of an address, with defaults for what is missing or unknown', () => {
  assert.deepEqual(defaultSelection(life), { sex: 'both' });
  assert.deepEqual(selectionFromQuery(life, '?stat=life-expectancy'), { sex: 'both' });
  assert.deepEqual(selectionFromQuery(life, '?stat=life-expectancy&sex=women&country=MX'), { sex: 'women' });
  assert.deepEqual(selectionFromQuery(life, '?stat=life-expectancy&sex=WOMEN'), { sex: 'women' });
  assert.deepEqual(selectionFromQuery(life, '?stat=life-expectancy&sex=children'), { sex: 'both' });
  assert.deepEqual(selectionFromQuery(energy, '?fuel=coal'), { fuel: 'coal', measure: 'total' });
  assert.deepEqual(selectionFromQuery(energy, '?measure=per-person&fuel=nope'), { fuel: 'all', measure: 'per-person' });
  assert.deepEqual(selectionFromQuery(sampleStatistic(), '?sex=women'), {});
});

test('filters: the address written for a selection leaves the defaults out and reads back the same', () => {
  assert.deepEqual(selectionParams(life, { sex: 'both' }), []);
  assert.deepEqual(selectionParams(life, { sex: 'men' }), [['sex', 'men']]);
  assert.equal(valueQuery('life-expectancy', null, selectionParams(life, { sex: 'both' })), '?stat=life-expectancy');
  assert.equal(valueQuery('life-expectancy', 'MX', selectionParams(life, { sex: 'women' })), '?stat=life-expectancy&sex=women&country=MX');
  assert.equal(
    valueQuery(energy.id, 'NO', selectionParams(energy, { fuel: 'coal', measure: 'per-person' })),
    '?stat=sample-energy&fuel=coal&measure=per-person&country=NO',
  );
  assert.equal(valueQuery(energy.id, null, selectionParams(energy, { fuel: 'all', measure: 'per-person' })), '?stat=sample-energy&measure=per-person');
  for (const stat of [life, energy]) {
    for (const selection of allSelections(stat)) {
      const query = valueQuery(stat.id, 'JP', selectionParams(stat, selection));
      assert.deepEqual(selectionFromQuery(stat, query), selection, query);
      assert.deepEqual(parseAtlasQuery(query), { stat: stat.id, category: null, country: 'JP', legacy: false });
    }
  }
  // Another statistic starts from its own defaults: the old filters are not carried over.
  assert.equal(switchQuery(life, 'JP'), '?stat=life-expectancy&country=JP');
});

test('filters: every combination is a series with its own key, file and words', () => {
  assert.deepEqual(allSelections(life).map((selection) => seriesKey(life, selection)), ['both', 'women', 'men']);
  assert.equal(allSelections(energy).length, 14);
  assert.equal(seriesKey(energy, allSelections(energy)[0]!), 'all.total', 'the default series comes first');
  assert.equal(new Set(allSelections(energy).map((selection) => seriesKey(energy, selection))).size, 14);
  assert.deepEqual(allSelections(sampleStatistic()), [{}]);
  assert.equal(seriesKey(sampleStatistic(), {}), '');
  assert.equal(seriesFile(life, 'women'), 'life-expectancy/women.json');
  assert.equal(seriesFile(energy, 'coal.per-person'), 'sample-energy/coal.per-person.json');
  assert.equal(seriesFile(sampleStatistic(), ''), 'sample.json');

  const women = seriesOf(life, { sex: 'women' });
  assert.equal(women.key, 'women');
  assert.deepEqual(women.labels, ['Women']);
  assert.equal(women.measure, 'Life expectancy at birth, women, in years');
  assert.equal(women.inSentence, 'life expectancy at birth for women is {value}');
  // What a series does not override is the statistic's.
  assert.equal(women.question, life.question);
  assert.equal(women.scale, life.scale);
  assert.equal(women.sources, life.sources);
  assert.equal(defaultSeries(life).measure, life.measure);
  assert.equal(seriesOf(life, { sex: 'nonsense' }).key, 'both');

  const coal = seriesOf(energy, { fuel: 'coal', measure: 'per-person' });
  assert.equal(coal.format.decimals, 2);
  assert.equal(coal.scale.type, 'sqrt');
  assert.deepEqual(coal.caveats, [...energy.caveats, 'Per person figures are made up twice over.']);
  assert.equal(seriesOf(energy, { fuel: 'coal', measure: 'total' }).format.decimals, 1);
  assert.equal(selectionLabel(coal), 'Coal, per person');
  assert.equal(selectionLabel(defaultSeries(life)), 'Both sexes');
  assert.equal(selectionLabel(seriesOf(sampleStatistic(), {})), '');
});

test('filters: the series one change away are fetched ahead, and the gallery card says there are filters', () => {
  assert.deepEqual(nearbySelections(life, { sex: 'both' }), [{ sex: 'women' }, { sex: 'men' }]);
  const near = nearbySelections(energy, { fuel: 'coal', measure: 'total' });
  assert.equal(near.length, 7);
  assert.ok(near.every((selection) => (selection.fuel === 'coal') !== (selection.measure === 'total')));
  assert.equal(nearbySelections(energy, { fuel: 'coal', measure: 'total' }, 3).length, 3);
  assert.deepEqual(nearbySelections(sampleStatistic(), {}), []);
  assert.equal(filterHint(life), 'Also by sex');
  assert.equal(filterHint(energy), 'Also by fuel and measure');
  assert.equal(filterHint(sampleStatistic()), '');
});
