/**
 * The map geometry: Natural Earth countries (world-atlas, 1:50m) projected once with an
 * equal-area projection into a fixed "world" coordinate space. The map view only ever
 * scales and translates these paths, so panning and zooming never re-project.
 *
 * This module (with d3-geo and topojson-client) is loaded on demand, and the atlas itself
 * is fetched as a separate file.
 */
import { geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo';
import type { GeoPermissibleObjects } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, GeometryObject, Topology } from 'topojson-specification';
import atlasUrl from 'world-atlas/countries-50m.json?url';
import { type CountriesData } from '../core/data.ts';

export interface MapFeature {
  /** Country code of `countries.json`, or null for a feature that is no country there. */
  readonly code: string | null;
  /** Natural Earth's name, used when there is no country entry. */
  readonly name: string;
  readonly path: Path2D;
  /** Bounding box in world units. */
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** A point inside the shape, for framing and for tests. */
  readonly cx: number;
  readonly cy: number;
}

export interface MapGeometry {
  /** Size of the mapped area in world units: the whole width, down to south of Cape Horn. */
  readonly width: number;
  readonly height: number;
  readonly features: readonly MapFeature[];
  /** Borders between two different countries, as one path. */
  readonly borders: Path2D;
  readonly coast: Path2D;
  readonly sphere: Path2D;
  readonly graticule: Path2D;
}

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
  const toPath2D = (object: GeoPermissibleObjects) => new Path2D(path(object) ?? '');

  // A scratch context for "is this point inside the shape" while building.
  const scratch = document.createElement('canvas').getContext('2d')!;

  const features: MapFeature[] = [];
  const collection = topology.objects.countries;
  for (const geometry of collection.geometries) {
    // Antarctica has no national language; on this map it would be one large hatched
    // slab of "no data" that says nothing.
    if (codeOf(geometry) === LEFT_OUT) continue;
    const geo = feature(topology, geometry);
    const shape = toPath2D(geo);
    const [[x0, y0], [x1, y1]] = path.bounds(geo);
    if (!Number.isFinite(x0)) continue;
    let [cx, cy] = path.centroid(geo);
    if (!scratch.isPointInPath(shape, cx, cy)) {
      // Crescent-shaped countries (Norway, Croatia, Vietnam): take a grid point inside.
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
    });
  }

  const drawn = (geometry: GeometryObject<CountryProperties>) => codeOf(geometry) !== LEFT_OUT;
  const borders = toPath2D(mesh(topology, collection, (a, b) => a !== b && codeOf(a) !== codeOf(b)));
  const coast = toPath2D(mesh(topology, collection, (a, b) => a === b && drawn(a)));
  const height = projection([-ROTATION[0], SOUTH_EDGE])?.[1] ?? fullHeight;

  return {
    width: WORLD_WIDTH,
    height,
    features,
    borders,
    coast,
    sphere: toPath2D({ type: 'Sphere' }),
    graticule: toPath2D(geoGraticule10()),
  };
}
