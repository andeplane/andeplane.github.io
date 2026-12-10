/**
 * Everything the page derives from the numbers of a value statistic: the ranking, a
 * country's place in it and its neighbours, and how two values compare. DOM-free.
 */
import type { AtlasCountries } from './countries.ts';
import { formatNumber, formatValue, ordinal } from './format.ts';
import type { Direction, ValueFormat } from './types.ts';

export interface RankedCountry {
  readonly code: string;
  readonly name: string;
  readonly value: number;
  /** 1 for the highest value. Countries that show the same number share a rank; the next rank is skipped. */
  readonly rank: number;
  /** True when another country shares the rank. */
  readonly tied: boolean;
}

/**
 * The countries with a value, highest first. Values are compared as they are shown (to
 * `decimals`): two countries that both read "83.6" are joint, whatever the digits behind.
 * Within a tie the order is by name. Codes missing from `countries` are left out.
 */
export function rankValues(values: Readonly<Record<string, number>>, countries: AtlasCountries, decimals = 6): RankedCountry[] {
  const shown = (value: number) => Number(value.toFixed(decimals));
  const entries = Object.entries(values)
    .filter(([code, value]) => Object.hasOwn(countries, code) && Number.isFinite(value))
    .map(([code, value]) => ({ code, name: countries[code]!.name, value, key: shown(value) }))
    .sort((a, b) => b.key - a.key || a.name.localeCompare(b.name, 'en'));
  const out: RankedCountry[] = [];
  let rank = 0;
  entries.forEach((entry, i) => {
    if (i === 0 || entry.key !== entries[i - 1]!.key) rank = i + 1;
    const tied = (i > 0 && entries[i - 1]!.key === entry.key) || (i + 1 < entries.length && entries[i + 1]!.key === entry.key);
    out.push({ code: entry.code, name: entry.name, value: entry.value, rank, tied });
  });
  return out;
}

/** The entries just above and just below a country in the ranking (nearest first on both sides). */
export function neighbours(
  ranked: readonly RankedCountry[],
  code: string,
  each = 2,
): { readonly above: RankedCountry[]; readonly below: RankedCountry[] } {
  const at = ranked.findIndex((entry) => entry.code === code);
  if (at < 0) return { above: [], below: [] };
  return {
    above: ranked.slice(Math.max(0, at - each), at).reverse(),
    below: ranked.slice(at + 1, at + 1 + each),
  };
}

/**
 * A place in the ranking, in words: "82nd of 236" where higher is better (a league
 * table), "82nd highest of 236" otherwise ("highest of 236" for the first), "joint 82nd …"
 * for a shared place.
 */
export function rankPhrase(direction: Direction, entry: Pick<RankedCountry, 'rank' | 'tied'>, total: number): string {
  const joint = entry.tied ? 'joint ' : '';
  if (direction === 'higher-better') return `${joint}${ordinal(entry.rank)} of ${total}`;
  return entry.rank === 1 ? `${joint}highest of ${total}` : `${joint}${ordinal(entry.rank)} highest of ${total}`;
}

export interface Comparison {
  /** Whether the value is above, below or (as shown) the same as the other. */
  readonly side: 'above' | 'below' | 'same';
  /** The distance as it is said: "1.9 years". Empty for `same`. */
  readonly amount: string;
}

/** How a value compares with another, at the precision the values are shown with. */
export function compare(format: ValueFormat, value: number, other: number): Comparison {
  const shown = (n: number) => Number(n.toFixed(format.decimals));
  const difference = Number((shown(value) - shown(other)).toFixed(format.decimals));
  if (difference === 0) return { side: 'same', amount: '' };
  const side = difference > 0 ? 'above' : 'below';
  const size = Math.abs(difference);
  // The difference of two percentages is in percentage points: 74.0% is 2.8 points above
  // 71.2%, not "2.8%" above it (that would be 2.8% of 71.2).
  if (format.suffix === '%' && !format.unit) {
    const points = formatNumber({ ...format, suffix: undefined }, size);
    return { side, amount: `${points} ${Number(size.toFixed(format.decimals)) === 1 ? 'percentage point' : 'percentage points'}` };
  }
  return { side, amount: formatValue(format, size) };
}

/** "1.9 years above the world average", "the same as the world average". `what` names the other value. */
export function comparisonPhrase(comparison: Comparison, what: string): string {
  return comparison.side === 'same' ? `the same as ${what}` : `${comparison.amount} ${comparison.side} ${what}`;
}

/** The lowest and highest entry of a ranking, or null when it is empty. */
export function extremes(ranked: readonly RankedCountry[]): { readonly highest: RankedCountry; readonly lowest: RankedCountry } | null {
  if (ranked.length === 0) return null;
  return { highest: ranked[0]!, lowest: ranked[ranked.length - 1]! };
}
