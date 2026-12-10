/**
 * United Nations location codes (M49) → the country codes of `countries.json`.
 *
 * For countries the M49 number is the ISO 3166-1 numeric code, which `countries.json`
 * carries. The few codes UN datasets use for places without an ISO number are listed here.
 */
import type { AtlasCountries } from '../../src/stats/countries.ts';

/** UN codes that are not ISO numeric codes. */
const UN_ONLY: Readonly<Record<string, string>> = {
  // "Kosovo (under UNSC res. 1244)" in World Population Prospects.
  '412': 'XK',
};

/** A lookup from a UN location code (number or string) to an alpha-2 code, or null. */
export function m49Lookup(countries: AtlasCountries): (code: number | string) => string | null {
  const byNumeric = new Map<string, string>();
  for (const [code, country] of Object.entries(countries)) {
    if (country.numeric) byNumeric.set(country.numeric, code);
  }
  return (code) => {
    const key = String(code).padStart(3, '0');
    return byNumeric.get(key) ?? UN_ONLY[key] ?? null;
  };
}
