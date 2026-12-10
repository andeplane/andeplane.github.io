/**
 * Anonymous usage statistics: what the page reports about how it is used.
 *
 * The site adds its tracker to every packaged demo and gives the page
 * `window.siteTrack` (see `src/site-track.d.ts`). This module is the whole vocabulary of
 * this page: every event it can send and the values each may carry. The values are
 * typed as ids, codes and fixed words on purpose, so that nothing a visitor types (the
 * search fields of the gallery, the ranking and the language picker) and no free text
 * can be sent by accident.
 *
 * DOM-free: the caller passes `window.siteTrack` in, which is undefined in local
 * development and a function that does nothing when tracking is off.
 */
import type { Metric } from '../core/data.ts';
import type { ScriptMode } from '../core/rules.ts';

/** How a statistic came to be opened. */
export type OpenedHow =
  /** A card of the gallery. */
  | 'gallery'
  /** "Continue" or "Newest" at the top of the gallery. */
  | 'continue'
  | 'newest'
  /** The list of maps inside a statistic. */
  | 'switcher'
  /** The arrows next to it. */
  | 'next'
  | 'previous'
  /** The address named it: a shared link, a bookmark, a reload. */
  | 'link'
  /** The browser's Back or Forward button. */
  | 'history';

/** How the language on the map came to be the one it is. */
export type LanguageSource =
  /** Guessed for a first visit (see `basis`). */
  | 'detected'
  /** The view of the last visit, kept in this browser. */
  | 'remembered'
  /** The address named it: a shared link. */
  | 'link'
  /** Chosen in the picker (see `picked` and `searched`). */
  | 'picker'
  /** One of the national languages of the country picked before. */
  | 'country-language'
  /** A one-tap offer under the question ("See it from Spanish"). */
  | 'offer'
  /** "Compare from …" in the detail of a country or a language. */
  | 'compare-from';

export interface UsageEvents {
  /** A statistic was put on the map. */
  'Statistic Opened': {
    /** The statistic's id, such as `life-expectancy`. */
    statistic: string;
    kind: 'value' | 'language-similarity';
    /** Category id, such as `health`. */
    category: string;
    how: OpenedHow;
    /** The series it opened with, for a statistic with filters: option ids such as `women` or `coal.per-person`. */
    series?: string;
  };
  /** A filter of a statistic was changed. */
  'Filter Changed': {
    statistic: string;
    /** The filter's id, such as `sex`. */
    dimension: string;
    /** The option chosen, such as `women`. */
    option: string;
    /** The series now on screen. */
    series: string;
  };
  /** The gallery was shown: on arrival, or coming back from a statistic. */
  'Gallery Shown': { how: 'link' | 'back' | 'history'; statistics: number };
  /** The gallery (or the switcher) was narrowed. Never what was typed: only that a search was made. */
  'Gallery Filtered': { filter: 'category' | 'search'; category: string | null; where: 'gallery' | 'switcher' };
  'Switcher Opened': { statistic: string };
  /** The visitor said which country is theirs. The country itself is not sent. */
  'Home Country Set': { statistic: string; how: 'chosen' | 'reset' };
  /** The ranking of a statistic was searched. Sent once per statistic; never what was typed. */
  'Ranking Searched': { statistic: string };
  'Source Opened': { statistic: string };
  'Language Selected': {
    /** Language id, such as `nb`. */
    language: string;
    how: LanguageSource;
    /** Country code the language was reached through, such as `MX`. */
    via_country: string | null;
    metric: Metric;
    mode: ScriptMode;
    /** For `detected`: what the guess rested on. */
    basis?: 'browser' | 'country' | 'fallback';
    /** For `picker`: whether a language or a country was picked. */
    picked?: 'language' | 'country';
    /** For `picker`: whether anything had been typed. Never what was typed. */
    searched?: boolean;
  };
  'Measure Changed': { metric: Metric; from: 'control' | 'nudge' | 'detail'; language: string };
  'Script Mode Changed': { mode: ScriptMode; from: 'control' | 'detail' | 'ranking'; language: string };
  /** A country's detail was opened: on the map, or from a list of a statistic. */
  'Country Opened': {
    country: string;
    from: 'map' | 'ranking' | 'highlight' | 'neighbour';
    statistic: string;
    /** On the language map: the selected language. */
    language?: string;
  };
  /** The words shared with another language were opened. */
  'Comparison Opened': {
    language: string;
    compared_language: string;
    from: 'ranking' | 'highlight' | 'detail';
    /** For `ranking`: the row's place in the list, from 1. */
    rank?: number;
  };
  'Ranking Expanded': { expanded: boolean; statistic: string; language?: string };
  'Share Link Used': {
    from: 'masthead' | 'share-section';
    outcome: 'shared' | 'copied';
    statistic: string;
    /** The series on screen, for a statistic with filters. */
    series?: string;
  };
  'Picture Saved': { outcome: 'shared' | 'saved'; statistic: string; series?: string };
  /** The opening of a first visit ran to its end, or was cut short by a touch, key or scroll. */
  'Intro Finished': { outcome: 'completed' | 'skipped'; seconds: number };
  'How It Works Opened': Record<string, never>;
  /** An error message was put on screen. */
  'Error Shown': {
    error: 'data-load' | 'map-load' | 'word-lists' | 'picture' | 'share-link' | 'gallery-map';
    /** For `data-load`: the HTTP status, when there was one. */
    http_status?: number | null;
    /** The statistic whose data or map could not be loaded. */
    statistic?: string;
  };
}

export type UsageName = keyof UsageEvents;

/** `window.siteTrack`, as far as this page uses it. */
export type UsageSender = (event: string, properties?: Record<string, string | number | boolean | null>) => void;

/** Report one event. Never throws: statistics must not get in the way of the page. */
export function reportUsage<Name extends UsageName>(
  send: UsageSender | undefined,
  name: Name,
  properties: UsageEvents[Name],
): void {
  try {
    send?.(name, properties);
  } catch {
    // Nothing to do: the page works the same without statistics.
  }
}
