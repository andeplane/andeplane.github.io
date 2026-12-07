/** Reading the shared country table and writing `public/data/stats/<id>.json`. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AtlasCountries } from '../../src/stats/countries.ts';
import type { StatDataFile } from '../../src/stats/types.ts';
import { dataDir } from '../sources.ts';

export const statsDir = join(dataDir, 'stats');

export function readCountries(): AtlasCountries {
  return JSON.parse(readFileSync(join(dataDir, 'countries.json'), 'utf8')) as AtlasCountries;
}

/** The file as text: one country per line, sorted by code, so that a change of data is a readable diff. */
export function statFileText(file: StatDataFile): string {
  const values = Object.entries(file.values)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([code, value]) => `    ${JSON.stringify(code)}: ${value}`)
    .join(',\n');
  const lines = [`  "id": ${JSON.stringify(file.id)}`];
  if (file.aggregates) lines.push(`  "aggregates": ${JSON.stringify(file.aggregates)}`);
  lines.push(`  "builtFrom": [\n${file.builtFrom.map((part) => `    ${JSON.stringify(part)}`).join(',\n')}\n  ]`);
  lines.push(`  "values": {\n${values}\n  }`);
  return `{\n${lines.join(',\n')}\n}\n`;
}

export function writeStatFile(file: StatDataFile): string {
  mkdirSync(statsDir, { recursive: true });
  const path = join(statsDir, `${file.id}.json`);
  writeFileSync(path, statFileText(file));
  return path;
}
