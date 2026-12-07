/**
 * Which language and metric the page starts with. DOM-free: the caller passes
 * `navigator.languages`.
 */
import { type LanguageInfo, type Metric } from '../core/data.ts';
import { languageForCldrCode } from '../core/languages.ts';

export const FALLBACK_LANGUAGE = 'en';

/** Language subtags that browsers still send in their pre-1989 form. */
const LEGACY_SUBTAGS: Readonly<Record<string, string>> = { iw: 'he', in: 'id', tl: 'fil' };

/** Regions that write Chinese in Traditional characters. */
const TRADITIONAL_CHINESE_REGIONS: readonly string[] = ['TW', 'HK', 'MO'];

/**
 * The language id for a BCP-47 tag such as `nb-NO`, `no`, `zh-TW`, `zh-Hant-HK`,
 * `sr-Cyrl-RS` or `pt-BR`; undefined when the demo does not know the language.
 */
export function languageIdForLocale(tag: string): string | undefined {
  const parts = tag.trim().split(/[-_]/);
  const primary = (parts[0] ?? '').toLowerCase();
  if (!primary) return undefined;
  const language = LEGACY_SUBTAGS[primary] ?? primary;
  let script = parts.find((part, i) => i > 0 && /^[a-z]{4}$/i.test(part));
  const region = parts.find((part, i) => i > 0 && /^([a-z]{2}|\d{3})$/i.test(part))?.toUpperCase();
  if (language === 'zh' && !script && region && TRADITIONAL_CHINESE_REGIONS.includes(region)) {
    script = 'Hant';
  }
  if (script) {
    const cased = script[0]!.toUpperCase() + script.slice(1).toLowerCase();
    const withScript = languageForCldrCode(`${language}_${cased}`);
    if (withScript) return withScript.id;
  }
  return languageForCldrCode(language)?.id;
}

export function hasAnyData(language: LanguageInfo | undefined): boolean {
  return !!language && (language.hasWords || language.hasConcepts);
}

/**
 * The first of the visitor's preferred languages that the map has data for, else English.
 */
export function defaultLanguage(
  preferred: readonly string[],
  languages: ReadonlyMap<string, LanguageInfo>,
): string {
  for (const tag of preferred) {
    const id = languageIdForLocale(tag);
    if (id && hasAnyData(languages.get(id))) return id;
  }
  return FALLBACK_LANGUAGE;
}

export function metricAvailable(metric: Metric, language: LanguageInfo | undefined): boolean {
  if (!language) return false;
  return metric === 'concepts' ? language.hasConcepts : language.hasWords;
}

/** "Similar words" when the language has a word list, otherwise "Same meaning". */
export function defaultMetric(language: LanguageInfo | undefined): Metric {
  return language && !language.hasWords && language.hasConcepts ? 'concepts' : 'words-fuzzy';
}

/**
 * The metric to show when `requested` was asked for: itself when the language has the
 * data, otherwise the nearest one that it does have. A language without any data keeps
 * the request (every country is then "no data").
 */
export function resolveMetric(requested: Metric | undefined, language: LanguageInfo | undefined): Metric {
  if (requested && metricAvailable(requested, language)) return requested;
  if (!hasAnyData(language)) return requested ?? 'words-fuzzy';
  return defaultMetric(language);
}

/** Why a metric cannot be chosen for a language, or null when it can. */
export function metricUnavailableReason(metric: Metric, language: LanguageInfo | undefined): string | null {
  if (!language || metricAvailable(metric, language)) return null;
  return metric === 'concepts'
    ? `There is no basic-meaning list for ${language.name}.`
    : `There is no word list for ${language.name}.`;
}
