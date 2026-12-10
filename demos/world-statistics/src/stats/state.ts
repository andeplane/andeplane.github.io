/**
 * The address of the atlas: which view is open, and everything that decides what it
 * shows, so that any view can be shared and Back and Forward work. DOM-free: callers pass
 * `location.search` in and get a query string back.
 *
 *   (nothing)                              the gallery
 *   ?category=health                       the gallery, one category
 *   ?stat=life-expectancy                  a statistic
 *   ?stat=life-expectancy&sex=women        … one of its series (a filter; defaults are left out)
 *   ?stat=life-expectancy&country=MX       … with a country's detail open
 *   ?stat=language-similarity&lang=nb&metric=similar&script=romanized&via=NO&country=SE&detail=sv
 *                                          the language map; its own parameters are read
 *                                          and written by `src/ui/state.ts`
 *   ?lang=nb&metric=similar                an address of the old Language Similarity Map:
 *                                          opens the language map
 *
 * What a visitor types into the gallery's search field is deliberately not in the
 * address: the site's usage statistics record the page address, and typed text must
 * never reach them. It is kept in the history entry instead, so Back still restores it.
 */
import { categoryById } from './categories.ts';
import { LANGUAGE_SIMILARITY_ID, findStatistic } from './registry.ts';
import type { Statistic } from './types.ts';

/** What an address asks for, before it is checked against the registry. */
export interface AtlasRequest {
  /** The statistic id as written (after the old-address rule), or null. */
  readonly stat: string | null;
  readonly category: string | null;
  /** The focused country, upper-case, or null. */
  readonly country: string | null;
  /** True when the address is one of the old Language Similarity Map (`?lang=…` without `stat`). */
  readonly legacy: boolean;
}

export function parseAtlasQuery(search: string): AtlasRequest {
  const params = new URLSearchParams(search);
  const text = (name: string): string | null => params.get(name)?.trim() || null;
  let stat = text('stat')?.toLowerCase() ?? null;
  let legacy = false;
  if (!stat && text('lang')) {
    stat = LANGUAGE_SIMILARITY_ID;
    legacy = true;
  }
  return { stat, category: text('category')?.toLowerCase() ?? null, country: text('country')?.toUpperCase() ?? null, legacy };
}

export type Route =
  | {
      readonly view: 'gallery';
      /** A known category id, or null for all. */
      readonly category: string | null;
      /** The statistic id the address asked for when there is no such statistic (any more). */
      readonly missing: string | null;
    }
  | { readonly view: 'stat'; readonly stat: Statistic; readonly country: string | null };

/** The view an address leads to. An unknown or retired statistic leads to the gallery, which says so. */
export function resolveRoute(request: AtlasRequest, stats: readonly Statistic[]): Route {
  if (request.stat) {
    const stat = findStatistic(request.stat, stats);
    if (stat) return { view: 'stat', stat, country: request.country };
    return { view: 'gallery', category: null, missing: request.stat };
  }
  return { view: 'gallery', category: categoryById(request.category)?.id ?? null, missing: null };
}

/** The gallery's query string: empty, or `?category=health`. */
export function galleryQuery(category: string | null): string {
  return category && categoryById(category) ? `?category=${encodeURIComponent(category)}` : '';
}

/**
 * The query string of a value statistic: `?stat=life-expectancy&sex=women&country=MX`.
 * `filters` are the chosen options that are not the default (`selectionParams`).
 */
export function valueQuery(stat: string, country: string | null, filters: readonly (readonly [string, string])[] = []): string {
  const params = new URLSearchParams();
  params.set('stat', stat);
  for (const [dimension, option] of filters) params.set(dimension, option);
  if (country) params.set('country', country);
  return `?${params.toString()}`;
}

/**
 * The query string of the language map: `stat` first, then the language map's own
 * parameters as `src/ui/state.ts` writes them (`languageQuery` is its `toQuery` result).
 */
export function withStatistic(stat: string, languageQuery: string): string {
  const params = new URLSearchParams(languageQuery);
  params.delete('stat');
  const rest = params.toString();
  return `?stat=${encodeURIComponent(stat)}${rest ? `&${rest}` : ''}`;
}

/**
 * The address of the same view on another statistic: the focused country is kept (both
 * kinds have a country detail), everything that belongs to the old statistic is dropped,
 * its filters included.
 */
export function switchQuery(target: Statistic, country: string | null): string {
  return valueQuery(target.id, country);
}
