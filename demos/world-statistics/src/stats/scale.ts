/**
 * The colour classes of a value statistic: where the five boundaries between the six
 * classes lie, which class a value falls into, and what the legend says. DOM-free.
 *
 * The colours themselves (magma, six steps per theme) are in `src/ui/scale.ts` and are
 * shared with the language similarity map.
 */
import { formatNumber, shortNumber } from './format.ts';
import type { ScaleConfig, ValueFormat } from './types.ts';

/** Six classes, as many as the palette has steps. */
export const CLASS_COUNT = 6;
export const BREAK_COUNT = CLASS_COUNT - 1;

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * The five class boundaries of a scale, lowest first. Given breaks are used as they are.
 * Derived ones are rounded to `decimals`, so that the legend shows exactly the numbers
 * the classes are cut at. `values` is only read for a quantile scale.
 */
export function breaksFor(scale: ScaleConfig, values: readonly number[], decimals: number): number[] {
  if (scale.breaks) return [...scale.breaks];
  const [low, high] = scale.domain;
  const steps = Array.from({ length: BREAK_COUNT }, (_, i) => (i + 1) / CLASS_COUNT);
  switch (scale.type) {
    case 'linear':
      return steps.map((t) => round(low + (high - low) * t, decimals));
    case 'sqrt': {
      const a = Math.sqrt(Math.max(0, low));
      const b = Math.sqrt(Math.max(0, high));
      return steps.map((t) => round((a + (b - a) * t) ** 2, decimals));
    }
    case 'log': {
      const a = Math.log(low);
      const b = Math.log(high);
      return steps.map((t) => round(Math.exp(a + (b - a) * t), decimals));
    }
    case 'quantile': {
      const sorted = [...values].sort((x, y) => x - y);
      if (sorted.length === 0) return steps.map((t) => round(low + (high - low) * t, decimals));
      return steps.map((t) => round(sorted[Math.min(sorted.length - 1, Math.floor(t * sorted.length))]!, decimals));
    }
  }
}

/** Class 0…5 of a value: the number of boundaries it has reached. A value on a boundary is in the upper class. */
export function classIndex(value: number, breaks: readonly number[]): number {
  let index = 0;
  while (index < breaks.length && value >= breaks[index]!) index++;
  return index;
}

export interface LegendItem {
  readonly index: number;
  /** The number at the left edge of the class: its lower boundary. Empty for the first class. */
  readonly tick: string;
  /** For assistive technology: "65 to 70 years". */
  readonly longLabel: string;
}

export interface Legend {
  readonly items: readonly LegendItem[];
  /** The lowest and the highest value in the data, shown at the two ends of the ramp; null without data. */
  readonly ends: { readonly low: string; readonly high: string } | null;
}

/**
 * The legend of a scale. The boundaries are the real ones; the two ends show the lowest
 * and the highest value in the data, so the ramp reads as the range that actually occurs.
 */
export function legendFor(
  breaks: readonly number[],
  format: ValueFormat,
  range: { readonly min: number; readonly max: number } | null,
): Legend {
  // Boundaries are shown as written in the registry, with their own decimals and no more:
  // 0.05 stays 0.05 on a scale of one decimal (rather than becoming a second "0.1"), and
  // 0.1 stays 0.1 on a scale of two (rather than "0.10"). Six ticks share about 160 px on a
  // phone, so every character counts.
  const written = (value: number) => Math.min(4, (String(value).split('.')[1] ?? '').length);
  const bound = (value: number) => formatNumber({ ...format, decimals: written(value) }, value);
  // The ticks under the ramp leave out a prefix or suffix ("%", "$"): the legend's title
  // names the unit, and "10%25%50%" would run together. The spoken labels keep it.
  // Where a boundary reaches a million the ticks are shortened ("30k", "1M"): in full,
  // two of them already fill the ramp. The labels read aloud keep the number as it is.
  const short = breaks.some((bound) => Math.abs(bound) >= 1e6);
  const tick = (value: number) =>
    short ? shortNumber(value) : formatNumber({ ...format, prefix: undefined, suffix: undefined, decimals: written(value) }, value);
  // "under 1 tonne", "1 to 2 tonnes": the unit agrees with the number it follows.
  const unit = (value: number) => (format.unit ? ` ${value === 1 ? format.unit.one : format.unit.other}` : '');
  const items: LegendItem[] = [];
  for (let index = 0; index <= breaks.length; index++) {
    const low = breaks[index - 1];
    const high = breaks[index];
    if (low === undefined) {
      items.push({ index, tick: '', longLabel: `under ${bound(high!)}${unit(high!)}` });
    } else if (high === undefined) {
      items.push({ index, tick: tick(low), longLabel: `${bound(low)}${unit(low)} or more` });
    } else {
      items.push({ index, tick: tick(low), longLabel: `${bound(low)} to ${bound(high)}${unit(high)}` });
    }
  }
  return { items, ends: range ? { low: formatNumber(format, range.min), high: formatNumber(format, range.max) } : null };
}

/** How many values fall into each class: used by the build report to judge a scale. */
export function classCounts(values: readonly number[], breaks: readonly number[]): number[] {
  const counts = new Array<number>(breaks.length + 1).fill(0);
  for (const value of values) counts[classIndex(value, breaks)]!++;
  return counts;
}
