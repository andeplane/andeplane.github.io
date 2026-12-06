/** The words the page uses for metrics and script modes. DOM-free. */
import { type LanguageInfo, type Metric, METRICS } from '../core/data.ts';
import { type ScriptMode } from '../core/rules.ts';
import { hasAnyData, metricAvailable } from './defaults.ts';

export const METRIC_LABELS: Readonly<Record<Metric, string>> = {
  'words-exact': 'Identical words',
  'words-fuzzy': 'Similar words',
  concepts: 'Same meaning',
};

export const METRIC_HELP: Readonly<Record<Metric, string>> = {
  'words-exact': 'Share of everyday words spelled the same in both languages, whatever they mean.',
  'words-fuzzy': 'Share of everyday words spelled the same or nearly the same, whatever they mean.',
  concepts: 'How alike the two languages spell their words for 207 basic meanings, like water, two, to eat.',
};

export const MODE_LABELS: Readonly<Record<ScriptMode, string>> = {
  translit: 'Romanized',
  native: 'Own script only',
};

export const MODE_HELP: Readonly<Record<ScriptMode, string>> = {
  translit: 'Every word is converted to Latin letters first, so all languages can be compared.',
  native: 'Words are compared as written. Countries that use a different script are greyed out.',
};

/** What the two kinds of data are called in a sentence. */
export function dataNoun(metric: Metric): string {
  return metric === 'concepts' ? 'basic-meaning list' : 'word list';
}

/**
 * The line under the metric control: what the chosen metric measures, plus why some
 * options are switched off for this language.
 */
export function metricHelp(metric: Metric, language: LanguageInfo | undefined): string {
  if (!language) return METRIC_HELP[metric];
  if (!hasAnyData(language)) {
    return `There is no data for ${language.name}: neither a word list nor a basic-meaning list.`;
  }
  const off = METRICS.filter((m) => !metricAvailable(m, language));
  if (off.length === 0) return METRIC_HELP[metric];
  const reason = off.includes('concepts')
    ? `${language.name} has no basic-meaning list, so “Same meaning” is switched off.`
    : `${language.name} has no word list, so the two word measures are switched off.`;
  return `${METRIC_HELP[metric]} ${reason}`;
}

/** "Similar words, Romanized": the current comparison in a few words. */
export function comparisonLabel(metric: Metric, mode: ScriptMode): string {
  return `${METRIC_LABELS[metric]}, ${mode === 'translit' ? 'Romanized' : 'own script only'}`;
}
