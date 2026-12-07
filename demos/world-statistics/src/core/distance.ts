/**
 * Edit distance between two keys. Works on UTF-16 code units, which is exact for every
 * key the demo produces except the handful of rare Han characters outside the Basic
 * Multilingual Plane (those count as two units).
 */

/** Plain Levenshtein distance (insertions, deletions, substitutions all cost 1). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length < b.length) [a, b] = [b, a];
  const n = b.length;
  if (n === 0) return a.length;
  let prev = new Uint16Array(n + 1);
  let cur = new Uint16Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const sub = prev[j - 1]! + (ca === b.charCodeAt(j - 1) ? 0 : 1);
      const del = prev[j]! + 1;
      const ins = cur[j - 1]! + 1;
      cur[j] = sub < del ? (sub < ins ? sub : ins) : del < ins ? del : ins;
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n]!;
}

/**
 * Spelling similarity in [0, 1]: 1 − distance / length of the longer string.
 * Two empty strings are not similar to anything (0).
 */
export function similarity(a: string, b: string): number {
  const longest = Math.max(a.length, b.length);
  if (longest === 0) return 0;
  return 1 - levenshtein(a, b) / longest;
}

/** True when the Levenshtein distance is at most `max` (cheap early exits first). */
export function withinDistance(a: string, b: string, max: number): boolean {
  if (a === b) return true;
  if (max <= 0) return false;
  if (Math.abs(a.length - b.length) > max) return false;
  return levenshtein(a, b) <= max;
}
