/**
 * The map geometry: Natural Earth countries (world-atlas, 1:50m) projected once with an
 * equal-area projection into a fixed "world" coordinate space. The map view only ever
 * scales and translates these paths, so panning and zooming never re-project.
 *
 * This module (with d3-geo and topojson-client) is loaded on demand, and the atlas itself
 * is fetched as a separate file.
 */
import { geoCentroid, geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo';
import type { GeoPermissibleObjects } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { presimplify, simplify } from 'topojson-simplify';
import type { MultiLineString } from 'geojson';
import type { GeometryCollection, GeometryObject, Topology } from 'topojson-specification';
import atlasUrl from 'world-atlas/countries-50m.json?url';
import { type CountriesData } from '../core/data.ts';

export interface MapFeature {
  /** Country code of `countries.json`, or null for a feature that is no country there. */
  readonly code: string | null;
  /** Natural Earth's name, used when there is no country entry. */
  readonly name: string;
  /** The shape in full detail: what a tap is tested against. */
  readonly path: Path2D;
  /** Bounding box in world units. */
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** A point inside the shape, for framing and for tests. */
  readonly cx: number;
  readonly cy: number;
  /** Centre in degrees, [longitude, latitude], for distances between countries. */
  readonly lonLat: readonly [number, number];
}

/** A group of border or coast lines that lie close together, with their bounding box. */
export interface StrokeChunk {
  readonly path: Path2D;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/**
 * The map at one level of detail. Drawing 80 000 points when a country is ten pixels wide
 * is what makes a map stutter on a phone, so the shapes are simplified to about one
 * screen pixel for the zoom they are used at; neighbours stay gap-free because the
 * simplification works on the shared borders.
 */
export interface MapLevel {
  /** Shapes to draw, in the order of `MapGeometry.features`. */
  readonly paths: readonly Path2D[];
  /** Borders between two different countries. */
  readonly borders: readonly StrokeChunk[];
  readonly coast: readonly StrokeChunk[];
}

export interface MapGeometry {
  /** Size of the mapped area in world units: the whole width, down to south of Cape Horn. */
  readonly width: number;
  readonly height: number;
  readonly features: readonly MapFeature[];
  /** The level of detail for a zoom, given as screen pixels per world unit. */
  levelFor(scale: number): MapLevel;
  readonly sphere: Path2D;
  readonly graticule: Path2D;
}

/**
 * Levels of detail: use a level while the scale (screen pixels per world unit) is at most
 * `maxScale`. `weight` is the smallest triangle (in square degrees) that the
 * simplification keeps: about one screen pixel at `maxScale`. The last level is the
 * atlas as it is.
 */
const LEVELS: readonly { readonly maxScale: number; readonly weight: number }[] = [
  { maxScale: 0.6, weight: 0.15 },
  { maxScale: 1.3, weight: 0.04 },
  { maxScale: 3, weight: 0.008 },
  { maxScale: 7, weight: 0.0015 },
  { maxScale: Infinity, weight: 0 },
];

/** Border and coast lines are grouped into this many cells, so a zoomed view strokes few. */
const CHUNK_COLUMNS = 8;
const CHUNK_ROWS = 4;

const WORLD_WIDTH = 1000;
/** Central meridian 11°E: the cut runs through the Bering Strait, not through Chukotka. */
const ROTATION: [number, number] = [-11, 0];
/** Southern edge of the map: just south of Cape Horn. */
const SOUTH_EDGE = -57;
const LEFT_OUT = 'AQ';

/**
 * world-atlas features that carry no ISO numeric id, matched by name. Northern Cyprus and
 * Somaliland are drawn separately by Natural Earth; they take the data of the states they
 * are internationally counted under.
 */
const NAMED_FEATURES: Readonly<Record<string, string>> = {
  Kosovo: 'XK',
  'N. Cyprus': 'CY',
  Somaliland: 'SO',
  'Indian Ocean Ter.': 'IO',
};

interface CountryProperties {
  readonly name?: string;
}

export async function loadGeometry(countries: CountriesData): Promise<MapGeometry> {
  const response = await fetch(atlasUrl);
  if (!response.ok) throw new Error(`map geometry: HTTP ${response.status}`);
  const topology = (await response.json()) as Topology<{
    countries: GeometryCollection<CountryProperties>;
    land: GeometryCollection;
  }>;

  const codeByNumeric = new Map<string, string>();
  for (const [code, country] of Object.entries(countries)) {
    if (country.numeric) codeByNumeric.set(country.numeric, code);
  }
  const nameOf = (geometry: GeometryObject<CountryProperties>): string =>
    (geometry.properties as CountryProperties | undefined)?.name ?? '';
  const codeOf = (geometry: GeometryObject<CountryProperties>): string | null => {
    const id = geometry.id === undefined ? undefined : String(geometry.id).padStart(3, '0');
    return (id && codeByNumeric.get(id)) || NAMED_FEATURES[nameOf(geometry)] || null;
  };

  const projection = geoEqualEarth().rotate(ROTATION);
  projection.fitWidth(WORLD_WIDTH, { type: 'Sphere' });
  const path = geoPath(projection);
  // fitWidth puts the top-left corner of the sphere at the origin.
  const fullHeight = path.bounds({ type: 'Sphere' })[1][1];
  const height = projection([-ROTATION[0], SOUTH_EDGE])?.[1] ?? fullHeight;
  const toPath2D = (object: GeoPermissibleObjects) => new Path2D(path(object) ?? '');

  // Antarctica has no national language; on this map it would be one large hatched slab
  // of "no data" that says nothing. It is left out.
  const drawn = (geometry: GeometryObject<CountryProperties>) => codeOf(geometry) !== LEFT_OUT;
  type Countries = Topology<{ countries: GeometryCollection<CountryProperties> }>;
  const geometriesOf = (t: Countries) => t.objects.countries.geometries.filter(drawn);

  // A scratch context for "is this point inside the shape" while building.
  const scratch = document.createElement('canvas').getContext('2d')!;

  const features: MapFeature[] = [];
  for (const geometry of geometriesOf(topology)) {
    const geo = feature(topology, geometry);
    const shape = toPath2D(geo);
    const [[x0, y0], [x1, y1]] = path.bounds(geo);
    let [cx, cy] = path.centroid(geo);
    if (!Number.isFinite(cx) || !scratch.isPointInPath(shape, cx, cy)) {
      // Crescent-shaped countries (Norway, Croatia, Vietnam): take a grid point inside.
      cx = (x0 + x1) / 2;
      cy = (y0 + y1) / 2;
      let found = false;
      for (let iy = 1; iy < 12 && !found; iy++) {
        for (let ix = 1; ix < 12 && !found; ix++) {
          const x = x0 + ((x1 - x0) * ix) / 12;
          const y = y0 + ((y1 - y0) * iy) / 12;
          if (scratch.isPointInPath(shape, x, y)) {
            cx = x;
            cy = y;
            found = true;
          }
        }
      }
    }
    features.push({
      code: codeOf(geometry),
      name: nameOf(geometry),
      path: shape,
      x0,
      y0,
      x1,
      y1,
      cx,
      cy,
      lonLat: geoCentroid(geo),
    });
  }

  /** Group the lines of a mesh into cells of a coarse grid, one path per cell. */
  const chunks = (lines: MultiLineString): StrokeChunk[] => {
    const cells = new Map<number, { lines: number[][][]; x0: number; y0: number; x1: number; y1: number }>();
    for (const line of lines.coordinates) {
      const [[x0, y0], [x1, y1]] = path.bounds({ type: 'LineString', coordinates: line });
      if (!Number.isFinite(x0)) continue;
      const column = Math.min(CHUNK_COLUMNS - 1, Math.max(0, Math.floor(((x0 + x1) / 2 / WORLD_WIDTH) * CHUNK_COLUMNS)));
      const row = Math.min(CHUNK_ROWS - 1, Math.max(0, Math.floor(((y0 + y1) / 2 / fullHeight) * CHUNK_ROWS)));
      const key = row * CHUNK_COLUMNS + column;
      const cell = cells.get(key);
      if (cell) {
        cell.lines.push(line);
        cell.x0 = Math.min(cell.x0, x0);
        cell.y0 = Math.min(cell.y0, y0);
        cell.x1 = Math.max(cell.x1, x1);
        cell.y1 = Math.max(cell.y1, y1);
      } else {
        cells.set(key, { lines: [line], x0, y0, x1, y1 });
      }
    }
    return [...cells.values()].map((cell) => ({
      path: toPath2D({ type: 'MultiLineString', coordinates: cell.lines }),
      x0: cell.x0,
      y0: cell.y0,
      x1: cell.x1,
      y1: cell.y1,
    }));
  };

  const weighted = presimplify(topology as Countries);
  const buildLevel = (weight: number): MapLevel => {
    const source = weight > 0 ? (simplify(weighted, weight) as Countries) : (topology as Countries);
    const collection = source.objects.countries;
    return {
      paths: weight > 0 ? geometriesOf(source).map((geometry) => toPath2D(feature(source, geometry))) : features.map((f) => f.path),
      borders: chunks(mesh(source, collection, (a, b) => a !== b && codeOf(a) !== codeOf(b))),
      coast: chunks(mesh(source, collection, (a, b) => a === b && drawn(a))),
    };
  };

  // The coarsest level is needed for the first frame; the others are built while the
  // page is idle, or at the latest when a zoom first asks for them.
  const built: (MapLevel | undefined)[] = LEVELS.map(() => undefined);
  const level = (index: number): MapLevel => (built[index] ??= buildLevel(LEVELS[index]!.weight));
  level(0);
  const idle = (work: () => void) => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(work, { timeout: 2000 });
    else setTimeout(work, 300);
  };
  const buildNext = (index: number) => {
    if (index >= LEVELS.length) return;
    idle(() => {
      level(index);
      buildNext(index + 1);
    });
  };
  buildNext(1);

  return {
    width: WORLD_WIDTH,
    height,
    features,
    levelFor(scale) {
      const index = LEVELS.findIndex((entry) => scale <= entry.maxScale);
      return level(index < 0 ? LEVELS.length - 1 : index);
    },
    sphere: toPath2D({ type: 'Sphere' }),
    graticule: toPath2D(geoGraticule10()),
  };
}
