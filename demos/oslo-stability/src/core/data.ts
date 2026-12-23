/**
 * The page's one data file, `public/data/oslo.json`, and what the page reads out of it.
 *
 * DOM-free. The file is written by `tools/build_data.py`; this module checks that it has
 * the shape the page relies on and decodes the address points. Nothing here knows how
 * many streets there are: the same code reads the first few streets and all of Oslo.
 *
 * A histogram `H` counts homes by whole years since their latest registered transfer:
 * `H[k]` homes last changed hands at least `k` and less than `k + 1` years before the
 * file's date. Trailing zeros are cut, and the last possible bin, 60, means "60 or more".
 */

/** Homes by whole years since the latest registered transfer. */
export type Histogram = readonly number[];

/** The bin that holds every home whose latest transfer is this many years old or older. */
export const LAST_BIN = 60;

/** Below this many counted homes a unit is published without a figure. */
export const MIN_HOMES = 5;

/** The home types the file can hold, in the order the filter shows them. */
export const HOME_TYPES = ['house', 'semi', 'row', 'flat'] as const;
export type HomeType = (typeof HOME_TYPES)[number];
export type TypeFilter = 'all' | HomeType;

export type Level = 'areas' | 'streets' | 'blocks';
export const LEVELS: readonly Level[] = ['areas', 'streets', 'blocks'];

export interface Figures {
  /** All counted homes; null when the unit is published without a figure. */
  readonly h: Histogram | null;
  /** Counted homes. Given also when `h` is withheld. */
  readonly n: number;
  /** Per type, only where the file gives one (at least five homes, and not withheld). */
  readonly t: Readonly<Partial<Record<HomeType, Histogram>>>;
}

export interface Area extends Figures {
  readonly id: string;
  readonly name: string;
  /** The two or three streets with most addresses in the postcode. */
  readonly around: readonly string[];
  /** Addresses in the postcode, counted or not. */
  readonly addr: number;
}

export interface Street extends Figures {
  readonly id: string;
  readonly name: string;
  /** Postcodes the street lies in, the one with most of its addresses first. */
  readonly area: readonly string[];
  readonly addr: number;
  /** Where the street's points start in `Dataset.points`, and how many there are. */
  readonly first: number;
  readonly count: number;
}

export interface Block extends Figures {
  readonly id: string;
  /** The centre of the hexagon, in the same units as the points. */
  readonly cx: number;
  readonly cy: number;
  /** The streets with most addresses in the hexagon. */
  readonly streets: readonly string[];
}

export interface Excluded {
  readonly sectioned: number;
  readonly shared: number;
  readonly type: number;
  readonly undated: number;
}

export interface Coverage {
  /** "55 streets" or "all Oslo": the file's own words. */
  readonly scope: string;
  readonly streets: number;
  readonly addresses: number;
  readonly homes: number;
  readonly excluded: Excluded;
}

export interface HexGrid {
  /** Metres from the centre of a hexagon to a corner. Two corners point north and south. */
  readonly r: number;
  /** Metres per degree of longitude and of latitude, as the grid was laid out. */
  readonly mx: number;
  readonly my: number;
}

export interface Dataset {
  /** `YYYY-MM-DD`: the day the years are counted back from. */
  readonly asOf: string;
  readonly coverage: Coverage;
  /** Longitude and latitude of the point (0, 0). */
  readonly origin: readonly [number, number];
  readonly hex: HexGrid;
  /** The types that occur among everything covered, in filter order. */
  readonly types: readonly HomeType[];
  readonly all: Figures;
  readonly areas: readonly Area[];
  readonly streets: readonly Street[];
  readonly blocks: readonly Block[];
  /** Every address point: x, y, x, y, … in units of `POINT_UNIT` degrees from the origin. */
  readonly points: Int32Array;
  /** The index into `streets` of each point. */
  readonly pointStreet: Uint16Array | Uint32Array;
}

/** Degrees per step of the integer coordinates. */
export const POINT_UNIT = 1e-5;

export class DataError extends Error {}

function fail(message: string): never {
  throw new DataError(`oslo.json: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function count(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) fail(`${what} is not a count`);
  return value;
}

function text(value: unknown, what: string): string {
  if (typeof value !== 'string' || value === '') fail(`${what} is not a text`);
  return value;
}

function texts(value: unknown, what: string): string[] {
  if (!Array.isArray(value)) fail(`${what} is not a list`);
  return value.map((item, index) => text(item, `${what}[${index}]`));
}

function histogram(value: unknown, what: string): Histogram {
  if (!Array.isArray(value) || value.length > LAST_BIN + 1) fail(`${what} is not a histogram`);
  for (const item of value) count(item, what);
  return value as number[];
}

function figures(value: Record<string, unknown>, what: string): Figures {
  const h = value.h === null || value.h === undefined ? null : histogram(value.h, `${what}.h`);
  const t: Partial<Record<HomeType, Histogram>> = {};
  if (isRecord(value.t)) {
    for (const type of HOME_TYPES) {
      if (value.t[type] !== undefined) t[type] = histogram(value.t[type], `${what}.t.${type}`);
    }
  }
  return { h, n: count(value.n, `${what}.n`), t };
}

/**
 * Undo the delta encoding of one street's points into `out` at `at` (x, y pairs).
 * The first pair is the point itself, every later pair the step from the one before.
 */
export function decodePoints(encoded: readonly number[], out: Int32Array, at: number): void {
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < encoded.length; i += 2) {
    x += encoded[i]!;
    y += encoded[i + 1]!;
    out[at + i] = x;
    out[at + i + 1] = y;
  }
}

/** Check the parsed file and turn it into what the page works with. Throws `DataError`. */
export function readDataset(raw: unknown): Dataset {
  if (!isRecord(raw)) fail('not an object');
  const asOf = text(raw.asOf, 'asOf');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(Date.parse(`${asOf}T00:00:00Z`))) fail('asOf is not a date');

  if (!isRecord(raw.coverage)) fail('coverage is missing');
  const excludedRaw = isRecord(raw.coverage.excluded) ? raw.coverage.excluded : {};
  const coverage: Coverage = {
    scope: text(raw.coverage.scope, 'coverage.scope'),
    streets: count(raw.coverage.streets, 'coverage.streets'),
    addresses: count(raw.coverage.addresses, 'coverage.addresses'),
    homes: count(raw.coverage.homes, 'coverage.homes'),
    excluded: {
      sectioned: count(excludedRaw.sectioned ?? 0, 'coverage.excluded.sectioned'),
      shared: count(excludedRaw.shared ?? 0, 'coverage.excluded.shared'),
      type: count(excludedRaw.type ?? 0, 'coverage.excluded.type'),
      undated: count(excludedRaw.undated ?? 0, 'coverage.excluded.undated'),
    },
  };

  const origin = raw.origin;
  if (!Array.isArray(origin) || origin.length !== 2 || !origin.every((v) => typeof v === 'number' && Number.isFinite(v))) {
    fail('origin is not [longitude, latitude]');
  }
  const hexRaw = isRecord(raw.hex) ? raw.hex : {};
  const positive = (value: unknown, fallback: number) => (typeof value === 'number' && value > 0 ? value : fallback);
  const hex: HexGrid = {
    r: positive(hexRaw.r, 75),
    // Without the grid's own figures: a degree at Oslo's latitude.
    my: positive(hexRaw.my, 111_412),
    mx: positive(hexRaw.mx, 111_320 * Math.cos(((origin[1] as number) * Math.PI) / 180)),
  };

  if (!isRecord(raw.all)) fail('all is missing');
  const all = figures(raw.all, 'all');
  if (!all.h) fail('all has no histogram');
  const listed = Array.isArray(raw.types) ? raw.types : HOME_TYPES;
  const types = HOME_TYPES.filter((type) => listed.includes(type) && all.t[type] !== undefined);

  if (!Array.isArray(raw.areas) || !Array.isArray(raw.streets) || !Array.isArray(raw.blocks)) {
    fail('areas, streets or blocks is missing');
  }

  const areas: Area[] = raw.areas.map((item: unknown, index: number) => {
    if (!isRecord(item)) fail(`areas[${index}] is not an object`);
    const id = text(item.id, `areas[${index}].id`);
    return {
      id,
      name: typeof item.name === 'string' && item.name ? item.name : id,
      around: Array.isArray(item.around) ? texts(item.around, `areas[${index}].around`) : [],
      addr: count(item.addr ?? 0, `areas[${index}].addr`),
      ...figures(item, `areas[${index}]`),
    };
  });

  let total = 0;
  for (const [index, item] of raw.streets.entries()) {
    if (!isRecord(item) || !Array.isArray(item.p) || item.p.length % 2 !== 0) fail(`streets[${index}].p is not a list of pairs`);
    total += item.p.length / 2;
  }
  const points = new Int32Array(total * 2);
  const pointStreet = raw.streets.length > 65_535 ? new Uint32Array(total) : new Uint16Array(total);
  let next = 0;
  const streets: Street[] = raw.streets.map((item: Record<string, unknown>, index: number) => {
    const encoded = item.p as number[];
    for (const step of encoded) if (!Number.isInteger(step)) fail(`streets[${index}].p holds something that is not a whole number`);
    const first = next;
    const size = encoded.length / 2;
    decodePoints(encoded, points, first * 2);
    pointStreet.fill(index, first, first + size);
    next += size;
    const id = text(item.id, `streets[${index}].id`);
    return {
      id,
      name: typeof item.name === 'string' && item.name ? item.name : id,
      area: Array.isArray(item.area) ? texts(item.area, `streets[${index}].area`) : [],
      addr: count(item.addr ?? size, `streets[${index}].addr`),
      first,
      count: size,
      ...figures(item, `streets[${index}]`),
    };
  });

  const blocks: Block[] = raw.blocks.map((item: unknown, index: number) => {
    if (!isRecord(item)) fail(`blocks[${index}] is not an object`);
    const c = item.c;
    if (!Array.isArray(c) || c.length !== 2 || !c.every((v) => typeof v === 'number' && Number.isFinite(v))) {
      fail(`blocks[${index}].c is not a point`);
    }
    return {
      id: text(item.id, `blocks[${index}].id`),
      cx: c[0] as number,
      cy: c[1] as number,
      streets: Array.isArray(item.streets) ? texts(item.streets, `blocks[${index}].streets`) : [],
      ...figures(item, `blocks[${index}]`),
    };
  });

  for (const [what, list] of [['areas', areas], ['streets', streets], ['blocks', blocks]] as const) {
    const seen = new Set<string>();
    for (const unit of list) {
      if (seen.has(unit.id)) fail(`${what} has the id ${unit.id} twice`);
      seen.add(unit.id);
    }
  }

  return {
    asOf,
    coverage,
    origin: [origin[0] as number, origin[1] as number],
    hex,
    types,
    all,
    areas,
    streets,
    blocks,
    points,
    pointStreet,
  };
}

/** Anything with figures: an area, a street, a block, or everything covered. */
export type Unit = Area | Street | Block;

export function unitsOf(data: Dataset, level: Level): readonly Unit[] {
  return level === 'areas' ? data.areas : level === 'streets' ? data.streets : data.blocks;
}

export function findUnit(data: Dataset, level: Level, id: string | null): Unit | null {
  if (id === null) return null;
  return unitsOf(data, level).find((unit) => unit.id === id) ?? null;
}

/** The histogram a filter leaves: all homes, or one type. Null when there is no figure. */
export function histogramFor(figures: Figures, type: TypeFilter): Histogram | null {
  if (type === 'all') return figures.h;
  // A unit without a figure of its own never shows one for a part of it.
  return figures.h ? (figures.t[type] ?? null) : null;
}
