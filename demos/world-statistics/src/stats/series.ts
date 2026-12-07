/**
 * Filters. A value statistic may declare dimensions ("Sex": both sexes, women, men;
 * "Fuel": all, coal, oil …). Every combination of options is a series: its own data file,
 * and where needed its own unit, scale, period, sentence and source. This module turns a
 * statistic and a selection into the series the page shows, and a selection into the
 * address and back. DOM-free.
 */
import type { Dimension, ValueStatistic } from './types.ts';

/** The chosen option of every dimension, by dimension id. */
export type Selection = Readonly<Record<string, string>>;

/** Address parameters the page uses itself: a dimension may not take one of these names. */
export const RESERVED_PARAMS: readonly string[] = [
  'stat', 'category', 'country', 'q', 'lang', 'metric', 'script', 'via', 'detail', 'debug', 'fixtures',
];

/** A value statistic seen through one selection: every field already is the series' own. */
export interface Series extends ValueStatistic {
  /** The option ids in dimension order, joined by dots; empty for a statistic without filters. */
  readonly key: string;
  readonly selection: Selection;
  /** The labels of the chosen options, in dimension order: ["Women"], ["Coal", "Per person"]. */
  readonly labels: readonly string[];
}

export function dimensionsOf(stat: ValueStatistic): readonly Dimension[] {
  return stat.dimensions ?? [];
}

export function defaultSelection(stat: ValueStatistic): Selection {
  return Object.fromEntries(dimensionsOf(stat).map((dimension) => [dimension.id, dimension.default]));
}

/** A valid selection: every dimension has one of its options; anything unknown falls back to the default. */
export function resolveSelection(stat: ValueStatistic, wanted: (dimension: string) => string | null | undefined): Selection {
  return Object.fromEntries(
    dimensionsOf(stat).map((dimension) => {
      const asked = wanted(dimension.id)?.trim().toLowerCase();
      const known = dimension.options.some((option) => option.id === asked);
      return [dimension.id, known ? asked! : dimension.default];
    }),
  );
}

/** The selection an address asks for: `?stat=co2&type=coal&measure=per-person`. */
export function selectionFromQuery(stat: ValueStatistic, search: string): Selection {
  const params = new URLSearchParams(search);
  return resolveSelection(stat, (dimension) => params.get(dimension));
}

/** The address parameters of a selection, in dimension order. Defaults are left out. */
export function selectionParams(stat: ValueStatistic, selection: Selection): [string, string][] {
  return dimensionsOf(stat)
    .filter((dimension) => selection[dimension.id] !== undefined && selection[dimension.id] !== dimension.default)
    .map((dimension) => [dimension.id, selection[dimension.id]!]);
}

/** The key of a selection: option ids in dimension order joined by dots; empty without dimensions. */
export function seriesKey(stat: ValueStatistic, selection: Selection): string {
  return dimensionsOf(stat)
    .map((dimension) => selection[dimension.id] ?? dimension.default)
    .join('.');
}

/** Every combination of options, the default first, then in the order the options are written. */
export function allSelections(stat: ValueStatistic): Selection[] {
  let out: Record<string, string>[] = [{}];
  for (const dimension of dimensionsOf(stat)) {
    out = out.flatMap((partial) => dimension.options.map((option) => ({ ...partial, [dimension.id]: option.id })));
  }
  const first = seriesKey(stat, defaultSelection(stat));
  return out.sort((a, b) => Number(seriesKey(stat, b) === first) - Number(seriesKey(stat, a) === first));
}

/** The data file of a series, below `public/data/stats/`. */
export function seriesFile(stat: ValueStatistic, key: string): string {
  return dimensionsOf(stat).length > 0 ? `${stat.id}/${key}.json` : `${stat.id}.json`;
}

/** The statistic as one series: the series' overrides applied, its caveats added. */
export function seriesOf(stat: ValueStatistic, selection: Selection): Series {
  const valid = resolveSelection(stat, (dimension) => selection[dimension]);
  const key = seriesKey(stat, valid);
  const { caveats, ...override } = stat.series?.[key] ?? {};
  return {
    ...stat,
    ...override,
    caveats: [...stat.caveats, ...(caveats ?? [])],
    key,
    selection: valid,
    labels: dimensionsOf(stat).map(
      (dimension) => dimension.options.find((option) => option.id === valid[dimension.id])!.label,
    ),
  };
}

/** The default series: what the gallery card shows. */
export function defaultSeries(stat: ValueStatistic): Series {
  return seriesOf(stat, defaultSelection(stat));
}

/**
 * The selections one change away from a selection (another option of one dimension), at
 * most `max`: the series worth fetching ahead, so that a change of filter is instant.
 */
export function nearbySelections(stat: ValueStatistic, selection: Selection, max = 8): Selection[] {
  const out: Selection[] = [];
  for (const dimension of dimensionsOf(stat)) {
    for (const option of dimension.options) {
      if (option.id !== selection[dimension.id]) out.push({ ...selection, [dimension.id]: option.id });
    }
  }
  return out.slice(0, max);
}

/** "Women", "Coal, per person": the chosen options in words, for a subtitle; empty without filters. */
export function selectionLabel(series: Series): string {
  return series.labels.map((label, i) => (i === 0 ? label : label.toLowerCase())).join(', ');
}

/** "Also by sex", "Also by fuel and measure": the gallery card's hint that a statistic has filters; empty without. */
export function filterHint(stat: ValueStatistic): string {
  const names = dimensionsOf(stat).map((dimension) => dimension.label.toLowerCase());
  if (names.length === 0) return '';
  const list = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `Also by ${list}`;
}
