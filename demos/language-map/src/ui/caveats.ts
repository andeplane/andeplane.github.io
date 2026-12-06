/**
 * The honest small print, placed where it matters: next to the language or the pair it
 * is about. The facts are the README's known limitations. DOM-free.
 */
import { type LanguageInfo, type Metric } from '../core/data.ts';
import { type ScriptMode } from '../core/normalize.ts';

const isWordMetric = (metric: Metric) => metric !== 'concepts';
const CHINESE: readonly string[] = ['zh-Hans', 'zh-Hant'];

/** Word lists built from under 150 000 running words of subtitles. */
const SMALL_CORPORA: readonly string[] = ['kk', 'hy', 'br', 'fil', 'te', 'ta'];

/** Below this many stored words a list is short enough to say so. */
const SHORT_LIST = 3000;

/**
 * Why a language's scores for this metric deserve less trust, or null. One sentence,
 * starting with a capital, without the language name.
 */
export function lowConfidence(language: LanguageInfo, metric: Metric): string | null {
  if (isWordMetric(metric)) {
    if (!language.hasWords) return null;
    if (language.id === 'vi') {
      return `Vietnamese is written syllable by syllable, so its list holds only ${language.wordCount} common "words". Its word scores are low-confidence.`;
    }
    if (language.id === 'th') {
      return 'Thai subtitles are split at spaces, so many entries are phrases rather than words. Its word scores are less reliable.';
    }
    if (language.id === 'ja') {
      return 'The Japanese list is split into stems and single characters. Its word scores are less reliable.';
    }
    if (language.wordCount < SHORT_LIST) {
      return `The word list is short (${language.wordCount} words), so its word scores are low-confidence.`;
    }
    if (SMALL_CORPORA.includes(language.id)) {
      return 'The word list comes from a small set of subtitles, so its rarer words are noisy.';
    }
    return null;
  }
  if (!language.hasConcepts) return null;
  if (language.id === 'lo') {
    return 'Lao has only a Latin transcription of its list, so it can be compared in Romanized mode only.';
  }
  if (language.conceptCount < 150) {
    return `Only ${language.conceptCount} of the 207 basic meanings have a word in this list.`;
  }
  return null;
}

function isPair(a: string, b: string, first: readonly string[], second: readonly string[]): boolean {
  return (first.includes(a) && second.includes(b)) || (first.includes(b) && second.includes(a));
}

/** Notes about one pair of languages under the current metric and mode. */
export function pairNotes(a: string, b: string, metric: Metric, mode: ScriptMode): string[] {
  const notes: string[] = [];
  if (isPair(a, b, ['ja'], CHINESE)) {
    if (isWordMetric(metric) && mode === 'translit') {
      notes.push(
        'Japanese and Chinese look similar here only because Romanized mode gives kanji their Chinese readings. The two share written characters, not spoken words: "Same meaning", which reads Japanese from kana, puts them near zero.',
      );
    } else if (isWordMetric(metric)) {
      notes.push('Japanese and Chinese share written characters here, not spoken words.');
    } else if (mode === 'native') {
      notes.push('Japanese and Chinese share written characters here, not spoken words. In Romanized mode, which reads Japanese from kana, the same comparison is near zero.');
    }
  }
  if (isPair(a, b, ['hi'], ['ur']) && isWordMetric(metric)) {
    notes.push(
      mode === 'translit'
        ? 'Hindi and Urdu are close to one spoken language, but Devanagari and the Arabic script romanize differently, so most of their shared words are missed.'
        : 'Hindi and Urdu are close to one spoken language written in two scripts, so they cannot be compared in their own scripts.',
    );
  }
  if (isPair(a, b, ['yue'], CHINESE) && metric === 'concepts' && mode === 'translit') {
    notes.push('Romanized mode reads Cantonese characters with Mandarin sounds, so Cantonese looks closer to Mandarin than it sounds.');
  }
  if (isPair(a, b, ['zh-Hans'], ['zh-Hant']) && mode === 'native') {
    notes.push('Simplified and Traditional characters are compared as written, without converting one into the other.');
  }
  if (isPair(a, b, ['fil'], ['en']) && isWordMetric(metric)) {
    notes.push('Filipino subtitles mix in a lot of English, which raises this score.');
  }
  return notes;
}

/** Notes shown under the map for the selected language. */
export function selectionNotes(language: LanguageInfo, metric: Metric, mode: ScriptMode): string[] {
  const notes: string[] = [];
  const id = language.id;
  if (id === 'ja') notes.push(...pairNotes('ja', 'zh-Hans', metric, mode));
  else if (CHINESE.includes(id)) notes.push(...pairNotes(id, 'ja', metric, mode));
  if (id === 'hi') notes.push(...pairNotes('hi', 'ur', metric, mode));
  if (id === 'ur') notes.push(...pairNotes('ur', 'hi', metric, mode));
  if (id === 'yue') notes.push(...pairNotes('yue', 'zh-Hans', metric, mode));
  const confidence = lowConfidence(language, metric);
  if (confidence) notes.push(confidence);
  return notes;
}

/** The standing caveat of the word lists, shown with every set of word examples. */
export const SUBTITLE_NOTE =
  'The word lists come from film and TV subtitles, so names and borrowed words are among them, and a match says nothing about meaning.';
