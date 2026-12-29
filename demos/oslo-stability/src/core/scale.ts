/**
 * The colour scale: the six classes a share falls into, their real boundaries for the
 * legend, and the colours for both themes.
 *
 * DOM-free. The share of homes that changed hands grows with the years looked back (a
 * few percent for one year, most homes for twenty), so fixed boundaries would paint the
 * whole map one colour at either end of the control. The boundaries are therefore five
 * round numbers, 5 or 10 points apart, placed around the share for everything covered
 * with the same years and the same type. They are the same for areas, streets and blocks,
 * so a colour means the same at every level, and the legend always shows them.
 *
 * The colours are magma, as in World Statistics (CC0; a test recomputes them from
 * d3-scale-chromatic), over a narrower stretch of it: on this map the marks are small
 * dots, so the quiet end has to stay visible against the surface too. Both ramps pass
 * the dataviz palette validator as ordinal ramps on their surface.
 */

/** Number of colour classes. */
export const CLASS_COUNT = 6;

/**
 * Lower bounds of classes 1…5, in whole percent, for a share `overall` (0…1) of
 * everything covered.
 */
export function classBounds(overall: number): number[] {
  const p = Math.min(100, Math.max(0, overall * 100));
  const step = p < 25 ? 5 : 10;
  const centre = Math.round(p / step) * step;
  // Two boundaries below the centre, the centre, two above; never a boundary at 0 or 100.
  const lowest = Math.min(Math.max(step, centre - 2 * step), 100 - 5 * step);
  return [0, 1, 2, 3, 4].map((i) => lowest + i * step);
}

/** Class index 0…5 of a share (0…1). The lowest class is the most stable. */
export function shareClass(share: number, bounds: readonly number[]): number {
  // Compare in units of 1/1000 percent so that 0.3 * 100 does not land under 30.
  const value = Math.round(share * 100_000);
  let index = 0;
  while (index < bounds.length && value >= bounds[index]! * 1000) index++;
  return index;
}

export interface LegendClass {
  readonly index: number;
  /** The lower bound in percent, shown at the left edge of the class. */
  readonly tick: string;
  /** For assistive technology: "10 to 20 percent". */
  readonly longLabel: string;
}

export function legendClasses(bounds: readonly number[]): LegendClass[] {
  const out: LegendClass[] = [];
  for (let index = 0; index <= bounds.length; index++) {
    const low = bounds[index - 1];
    const high = bounds[index];
    if (low === undefined) out.push({ index, tick: '0', longLabel: `under ${high} percent` });
    else if (high === undefined) out.push({ index, tick: String(low), longLabel: `${low} percent or more` });
    else out.push({ index, tick: String(low), longLabel: `${low} to ${high} percent` });
  }
  return out;
}

export type ThemeName = 'light' | 'dark';

export interface MapPalette {
  /** Classes 0…5: from few homes changing hands to many. */
  readonly classes: readonly string[];
  /** A unit without a figure. */
  readonly none: string;
  /** The map surface: what the ramps were validated against. */
  readonly surface: string;
  /** Address points that carry no figure at this level (the context under the blocks). */
  readonly ground: string;
  /** The ring around a dot and the edge of a hexagon. */
  readonly rim: string;
  /** The outline of what is selected. */
  readonly outline: string;
  /** Labels on the map and their halo. */
  readonly label: string;
  readonly halo: string;
}

/** Where along magma (0 = black, 1 = pale yellow) each class is taken. */
export const MAGMA_STOPS: Readonly<Record<ThemeName, readonly number[]>> = {
  // Dark: stable streets stay dim, the ones that turn over light up.
  dark: [0.36, 0.478, 0.596, 0.714, 0.832, 0.95],
  // Light: the same map reversed, pale orange to dark purple.
  light: [0.76, 0.64, 0.52, 0.4, 0.28, 0.16],
};

export const MAP_PALETTES: Readonly<Record<ThemeName, MapPalette>> = {
  light: {
    classes: ['#fc8c63', '#ea5661', '#bf3a77', '#8c2981', '#5c167f', '#29115a'],
    none: '#bfbec7',
    surface: '#f6f5fa',
    ground: '#d9d6e3',
    rim: 'rgba(246, 245, 250, 0.85)',
    outline: '#1d1730',
    label: '#1d1730',
    halo: 'rgba(246, 245, 250, 0.92)',
  },
  dark: {
    classes: ['#7c2382', '#ad347c', '#dc4869', '#f8765c', '#feae77', '#fde7a9'],
    none: '#55535f',
    surface: '#0f0e16',
    ground: '#2a2836',
    rim: 'rgba(15, 14, 22, 0.85)',
    outline: '#ffffff',
    label: '#f3eff8',
    halo: 'rgba(15, 14, 22, 0.9)',
  },
};

/** The colour of a class; -1 (no figure) gives the neutral grey. */
export function classColor(index: number, palette: MapPalette): string {
  if (index < 0) return palette.none;
  return palette.classes[Math.min(index, palette.classes.length - 1)]!;
}
