import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type FrequencyEntry,
  LEAK_MARGIN,
  big5CommonCharacters,
  commonWords,
  estimateEnglishLeak,
  gb2312Characters,
  internationalNoiseKeys,
  parseFrequencyList,
  removeEnglishLeak,
  removeNoise,
  restrictToCharacters,
  totalCount,
} from '../tools/frequency.ts';

test('frequency lists are parsed in order; malformed lines are skipped', () => {
  const list = parseFrequencyList('you 100\nthe 90\n\nbroken\n\'s 80\nzero 0\n');
  assert.deepEqual(list, [
    { word: 'you', count: 100 },
    { word: 'the', count: 90 },
    { word: "'s", count: 80 },
  ]);
  assert.equal(totalCount(list), 270);
});

/** An English-like list: 120 function words with Zipf-like counts, then content words. */
function englishList(): FrequencyEntry[] {
  const list: FrequencyEntry[] = [];
  for (let i = 0; i < 120; i++) list.push({ word: `en${letters(i)}`, count: Math.round(1_000_000 / (i + 1)) });
  list.push({ word: 'hotel', count: 500 }, { word: 'problem', count: 400 }, { word: 'hand', count: 300 });
  return list;
}

function letters(i: number): string {
  return String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26));
}

/** A foreign list of the same size in which a share `leak` of the text is English. */
function foreignList(english: readonly FrequencyEntry[], leak: number): FrequencyEntry[] {
  const list: FrequencyEntry[] = [];
  for (let i = 0; i < 120; i++) list.push({ word: `xx${letters(i)}`, count: Math.round(1_000_000 / (i + 1)) });
  // Words the language really uses, spelled as in English.
  list.push({ word: 'hotel', count: 450 }, { word: 'hand', count: 2000 });
  for (const entry of english) {
    const leaked = Math.round(entry.count * leak);
    if (leaked === 0) continue;
    const own = list.find((e) => e.word === entry.word);
    if (own) list[list.indexOf(own)] = { word: own.word, count: own.count + leaked };
    else list.push({ word: entry.word, count: leaked });
  }
  return list.sort((a, b) => b.count - a.count);
}

test('the English leak is estimated from the most common English words', () => {
  const english = englishList();
  for (const leak of [0.002, 0.01]) {
    const estimate = estimateEnglishLeak(foreignList(english, leak), english);
    assert.ok(Math.abs(estimate - leak) / leak < 0.1, `estimated ${estimate} for ${leak}`);
  }
  assert.equal(estimateEnglishLeak(foreignList(english, 0), english), 0);
  assert.equal(estimateEnglishLeak([], english), 0);
});

test('leaked English goes, shared words that the language really uses stay', () => {
  const english = englishList();
  const cleaned = removeEnglishLeak(foreignList(english, 0.01), english).map((e) => e.word);
  assert.equal(cleaned.filter((w) => w.startsWith('en')).length, 0);
  assert.equal(cleaned.filter((w) => w.startsWith('xx')).length, 120);
  assert.ok(cleaned.includes('hotel'));
  assert.ok(cleaned.includes('hand'));
  assert.ok(!cleaned.includes('problem'), 'only present through the leak');
  // Nothing to remove without a leak.
  const pure = foreignList(english, 0);
  assert.deepEqual(removeEnglishLeak(pure, english), pure);
  assert.ok(LEAK_MARGIN > 1);
});

test('international noise: keys shared by a quarter of the languages', () => {
  const lists = [
    ['john', 'taksi', 'hus', 'vann'],
    ['john', 'taksi', 'haus', 'vaser'],
    ['john', 'maison', 'eau'],
    ['john', 'kasa', 'agua'],
    ['dzon', 'dom', 'voda'],
    ['dom', 'voda'],
    ['talo', 'vesi'],
    ['ev', 'su'],
  ];
  // 8 lists → a key needs 2 of them.
  assert.deepEqual([...internationalNoiseKeys(lists)].sort(), ['dom', 'john', 'taksi', 'voda']);
  // With more unrelated lists the family words survive and the name still goes.
  const more = [...lists, ...Array.from({ length: 8 }, (_, i) => [`x${i}`, i < 3 ? 'john' : `y${i}`])];
  assert.deepEqual([...internationalNoiseKeys(more)], ['john']);
  assert.deepEqual(removeNoise(['John', 'hus', 'Джон', 'vann'], new Set(['john', 'dshon'])), ['hus', 'vann']);
});

test('common words stop at the coverage point', () => {
  const list: FrequencyEntry[] = [
    { word: 'aa', count: 50 },
    { word: '...', count: 1000 }, // not a word: ignored, also in the total
    { word: 'bb', count: 30 },
    { word: 'cc', count: 15 },
    { word: 'name', count: 4 },
    { word: 'rare', count: 1 },
  ];
  assert.deepEqual(commonWords(list, 'Latn', 0.95), ['aa', 'bb', 'cc']);
  assert.deepEqual(commonWords(list, 'Latn', 0.96), ['aa', 'bb', 'cc', 'name']);
  assert.deepEqual(commonWords(list, 'Latn', 1), ['aa', 'bb', 'cc', 'name', 'rare']);
  assert.deepEqual(commonWords(list, 'Cyrl'), []);
});

test('the Chinese lists are restricted to their everyday character sets', () => {
  const simplified = gb2312Characters();
  const traditional = big5CommonCharacters();
  assert.ok(simplified.has('们') && !simplified.has('們'));
  assert.ok(traditional.has('們') && !traditional.has('们'));
  // 琌 is what 是 turns into when Big5 text is decoded as GBK.
  assert.ok(!simplified.has('琌') && !traditional.has('琌'));
  const list: FrequencyEntry[] = [
    { word: '我们', count: 9 },
    { word: '我們', count: 8 },
    { word: '琌', count: 7 },
    { word: '我', count: 6 },
  ];
  assert.deepEqual(restrictToCharacters(list, simplified).map((e) => e.word), ['我们', '我']);
  assert.deepEqual(restrictToCharacters(list, traditional).map((e) => e.word), ['我們', '我']);
});
