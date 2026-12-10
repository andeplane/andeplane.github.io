/**
 * What the page remembers between visits: the last view, and that the introduction has
 * been seen. DOM-free: the caller passes `localStorage` (or null when it is blocked).
 */
import { type Metric, METRICS } from '../core/data.ts';
import { type ScriptMode, SCRIPT_MODES } from '../core/rules.ts';
import { type RequestedState, type ViewState } from './state.ts';

export const STORAGE_KEY = 'language-map:v1';

/** The part of `Storage` that is used; a plain object can stand in for it in tests. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface Remembered {
  /** The last view (never the open detail), or null on a first visit. */
  readonly view: RequestedState | null;
  /** True once the introduction has played. */
  readonly introSeen: boolean;
}

const NOTHING: Remembered = { view: null, introSeen: false };

/** Read what was stored; anything unreadable or malformed counts as nothing. */
export function readRemembered(store: KeyValueStore | null): Remembered {
  if (!store) return NOTHING;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return NOTHING;
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (typeof data !== 'object' || data === null) return NOTHING;
    const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
    const lang = text(data.lang);
    const metric = METRICS.find((m) => m === data.metric) as Metric | undefined;
    const mode = SCRIPT_MODES.find((m) => m === data.mode) as ScriptMode | undefined;
    const via = text(data.via);
    const view: RequestedState | null = lang
      ? { lang, ...(metric ? { metric } : {}), ...(mode ? { mode } : {}), ...(via ? { via } : {}) }
      : null;
    return { view, introSeen: data.introSeen === true };
  } catch {
    return NOTHING;
  }
}

/** Store the view; failures (private mode, full or blocked storage) are ignored. */
export function remember(store: KeyValueStore | null, state: ViewState | null, introSeen: boolean): void {
  if (!store) return;
  try {
    // Without a state (a view that came from a shared link, not from the visitor), only
    // the intro flag changes and the view chosen earlier stays.
    const kept = state ?? readRemembered(store).view;
    const view = kept ? { lang: kept.lang, metric: kept.metric, mode: kept.mode, via: kept.via ?? null } : {};
    store.setItem(STORAGE_KEY, JSON.stringify({ ...view, introSeen }));
  } catch {
    // Nothing to do: the page works without it.
  }
}

/**
 * What to show first. An address that names a language wins (someone shared a view),
 * then the last visit, then the guess.
 */
export function startRequest(
  fromUrl: RequestedState,
  remembered: Remembered,
  guess: { readonly lang: string; readonly basis: string; readonly country: string | null },
): { readonly request: RequestedState; readonly source: 'url' | 'memory' | 'guess' } {
  if (fromUrl.lang) return { request: fromUrl, source: 'url' };
  if (remembered.view) return { request: { ...remembered.view, ...fromUrl }, source: 'memory' };
  const via = guess.basis === 'country' && guess.country ? { via: guess.country } : {};
  return { request: { lang: guess.lang, ...via, ...fromUrl }, source: 'guess' };
}
