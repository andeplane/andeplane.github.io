/**
 * Colours for drawing inside a plate (the dark simulation window). They mirror the
 * `--stage-*` custom properties in `styles/main.css`; a canvas cannot read CSS variables
 * cheaply every frame, so they are repeated here. Keep the two in step.
 *
 * The meaning is fixed across the whole series, following propellant plumbing diagrams:
 * fuel is red-orange, oxidizer is blue, hot gas is amber. Do not use these three for
 * anything else.
 */
export const STAGE = {
  bg: '#0b131a',
  raised: '#131e27',
  line: '#24343f',
  ink: '#dbe6ec',
  soft: '#8ea2ae',
  fuel: '#ff6b3d',
  ox: '#4fb2ff',
  hot: '#ffc247',
  ok: '#5ad6a8',
  bad: '#ff7a6b',
  /** Metal: engine walls, tanks, structure. */
  metal: '#5b6f7c',
  metalLight: '#93a7b3',
} as const;

export const FONT = {
  sans: "'B612', 'Helvetica Neue', Arial, sans-serif",
  mono: "'B612 Mono', ui-monospace, Menlo, monospace",
} as const;

/** `rgba()` from a `#rrggbb` colour. */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/**
 * Colour of a hot body or gas at a temperature in kelvin: black-body-like, from dull red
 * through orange and yellow to white. For showing temperature, not for exact colorimetry.
 */
export function heat(kelvin: number): string {
  const t = Math.max(0, Math.min(1, (kelvin - 700) / (3600 - 700)));
  const stops: [number, [number, number, number]][] = [
    [0, [60, 16, 10]],
    [0.25, [190, 40, 16]],
    [0.5, [255, 122, 32]],
    [0.75, [255, 208, 96]],
    [1, [255, 250, 235]],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i];
    const [t0, c0] = stops[i - 1];
    if (t <= t1) {
      const u = (t - t0) / (t1 - t0);
      const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * u));
      return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
    }
  }
  return 'rgb(255, 250, 235)';
}
