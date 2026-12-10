/**
 * Which languages belong to a country, and how a country is scored against the selected
 * language.
 */
import { type Metric, type ScoresData, pairScore } from './data.ts';
import { languageForCldrCode } from './languages.ts';
import { type ScriptMode } from './normalize.ts';

/** One entry of CLDR's `territoryInfo.<territory>.languagePopulation`. */
export interface CldrLanguagePopulation {
  readonly _populationPercent: string;
  readonly _officialStatus?: string;
}

/** CLDR statuses that make a language a country language. `official_regional` does not. */
export const COUNTRY_LANGUAGE_STATUSES: readonly string[] = ['official', 'de_facto_official'];

/**
 * The CLDR language codes that count as a country's languages: those that are official
 * or de-facto official nationwide, largest share of the population first; when there is
 * none, the single most widely spoken language. Ties keep CLDR's order.
 */
export function countryLanguageCodes(
  languagePopulation: Readonly<Record<string, CldrLanguagePopulation>> | undefined,
): string[] {
  const entries = Object.entries(languagePopulation ?? {})
    .filter(([code]) => code !== 'und')
    .map(([code, info], order) => ({
      code,
      order,
      percent: Number.parseFloat(info._populationPercent) || 0,
      official: COUNTRY_LANGUAGE_STATUSES.includes(info._officialStatus ?? ''),
    }))
    .sort((a, b) => b.percent - a.percent || a.order - b.order);
  const official = entries.filter((e) => e.official);
  if (official.length > 0) return official.map((e) => e.code);
  return entries.slice(0, 1).map((e) => e.code);
}

/**
 * The same as language ids of the curated table, in the same order, without duplicates
 * (CLDR lists `nb` and `no`, `sr` and `sr_Latn`, … separately). Throws on a code the
 * table does not know, so that a CLDR update cannot silently drop a language.
 */
export function countryLanguageIds(
  languagePopulation: Readonly<Record<string, CldrLanguagePopulation>> | undefined,
): string[] {
  const ids: string[] = [];
  for (const code of countryLanguageCodes(languagePopulation)) {
    const spec = languageForCldrCode(code);
    if (!spec) throw new Error(`CLDR language code "${code}" is not in the language table`);
    if (!ids.includes(spec.id)) ids.push(spec.id);
  }
  return ids;
}

export interface BestMatch {
  /** The country language that is most similar to the selected language. */
  readonly languageId: string;
  readonly score: number;
}

/**
 * Best-match rule: a country takes the highest score among its languages. Languages
 * without a score for this metric and mode are skipped; null when none has one. Ties go
 * to the language listed first (the more widely spoken one).
 */
export function bestMatch(
  countryLanguages: readonly string[],
  score: (languageId: string) => number | null,
): BestMatch | null {
  let best: BestMatch | null = null;
  for (const languageId of countryLanguages) {
    const value = score(languageId);
    if (value === null) continue;
    if (!best || value > best.score) best = { languageId, score: value };
  }
  return best;
}

/** `bestMatch` against the committed score matrices. */
export function bestMatchForCountry(
  scores: ScoresData,
  countryLanguages: readonly string[],
  selectedLanguageId: string,
  metric: Metric,
  mode: ScriptMode,
): BestMatch | null {
  return bestMatch(countryLanguages, (id) => pairScore(scores, metric, mode, selectedLanguageId, id));
}
