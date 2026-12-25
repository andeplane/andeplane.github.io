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

/**
 * A group of homes: those with a known latest transfer, by whole years since it, and those
 * with none since the register of co-op shares began in 2006. For the second kind only
 * "longer ago than that" is known, so they count among the homes but never as changed hands.
 */
export interface Tally {
  readonly h: Histogram;
  /** Homes with no transfer since the register began. */
  readonly o: number;
}

/** The day the register of co-op shares began: transfers before it are not in the source. */
export const REGISTER_START = '2006-07-01';

export interface Figures {
  /** All counted homes; null when the unit is published without a figure. */
  readonly h: Histogram | null;
  /** Counted homes: those in `h` and the `o` without a transfer since 2006. Given also when `h` is withheld. */
  readonly n: number;
  /** Homes with no transfer since the register began. */
  readonly o: number;
  /** Per type, only where the file gives one (at least five homes, and not withheld). */
  readonly t: Readonly<Partial<Record<HomeType, Histogram>>>;
  /** Per type, homes with no transfer since the register began. */
  readonly ot: Readonly<Partial<Record<HomeType, number>>>;
  /**
   * Homes in new buildings: properties of ten or more homes that all changed hands in the
   * last ten years. They are counted like any other; the page says how many there are.
   */
  readonly fresh: number;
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
  /** The ids of the areas the street lies in, the one with most of its addresses first. */
  readonly area: readonly string[];
  /** Their names, in the same order. */
  readonly areaNames: readonly string[];
  readonly addr: number;
  /** Where the street's points start in `Dataset.points`, and how many there are. */
  readonly first: number;
  readonly count: number;
  /** Where the street's runs start in `Dataset.runs`, and how many there are: one per postcode it lies in. */
  readonly firstRun: number;
  readonly runCount: number;
}

/** The points of one street that lie in one postcode: what the map draws in one colour. */
export interface Run {
  /** Index into `Dataset.streets`. */
  readonly street: number;
  /** The postcode's id. */
  readonly area: string;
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

/** How a counted home is owned: with a title of its own, as a section of a building, or as a share in a co-op. */
export const KINDS = ['own', 'section', 'share'] as const;
export type Kind = (typeof KINDS)[number];

export interface Coverage {
  /** "470 streets" or "all Oslo": the file's own words. */
  readonly scope: string;
  readonly streets: number;
  readonly addresses: number;
  readonly homes: number;
  /** Counted homes by how they are owned. */
  readonly kinds: Readonly<Record<Kind, number>>;
  /** Dwellings left out, by the file's own reason codes. */
  readonly excluded: Readonly<Record<string, number>>;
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
  /** The index into `runs` of each point. */
  readonly pointRun: Uint32Array;
  readonly runs: readonly Run[];
  /** Whole years from the start of the co-op share register to `asOf`. */
  readonly registerYears: number;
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
  const ot: Partial<Record<HomeType, number>> = {};
  if (isRecord(value.ot)) {
    for (const type of HOME_TYPES) {
      if (value.ot[type] !== undefined && t[type] !== undefined) ot[type] = count(value.ot[type], `${what}.ot.${type}`);
    }
  }
  return { h, n: count(value.n, `${what}.n`), o: h ? count(value.o ?? 0, `${what}.o`) : 0, t, ot, fresh: h ? count(value.new ?? 0, `${what}.new`) : 0 };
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
  const excluded: Record<string, number> = {};
  for (const [name, value] of Object.entries(excludedRaw)) excluded[name] = count(value, `coverage.excluded.${name}`);
  const kindsRaw = isRecord(raw.coverage.kinds) ? raw.coverage.kinds : {};
  const coverage: Coverage = {
    scope: text(raw.coverage.scope, 'coverage.scope'),
    streets: count(raw.coverage.streets, 'coverage.streets'),
    addresses: count(raw.coverage.addresses, 'coverage.addresses'),
    homes: count(raw.coverage.homes, 'coverage.homes'),
    kinds: {
      own: count(kindsRaw.own ?? 0, 'coverage.kinds.own'),
      section: count(kindsRaw.section ?? 0, 'coverage.kinds.section'),
      share: count(kindsRaw.share ?? 0, 'coverage.kinds.share'),
    },
    excluded,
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

  const areaNameOf = new Map(areas.map((area) => [area.id, area.name]));
  let total = 0;
  for (const [index, item] of raw.streets.entries()) {
    if (!isRecord(item) || !Array.isArray(item.p) || item.p.length % 2 !== 0) fail(`streets[${index}].p is not a list of pairs`);
    total += item.p.length / 2;
  }
  const points = new Int32Array(total * 2);
  const pointStreet = raw.streets.length > 65_535 ? new Uint32Array(total) : new Uint16Array(total);
  const pointRun = new Uint32Array(total);
  const runs: Run[] = [];
  let next = 0;
  const streets: Street[] = raw.streets.map((item: Record<string, unknown>, index: number) => {
    const encoded = item.p as number[];
    for (const step of encoded) if (!Number.isInteger(step)) fail(`streets[${index}].p holds something that is not a whole number`);
    const first = next;
    const size = encoded.length / 2;
    const area = Array.isArray(item.area) ? texts(item.area, `streets[${index}].area`) : [];
    // "pa" says which of the street's postcodes each point is in, one digit (0-9, a-z) a point.
    const pa = typeof item.pa === 'string' && item.pa.length === size ? item.pa : null;
    const firstRun = runs.length;
    if (!pa || area.length < 2) {
      decodePoints(encoded, points, first * 2);
      if (size > 0 || area.length > 0) runs.push({ street: index, area: area[0] ?? '', first, count: size });
      pointRun.fill(firstRun, first, first + size);
    } else {
      // The points are put in the order of the street's postcodes, so that each postcode's are together.
      const own = new Int32Array(size * 2);
      decodePoints(encoded, own, 0);
      let at = first;
      for (const [a, id] of area.entries()) {
        const start = at;
        for (let i = 0; i < size; i++) {
          const digit = parseInt(pa[i]!, 36);
          if (digit !== a && !(a === 0 && !(digit < area.length))) continue;
          points[2 * at] = own[2 * i]!;
          points[2 * at + 1] = own[2 * i + 1]!;
          pointRun[at] = runs.length;
          at++;
        }
        if (at > start) runs.push({ street: index, area: id, first: start, count: at - start });
      }
    }
    pointStreet.fill(index, first, first + size);
    next += size;
    const id = text(item.id, `streets[${index}].id`);
    return {
      id,
      name: typeof item.name === 'string' && item.name ? item.name : id,
      area,
      areaNames: area.map((areaId) => areaNameOf.get(areaId) ?? areaId),
      addr: count(item.addr ?? size, `streets[${index}].addr`),
      first,
      count: size,
      firstRun,
      runCount: runs.length - firstRun,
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
    pointRun,
    runs,
    registerYears: Math.max(0, Math.floor((Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${REGISTER_START}T00:00:00Z`)) / (365.25 * 86_400_000))),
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

/** The homes a filter leaves: all of them, or one type. Null when there is no figure. */
export function tallyFor(figures: Figures, type: TypeFilter): Tally | null {
  if (!figures.h) return null;
  if (type === 'all') return { h: figures.h, o: figures.o };
  // A unit without a figure of its own never shows one for a part of it.
  const h = figures.t[type];
  return h ? { h, o: figures.ot[type] ?? 0 } : null;
}
