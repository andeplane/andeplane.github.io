/**
 * Joining the map's shapes to country codes. The shapes are Natural Earth's (through
 * `world-atlas`); each carries an ISO 3166-1 numeric id, which `countries.json` maps to
 * the alpha-2 codes the statistics use. A few shapes have no ISO id. DOM-free, so that
 * the tests can check the join against the real atlas.
 */
import type { AtlasCountries } from './countries.ts';

/**
 * Shapes without an ISO numeric id, matched by Natural Earth's name. Northern Cyprus and
 * Somaliland are drawn separately by Natural Earth; they take the data of the states they
 * are internationally counted under, which is also how the UN counts them.
 */
export const NAMED_FEATURES: Readonly<Record<string, string>> = {
  Kosovo: 'XK',
  'N. Cyprus': 'CY',
  Somaliland: 'SO',
  'Indian Ocean Ter.': 'IO',
};

/** The country that is not drawn: Antarctica. */
export const LEFT_OUT = 'AQ';

/** ISO numeric id (three characters) → alpha-2 code. */
export function numericIndex(countries: AtlasCountries): Map<string, string> {
  const index = new Map<string, string>();
  for (const [code, country] of Object.entries(countries)) {
    if (country.numeric) index.set(country.numeric, code);
  }
  return index;
}

/** The country code of a shape, or null for a shape that is no country in the table. */
export function featureCode(
  feature: { readonly id?: string | number | undefined; readonly name: string },
  byNumeric: ReadonlyMap<string, string>,
): string | null {
  const id = feature.id === undefined ? undefined : String(feature.id).padStart(3, '0');
  return (id && byNumeric.get(id)) || NAMED_FEATURES[feature.name] || null;
}
