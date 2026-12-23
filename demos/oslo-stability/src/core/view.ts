/**
 * What a selection puts on screen, worked out once per change: the figure for everything
 * covered, the class boundaries that follow from it, the colour class of every unit and
 * the ranking. DOM-free.
 */
import { type Dataset, type Unit, histogramFor, unitsOf } from './data.ts';
import { type Median, type Reading, median, reading } from './measure.ts';
import { type Row, rank } from './ranking.ts';
import { classBounds, shareClass } from './scale.ts';
import type { ViewState } from './state.ts';

export interface Derived {
  /** Everything covered, for the type and the years chosen. Null when the type has no homes. */
  readonly overall: Reading | null;
  readonly overallMedian: Median | null;
  /** Lower bounds of colour classes 1…5, in percent. */
  readonly bounds: readonly number[];
  /** The ranking of the level shown. */
  readonly rows: readonly Row[];
  /** Colour class per street (-1: no figure). On the Areas level, the class of the street's first postcode. */
  readonly streetClass: Int8Array;
  readonly blockClass: Int8Array;
}

/** The measure for one unit under the current type and years. */
export function unitReading(unit: Unit, state: Pick<ViewState, 'type' | 'years'>): Reading | null {
  return reading(histogramFor(unit, state.type), state.years);
}

export function unitClass(unit: Unit, state: Pick<ViewState, 'type' | 'years'>, bounds: readonly number[]): number {
  const value = unitReading(unit, state);
  return value ? shareClass(value.share, bounds) : -1;
}

export function derive(data: Dataset, state: ViewState): Derived {
  const allHistogram = histogramFor(data.all, state.type);
  const overall = reading(allHistogram, state.years);
  const bounds = classBounds(overall ? overall.share : 0);

  const streetClass = new Int8Array(data.streets.length).fill(-1);
  if (state.level === 'areas') {
    const areaClass = new Map<string, number>();
    for (const area of data.areas) areaClass.set(area.id, unitClass(area, state, bounds));
    for (const [s, street] of data.streets.entries()) streetClass[s] = areaClass.get(street.area[0] ?? '') ?? -1;
  } else if (state.level === 'streets') {
    for (const [s, street] of data.streets.entries()) streetClass[s] = unitClass(street, state, bounds);
  }
  const blockClass = new Int8Array(data.blocks.length).fill(-1);
  if (state.level === 'blocks') {
    for (const [b, block] of data.blocks.entries()) blockClass[b] = unitClass(block, state, bounds);
  }
  return {
    overall,
    overallMedian: median(allHistogram),
    bounds,
    rows: rank(unitsOf(data, state.level), state.type, state.years, state.min, state.sort),
    streetClass,
    blockClass,
  };
}
