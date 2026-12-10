/** The committed data, loaded once for the UI-logic tests. */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type CountriesData, type LanguageInfo, type ScoresData } from '../src/core/index.ts';

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'language-similarity');
const read = <T>(file: string): T => JSON.parse(readFileSync(join(dataDir, file), 'utf8')) as T;

export const languages = read<LanguageInfo[]>('languages.json');
export const countries = read<CountriesData>('../countries.json');
export const scores = read<ScoresData>('scores.json');
export const languageMap = new Map(languages.map((language) => [language.id, language]));
export const lang = (id: string): LanguageInfo => {
  const found = languageMap.get(id);
  if (!found) throw new Error(`no language ${id}`);
  return found;
};
