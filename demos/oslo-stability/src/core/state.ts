/**
 * The selection and its form in the address, so that a view can be shared and the
 * browser's back and forward buttons work. DOM-free: callers pass `location.search` in
 * and get a query string back.
 *
 *     ?level=streets&years=10&type=all&sort=stable&min=30&new=out&sel=aamotveien
 */
import { type Dataset, HOME_TYPES, LEVELS, type Level, type TypeFilter, findUnit } from './data.ts';
import { DEFAULT_YEARS, MAX_YEARS, MIN_YEARS } from './measure.ts';
import { DEFAULT_MIN, MINS, type MinHomes, SORTS, type Sort } from './ranking.ts';

export interface ViewState {
  readonly level: Level;
  /** The N of "changed hands in the last N years". */
  readonly years: number;
  readonly type: TypeFilter;
  /** The id of the area, street or block whose detail is open. */
  readonly sel: string | null;
  readonly sort: Sort;
  /** The fewest homes a unit needs to be in the ranking. */
  readonly min: MinHomes;
  /** Whether the ranking keeps units whose homes are mostly in new buildings (`in`) or leaves them out (`out`). */
  readonly fresh: 'in' | 'out';
}

export const DEFAULT_STATE: ViewState = {
  // The whole city opens by postcode: at that scale areas read, and single streets do not.
  level: 'areas',
  years: DEFAULT_YEARS,
  type: 'all',
  sel: null,
  sort: 'stable',
  min: DEFAULT_MIN,
  // Out by default: a new building tops any list of turnover without anyone having moved.
  fresh: 'out',
};

/** What the address asked for, before it is checked against the data. */
export type RequestedState = Partial<ViewState>;

function oneOf<T extends string>(options: readonly T[], value: string | null): T | undefined {
  const wanted = value?.trim().toLowerCase();
  return options.find((option) => option === wanted);
}

/** Read the query string. Unknown parameters and values are ignored. */
export function parseQuery(search: string): RequestedState {
  const params = new URLSearchParams(search);
  const out: { -readonly [K in keyof ViewState]?: ViewState[K] } = {};
  const level = oneOf(LEVELS, params.get('level'));
  if (level) out.level = level;
  const years = params.get('years');
  if (years !== null && /^\d{1,3}$/.test(years.trim())) {
    out.years = Math.min(MAX_YEARS, Math.max(MIN_YEARS, Number(years)));
  }
  const type = oneOf(['all', ...HOME_TYPES] as const, params.get('type'));
  if (type) out.type = type;
  const sort = oneOf(SORTS, params.get('sort'));
  if (sort) out.sort = sort;
  const min = MINS.find((value) => String(value) === params.get('min')?.trim());
  if (min) out.min = min;
  const fresh = oneOf(['in', 'out'] as const, params.get('new'));
  if (fresh) out.fresh = fresh;
  const sel = params.get('sel')?.trim();
  if (sel && sel.length <= 80) out.sel = sel;
  return out;
}

/** The query string of a state, starting with `?`. Parameters are always in the same order. */
export function toQuery(state: ViewState): string {
  const params = new URLSearchParams();
  params.set('level', state.level);
  params.set('years', String(state.years));
  params.set('type', state.type);
  params.set('sort', state.sort);
  params.set('min', String(state.min));
  params.set('new', state.fresh);
  if (state.sel) params.set('sel', state.sel);
  return `?${params.toString()}`;
}

/**
 * Turn a request into a state the page can show: a type the data does not hold becomes
 * "all", and an id that is not a unit of the level is dropped.
 */
export function resolveState(requested: RequestedState, data: Dataset): ViewState {
  const level = requested.level ?? DEFAULT_STATE.level;
  const type = requested.type && requested.type !== 'all' && data.types.includes(requested.type) ? requested.type : 'all';
  const unit = findUnit(data, level, requested.sel ?? null);
  return {
    level,
    years: requested.years ?? DEFAULT_STATE.years,
    type,
    sel: unit ? unit.id : null,
    sort: requested.sort ?? DEFAULT_STATE.sort,
    min: requested.min ?? DEFAULT_STATE.min,
    fresh: requested.fresh ?? DEFAULT_STATE.fresh,
  };
}

export function sameState(a: ViewState, b: ViewState): boolean {
  return a.level === b.level && a.years === b.years && a.type === b.type && a.sel === b.sel && a.sort === b.sort && a.min === b.min && a.fresh === b.fresh;
}
