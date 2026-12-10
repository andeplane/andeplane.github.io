/**
 * Everything the page derives from the scores: the colour of each country, the ranked
 * list of languages, and the rows of a country's detail. DOM-free.
 */
import { bestMatchForCountry } from '../core/countries.ts';
import { type CountriesData, type CountryInfo, type LanguageInfo, type Metric, type ScoresData, pairScore } from '../core/data.ts';
import { type ScriptMode } from '../core/rules.ts';
import { sameScriptGroup } from '../core/scripts.ts';
import { metricAvailable } from './defaults.ts';
import { type Shade, SHADE_NONE, SHADE_SELF, shadeForScore } from './scale.ts';

export type LanguageMap = ReadonlyMap<string, LanguageInfo>;

/** Why a pair of languages has no score, in the words the page shows. */
export type NoScoreReason = 'no-data' | 'no-data-selected' | 'different-script' | 'too-few-concepts';

export function noScoreReason(
  selected: LanguageInfo | undefined,
  other: LanguageInfo | undefined,
  metric: Metric,
  mode: ScriptMode,
): NoScoreReason {
  if (!metricAvailable(metric, other)) return 'no-data';
  if (!metricAvailable(metric, selected)) return 'no-data-selected';
  if (mode === 'native' && selected && other && !sameScriptGroup(selected.script, other.script)) {
    return 'different-script';
  }
  return 'too-few-concepts';
}

export function noScoreText(reason: NoScoreReason, metric: Metric, selectedName: string): string {
  switch (reason) {
    case 'no-data':
      return 'no data';
    case 'no-data-selected':
      return `no data for ${selectedName}`;
    case 'different-script':
      return 'different script';
    case 'too-few-concepts':
      return metric === 'concepts' ? 'too few shared meanings' : 'no score';
  }
}

export interface CountryShade {
  readonly shade: Shade;
  /** The best-scoring language of the country and its score; null when none has a score. */
  readonly best: { readonly languageId: string; readonly score: number } | null;
}

/**
 * The colour of one country: "your language" when it speaks the selected language,
 * otherwise the class of its best-scoring language, otherwise "no data".
 */
export function countryShade(
  country: CountryInfo,
  selectedId: string,
  scores: ScoresData,
  metric: Metric,
  mode: ScriptMode,
): CountryShade {
  const best = bestMatchForCountry(scores, country.languages, selectedId, metric, mode);
  if (country.languages.includes(selectedId)) {
    return { shade: SHADE_SELF, best: best ?? null };
  }
  return best ? { shade: shadeForScore(best.score, metric), best } : { shade: SHADE_NONE, best: null };
}

/** The shade of every country, keyed by country code. */
export function shadeCountries(
  countries: CountriesData,
  selectedId: string,
  scores: ScoresData,
  metric: Metric,
  mode: ScriptMode,
): Map<string, CountryShade> {
  const out = new Map<string, CountryShade>();
  for (const [code, country] of Object.entries(countries)) {
    out.set(code, countryShade(country, selectedId, scores, metric, mode));
  }
  return out;
}

/**
 * The countries to name first for the languages that are national in many places. The
 * data has no population figures, and "Anguilla, Antigua & Barbuda, Ascension Island and
 * 90 more" tells nobody where English is spoken.
 */
export const LEAD_COUNTRIES: Readonly<Record<string, readonly string[]>> = {
  en: ['GB', 'US', 'IN'],
  fr: ['FR', 'CD', 'CA'],
  es: ['ES', 'MX', 'CO'],
  pt: ['PT', 'BR', 'AO'],
  ar: ['EG', 'SA', 'DZ'],
  ru: ['RU', 'BY', 'KZ'],
  de: ['DE', 'AT', 'CH'],
  nl: ['NL', 'BE', 'SR'],
  it: ['IT', 'CH', 'SM'],
  sw: ['TZ', 'KE', 'UG'],
  ms: ['MY', 'BN', 'SG'],
  'zh-Hans': ['CN', 'SG'],
  'zh-Hant': ['TW', 'HK', 'MO'],
  sv: ['SE', 'FI', 'AX'],
  el: ['GR', 'CY'],
  tr: ['TR', 'CY'],
  ko: ['KR', 'KP'],
  fa: ['IR', 'AF'],
  ro: ['RO', 'MD'],
  sq: ['AL', 'XK'],
  sr: ['RS', 'BA'],
  nb: ['NO', 'SJ', 'BV'],
};

/**
 * Where the languages that are national nowhere (by CLDR's list) are at home: the country
 * used for distances, and the words shown instead of "not a national language".
 */
export const REGIONAL_HOMES: Readonly<Record<string, { readonly country: string; readonly text: string }>> = {
  af: { country: 'ZA', text: 'a regional language of South Africa and Namibia' },
  br: { country: 'FR', text: 'a regional language of Brittany, France' },
  eu: { country: 'ES', text: 'a regional language of the Basque Country' },
  gl: { country: 'ES', text: 'a regional language of Galicia, Spain' },
  eo: { country: '', text: 'a constructed language, national nowhere' },
};

/** The country a language is most at home in, or null. */
export function homeCountry(languageId: string, byLanguage: ReadonlyMap<string, readonly string[]>): string | null {
  return byLanguage.get(languageId)?.[0] ?? (REGIONAL_HOMES[languageId]?.country || null);
}

/** "Sweden, Finland and 1 more", or where a language without a country is spoken. */
export function spokenIn(languageId: string, countryNames: readonly string[], max: number): string {
  if (countryNames.length > 0) return summarizeNames(countryNames, max, '');
  return REGIONAL_HOMES[languageId]?.text ?? 'not a national language anywhere';
}

/**
 * Country codes per language id: the lead countries of the language, then the countries
 * where it is listed first, then the others, each group by English name.
 */
export function countriesByLanguage(countries: CountriesData): Map<string, string[]> {
  const entries = new Map<string, { code: string; group: number; name: string }[]>();
  for (const [code, country] of Object.entries(countries)) {
    country.languages.forEach((id, position) => {
      let list = entries.get(id);
      if (!list) entries.set(id, (list = []));
      const lead = LEAD_COUNTRIES[id]?.indexOf(code) ?? -1;
      // Leads keep their given order (groups -3, -2, -1); then first language; then the rest.
      list.push({ code, group: lead >= 0 ? lead - 10 : Math.min(position, 1), name: country.name });
    });
  }
  const out = new Map<string, string[]>();
  for (const [id, list] of entries) {
    list.sort((a, b) => a.group - b.group || a.name.localeCompare(b.name, 'en'));
    out.set(id, list.map((entry) => entry.code));
  }
  return out;
}

/** "Norway", "Canada, France and 27 more", or the fallback when the list is empty. */
export function summarizeNames(names: readonly string[], max: number, empty: string): string {
  if (names.length === 0) return empty;
  if (names.length <= max) return names.join(', ');
  return `${names.slice(0, max).join(', ')} and ${names.length - max} more`;
}

export interface RankingRow {
  readonly language: LanguageInfo;
  readonly score: number;
  readonly shade: Shade;
  /** Codes of the countries where it is a national language. */
  readonly countryCodes: readonly string[];
}

/**
 * Every language with a score against the selected one for this metric and mode, most
 * similar first (ties by English name). The selected language itself is left out.
 */
export function rankLanguages(
  languages: readonly LanguageInfo[],
  scores: ScoresData,
  selectedId: string,
  metric: Metric,
  mode: ScriptMode,
  byLanguage: ReadonlyMap<string, readonly string[]>,
): RankingRow[] {
  const rows: RankingRow[] = [];
  for (const language of languages) {
    if (language.id === selectedId) continue;
    const score = pairScore(scores, metric, mode, selectedId, language.id);
    if (score === null) continue;
    rows.push({
      language,
      score,
      shade: shadeForScore(score, metric),
      countryCodes: byLanguage.get(language.id) ?? [],
    });
  }
  rows.sort((a, b) => b.score - a.score || a.language.name.localeCompare(b.language.name, 'en'));
  return rows;
}

export interface CountryLanguageRow {
  readonly language: LanguageInfo;
  /** True for the selected language itself. */
  readonly isSelected: boolean;
  readonly score: number | null;
  readonly shade: Shade;
  /** Set when `score` is null. */
  readonly reason: NoScoreReason | null;
  /** True for the language that gives the country its colour. */
  readonly isBest: boolean;
}

/** The languages of a country as the detail lists them, in the country's own order. */
export function countryLanguageRows(
  country: CountryInfo,
  selectedId: string,
  languages: LanguageMap,
  scores: ScoresData,
  metric: Metric,
  mode: ScriptMode,
): CountryLanguageRow[] {
  const best = bestMatchForCountry(scores, country.languages, selectedId, metric, mode);
  const selected = languages.get(selectedId);
  const rows: CountryLanguageRow[] = [];
  for (const id of country.languages) {
    const language = languages.get(id);
    if (!language) continue;
    const isSelected = id === selectedId;
    const score = pairScore(scores, metric, mode, selectedId, id);
    rows.push({
      language,
      isSelected,
      score,
      shade: isSelected ? SHADE_SELF : shadeForScore(score, metric),
      reason: score === null && !isSelected ? noScoreReason(selected, language, metric, mode) : null,
      isBest: best?.languageId === id,
    });
  }
  return rows;
}

/**
 * The language whose examples a country's detail shows: the requested one when it is one
 * of the country's languages, else the best match that is not the selected language
 * itself, else the best match, else the first language.
 */
export function detailLanguage(rows: readonly CountryLanguageRow[], requested: string | null): CountryLanguageRow | null {
  const wanted = requested ? rows.find((row) => row.language.id === requested) : undefined;
  if (wanted) return wanted;
  const scored = rows.filter((row) => !row.isSelected && row.score !== null);
  scored.sort((a, b) => b.score! - a.score!);
  return scored[0] ?? rows.find((row) => row.isBest) ?? rows[0] ?? null;
}
