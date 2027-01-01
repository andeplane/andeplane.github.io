/**
 * Which chapters the reader has finished, kept in this browser only.
 *
 * Storage can be unavailable or full (private windows, embedded views), so every read
 * and write is guarded and the series works without it: nothing is then remembered.
 */
const KEY = 'to-orbit.progress.v1';

export function finished(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []);
  } catch {
    return new Set();
  }
}

/** Marks a chapter finished. Returns true if it was not finished before. */
export function finish(slug: string): boolean {
  const done = finished();
  if (done.has(slug)) return false;
  done.add(slug);
  try {
    localStorage.setItem(KEY, JSON.stringify([...done]));
  } catch {
    // Not remembered; the page still works.
  }
  return true;
}
