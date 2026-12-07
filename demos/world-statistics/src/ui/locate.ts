/**
 * Where the page starts: a guess at the visitor's language and country, made locally.
 *
 * The language comes from the browser's language list; the country from the device's
 * time zone. The guess itself makes no request: an IP lookup would need a third-party
 * service for every visit and would fail the day the page gets popular. A network
 * provider can still be plugged in later: anything that fits `CountryProvider`.
 * (The page does report anonymous usage statistics, among them the language it started
 * from but not the guessed country: see `usage.ts`.)
 *
 * DOM-free: the caller passes `navigator.languages` and the time zone in.
 */
import { type CountriesData, type LanguageInfo } from '../core/data.ts';
import { FALLBACK_LANGUAGE, hasAnyData, languageIdForLocale } from './defaults.ts';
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

export interface StartGuess {
  /** The language to start from. */
  readonly lang: string;
  /** What the guess rests on. */
  readonly basis: 'browser' | 'country' | 'fallback';
  /** The country the visitor seems to be in, when the map knows it. */
  readonly country: string | null;
  /**
   * Set when the country's main language is another one than the browser's (a Norwegian
   * browser in Mexico): offered as a one-tap alternative.
   */
  readonly alternative: { readonly lang: string; readonly country: string } | null;
}

/** The first language of a country that has data, or null. */
export function mainLanguageOf(
  code: string | null,
  countries: CountriesData,
  languages: ReadonlyMap<string, LanguageInfo>,
): string | null {
  const country = code ? countries[code] : undefined;
  return country?.languages.find((id) => hasAnyData(languages.get(id))) ?? null;
}

/**
 * Start from the browser's language when the map has data for it; mention the country's
 * main language when it is a different one. With no usable browser language, start from
 * the country's; with neither, from English.
 */
export function guessStart(
  preferred: readonly string[],
  countryCode: string | null,
  languages: ReadonlyMap<string, LanguageInfo>,
  countries: CountriesData,
): StartGuess {
  const country = countryCode && countries[countryCode] ? countryCode : null;
  const countryLanguage = mainLanguageOf(country, countries, languages);
  let browserLanguage: string | null = null;
  for (const tag of preferred) {
    const id = languageIdForLocale(tag);
    if (id && hasAnyData(languages.get(id))) {
      browserLanguage = id;
      break;
    }
  }
  if (browserLanguage) {
    const spokenThere = !!country && countries[country]!.languages.includes(browserLanguage);
    const alternative =
      country && countryLanguage && countryLanguage !== browserLanguage && !spokenThere
        ? { lang: countryLanguage, country }
        : null;
    return { lang: browserLanguage, basis: 'browser', country, alternative };
  }
  if (country && countryLanguage) {
    return { lang: countryLanguage, basis: 'country', country, alternative: null };
  }
  return { lang: FALLBACK_LANGUAGE, basis: 'fallback', country, alternative: null };
}
