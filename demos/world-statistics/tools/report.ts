/**
 * Print a summary of the committed data: nearest languages and score distributions.
 *
 *   npm run report                 the default selection of languages
 *   npm run report -- nb fi ja     nearest languages for these ids
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type LanguageInfo,
  METRICS,
  type Metric,
  SCRIPT_MODES,
  type ScoreMatrix,
  type ScoresData,
  type ScriptMode,
  scoreMatrix,
} from '../src/core/index.ts';
import { outDir } from './sources.ts';

const read = <T>(file: string): T => JSON.parse(readFileSync(join(outDir, file), 'utf8')) as T;
const scores = read<ScoresData>('scores.json');
const languages = read<LanguageInfo[]>('languages.json');
const names = new Map(languages.map((l) => [l.id, l.name]));

const requested = process.argv.slice(2);
const selection = requested.length > 0 ? requested : ['en', 'nb', 'es', 'ru', 'ar', 'zh-Hans', 'hi', 'sw'];
const TOP = 8;

function nearest(id: string, metric: Metric, mode: ScriptMode): string {
  const i = scores.languages.indexOf(id);
  if (i < 0) return '(unknown language)';
  const row = scoreMatrix(scores, metric, mode)[i]!;
  const ranked = row
    .map((score, j) => ({ id: scores.languages[j]!, score }))
    .filter((entry): entry is { id: string; score: number } => entry.score !== null && entry.id !== id)
    .sort((a, b) => b.score - a.score)
    .slice(0, TOP);
  if (ranked.length === 0) return '(no scores)';
  return ranked.map((entry) => `${entry.id} ${entry.score.toFixed(3)}`).join(', ');
}

for (const id of selection) {
  console.log(`\n${id} — ${names.get(id) ?? '?'}`);
  for (const metric of METRICS) {
    for (const mode of SCRIPT_MODES) {
      console.log(`  ${metric.padEnd(11)} ${mode.padEnd(8)} ${nearest(id, metric, mode)}`);
    }
  }
}

function distribution(matrix: ScoreMatrix): string {
  const values: number[] = [];
  for (let i = 0; i < matrix.length; i++) {
    for (let j = i + 1; j < matrix.length; j++) {
      const value = matrix[i]![j];
      if (value !== null && value !== undefined) values.push(value);
    }
  }
  if (values.length === 0) return 'no pairs';
  values.sort((a, b) => a - b);
  const q = (p: number) => values[Math.min(values.length - 1, Math.floor(p * values.length))]!.toFixed(3);
  return `pairs ${String(values.length).padStart(4)}  min ${q(0)}  p10 ${q(0.1)}  median ${q(0.5)}  p90 ${q(0.9)}  p99 ${q(0.99)}  max ${q(1)}`;
}

console.log('\nDistribution over language pairs (diagonal excluded)');
const matrices: [string, ScoreMatrix][] = [];
for (const mode of SCRIPT_MODES) {
  for (const [name, matrix] of Object.entries(scores.words[mode])) matrices.push([`words.${mode}.${name}`, matrix]);
}
for (const mode of SCRIPT_MODES) {
  for (const [name, matrix] of Object.entries(scores.concepts[mode])) matrices.push([`concepts.${mode}.${name}`, matrix]);
}
for (const [name, matrix] of matrices) console.log(`  ${name.padEnd(28)} ${distribution(matrix)}`);
