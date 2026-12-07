/** The tools a statistic is built with: pinned downloads, the R data reader, UN codes, the file format. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import type { AtlasCountries } from '../src/stats/countries.ts';
import { cachePath, pinnedUrl } from '../tools/lib/github.ts';
import { m49Lookup } from '../tools/lib/m49.ts';
import { numbers, readRData, readRTable } from '../tools/lib/rdata.ts';
import { statFileText } from '../tools/lib/stat-file.ts';
import { countries as allCountries } from './ui-fixtures.ts';

const countries = allCountries as unknown as AtlasCountries;
const COMMIT = '2da7768ae64fc74105d3f9e98f9a74d37b62f99a';

test('sources are pinned to a full commit of a public repository', () => {
  assert.equal(
    pinnedUrl({ repo: 'PPgp/wpp2024', commit: COMMIT, path: 'data/e0proj1dt.rda' }),
    `https://raw.githubusercontent.com/PPgp/wpp2024/${COMMIT}/data/e0proj1dt.rda`,
  );
  assert.throws(() => pinnedUrl({ repo: 'PPgp/wpp2024', commit: 'main', path: 'x' }), /not a full commit hash/);
  assert.throws(() => pinnedUrl({ repo: 'PPgp/wpp2024', commit: COMMIT.slice(0, 7), path: 'x' }), /not a full commit hash/);
  assert.throws(() => pinnedUrl({ repo: 'https://evil.example/x', commit: COMMIT, path: 'x' }), /not an owner\/name/);
  assert.throws(() => pinnedUrl({ repo: 'a/b', commit: COMMIT, path: '../../etc/passwd' }), /bad path/);
  assert.match(cachePath({ repo: 'a/b', commit: COMMIT, path: 'data/x.rda' }), /data-cache\/github\/a\/b\/2da7768[0-9a-f]+\/data\/x\.rda$/);
});

test('UN location codes map to country codes, including Kosovo', () => {
  const iso = m49Lookup(countries);
  assert.equal(iso(578), 'NO');
  assert.equal(iso('4'), 'AF');
  assert.equal(iso(36), 'AU');
  assert.equal(iso(158), 'TW');
  assert.equal(iso(412), 'XK');
  assert.equal(iso(900), null, 'the world is not a country');
  assert.equal(iso(1834), null, 'nor is a region');
});

// A small writer of R's XDR serialisation, to build files the reader is tested against.
class RWriter {
  private readonly parts: Buffer[] = [];
  int(value: number): this {
    const b = Buffer.alloc(4);
    b.writeInt32BE(value);
    this.parts.push(b);
    return this;
  }
  double(value: number): this {
    const b = Buffer.alloc(8);
    b.writeDoubleBE(value);
    this.parts.push(b);
    return this;
  }
  raw(text: string): this {
    this.parts.push(Buffer.from(text, 'utf8'));
    return this;
  }
  chars(text: string | null): this {
    if (text === null) return this.int(9).int(-1);
    const bytes = Buffer.from(text, 'utf8');
    this.int(0x40009).int(bytes.length);
    this.parts.push(bytes);
    return this;
  }
  /** A symbol, written in full the first time. */
  symbol(name: string): this {
    return this.int(1).chars(name);
  }
  strings(values: (string | null)[], flags = 0): this {
    this.int(16 | flags).int(values.length);
    for (const value of values) this.chars(value);
    return this;
  }
  bytes(): Buffer {
    return Buffer.concat(this.parts);
  }
}

/** `save(d)` of data.frame(code = c(900L, 578L, NA), e0B = c(73.5179, 83.6072, NA), name = factor(...)). */
function sampleRda(version: 2 | 3): Buffer {
  const w = new RWriter();
  w.raw(`RDX${version}\n`).raw('X\n').int(version).int(0x040401).int(0x020300);
  if (version === 3) w.int(5).raw('UTF-8');
  // The saved objects: a pairlist with one tagged entry, "d".
  w.int(2 | 0x400).symbol('d');
  // The data frame: a list with attributes.
  w.int(19 | 0x200 | 0x100).int(3);
  w.int(13).int(3).int(900).int(578).int(-2147483648);
  w.int(14).int(3).double(73.5179).double(83.6072);
  w.int(0x7ff00000).int(1954); // NA_real_
  // A factor: integer codes with levels and class.
  w.int(13 | 0x200 | 0x100).int(3).int(2).int(1).int(-2147483648);
  w.int(2 | 0x400).symbol('levels').strings(['Norway', 'World']);
  w.int(2 | 0x400).symbol('class').strings(['factor']);
  w.int(254);
  // Attributes of the data frame: names, class (a symbol seen before: a reference), row.names.
  w.int(2 | 0x400).symbol('names').strings(['code', 'e0B', 'name']);
  w.int(2 | 0x400).int((3 << 8) | 255).strings(['data.table', 'data.frame']);
  w.int(2 | 0x400).symbol('row.names').int(13).int(2).int(-2147483648).int(-3);
  w.int(254);
  // End of the list of saved objects.
  w.int(254);
  return w.bytes();
}

test('the R data reader reads a saved data frame: integers, numbers, factors and missing values', () => {
  for (const version of [2, 3] as const) {
    for (const bytes of [sampleRda(version), gzipSync(sampleRda(version))]) {
      const tables = readRData(bytes);
      assert.deepEqual([...tables.keys()], ['d']);
      const table = readRTable(bytes);
      assert.equal(table.rows, 3);
      assert.deepEqual(table.names, ['code', 'e0B', 'name']);
      assert.deepEqual(numbers(table, 'code'), [900, 578, null]);
      assert.deepEqual(numbers(table, 'e0B'), [73.5179, 83.6072, null]);
      assert.deepEqual(table.columns.name, ['World', 'Norway', null]);
      assert.throws(() => numbers(table, 'name'), /is not a number/);
      assert.throws(() => numbers(table, 'e0M'), /no column "e0M"/);
      assert.throws(() => readRTable(bytes, 'other'), /no table "other"/);
    }
  }
});

test('the R data reader refuses what it does not understand', () => {
  assert.throws(() => readRData(Buffer.from('not an R file at all')), /not an R data file/);
  assert.throws(() => readRData(Buffer.from([0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00])), /xz-compressed/);
  const closure = new RWriter().raw('RDX2\n').raw('X\n').int(2).int(0).int(0).int(2 | 0x400).symbol('f').int(3).bytes();
  assert.throws(() => readRData(closure), /type 3 is not supported/);
});

test('a data file is written one country per line, sorted, with where it came from', () => {
  const text = statFileText({
    id: 'sample',
    values: { NO: 83.61, AD: 84.33, MX: 75.45 },
    aggregates: { world: 73.52 },
    builtFrom: [{ repo: 'a/b', commit: COMMIT, path: 'x.rda', sha256: 'f'.repeat(64) }],
  });
  assert.deepEqual(JSON.parse(text).values, { AD: 84.33, MX: 75.45, NO: 83.61 });
  assert.match(text, /"AD": 84\.33,\n {4}"MX": 75\.45,\n {4}"NO": 83\.61\n/);
  assert.equal(JSON.parse(text).builtFrom[0].commit, COMMIT);
  assert.ok(text.endsWith('}\n'));
});
