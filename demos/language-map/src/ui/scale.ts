/**
 * The colour scale of the map: which class a score falls into, the legend labels with
 * the real class boundaries, and the colour ramps for both themes.
 *
 * DOM-free. The colours are samples of magma (matplotlib's perceptually uniform map by
 * Stéfan van der Walt and Nathaniel Smith, CC0; taken from d3-scale-chromatic, a test
 * recomputes them). Lightness rises steadily along it, so it reads in order, in
 * greyscale and with colour-vision deficiencies. On the dark map similar countries are
 * the bright ones — the world lights up where a language is understood — and on the
 * light map the dark ones. Class 0 means "no measurable similarity" and recedes towards
 * the surface; classes 1–5 and the "your language" step clear 2:1 against it (checked
 * with the dataviz palette validator, `--ordinal`, per surface).
 */
import { type Metric } from '../core/data.ts';

/** Number of similarity classes (not counting "your language" and "no data"). */
export const CLASS_COUNT = 6;

/**
 * Lower bounds of classes 1…5, per metric. Scores are heavily right-skewed (nine pairs in
 * ten are below 0.02–0.07), so the classes roughly double in width: a linear scale would
 * put almost every country into the first class.
 *
 * The first bound is the "no measurable similarity" line: below it a score is within the
 * noise floor left by names, loanwords and chance (see the README's limitations).
 */
export const CLASS_BOUNDS: Readonly<Record<Metric, readonly number[]>> = {
  'words-exact': [0.03, 0.06, 0.12, 0.25, 0.5],
  'words-fuzzy': [0.05, 0.1, 0.2, 0.4, 0.7],
  concepts: [0.05, 0.1, 0.2, 0.4, 0.7],
};

/** Class index 0…5 of a score. */
export function scoreClass(score: number, metric: Metric): number {
  const bounds = CLASS_BOUNDS[metric];
  let index = 0;
  while (index < bounds.length && score >= bounds[index]!) index++;
  return index;
}

/** What a country (or a ranking row) is painted with. */
export type Shade =
  | { readonly kind: 'class'; readonly index: number }
  /** The country speaks the selected language itself. */
  | { readonly kind: 'self' }
  /** No score for the current metric and script mode. */
  | { readonly kind: 'none' };

export const SHADE_SELF: Shade = { kind: 'self' };
export const SHADE_NONE: Shade = { kind: 'none' };

export function shadeForScore(score: number | null, metric: Metric): Shade {
  return score === null ? SHADE_NONE : { kind: 'class', index: scoreClass(score, metric) };
}

/**
 * A score as a percentage: one decimal below 10 % (most scores live there), none above.
 * 0 % is chance level, 100 % the language itself.
 */
export function formatPercent(score: number): string {
  const percent = score * 100;
  if (percent >= 9.95) return `${Math.round(percent)}%`;
  const rounded = Math.round(percent * 10) / 10;
  return `${rounded === 0 ? '0' : rounded.toFixed(1).replace(/\.0$/, '')}%`;
}

export interface LegendClass {
  readonly index: number;
  /** The lower bound in percent, shown at the left edge of the class: "0", "5", … */
  readonly tick: string;
  /** Short label for under a swatch: "0–3", "3–6", … "50+". */
  readonly label: string;
  /** Full label for assistive technology: "3 to 6 percent". */
  readonly longLabel: string;
}

/** The six classes with their real boundaries, in percent. */
export function legendClasses(metric: Metric): LegendClass[] {
  const bounds = CLASS_BOUNDS[metric].map((b) => Math.round(b * 100));
  const out: LegendClass[] = [];
  for (let index = 0; index <= bounds.length; index++) {
    const low = bounds[index - 1];
    const high = bounds[index];
    if (low === undefined) {
      out.push({ index, tick: '0', label: `0–${high}`, longLabel: `under ${high} percent` });
    } else if (high === undefined) {
      out.push({ index, tick: String(low), label: `${low}+`, longLabel: `${low} percent or more` });
    } else {
      out.push({ index, tick: String(low), label: `${low}–${high}`, longLabel: `${low} to ${high} percent` });
    }
  }
  return out;
}

export type ThemeName = 'light' | 'dark';

export interface MapPalette {
  /** Classes 0…5, lowest similarity first. */
  readonly classes: readonly string[];
  /** Countries that speak the selected language: the far end of the same ramp. */
  readonly self: string;
  /** Neutral fill of countries without a score, and the ink of its hatch. */
  readonly noData: string;
  readonly noDataHatch: string;
  /** The map surface (ocean) — what the ramps were validated against. */
  readonly surface: string;
  /** The page around the world: a shade away from the ocean, so the world reads as a lit plate. */
  readonly backdrop: string;
  /** The rim of light around the world, as `r, g, b`. */
  readonly glow: string;
  /** Line between neighbouring countries: a mid-tone that shows on both ends of the ramp. */
  readonly border: string;
  /** Coastline, so that the lowest class still reads as land. */
  readonly coast: string;
  /** Outline of "your language" countries, the focused country and the hovered one. */
  readonly outline: string;
  readonly graticule: string;
  /** True where the brightest countries get a halo (the dark map). */
  readonly bloom: boolean;
}

/** Where along magma (0 = black, 1 = pale yellow) each colour is taken. */
export const MAGMA_STOPS: Readonly<Record<ThemeName, { readonly classes: readonly number[]; readonly self: number }>> = {
  // Neither end is used in full: the darkest would vanish into the dark surface, the
  // palest into the light one.
  dark: { classes: [0.15, 0.4, 0.54, 0.67, 0.79, 0.9], self: 0.985 },
  light: { classes: [0.96, 0.76, 0.64, 0.52, 0.4, 0.28], self: 0.1 },
};

/**
 * Dark: near zero stays close to the dark surface and similarity grows brighter, to pale
 * yellow for the language itself. Light: the same map reversed, pale for near zero and
 * dark purple for the language itself.
 */
export const MAP_PALETTES: Readonly<Record<ThemeName, MapPalette>> = {
  light: {
    classes: ['#fdebac', '#fc8c63', '#ea5661', '#bf3a77', '#8c2981', '#5c167f'],
    self: '#140e36',
    noData: '#bfbec7',
    noDataHatch: '#8f8d9b',
    surface: '#f6f5fa',
    backdrop: '#efecf6',
    glow: '148, 44, 128',
    border: 'rgba(120, 100, 140, 0.55)',
    coast: 'rgba(100, 84, 120, 0.7)',
    outline: '#1d1730',
    graticule: '#e9e6f1',
    bloom: false,
  },
  dark: {
    classes: ['#251255', '#8c2981', '#c73d73', '#f2625d', '#fd9b6b', '#fecf92'],
    self: '#fcf7b9',
    noData: '#44434c',
    noDataHatch: '#6f6d7a',
    surface: '#0f0e16',
    backdrop: '#0a0910',
    glow: '199, 61, 115',
    border: 'rgba(150, 132, 178, 0.5)',
    coast: 'rgba(160, 142, 190, 0.6)',
    outline: '#ffffff',
    graticule: '#191722',
    bloom: true,
  },
};

export function shadeColor(shade: Shade, palette: MapPalette): string {
  switch (shade.kind) {
    case 'class':
      return palette.classes[shade.index] ?? palette.classes[palette.classes.length - 1]!;
    case 'self':
      return palette.self;
    case 'none':
      return palette.noData;
  }
}
