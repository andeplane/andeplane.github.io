/**
 * The ranking: which units are listed for a level, a type and a number of years, in
 * which order, with which place, and what a search keeps. DOM-free.
 */
import { type Dataset, type Level, type TypeFilter, type Unit, tallyFor, unitsOf } from './data.ts';
import { type Reading, reading } from './measure.ts';

export type Sort = 'stable' | 'turnover';
export const SORTS: readonly Sort[] = ['stable', 'turnover'];

/**
 * The ranking leaves out units with fewer counted homes than this. With the whole city
 * there are well over a thousand streets, and a street of a dozen homes moves by many
 * points with one sale, so the list starts at 30; 10 and 5 are a tap away.
 */
export const MINS = [30, 10, 5] as const;
export type MinHomes = (typeof MINS)[number];
export const DEFAULT_MIN: MinHomes = 30;
export const LOW_MIN: MinHomes = 5;

/** True when at least half of a unit's homes are in new buildings: its turnover is mostly first sales. */
export function mostlyNew(unit: Unit): boolean {
  return unit.fresh > 0 && unit.fresh * 2 >= unit.n;
}

export interface Row {
  readonly unit: Unit;
  readonly reading: Reading;
  /** 1 for the first place. Units with the same share have the same place. */
  readonly place: number;
  /** True when another unit has the same share. */
  readonly tied: boolean;
}

const collator = new Intl.Collator('nb', { numeric: true, sensitivity: 'base' });

/** The name a unit is sorted and searched by. */
export function unitName(unit: Unit): string {
  return 'name' in unit ? unit.name : (unit.streets[0] ?? unit.id);
}

/** Where each unit of a list stands by name (Norwegian order), worked out once per list. */
const nameOrders = new WeakMap<readonly Unit[], Map<Unit, number>>();
function nameOrder(units: readonly Unit[]): Map<Unit, number> {
  let order = nameOrders.get(units);
  if (!order) {
    const sorted = [...units].sort((a, b) => collator.compare(unitName(a), unitName(b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    order = new Map(sorted.map((unit, index) => [unit, index]));
    nameOrders.set(units, order);
  }
  return order;
}

/** Compare two shares exactly: a/b against c/d as a*d against c*b. */
function byShare(a: Reading, b: Reading): number {
  return a.changed * b.n - b.changed * a.n;
}

/**
 * Every unit of a level that has a figure for the type and at least `min` homes of it,
 * most stable first (or the other way round). Equal shares: more homes first, then by name.
 */
export function rank(units: readonly Unit[], type: TypeFilter, years: number, min: number, sort: Sort, skipNew = false): Row[] {
  const rows: { unit: Unit; reading: Reading; name: number }[] = [];
  const names = nameOrder(units);
  for (const unit of units) {
    const value = reading(tallyFor(unit, type), years);
    if (!value || value.n < min) continue;
    // Mostly new buildings: left out on request, since their figure is first sales, not homes changing hands.
    if (skipNew && mostlyNew(unit)) continue;
    rows.push({ unit, reading: value, name: names.get(unit) ?? 0 });
  }
  const direction = sort === 'stable' ? 1 : -1;
  rows.sort((a, b) => direction * byShare(a.reading, b.reading) || b.reading.n - a.reading.n || a.name - b.name);
  const out: Row[] = [];
  let place = 0;
  for (const [index, row] of rows.entries()) {
    const previous = rows[index - 1];
    const next = rows[index + 1];
    const sameAsPrevious = previous !== undefined && byShare(previous.reading, row.reading) === 0;
    const sameAsNext = next !== undefined && byShare(next.reading, row.reading) === 0;
    if (!sameAsPrevious) place = index + 1;
    out.push({ unit: row.unit, reading: row.reading, place, tied: sameAsPrevious || sameAsNext });
  }
  return out;
}

export interface End {
  readonly row: Row;
  /** How many units share its figure, itself included. */
  readonly sharedBy: number;
}

/**
 * The two ends of a ranking, whichever way it is sorted: the most stable unit and the one
 * with most turnover. Among equals each end is the unit with most homes.
 */
export function ends(rows: readonly Row[], sort: Sort): { stable: End; turnover: End } | null {
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (!first || !last || byShare(first.reading, last.reading) === 0) return null;
  // The far end of the list is the last group of equals; its best is the first of that group.
  let start = rows.length - 1;
  while (start > 0 && rows[start - 1]!.place === last.place) start--;
  let firstGroup = 1;
  while (firstGroup < rows.length && rows[firstGroup]!.place === first.place) firstGroup++;
  const near: End = { row: first, sharedBy: firstGroup };
  const far: End = { row: rows[start]!, sharedBy: rows.length - start };
  return sort === 'stable' ? { stable: near, turnover: far } : { stable: far, turnover: near };
}

/** Lower-case, without accents, and with the Norwegian letters spelled out: "Åmotveien" → "amotveien". */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * What a unit is found by: a street by its name and postcodes, an area by its postcode
 * and every street in it, a block by the streets that run through it.
 */
export function searchIndex(data: Dataset, level: Level): Map<string, string> {
  const index = new Map<string, string>();
  if (level === 'streets') {
    for (const street of data.streets) index.set(street.id, fold(`${street.name} ${street.areaNames.join(' ')}`));
  } else if (level === 'areas') {
    const names = new Map<string, string[]>();
    for (const street of data.streets) {
      for (const area of street.area) {
        const list = names.get(area) ?? [];
        list.push(street.name);
        names.set(area, list);
      }
    }
    for (const area of data.areas) index.set(area.id, fold(`${area.name} ${area.around.join(' ')} ${(names.get(area.id) ?? []).join(' ')}`));
  } else {
    for (const block of data.blocks) index.set(block.id, fold(block.streets.join(' ')));
  }
  return index;
}

/** The rows whose unit matches every word typed. An empty query keeps all. */
export function search(rows: readonly Row[], index: ReadonlyMap<string, string>, query: string): Row[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (words.length === 0) return [...rows];
  return rows.filter((row) => {
    const haystack = index.get(row.unit.id) ?? '';
    return words.every((word) => haystack.includes(word));
  });
}

/** How many units of a level have no place in the ranking, and why. */
export function leftOut(data: Dataset, level: Level, type: TypeFilter, min: number): { tooSmall: number; noFigure: number; mostlyNew: number } {
  let tooSmall = 0;
  let noFigure = 0;
  let fresh = 0;
  for (const unit of unitsOf(data, level)) {
    const value = reading(tallyFor(unit, type), 1);
    if (!value) noFigure++;
    else if (value.n < min) tooSmall++;
    else if (mostlyNew(unit)) fresh++;
  }
  return { tooSmall, noFigure, mostlyNew: fresh };
}
