/**
 * The words around the numbers. Every sentence on the page that holds a number is put
 * together here from the data, so that none can go stale. DOM-free.
 */
import type { Coverage, HomeType, Level, TypeFilter } from './data.ts';
import { type Median, type Reading, oneMore, percent } from './measure.ts';
import type { Sort } from './ranking.ts';

const numbers = new Intl.NumberFormat('en-GB');

/** A count with thousands separators: "1,220". */
export function formatCount(value: number): string {
  return numbers.format(value);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-08-17" → "17 August 2026". */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`;
}

/** The label of a type in the filter. */
export const TYPE_LABEL: Readonly<Record<TypeFilter, string>> = {
  all: 'All',
  house: 'Houses',
  semi: 'Semi-detached',
  row: 'Row houses',
  flat: 'Flats',
};

/** The Norwegian register's own word for each type, for the method text. */
export const TYPE_REGISTER_NAME: Readonly<Record<HomeType, string>> = {
  house: 'enebolig',
  semi: 'tomannsbolig',
  row: 'rekkehus and småhus',
  flat: 'leilighet',
};

/** What is counted, in running text: "homes", "detached houses". */
export function homesNoun(type: TypeFilter, n = 2): string {
  const one = n === 1;
  switch (type) {
    case 'all':
      return one ? 'home' : 'homes';
    case 'house':
      return one ? 'detached house' : 'detached houses';
    case 'semi':
      return one ? 'semi-detached home' : 'semi-detached homes';
    case 'row':
      return one ? 'row house' : 'row houses';
    case 'flat':
      return one ? 'flat' : 'flats';
  }
}

/**
 * What the Areas level is made of, in words. The one place to change: the file may hold
 * postcodes (an area's name is its number) or named neighbourhoods.
 */
export type AreaKind = 'postcode' | 'neighbourhood';
let areaKind: AreaKind = 'postcode';

/** Postcodes when every area is called by a number, neighbourhoods otherwise. */
export function setAreaKind(areas: readonly { readonly name: string }[]): AreaKind {
  areaKind = areas.length > 0 && areas.every((area) => /^\d+$/.test(area.name)) ? 'postcode' : 'neighbourhood';
  return areaKind;
}

/** "postcode" or "neighbourhood", singular or plural. */
export function areaNoun(n = 1): string {
  if (areaKind === 'postcode') return n === 1 ? 'postcode' : 'postcodes';
  return n === 1 ? 'neighbourhood' : 'neighbourhoods';
}

export const LEVEL_LABEL: Readonly<Record<Level, string>> = { areas: 'Areas', streets: 'Streets', blocks: 'Blocks' };

export function levelNoun(level: Level, n = 2): string {
  const one = n === 1;
  if (level === 'areas') return areaNoun(one ? 1 : 2);
  if (level === 'streets') return one ? 'street' : 'streets';
  return one ? 'block' : 'blocks';
}

/** "the last 10 years", "the last year". */
export function lastYears(years: number): string {
  return years === 1 ? 'the last year' : `the last ${years} years`;
}

/** "5 of 35 homes changed hands in the last 10 years". */
export function headline(value: Reading, years: number, type: TypeFilter): string {
  return `${formatCount(value.changed)} of ${formatCount(value.n)} ${homesNoun(type, value.n)} changed hands in ${lastYears(years)}`;
}

/** "14%". */
export function formatShare(share: number): string {
  return `${percent(share)}%`;
}

/**
 * The median in words. The file gives whole years, so the median is placed inside a year
 * by interpolation and can be some months off: it is told in whole years, with "about".
 * Where only a lower bound is known it is "more than".
 */
export function formatMedian(value: Median): string {
  if (value.open) return `more than ${value.years} years`;
  const rounded = Math.round(value.years);
  if (rounded < 1) return 'less than a year';
  return `about ${rounded} ${rounded === 1 ? 'year' : 'years'}`;
}

/** "Half of the homes last changed hands about 18 years ago or longer." */
export function medianSentence(value: Median, type: TypeFilter): string {
  const half = `Half of the ${homesNoun(type)} last changed hands`;
  if (value.open) return `${half} ${formatMedian(value)} ago.`;
  if (Math.round(value.years) < 1) return `${half} less than a year ago.`;
  return `${half} ${formatMedian(value)} ago or longer.`;
}

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinal(value: number): string {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  const suffix = ['th', 'st', 'nd', 'rd'][value % 10] ?? 'th';
  return `${value}${suffix}`;
}

/** "3rd most stable of 48 streets", "Joint 1st for turnover among 48 streets". */
export function placeSentence(place: number, tied: boolean, total: number, level: Level, sort: Sort, min: number): string {
  const what = sort === 'stable' ? 'most stable' : 'for turnover';
  const among = `${formatCount(total)} ${levelNoun(level, total)} with at least ${min} homes`;
  const lead = tied ? `Joint ${ordinal(place)}` : ordinal(place);
  return sort === 'stable' ? `${lead} ${what} of ${among}.` : `${lead} ${what} among ${among}.`;
}

/** How a unit's share stands against the share of everything covered. */
export function comparison(unit: Reading, all: Reading, type: TypeFilter): string {
  const gap = percent(unit.share) - percent(all.share);
  const whole = `all ${formatCount(all.n)} ${homesNoun(type, all.n)} covered (${formatShare(all.share)})`;
  if (gap === 0) return `The same as for ${whole}.`;
  const points = `${Math.abs(gap)} ${Math.abs(gap) === 1 ? 'point' : 'points'}`;
  return `${points} ${gap < 0 ? 'below' : 'above'} the figure for ${whole}.`;
}

/** "One more transfer would move this from 14% to 17%." */
export function smallNumbers(changed: number, n: number): string {
  const nudge = oneMore(changed, n);
  if (!nudge) return '';
  const which = nudge.direction === 'more' ? 'One more transfer' : 'One transfer fewer';
  if (nudge.from === nudge.to) return `${which} would not change the rounded figure of ${nudge.from}%.`;
  return `${which} would move this from ${nudge.from}% to ${nudge.to}%.`;
}

/** True when the file says it holds the whole city. */
export function coversAll(coverage: Coverage): boolean {
  return /^all\b/i.test(coverage.scope.trim());
}

/** "55 streets so far, not all of Oslo" or "all of Oslo (2,512 streets)". */
export function scopeText(coverage: Coverage): string {
  const streets = `${formatCount(coverage.streets)} ${coverage.streets === 1 ? 'street' : 'streets'}`;
  return coversAll(coverage) ? `all of Oslo (${streets})` : `${streets} so far, not all of Oslo`;
}

export interface ExclusionLine {
  readonly count: number;
  readonly what: string;
}

/** What each of the file's reasons for leaving a dwelling out means. */
const EXCLUSION_WORDS: Readonly<Record<string, string>> = {
  oneOwner: 'in buildings with three or more dwellings under one title: rented and municipal blocks, and flats owned through shares in a company (aksjeleiligheter). There is one owner on paper, so no home there has a transfer of its own',
  undated: 'that are homes of their own but have no transfer in the source',
  together: 'that changed hands together with their neighbours on one day: a merger, a block moved from one owner to another, a whole building registered at once. That is not a home changing hands, and the home has no other date',
  second: 'that are the second dwelling of a home, such as a basement flat. The home is counted once',
  unclear: 'in housing co-ops where shares and sections cannot be told apart',
  business: 'that the source lists as a shop, an office or a workshop',
  sharedLiving: 'in student housing, care homes and the like',
  notSearched: 'in streets the source has not been read for yet, or gives no complete list for',
};

/** What was left out, largest group first, with the counts the file gives. Groups of zero are not listed. */
export function exclusions(coverage: Coverage): ExclusionLine[] {
  return Object.entries(coverage.excluded)
    .filter(([, count]) => count > 0)
    .map(([name, count]) => ({ count, what: EXCLUSION_WORDS[name] ?? `left out as “${name}”` }))
    .sort((a, b) => b.count - a.count);
}

/** A list in words: "A", "A and B", "A, B and C". */
export function listOf(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** What a unit is called at the head of its detail and in a list. */
export function unitTitle(level: Level, unit: { readonly id: string; readonly name?: string; readonly streets?: readonly string[] }): string {
  if (level === 'areas') return areaKind === 'postcode' ? `Postcode ${unit.name ?? unit.id}` : (unit.name ?? unit.id);
  if (level === 'streets') return unit.name ?? unit.id;
  return unit.streets && unit.streets.length > 0 ? `Block at ${unit.streets[0]}` : 'Block';
}

/** The line under the title: where the unit is. */
export function unitWhere(
  level: Level,
  unit: { readonly areaNames?: readonly string[]; readonly around?: readonly string[]; readonly streets?: readonly string[] },
  hexRadius: number,
): string {
  if (level === 'areas') return unit.around && unit.around.length > 0 ? `Around ${listOf(unit.around)}` : `A ${areaNoun()}`;
  if (level === 'streets') {
    const areas = unit.areaNames ?? [];
    return areas.length > 0 ? `Street in ${areaKind === 'postcode' ? `${areaNoun(areas.length)} ` : ''}${listOf(areas)}` : 'Street';
  }
  const others = (unit.streets ?? []).slice(1);
  const size = `A hexagon ${formatCount(Math.round(hexRadius * 2))} m across`;
  return others.length > 0 ? `${size}, also touching ${listOf(others)}` : size;
}

/** Why a unit has no figure, in a sentence. */
export function noFigure(level: Level, title: string, n: number, type: TypeFilter, hasOwnFigure: boolean, minHomes: number): string {
  const one = levelNoun(level, 1);
  if (type !== 'all' && hasOwnFigure) {
    return `There are too few ${homesNoun(type)} in this ${one} for a figure of their own. A figure needs at least ${minHomes}, and some are held back so that no single home can be worked out.`;
  }
  if (n === 0) return `${title} has no counted homes. Its addresses are in buildings that are left out, see “What this counts”.`;
  if (n < minHomes) {
    return `${title} has ${formatCount(n)} counted ${homesNoun('all', n)}. With fewer than ${minHomes} there is no figure: it would say more about single homes than about the ${one}.`;
  }
  return `${title} has ${formatCount(n)} counted homes, but its figure is held back: set against the figures around it, it would give away a group of fewer than ${minHomes} homes.`;
}
