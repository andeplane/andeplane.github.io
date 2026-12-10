/**
 * What the atlas remembers between visits, in this browser only: the statistic looked at
 * last ("continue where you left off"), the country the visitor said they are in, and
 * that the opening has played. DOM-free: the caller passes `localStorage`, or null when
 * it is blocked.
 *
 * The language map keeps its own last view (language, measure, script) under the key it
 * has always used, `language-map:v1` (see `src/ui/memory.ts`), so visitors of the old
 * Language Similarity Map keep theirs.
 */
import { type KeyValueStore, readRemembered } from '../ui/memory.ts';
import { LANGUAGE_SIMILARITY_ID } from './registry.ts';

export const ATLAS_KEY = 'world-statistics:v1';

export interface AtlasMemory {
  /** The id of the statistic looked at last, or null. */
  readonly last: string | null;
  /** The country the visitor chose as theirs (alpha-2), or null: then the time zone decides. */
  readonly home: string | null;
  /** True once the opening has played. */
  readonly introSeen: boolean;
}

const NOTHING: AtlasMemory = { last: null, home: null, introSeen: false };

/**
 * Read what was stored; anything unreadable counts as nothing. A browser that only knows
 * the old Language Similarity Map is treated as having looked at the language map last.
 */
export function readAtlasMemory(store: KeyValueStore | null): AtlasMemory {
  if (!store) return NOTHING;
  try {
    const raw = store.getItem(ATLAS_KEY);
    if (raw) {
      const data = JSON.parse(raw) as Record<string, unknown> | null;
      if (typeof data === 'object' && data !== null) {
        const text = (value: unknown) => (typeof value === 'string' && value ? value : null);
        const home = text(data.home);
        return { last: text(data.last), home: home && /^[A-Z]{2}$/.test(home) ? home : null, introSeen: data.introSeen === true };
      }
    }
  } catch {
    // Fall through to the old key.
  }
  const old = readRemembered(store);
  return { last: old.view ? LANGUAGE_SIMILARITY_ID : null, home: null, introSeen: old.introSeen };
}

/** Store a change; failures (private mode, full or blocked storage) are ignored. */
export function writeAtlasMemory(store: KeyValueStore | null, patch: Partial<AtlasMemory>): void {
  if (!store) return;
  try {
    store.setItem(ATLAS_KEY, JSON.stringify({ ...readAtlasMemory(store), ...patch }));
  } catch {
    // Nothing to do: the page works without it.
  }
}
