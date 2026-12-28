/**
 * How the numbers of a value statistic are written: "75.4", "75.4 years", "1.9 years",
 * "82nd". DOM-free. Numbers use English grouping ("12,400") everywhere.
 */
import type { ValueFormat } from './types.ts';

/** The number with its prefix and suffix, without the unit word: "75.4", "$12,400", "38%". */
export function formatNumber(format: ValueFormat, value: number): string {
  const digits = value.toLocaleString('en-US', {
    minimumFractionDigits: format.decimals,
    maximumFractionDigits: format.decimals,
  });
  // "-0.0" would be a rounding artefact, not a value.
  const clean = /^-0(\.0+)?$/.test(digits) ? digits.slice(1) : digits;
  return `${format.prefix ?? ''}${clean}${format.suffix ?? ''}`;
}

/** A round number in as few characters as possible, for the ticks of a legend: "30k", "1M", "2.5M". */
export function shortNumber(value: number): string {
  const [size, letter] = Math.abs(value) >= 1e6 ? [1e6, 'M'] : Math.abs(value) >= 1e3 ? [1e3, 'k'] : [1, ''];
  return `${(value / size).toLocaleString('en-US', { maximumFractionDigits: 2 })}${letter}`;
}

/** The value as it is said: "75.4 years", "1 year", "38%". */
export function formatValue(format: ValueFormat, value: number): string {
  const number = formatNumber(format, value);
  if (!format.unit) return number;
  const rounded = Number(value.toFixed(format.decimals));
  return `${number} ${rounded === 1 ? format.unit.one : format.unit.other}`;
}

/** "1st", "2nd", "3rd", "11th", "82nd", "113th". */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** Put a value into the statistic's sentence: "people are expected to live 75.4 years". */
export function inSentence(template: string, value: string): string {
  return template.replace('{value}', value);
}
