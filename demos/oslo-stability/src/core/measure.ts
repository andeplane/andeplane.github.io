/**
 * The one measure of the page and its second reading, both worked out from a histogram:
 *
 * - how many homes changed hands in the last N years: the homes whose latest registered
 *   transfer is less than N whole years old, `H[0] + … + H[N - 1]`;
 * - the median years since the latest transfer, interpolated inside the year that holds
 *   the middle home.
 *
 * DOM-free.
 */
import { type Histogram, LAST_BIN, type Tally } from './data.ts';

export const MIN_YEARS = 1;
export const MAX_YEARS = 20;
export const DEFAULT_YEARS = 10;

/** Homes in a histogram. */
export function homes(h: Histogram): number {
  let sum = 0;
  for (const value of h) sum += value;
  return sum;
}

/** Homes whose latest transfer was within the last `years` whole years. */
export function changedWithin(h: Histogram, years: number): number {
  let sum = 0;
  const end = Math.min(years, h.length);
  for (let k = 0; k < end; k++) sum += h[k]!;
  return sum;
}

export interface Reading {
  /** Homes that changed hands within the years asked for. */
  readonly changed: number;
  /** Homes counted. */
  readonly n: number;
  /** `changed / n`, 0…1. */
  readonly share: number;
}

/** The measure for one group of homes; null when it holds none. */
export function reading(tally: Tally | null, years: number): Reading | null {
  if (!tally) return null;
  const n = homes(tally.h) + tally.o;
  if (n === 0) return null;
  // Homes with no transfer since 2006 never count as changed hands: the control stops at 20 years.
  const changed = changedWithin(tally.h, years);
  return { changed, n, share: changed / n };
}

export interface Median {
  /** Years since the latest transfer of the middle home. */
  readonly years: number;
  /**
   * True when only a lower bound is known: the middle home is in the last bin ("60 or
   * more"), or among the homes with no transfer since the register began ("more than 19").
   */
  readonly open: boolean;
}

/**
 * The median years since the latest transfer. The file gives whole years only, so the
 * middle home is placed inside its year as if that year's homes were spread evenly.
 * `registerYears` is how many whole years ago the register of co-op shares began: homes
 * without a transfer since then are older than that, by an unknown amount, so a median
 * that does not fall before that point can only be given as "more than".
 */
export function median(tally: Tally | null, registerYears: number): Median | null {
  if (!tally) return null;
  const { h, o } = tally;
  const n = homes(h) + o;
  if (n === 0) return null;
  const half = n / 2;
  if (o > 0 && changedWithin(h, registerYears) < half) return { years: registerYears, open: true };
  let before = 0;
  for (let k = 0; k < h.length; k++) {
    const here = h[k]!;
    if (here > 0 && before + here >= half) {
      if (k >= LAST_BIN) return { years: LAST_BIN, open: true };
      return { years: k + (half - before) / here, open: false };
    }
    before += here;
  }
  return { years: LAST_BIN, open: true };
}

/** A share in whole percent. */
export function percent(share: number): number {
  return Math.round(share * 100);
}

export interface Nudge {
  /** The share as it is, in whole percent. */
  readonly from: number;
  /** The share with one home more (or, when every home is counted already, one fewer). */
  readonly to: number;
  readonly direction: 'more' | 'fewer';
}

/** What one home more among those that changed hands would do to the percentage. */
export function oneMore(changed: number, n: number): Nudge | null {
  if (n <= 0) return null;
  const direction = changed < n ? 'more' : 'fewer';
  const moved = direction === 'more' ? changed + 1 : changed - 1;
  return { from: percent(changed / n), to: percent(moved / n), direction };
}

export interface Bar {
  /** The bar covers transfers from `from` to `to` years ago (`to` is null for the open last bar). */
  readonly from: number;
  readonly to: number | null;
  readonly homes: number;
  /** The part of them inside the last N years. */
  readonly within: number;
}

/** The histogram in bars of `width` years, with the open last bin as a bar of its own. */
export function bars(h: Histogram, years: number, width = 5): Bar[] {
  const out: Bar[] = [];
  for (let from = 0; from < LAST_BIN; from += width) {
    let total = 0;
    let within = 0;
    for (let k = from; k < from + width && k < LAST_BIN; k++) {
      const here = h[k] ?? 0;
      total += here;
      if (k < years) within += here;
    }
    out.push({ from, to: Math.min(from + width, LAST_BIN), homes: total, within });
  }
  out.push({ from: LAST_BIN, to: null, homes: h[LAST_BIN] ?? 0, within: 0 });
  return out;
}
