/**
 * What the page says about a value statistic: the numbers ready to rank and colour, the
 * visitor's own country in words, the highlights, and the facts of a country's detail.
 * Sentences are built from the real numbers. DOM-free.
 */
import { type AtlasCountries, type Coverage, coverageOf } from './countries.ts';
import { formatValue, inSentence } from './format.ts';
import { type RankedCountry, compare, comparisonPhrase, neighbours, rankPhrase, rankValues } from './ranking.ts';
import { breaksFor, classIndex } from './scale.ts';
import type { StatDataFile, ValueStatistic } from './types.ts';

/** A value statistic with its numbers, ranked and classed. */
export interface ValueView {
  readonly stat: ValueStatistic;
  /** Highest first. */
  readonly ranked: readonly RankedCountry[];
  readonly byCode: ReadonlyMap<string, RankedCountry>;
  /** The source's own world figure, or null. */
  readonly world: number | null;
  /** The five class boundaries. */
  readonly breaks: readonly number[];
  readonly coverage: Coverage;
  readonly countries: AtlasCountries;
  /** The year of each figure, when the figures are not all of one year (the latest a source has). */
  readonly years: Readonly<Record<string, number>> | null;
}

export function buildValueView(stat: ValueStatistic, file: StatDataFile, countries: AtlasCountries): ValueView {
  const ranked = rankValues(file.values, countries, stat.format.decimals);
  return {
    stat,
    ranked,
    byCode: new Map(ranked.map((entry) => [entry.code, entry])),
    world: file.aggregates?.world ?? null,
    breaks: breaksFor(stat.scale, ranked.map((entry) => entry.value), stat.format.decimals),
    coverage: coverageOf(ranked.map((entry) => entry.code)),
    countries,
    years: file.years ?? null,
  };
}

/** The colour class (0…5) of every country with a value. */
export function valueClasses(view: ValueView): Map<string, number> {
  const out = new Map<string, number>();
  for (const entry of view.ranked) out.set(entry.code, classIndex(entry.value, view.breaks));
  return out;
}

/** "75.4 years" for a country, or null without a figure. */
export function valueText(view: ValueView, code: string): string | null {
  const entry = view.byCode.get(code);
  return entry ? formatValue(view.stat.format, entry.value) : null;
}

/** "82nd of 236". */
export function rankText(view: ValueView, entry: RankedCountry): string {
  return rankPhrase(view.stat.direction, entry, view.ranked.length);
}

/** "1.9 years above the world average of 73.5 years", or null without a world figure. */
export function worldComparison(view: ValueView, value: number): string | null {
  if (view.world === null) return null;
  const { format } = view.stat;
  return comparisonPhrase(compare(format, value, view.world), `the world average of ${formatValue(format, view.world)}`);
}

export interface Callout {
  /** The first line, with the number: "Mexico: 75.4 years, 82nd of 236." */
  readonly lead: string;
  /** The second line, or null. */
  readonly more: string | null;
  /** The value in `lead` as a number and as text, so the page can count up to it; null when the lead has none. */
  readonly figure: { readonly value: number; readonly text: string } | null;
}

/**
 * The first thing the page says. With a country (the visitor's own): its value and rank,
 * then how it compares with the world. Without one: the world figure and the range.
 */
export function callout(view: ValueView, home: string | null): Callout {
  const { stat, ranked } = view;
  const { format } = stat;
  const name = home ? view.countries[home]?.name : undefined;
  const entry = home ? view.byCode.get(home) : undefined;
  if (home && name && entry) {
    const text = formatValue(format, entry.value);
    const versusWorld = worldComparison(view, entry.value);
    return {
      lead: `${name}: ${text}, ${rankText(view, entry)}.`,
      more: versusWorld ? `That is ${versusWorld}.` : null,
      figure: { value: entry.value, text },
    };
  }
  const top = ranked[0];
  const bottom = ranked[ranked.length - 1];
  const range = top && bottom ? `It ranges from ${formatValue(format, bottom.value)} in ${bottom.name} to ${formatValue(format, top.value)} in ${top.name}.` : null;
  const missing = home && name ? (stat.leftOut?.[home] ? `${name} is left out of this map. ` : `This source has no figure for ${name}. `) : '';
  if (view.world !== null) {
    const text = formatValue(format, view.world);
    return {
      lead: `${missing}Worldwide, ${inSentence(stat.inSentence, text)}.`,
      more: range,
      figure: { value: view.world, text },
    };
  }
  return { lead: `${missing}${range ?? `There are no figures for ${stat.title.toLowerCase()} yet.`}`, more: null, figure: null };
}

export type HighlightKind = 'highest' | 'lowest' | 'home' | 'world';

export interface ValueHighlight {
  readonly kind: HighlightKind;
  /** "Longest", "Shortest", "Your country", "World average". */
  readonly label: string;
  /** The country's name, or "The world". */
  readonly name: string;
  /** The value: "86.6 years". */
  readonly value: string;
  /** A line under it: "1st of 236", "the UN’s own figure". */
  readonly text: string;
  /** The country to open, or null for the world figure. */
  readonly code: string | null;
  /** The colour class of the value. */
  readonly classIndex: number;
}

/** The highlights: the two ends, the visitor's country (when it has a figure) and the world. */
export function valueHighlights(view: ValueView, home: string | null): ValueHighlight[] {
  const { stat, ranked } = view;
  const out: ValueHighlight[] = [];
  const top = ranked[0];
  const bottom = ranked[ranked.length - 1];
  if (!top || !bottom) return out;
  const card = (kind: HighlightKind, label: string, entry: RankedCountry): ValueHighlight => ({
    kind,
    label,
    name: entry.name,
    value: formatValue(stat.format, entry.value),
    text: rankText(view, entry),
    code: entry.code,
    classIndex: classIndex(entry.value, view.breaks),
  });
  out.push(card('highest', stat.extremes?.highest ?? 'Highest', top));
  out.push(card('lowest', stat.extremes?.lowest ?? 'Lowest', bottom));
  const own = home ? view.byCode.get(home) : undefined;
  if (own && own !== top && own !== bottom) out.push(card('home', 'Your country', own));
  if (view.world !== null) {
    const above = ranked.filter((entry) => entry.value > view.world!).length;
    out.push({
      kind: 'world',
      label: 'World average',
      name: 'The world',
      value: formatValue(stat.format, view.world),
      text: `${above} of ${ranked.length} countries and areas are above it`,
      code: null,
      classIndex: classIndex(view.world, view.breaks),
    });
  }
  return out;
}

export interface CountryFacts {
  readonly code: string;
  readonly name: string;
  /** Null when the map has no figure for the country. */
  readonly entry: RankedCountry | null;
  readonly value: string | null;
  readonly rank: string | null;
  readonly classIndex: number | null;
  /** "1.9 years above the world average of 73.5 years". */
  readonly versusWorld: string | null;
  /** "8.2 years below Norway, your country"; null when it is the visitor's country or that has no figure. */
  readonly versusHome: string | null;
  /** The nearest entries of the ranking: those just above (nearest first) and just below. */
  readonly above: readonly RankedCountry[];
  readonly below: readonly RankedCountry[];
  /** Why there is no figure, when there is none. */
  readonly missing: string | null;
  /** "The figure is for 2024." or "The figure is for 2022, the latest the source has for …", when the figures of this series are of different years. */
  readonly year: string | null;
}

/** Everything the detail of a country shows. */
export function countryFacts(view: ValueView, code: string, home: string | null): CountryFacts | null {
  const country = view.countries[code];
  if (!country) return null;
  const { stat } = view;
  const entry = view.byCode.get(code) ?? null;
  if (!entry) {
    return {
      code,
      name: country.name,
      entry: null,
      value: null,
      rank: null,
      classIndex: null,
      versusWorld: null,
      versusHome: null,
      above: [],
      below: [],
      year: null,
      missing: stat.leftOut?.[code] ?? `${stat.sources[0]!.shortName} has no figure for ${country.name}. Places the source does not list separately, or lists without a figure, stay grey on the map.`,
    };
  }
  const own = home && home !== code ? view.byCode.get(home) : undefined;
  const near = neighbours(view.ranked, code, 2);
  return {
    code,
    name: country.name,
    entry,
    value: formatValue(stat.format, entry.value),
    rank: rankText(view, entry),
    classIndex: classIndex(entry.value, view.breaks),
    versusWorld: worldComparison(view, entry.value),
    versusHome: own ? comparisonPhrase(compare(stat.format, entry.value, own.value), `${own.name}, your country`) : null,
    above: near.above,
    below: near.below,
    missing: null,
    year: yearSentence(view, code, country.name),
  };
}

/**
 * Which year a figure is from, when the figures of a series are of different years. An
 * older figure is the latest the source has for that country. A figure of the newest year
 * on the map only names its year: the source may already hold a later, early figure for
 * some countries that the map does not use, so "the latest" would not be true of all.
 */
function yearSentence(view: ValueView, code: string, name: string): string | null {
  const year = view.years?.[code];
  if (year === undefined) return null;
  const newest = Math.max(...Object.values(view.years!));
  return year < newest ? `The figure is for ${year}, the latest the source has for ${name}.` : `The figure is for ${year}.`;
}

/** One sentence for a share: "In Mexico, life expectancy at birth is 75.4 years (82nd of 236)." or the world line. */
export function shareSentence(view: ValueView, code: string | null): string {
  const entry = code ? view.byCode.get(code) : undefined;
  const { stat } = view;
  if (entry) return `In ${entry.name}, ${inSentence(stat.inSentence, formatValue(stat.format, entry.value))} (${rankText(view, entry)}).`;
  return callout(view, null).lead;
}

/** Search the ranking by country name, accent-insensitive; an empty query gives everything. */
export function searchRanking(ranked: readonly RankedCountry[], query: string): RankedCountry[] {
  const fold = (text: string) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...ranked];
  return ranked.filter((entry) => {
    const name = fold(entry.name);
    return words.every((word) => name.includes(word) || entry.code.toLowerCase() === word);
  });
}
