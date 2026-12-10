/**
 * The state of a view and its URL form, so that a view can be shared and the browser's
 * back and forward buttons work. DOM-free: callers pass `location.search` in and get a
 * query string back.
 */
import { type CountriesData, type LanguageInfo, type Metric } from '../core/data.ts';
import { type ScriptMode } from '../core/rules.ts';
import { defaultLanguage, hasAnyData, languageIdForLocale, resolveMetric } from './defaults.ts';

export interface ViewState {
  /** The selected language: every country is compared with it. */
  readonly lang: string;
  readonly metric: Metric;
  readonly mode: ScriptMode;
  /** The country the language was picked through; its other languages are offered as chips. */
  readonly via: string | null;
  /** The country whose detail is open. */
  readonly country: string | null;
  /**
   * The language whose examples the detail shows: with `country`, one of that country's
   * languages (null = its best match); alone, a language opened from the ranking.
   */
  readonly detail: string | null;
}

/** What the URL asked for, before it is checked against the data. */
export interface RequestedState {
  readonly lang?: string;
  readonly metric?: Metric;
  readonly mode?: ScriptMode;
  readonly via?: string;
  readonly country?: string;
  readonly detail?: string;
}

/** URL words for the metrics and modes: the names the controls use. */
const METRIC_PARAM: Readonly<Record<Metric, string>> = {
  'words-exact': 'identical',
  'words-fuzzy': 'similar',
  concepts: 'meaning',
};
const MODE_PARAM: Readonly<Record<ScriptMode, string>> = { translit: 'romanized', native: 'own' };

function keyOf<K extends string>(table: Readonly<Record<K, string>>, value: string | null): K | undefined {
  if (value === null) return undefined;
  const wanted = value.toLowerCase();
  return (Object.keys(table) as K[]).find((key) => table[key] === wanted || key.toLowerCase() === wanted);
}

/** Read `?lang=nb&metric=similar&script=romanized&country=SE`. Unknown parameters are ignored. */
export function parseQuery(search: string): RequestedState {
  const params = new URLSearchParams(search);
  const text = (name: string): string | undefined => params.get(name)?.trim() || undefined;
  const out: { -readonly [K in keyof RequestedState]: RequestedState[K] } = {};
  const lang = text('lang');
  if (lang) out.lang = lang;
  const metric = keyOf(METRIC_PARAM, params.get('metric'));
  if (metric) out.metric = metric;
  const mode = keyOf(MODE_PARAM, params.get('script'));
  if (mode) out.mode = mode;
  const via = text('via');
  if (via) out.via = via.toUpperCase();
  const country = text('country');
  if (country) out.country = country.toUpperCase();
  const detail = text('detail');
  if (detail) out.detail = detail;
  return out;
}

/** The query string of a state, starting with `?`. Parameters are always in the same order. */
export function toQuery(state: ViewState): string {
  const params = new URLSearchParams();
  params.set('lang', state.lang);
  params.set('metric', METRIC_PARAM[state.metric]);
  params.set('script', MODE_PARAM[state.mode]);
  if (state.via) params.set('via', state.via);
  if (state.country) params.set('country', state.country);
  if (state.detail) params.set('detail', state.detail);
  return `?${params.toString()}`;
}

export interface StateContext {
  readonly languages: ReadonlyMap<string, LanguageInfo>;
  readonly countries: CountriesData;
  /** `navigator.languages`. */
  readonly preferred: readonly string[];
}

/** Language ids are case-sensitive in the data (`zh-Hans`); accept any casing in a URL. */
function findLanguageId(id: string | undefined, languages: ReadonlyMap<string, LanguageInfo>): string | undefined {
  if (!id) return undefined;
  if (languages.has(id)) return id;
  const wanted = id.toLowerCase();
  for (const key of languages.keys()) if (key.toLowerCase() === wanted) return key;
  // A hand-written address may use a plain language tag: `zh`, `no`, `pt-BR`.
  const fromTag = languageIdForLocale(id);
  return fromTag && languages.has(fromTag) ? fromTag : undefined;
}

/**
 * Turn a request into a state the page can show: unknown ids are dropped, the language
 * falls back to the visitor's own (else English), and a metric the language has no data
 * for is replaced by one it has.
 */
export function resolveState(requested: RequestedState, context: StateContext): ViewState {
  const { languages, countries } = context;
  const lang = findLanguageId(requested.lang, languages) ?? defaultLanguage(context.preferred, languages);
  const metric = resolveMetric(requested.metric, languages.get(lang));
  const mode = requested.mode ?? 'translit';

  const viaCountry = requested.via ? countries[requested.via] : undefined;
  const via = requested.via && viaCountry?.languages.includes(lang) ? requested.via : null;

  const country = requested.country && countries[requested.country] ? requested.country : null;
  const detailId = findLanguageId(requested.detail, languages);
  let detail: string | null = null;
  if (detailId) {
    if (country) {
      detail = countries[country]!.languages.includes(detailId) ? detailId : null;
    } else {
      detail = detailId !== lang && hasAnyData(languages.get(detailId)) ? detailId : null;
    }
  }
  return { lang, metric, mode, via, country, detail };
}

export function sameState(a: ViewState, b: ViewState): boolean {
  return (
    a.lang === b.lang &&
    a.metric === b.metric &&
    a.mode === b.mode &&
    a.via === b.via &&
    a.country === b.country &&
    a.detail === b.detail
  );
}

/** True when a detail (country or language) is open. */
export function hasDetail(state: ViewState): boolean {
  return state.country !== null || state.detail !== null;
}
