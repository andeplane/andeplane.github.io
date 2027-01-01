/** Number formatting for readouts and labels. Pure. */

const MINUS = '−';

/** Fixed number of decimals, with a real minus sign and thin-space thousands. */
export function fixed(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '–';
  const rounded = Math.abs(value).toFixed(decimals);
  const [whole, fraction] = rounded.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const negative = value < 0 && Number(rounded) !== 0;
  return `${negative ? MINUS : ''}${grouped}${fraction ? `.${fraction}` : ''}`;
}

/** About `digits` significant figures, never scientific notation for ordinary sizes. */
export function sig(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return '–';
  if (value === 0) return '0';
  const magnitude = Math.floor(Math.log10(Math.abs(value)));
  const decimals = Math.max(0, digits - 1 - magnitude);
  return fixed(value, Math.min(decimals, 6));
}

export interface Scaled {
  value: string;
  unit: string;
}

/** A quantity with an SI prefix chosen for it: 845000 N becomes 845 kN. */
export function si(value: number, unit: string, digits = 3): Scaled {
  if (!Number.isFinite(value)) return { value: '–', unit };
  const prefixes: [number, string][] = [
    [1e12, 'T'],
    [1e9, 'G'],
    [1e6, 'M'],
    [1e3, 'k'],
    [1, ''],
    [1e-3, 'm'],
    [1e-6, 'µ'],
  ];
  const size = Math.abs(value);
  for (const [factor, prefix] of prefixes) {
    if (size >= factor || factor === 1e-6) {
      if (size === 0) return { value: '0', unit };
      return { value: sig(value / factor, digits), unit: `${prefix}${unit}` };
    }
  }
  return { value: sig(value, digits), unit };
}

/** Seconds as "2 min 34 s", "45 s", "3 h 05 min" or "12 days". */
export function duration(seconds: number): string {
  if (!Number.isFinite(seconds)) return '–';
  const s = Math.max(0, seconds);
  if (s < 60) return `${sig(s, s < 10 ? 2 : 2)} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`;
  if (s < 86400 * 2) return `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')} min`;
  if (s < 86400 * 365 * 2) return `${sig(s / 86400, 3)} days`;
  return `${sig(s / (86400 * 365.25), 3)} years`;
}

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
