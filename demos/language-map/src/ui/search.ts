/**
 * The picker's search: one list of languages and countries, matched without regard to
 * case, accents or punctuation. DOM-free.
 */
import { type CountriesData, type LanguageInfo } from '../core/data.ts';
import { LATIN_LETTER_FOLDS } from '../core/normalize.ts';
import { hasAnyData } from './defaults.ts';

export interface PickerEntry {
  readonly kind: 'language' | 'country';
  /** Language id or country code. */
  readonly id: string;
  /** English name. */
  readonly label: string;
  /** Second line: the native name of a language, the languages of a country. */
  readonly detail: string;
  /** The language that choosing this entry selects; null when there is no data. */
  readonly languageId: string | null;
  /** No data: shown, but cannot be chosen. */
  readonly disabled: boolean;
  /** Folded search strings: the names first, then aliases. */
  readonly keys: readonly string[];
  /** How many of `keys` are names (label, native name); the rest are aliases and codes. */
  readonly nameKeys: number;
}

/** Other names people type for a language. */
export const LANGUAGE_ALIASES: Readonly<Record<string, readonly string[]>> = {
  'zh-Hans': ['Mandarin', 'Chinese', 'Putonghua', '中文', '普通话', '汉语'],
  'zh-Hant': ['Mandarin', 'Chinese', '中文', '國語', '漢語'],
  yue: ['广东话', '廣東話', 'Yue'],
  nb: ['Norwegian', 'norsk', 'Bokmal'],
  nn: ['Norwegian', 'norsk', 'Nynorsk'],
  fil: ['Tagalog', 'Pilipino'],
  fa: ['Farsi', 'Dari'],
  es: ['Castilian', 'castellano'],
  nl: ['Flemish', 'Vlaams'],
  ro: ['Moldovan'],
  ms: ['Malaysian', 'Bahasa Malaysia'],
  id: ['Bahasa'],
  sw: ['Kiswahili'],
  ht: ['Kreyol', 'Creole'],
  ga: ['Gaelic'],
  el: ['Hellenic'],
  my: ['Myanmar'],
  km: ['Cambodian'],
  si: ['Sinhalese'],
  dv: ['Maldivian'],
  ky: ['Kirghiz'],
  hi: ['Hindustani'],
  ur: ['Hindustani'],
  sr: ['Serbo-Croatian'],
  hr: ['Serbo-Croatian'],
  bs: ['Serbo-Croatian'],
};

/** Other names people type for a country. */
export const COUNTRY_ALIASES: Readonly<Record<string, readonly string[]>> = {
  US: ['USA', 'United States of America', 'America'],
  GB: ['UK', 'Great Britain', 'Britain', 'England', 'Scotland', 'Wales', 'Northern Ireland'],
  AE: ['UAE', 'Emirates'],
  CD: ['Democratic Republic of the Congo', 'DR Congo', 'Congo-Kinshasa', 'Zaire'],
  CG: ['Republic of the Congo', 'Congo-Brazzaville'],
  CI: ['Ivory Coast'],
  CV: ['Cabo Verde'],
  CZ: ['Czech Republic'],
  KR: ['Korea', 'Republic of Korea'],
  KP: ['Korea', 'DPRK'],
  MK: ['Macedonia'],
  MM: ['Burma'],
  NL: ['Holland', 'The Netherlands'],
  PS: ['Palestinian Territories'],
  RU: ['Russian Federation'],
  SZ: ['Swaziland'],
  TL: ['East Timor'],
  TR: ['Turkey'],
  VA: ['Vatican', 'Holy See'],
  SY: ['Syrian Arab Republic'],
  IR: ['Persia'],
  LA: ['Lao PDR'],
  BN: ['Brunei Darussalam'],
  FM: ['Federated States of Micronesia'],
  MO: ['Macau'],
  ST: ['Sao Tome and Principe'],
  BA: ['Bosnia and Herzegovina', 'Bosnia'],
  TT: ['Trinidad and Tobago'],
  AG: ['Antigua and Barbuda'],
  KN: ['Saint Kitts and Nevis'],
  LC: ['Saint Lucia'],
  VC: ['Saint Vincent and the Grenadines'],
};

/** Accents on Latin letters only: in other scripts the marks are vowels, not decoration. */
const LATIN_ACCENTS = /(\p{Script=Latin})\p{M}+/gu;
const NOT_WORD = /[^\p{L}\p{M}\p{N}]+/gu;

/**
 * The form in which names and queries are compared: lower-case, accents and special
 * Latin letters folded (å→a, ø→o, ß→ss, ł→l …), punctuation turned into single spaces.
 * Non-Latin text only loses case and punctuation (its marks are part of the spelling).
 */
export function foldSearch(text: string): string {
  let out = text.toLowerCase().normalize('NFD').replace(LATIN_ACCENTS, '$1').normalize('NFC');
  for (const [from, to] of LATIN_LETTER_FOLDS) {
    if (out.includes(from)) out = out.split(from).join(to);
  }
  return out.replace(NOT_WORD, ' ').trim();
}

function uniqueKeys(values: readonly string[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    const key = foldSearch(value);
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

/**
 * Every language, then every country that has a language, each sorted by name. A country
 * selects its first language that has data.
 */
export function buildPickerIndex(languages: readonly LanguageInfo[], countries: CountriesData): PickerEntry[] {
  const byId = new Map(languages.map((language) => [language.id, language]));
  const byName = (a: PickerEntry, b: PickerEntry) => a.label.localeCompare(b.label, 'en');

  const languageEntries = languages.map((language): PickerEntry => {
    const names = uniqueKeys([language.name, language.nativeName]);
    const keys = uniqueKeys([language.name, language.nativeName, ...(LANGUAGE_ALIASES[language.id] ?? []), language.id]);
    const usable = hasAnyData(language);
    return {
      kind: 'language',
      id: language.id,
      label: language.name,
      detail: language.nativeName === language.name ? '' : language.nativeName,
      languageId: usable ? language.id : null,
      disabled: !usable,
      keys,
      nameKeys: names.length,
    };
  });

  const countryEntries: PickerEntry[] = [];
  for (const [code, country] of Object.entries(countries)) {
    if (country.languages.length === 0) continue;
    const spoken = country.languages.map((id) => byId.get(id)).filter((l): l is LanguageInfo => !!l);
    const first = spoken.find((language) => hasAnyData(language));
    const names = uniqueKeys([country.name]);
    countryEntries.push({
      kind: 'country',
      id: code,
      label: country.name,
      detail: spoken.map((language) => language.name).join(', '),
      languageId: first?.id ?? null,
      disabled: !first,
      keys: uniqueKeys([country.name, ...(COUNTRY_ALIASES[code] ?? []), code]),
      nameKeys: names.length,
    });
  }
  return [...languageEntries.sort(byName), ...countryEntries.sort(byName)];
}

/**
 * How well a folded key matches a folded query; lower is better, null is no match.
 * 0 the whole key · 1 the key starts with it · 2 a later word starts with it · 3 it
 * occurs inside a word (queries of two letters or more).
 */
export function matchRank(key: string, query: string): number | null {
  if (key === query) return 0;
  if (key.startsWith(query)) return 1;
  if (key.includes(' ' + query)) return 2;
  if (query.length >= 2 && key.includes(query)) return 3;
  return null;
}

/**
 * Entries matching the query, best first. Names beat aliases at the same rank, entries
 * with data beat those without, languages beat countries, a shorter name beats a longer
 * one (it is the closer match), then alphabetical. An empty query returns the whole index
 * in its own order.
 */
export function searchPicker(index: readonly PickerEntry[], query: string, limit = 60): PickerEntry[] {
  const folded = foldSearch(query);
  if (!folded) return index.slice();
  const hits: { entry: PickerEntry; rank: number; length: number }[] = [];
  for (const entry of index) {
    let best: number | null = null;
    let length = 0;
    entry.keys.forEach((key, i) => {
      // A code (`no`, `US`) only counts when typed in full, and ranks below a name or
      // alias typed in full: "uk" is the United Kingdom before it is Ukrainian.
      const isCode = i === entry.keys.length - 1 && key === entry.id.toLowerCase() && i >= entry.nameKeys;
      const rank = isCode ? (key === folded ? 0.25 : null) : matchRank(key, folded);
      if (rank === null) return;
      const weighted = rank + (i < entry.nameKeys ? 0 : 0.5);
      if (best === null || weighted < best) {
        best = weighted;
        length = key.length;
      }
    });
    if (best !== null) hits.push({ entry, rank: best, length });
  }
  hits.sort(
    (a, b) =>
      a.rank - b.rank ||
      Number(a.entry.disabled) - Number(b.entry.disabled) ||
      (a.entry.kind === b.entry.kind ? 0 : a.entry.kind === 'language' ? -1 : 1) ||
      a.length - b.length ||
      a.entry.label.localeCompare(b.entry.label, 'en'),
  );
  return hits.slice(0, limit).map((hit) => hit.entry);
}
