/**
 * Draw the whole world, at rest and in its final colours, into any canvas: the picture
 * that is shared, the thumbnails of the gallery, and the map that flies from a gallery
 * card to its place on the page. The live map (map.ts) draws its own frames; this is the
 * still version of the same picture.
 */
import { type MapPalette, type Shade, SHADE_NONE, shadeColor } from '../ui/scale.ts';
import type { MapFeature, MapGeometry } from './geometry.ts';

export interface PaintOptions {
  /**
   * Scale of the line work and of the rim of light around the world: 1 for a picture of
   * about the size of the live map, less for a thumbnail, where full-width borders would
   * turn small countries into blots.
   */
  readonly lines?: number;
  /** Outline the countries with the `self` shade ("your language"). Default true. */
  readonly outlineSelf?: boolean;
}

/** The hatch of "no data": thin diagonal lines, `pixelRatio` device pixels wide. */
export function buildHatch(target: CanvasRenderingContext2D, palette: MapPalette, pixelRatio: number): CanvasPattern | null {
  const size = Math.max(4, Math.round(7 * pixelRatio));
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const t = tile.getContext('2d')!;
  t.strokeStyle = palette.noDataHatch;
  t.lineWidth = Math.max(1, pixelRatio);
  t.lineCap = 'square';
  t.beginPath();
  for (const offset of [-size, 0, size]) {
    t.moveTo(offset, size);
    t.lineTo(offset + size, 0);
  }
  t.stroke();
  return target.createPattern(tile, 'repeat');
}

/** The world as a lit plate: a rim of light, the ocean, the graticule. `scale` is pixels per world unit. */
export function drawWorld(
  target: CanvasRenderingContext2D,
  geometry: MapGeometry,
  palette: MapPalette,
  scale: number,
  lines = 1,
): void {
  for (const [width, alpha] of [
    [56, 0.016],
    [36, 0.024],
    [20, 0.034],
    [8, 0.05],
  ] as const) {
    target.lineWidth = (width * lines) / scale;
    target.strokeStyle = `rgba(${palette.glow}, ${alpha})`;
    target.stroke(geometry.sphere);
  }
  target.fillStyle = palette.surface;
  target.fill(geometry.sphere);
  target.lineWidth = Math.max(0.5, lines) / scale;
  target.strokeStyle = palette.graticule;
  target.stroke(geometry.graticule);
}

/** Where the world lands when it is fitted into a box: the scale and the top-left corner. */
export function fitWorld(
  geometry: MapGeometry,
  box: { x: number; y: number; width: number; height: number },
): { scale: number; x: number; y: number; width: number; height: number } {
  const scale = Math.min(box.width / geometry.width, box.height / geometry.height);
  const width = geometry.width * scale;
  const height = geometry.height * scale;
  return { scale, x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
}

/**
 * Paint the resting world into `box` of the target (in the target's pixels), each country
 * in the shade `shadeOf` gives it.
 */
export function paintWorld(
  target: CanvasRenderingContext2D,
  geometry: MapGeometry,
  box: { x: number; y: number; width: number; height: number },
  palette: MapPalette,
  shadeOf: (feature: MapFeature) => Shade,
  options: PaintOptions = {},
): void {
  const lines = options.lines ?? 1;
  const fit = fitWorld(geometry, box);
  const { scale } = fit;
  const level = geometry.levelFor(scale);
  target.save();
  target.setTransform(scale, 0, 0, scale, fit.x, fit.y);
  target.lineJoin = 'round';
  drawWorld(target, geometry, palette, scale, lines);
  const none: Path2D[] = [];
  const selves: Path2D[] = [];
  geometry.features.forEach((feature, i) => {
    const shade = shadeOf(feature);
    target.fillStyle = shadeColor(shade, palette);
    target.fill(level.paths[i]!);
    if (shade.kind === 'none') none.push(level.paths[i]!);
    if (shade.kind === 'self') selves.push(level.paths[i]!);
  });
  const pattern = buildHatch(target, palette, 2 * Math.max(0.5, lines));
  if (pattern) {
    pattern.setTransform(new DOMMatrix([1 / scale, 0, 0, 1 / scale, 0, 0]));
    target.fillStyle = pattern;
    for (const shape of none) target.fill(shape);
  }
  target.lineWidth = lines / scale;
  target.strokeStyle = palette.coast;
  for (const chunk of level.coast) target.stroke(chunk.path);
  target.strokeStyle = palette.border;
  for (const chunk of level.borders) target.stroke(chunk.path);
  if (options.outlineSelf !== false) {
    target.lineWidth = (2 * lines) / scale;
    target.strokeStyle = palette.outline;
    for (const shape of selves) target.stroke(shape);
  }
  target.restore();
}

/** The shade of a feature from a map of country codes; features without a code or an entry are "no data". */
export function shadeLookup(shades: ReadonlyMap<string, Shade>): (feature: MapFeature) => Shade {
  return (feature) => (feature.code && shades.get(feature.code)) || SHADE_NONE;
}
