/**
 * Anonymous usage statistics: what the page reports about how it is used.
 *
 * The site adds its tracker to every packaged demo and gives the page
 * `window.siteTrack` (see `src/site-track.d.ts`). This module is the whole vocabulary of
 * this page. An event says which level, how many years and which type of home were on
 * screen, and nothing else about the selection: never a street, a postcode, a block or
 * what was typed into the search field. The types below make that the only thing that
 * compiles.
 *
 * DOM-free: the caller passes `window.siteTrack` in, which is undefined in local
 * development and a function that does nothing when tracking is off.
 */
import type { Level, TypeFilter } from './data.ts';

/** The whole of what an event may say about the view. */
export interface ViewProperties {
  level: Level;
  years: number;
  type: TypeFilter;
}

export interface UsageEvents {
  /** The data arrived and the map was drawn. */
  'Map Shown': ViewProperties;
  'Level Changed': ViewProperties;
  /** The years control was let go at a new value. */
  'Years Changed': ViewProperties;
  'Type Changed': ViewProperties;
  /** A detail was opened. Which street, area or block is not sent. */
  'Detail Opened': ViewProperties;
  /** The ranking was turned round, widened to small units or opened in full. */
  'Ranking Changed': ViewProperties;
  /** The ranking was searched. Sent once per visit; never what was typed. */
  'Ranking Searched': ViewProperties;
  'Share Link Used': ViewProperties;
  /** An error message was put on screen. */
  'Error Shown': { error: 'data-load' | 'share-link'; http_status?: number | null };
}

export type UsageName = keyof UsageEvents;

/** `window.siteTrack`, as far as this page uses it. */
export type UsageSender = (event: string, properties?: Record<string, string | number | boolean | null>) => void;

/** Report one event. Never throws: statistics must not get in the way of the page. */
export function reportUsage<Name extends UsageName>(send: UsageSender | undefined, name: Name, properties: UsageEvents[Name]): void {
  try {
    send?.(name, { ...properties });
  } catch {
    // Nothing to do: the page works the same without statistics.
  }
}
