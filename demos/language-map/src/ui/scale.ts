/**
 * The colour scale of the map: which class a score falls into, the legend labels with
 * the real class boundaries, and the validated colour ramps for both themes.
 *
 * DOM-free. The ramps are one hue (aniline violet, OKLCH hue 300) stepped in lightness;
 * each was checked with the dataviz palette validator (`--ordinal`) against the map
 * surface of its theme. Class 0 means "no measurable similarity" and is allowed to recede
 * towards the surface; classes 1–5 and the "your language" step clear 2:1 against it.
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
  /** Short label for under a swatch: "under 3", "3–6", … "50 +". */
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
      out.push({ index, label: `under ${high}`, longLabel: `under ${high} percent` });
    } else if (high === undefined) {
      out.push({ index, label: `${low}+`, longLabel: `${low} percent or more` });
    } else {
      out.push({ index, label: `${low}–${high}`, longLabel: `${low} to ${high} percent` });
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
  /** Hairline between neighbouring countries (the surface colour: a gap, not a border). */
  readonly border: string;
  /** Coastline, so that the lightest class still reads as land. */
  readonly coast: string;
  /** Outline of "your language" countries, the focused country and the hovered one. */
  readonly outline: string;
  readonly graticule: string;
}

/**
 * Light: near zero is pale, the selected language is the darkest step.
 * Dark: the anchor flips — near zero stays close to the dark surface and similarity
 * grows brighter — with its own steps, not an automatic inversion.
 */
export const MAP_PALETTES: Readonly<Record<ThemeName, MapPalette>> = {
  light: {
    classes: ['#e7e1f6', '#b7a0e4', '#a17edc', '#8b5dce', '#743fb7', '#592893'],
    self: '#310e57',
    noData: '#dddce2',
    noDataHatch: '#a5a3af',
    surface: '#f6f5fa',
    border: '#f6f5fa',
    coast: '#9c97b0',
    outline: '#1d1730',
    graticule: '#e6e3ee',
  },
  dark: {
    classes: ['#342a46', '#59417e', '#7652ac', '#9369d4', '#ad87ed', '#c6aafa'],
    self: '#ebe3fc',
    noData: '#2b2a33',
    noDataHatch: '#55535f',
    surface: '#16151f',
    border: '#16151f',
    coast: '#5f5a73',
    outline: '#ffffff',
    graticule: '#211f2d',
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
