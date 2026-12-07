/** Statistics from a staged folder: the CSV reader, the table rules, the build tool they make. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AtlasCountries } from '../src/stats/countries.ts';
import { statFileText } from '../tools/lib/stat-file.ts';
import { parseCsv, readStagedTable, readStagedWorld, stagedStatistic, yearsToStore } from '../tools/lib/staged.ts';
import { countries as allCountries } from './ui-fixtures.ts';

const countries = allCountries as unknown as AtlasCountries;
const HEAD = 'iso2,iso3,name,value,year,source_code';
const AGG = 'series,region,value,year,source_code,note';

test('CSV: quoted fields with commas and quotes, CRLF, a BOM, blank lines', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"Bahamas, The","say ""hi"""\r\n\r\nx,\n'), [
    ['a', 'b'],
    ['Bahamas, The', 'say "hi"'],
    ['x', ''],
  ]);
  assert.deepEqual(parseCsv('a,b'), [['a', 'b']]);
  assert.throws(() => parseCsv('a,"b'), /inside a quoted field/);
});

test('a staged table gives values and years exactly as written', () => {
  const text = `${HEAD}\nNO,NOR,Norway,40.1234,2024,578\nBS,BHS,"Bahamas, The",37020,2023,BHS\nXK,XKX,Kosovo,-1.5e2,2024,412\n`;
  const table = readStagedTable(text, countries, 'x.csv');
  assert.deepEqual(table.values, { NO: 40.1234, BS: 37020, XK: -150 });
  assert.deepEqual(table.years, { NO: 2024, BS: 2023, XK: 2024 });
  assert.deepEqual(table.dropped, []);
});

test('a staged table with a problem is refused, with every problem named', () => {
  const bad = [
    HEAD,
    'NO,NOR,Norway,40,2024,578',
    'NO,NOR,Norway,41,2024,578', // twice
    'ZZ,ZZZ,Nowhere,1,2024,0', // unknown code
    'SE,SWE,Sweden,,2024,752', // empty value
    'MX,MEX,Mexico,NaN,2024,484', // not a number
    'JP,JPN,Japan,1,24,392', // not a year
    'AU,AUS,Australia,1,2024', // a field short
  ].join('\n');
  assert.throws(
    () => readStagedTable(bad, countries, 'bad.csv'),
    (error: Error) => {
      for (const part of [/line 3: NO appears twice/, /"ZZ" \(Nowhere\) is not a code/, /SE has the value ""/, /MX has the value "NaN"/, /JP has the year "24"/, /line 8: 5 fields/]) {
        assert.match(error.message, part);
      }
      return true;
    },
  );
  assert.throws(() => readStagedTable('iso2,name,value\nNO,Norway,1', countries, 'h.csv'), /header must be "iso2,iso3,name,value,year,source_code"/);
  assert.throws(() => readStagedTable(`${HEAD}\n`, countries, 'e.csv'), /no rows/);
});

test('codes left out on purpose are skipped and reported', () => {
  const table = readStagedTable(`${HEAD}\nAQ,ATA,Antarctica,0,2025,ATA\nNO,NOR,Norway,1,2025,578`, countries, 'x.csv', { AQ: 'uninhabited' });
  assert.deepEqual(table.values, { NO: 1 });
  assert.deepEqual(table.dropped, ['AQ']);
});

test('aggregates.csv: the world figure of each table, other regions ignored', () => {
  const text = `${AGG}\nco2-total,World,38995.105,2025,OWID World,"Mt CO2; includes bunkers"\nco2-total,Euro area,1,2025,x,\nmedian-age,world,30.6211,2024,900,years\n`;
  assert.deepEqual([...readStagedWorld(text, 'a.csv')], [
    ['co2-total', { value: 38995.105, year: 2025 }],
    ['median-age', { value: 30.6211, year: 2024 }],
  ]);
  assert.throws(() => readStagedWorld(`${AGG}\na,World,x,2025,,\n`, 'a.csv'), /not a usable world figure/);
  assert.throws(() => readStagedWorld(`${AGG}\na,World,1,2025,,\na,World,2,2025,,\n`, 'a.csv'), /a second world figure/);
});

test('years are stored only when they differ', () => {
  assert.equal(yearsToStore({ NO: 2024, SE: 2024 }), undefined);
  assert.deepEqual(yearsToStore({ NO: 2024, SE: 2023 }), { NO: 2024, SE: 2023 });
});

/** A build context over an in-memory staged folder. */
function context(files: Record<string, string>) {
  const read: string[] = [];
  return {
    read,
    ctx: {
      countries,
      isoForM49: () => null,
      fetch: async () => {
        throw new Error('no network in a staged build');
      },
      readStaged(path: string) {
        read.push(path);
        if (!(path in files)) throw new Error(`no ${path}`);
        return Buffer.from(files[path]!, 'utf8');
      },
    },
  };
}

const references = [
  { where: 'NO', expected: 40, tolerance: 0.5, from: 'Statistics Norway' },
  { where: 'SE', expected: 41, tolerance: 0.5, from: 'Statistics Sweden' },
  { where: 'world', expected: 30, tolerance: 1, from: 'UN' },
];

test('a statistic with filters is built from its staged tables, one per series', async () => {
  const { ctx, read } = context({
    'aggregates.csv': `${AGG}\nco2-total,World,100,2025,W,\nco2-per-capita,World,4.7,2025,W,\n`,
    'data/co2-total.csv': `${HEAD}\nNO,NOR,Norway,36.4,2025,NOR\nSE,SWE,Sweden,35,2025,SWE\nAQ,ATA,Antarctica,0,2025,ATA\n`,
    'data/co2-per-capita.csv': `${HEAD}\nNO,NOR,Norway,6.5,2025,NOR\nSE,SWE,Sweden,3.3,2024,SWE\n`,
  });
  const result = await stagedStatistic({
    series: { total: 'co2-total', 'per-person': 'co2-per-capita' },
    references,
    drop: { AQ: 'uninhabited; the source gives 0' },
  })(ctx);
  assert.deepEqual(result.series.total, { values: { NO: 36.4, SE: 35 }, aggregates: { world: 100 } });
  assert.deepEqual(result.series['per-person'], { values: { NO: 6.5, SE: 3.3 }, years: { NO: 2025, SE: 2024 }, aggregates: { world: 4.7 } });
  assert.equal(result.references, references);
  assert.deepEqual(read, ['aggregates.csv', 'data/co2-total.csv', 'data/co2-per-capita.csv']);
  assert.match(result.notes!.join('\n'), /\[per-person\] data\/co2-per-capita\.csv: 2 values, year 2024–2025 \(latest per country\), world 4\.7/);
  assert.match(result.notes!.join('\n'), /left out: AQ, uninhabited/);
  // The data file then carries the years, one line, sorted.
  const text = statFileText({ id: 'co2', series: 'per-person', values: result.series['per-person']!.values, years: result.series['per-person']!.years, builtFrom: [{ file: 'sources/co2/data/co2-per-capita.csv', sha256: 'a'.repeat(64) }] });
  assert.match(text, /\n {2}"years": \{"NO":2025,"SE":2024\},\n/);
  assert.match(text, /"builtFrom": \[\n {4}\{"file":"sources\/co2\/data\/co2-per-capita\.csv"/);
});

test('a statistic without filters, a world figure left out on purpose, and the mistakes it refuses', async () => {
  const files = {
    'aggregates.csv': `${AGG}\nmedian-age,World,30.6,2024,900,\n`,
    'data/median-age.csv': `${HEAD}\nNO,NOR,Norway,40,2024,578\n`,
  };
  const plain = await stagedStatistic({ series: { '': 'median-age' }, references, noWorld: 'counts bunkers' })(context(files).ctx);
  assert.deepEqual(plain.series[''], { values: { NO: 40 } });
  await assert.rejects(stagedStatistic({ series: { '': 'median-age' }, references, drop: { AQ: 'x' } })(context(files).ctx), /AQ is listed in drop but is in none/);
  await assert.rejects(stagedStatistic({ series: { '': '../median-age' }, references })(context(files).ctx), /not a table name/);
  await assert.rejects(stagedStatistic({ series: { '': 'missing' }, references })(context(files).ctx), /no data\/missing\.csv/);
});
