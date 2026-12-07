/**
 * The visitor's likely country, from the device's time zone. Made locally: no request,
 * nobody is asked. A network provider can still be plugged in later: anything that fits
 * `CountryProvider`. DOM-free: the caller passes the time zone in.
 */
import { TIME_ZONE_TABLE } from './timezones.generated.ts';

let zoneIndex: Map<string, string> | null = null;

function zones(): Map<string, string> {
  if (!zoneIndex) {
    zoneIndex = new Map();
    for (const group of TIME_ZONE_TABLE.split(';')) {
      const [country, names] = group.split(':');
      for (const name of (names ?? '').split(',')) if (name) zoneIndex.set(name.toLowerCase(), country!);
    }
  }
  return zoneIndex;
}

/** The country an IANA time zone belongs to (`Europe/Oslo` → `NO`), or null when unknown. */
export function countryForTimeZone(zone: string | null | undefined): string | null {
  if (!zone) return null;
  return zones().get(zone.trim().toLowerCase()) ?? null;
}

/** Anything that can say which country the visitor is in: ISO alpha-2, or null. */
export type CountryProvider = () => Promise<string | null>;

/** The default provider: the device's time zone. Instant, offline, and nobody is asked. */
export function timeZoneCountryProvider(timeZone: () => string | undefined): CountryProvider {
  return async () => {
    try {
      return countryForTimeZone(timeZone());
    } catch {
      return null;
    }
  };
}
