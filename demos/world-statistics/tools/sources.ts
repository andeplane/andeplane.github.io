/**
 * Where the raw data comes from. Every URL is pinned to a commit, so `npm run fetch-data`
 * downloads byte-identical files until these constants are changed on purpose.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGUAGES } from '../src/core/languages.ts';

export const demoDir = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Raw downloads; gitignored. */
export const cacheDir = join(demoDir, 'data-cache');
/** All processed data; committed. Shared files (countries.json) sit directly in it. */
export const dataDir = join(demoDir, 'public', 'data');
/** The processed data of the language similarity statistic; committed. */
export const outDir = join(dataDir, 'language-similarity');

/** hermitdave/FrequencyWords, branch master, resolved 2026-12-06. */
export const FREQUENCY_WORDS_COMMIT = '525f9b560de45753a5ea01069454e72e9aa541c6';
/** nltk/nltk_data, branch gh-pages, resolved 2026-12-06 (PanLex Swadesh, January 2017). */
export const NLTK_DATA_COMMIT = '550b6625bcef1f2abff2ff770a5a0d272c9c6b2a';
/** unicode-org/cldr-json, branch main, resolved 2026-12-06 (CLDR 49). */
export const CLDR_JSON_COMMIT = '7d2b9cb11cec08f4d333ad73209deb3df0711c3b';

/** Languages whose OpenSubtitles list is too small for a `_50k` file. */
const FULL_ONLY = new Set(['af', 'br', 'eo', 'hi', 'hy', 'ja', 'kk', 'si', 'ta', 'te', 'tl', 'ur']);

export interface Source {
  /** Path below `data-cache/`. */
  readonly file: string;
  readonly url: string;
}

export function frequencySource(code: string): Source {
  const size = FULL_ONLY.has(code) ? 'full' : '50k';
  return {
    file: `freq/${code}.txt`,
    url: `https://raw.githubusercontent.com/hermitdave/FrequencyWords/${FREQUENCY_WORDS_COMMIT}/content/2018/${code}/${code}_${size}.txt`,
  };
}

export const FREQUENCY_SOURCES: readonly Source[] = LANGUAGES.filter((l) => l.freq).map((l) =>
  frequencySource(l.freq!),
);

export const PANLEX_ZIP: Source = {
  file: 'panlex/panlex_swadesh.zip',
  url: `https://raw.githubusercontent.com/nltk/nltk_data/${NLTK_DATA_COMMIT}/packages/corpora/panlex_swadesh.zip`,
};

const CLDR_BASE = `https://raw.githubusercontent.com/unicode-org/cldr-json/${CLDR_JSON_COMMIT}/cldr-json/cldr-core/supplemental`;

export const CLDR_TERRITORY_INFO: Source = {
  file: 'cldr/territoryInfo.json',
  url: `${CLDR_BASE}/territoryInfo.json`,
};

/** ISO 3166-1 alpha-2 → numeric and alpha-3 codes. */
export const CLDR_CODE_MAPPINGS: Source = {
  file: 'cldr/codeMappings.json',
  url: `${CLDR_BASE}/codeMappings.json`,
};

/** English territory names. */
export const CLDR_TERRITORY_NAMES: Source = {
  file: 'cldr/territories.en.json',
  url: `https://raw.githubusercontent.com/unicode-org/cldr-json/${CLDR_JSON_COMMIT}/cldr-json/cldr-localenames-full/main/en/territories.json`,
};

export const ALL_SOURCES: readonly Source[] = [
  ...FREQUENCY_SOURCES,
  PANLEX_ZIP,
  CLDR_TERRITORY_INFO,
  CLDR_CODE_MAPPINGS,
  CLDR_TERRITORY_NAMES,
];

/** Files of the PanLex zip that the build reads; everything else stays in the archive. */
export const PANLEX_ZIP_ROOT = 'panlex_swadesh/';
export function panlexListEntry(uid: string): string {
  return `${PANLEX_ZIP_ROOT}swadesh207/${uid}.txt`;
}
