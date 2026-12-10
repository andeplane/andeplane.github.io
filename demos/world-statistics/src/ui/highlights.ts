/**
 * The first things worth saying about a language: its nearest neighbour, a match one
 * would not expect, and the language least like it. Sentences are built from the real
 * scores. DOM-free.
 */
import { type LanguageInfo, type Metric } from '../core/data.ts';
import { type ScriptMode } from '../core/rules.ts';
import { SCRIPTS } from '../core/scripts.ts';
import { type RankingRow } from './ranking.ts';
import { CLASS_BOUNDS, formatPercent } from './scale.ts';

export type HighlightKind = 'closest' | 'surprise' | 'farthest';

export interface Highlight {
  readonly kind: HighlightKind;
  /** A short label: "Closest", "Unexpected", "Least alike". */
  readonly label: string;
  readonly row: RankingRow;
  /** One sentence with the number in it. */
  readonly text: string;
}

/** Kilometres between the home countries of two languages, or null when unknown. */
export type Distance = (a: string, b: string) => number | null;

/** A match counts as "far away" from this distance on. */
const FAR_KM = 3000;

/** What the score counts, as the end of "…% of …". */
function measured(metric: Metric, score: number): string {
  const percent = formatPercent(score);
  switch (metric) {
    case 'words-exact':
      return `${percent} of everyday words are spelled the same`;
    case 'words-fuzzy':
      return `${percent} of everyday words look alike`;
    case 'concepts':
      return `words for basic things like water and two are ${percent} alike`;
  }
}

/**
 * The opening sentence. `yours` turns it into the second person: the selected language
 * is the visitor's own.
 */
export function insightSentence(
  selected: LanguageInfo,
  rows: readonly RankingRow[],
  metric: Metric,
  mode: ScriptMode,
  yours: boolean,
): string {
  const top = rows[0];
  if (!top) {
    if (!selected.hasWords && !selected.hasConcepts) return `There is no data for ${selected.name} yet.`;
    return mode === 'native'
      ? `No other language here is written in the ${SCRIPTS[selected.script].name} script, so there is nothing to compare in its own script.`
      : `There are no scores for ${selected.name} on this measure.`;
  }
  const bounds = CLASS_BOUNDS[metric];
  if (top.score < bounds[0]!) {
    return `Nothing here comes close to ${selected.name}. The nearest is ${top.language.name} at ${formatPercent(top.score)}, which is no more than chance.`;
  }
  const lead = yours
    ? `${top.language.name} is your closest neighbour`
    : `${top.language.name} is the closest language to ${selected.name}`;
  return `${lead}: ${measured(metric, top.score)}.`;
}

function round(km: number): string {
  return (Math.round(km / 100) * 100).toLocaleString('en');
}

/**
 * Up to three highlights. The unexpected one is the best match in another script when
 * that is clearly measurable; otherwise the best match whose home is far away (this
 * needs `distance`, which the map supplies once it has loaded).
 */
export function highlightsFor(
  selected: LanguageInfo,
  rows: readonly RankingRow[],
  metric: Metric,
  distance: Distance | null,
): Highlight[] {
  const out: Highlight[] = [];
  const bounds = CLASS_BOUNDS[metric];
  const top = rows[0];
  if (!top || top.score < bounds[0]!) return out;
  out.push({ kind: 'closest', label: 'Closest', row: top, text: `${top.language.name}: ${measured(metric, top.score)}.` });

  const rest = rows.slice(1);
  const otherScript = rest.find((row) => row.language.script !== selected.script && row.score >= bounds[1]!);
  if (otherScript) {
    out.push({
      kind: 'surprise',
      label: 'Unexpected',
      row: otherScript,
      text: `${otherScript.language.name} is written in the ${SCRIPTS[otherScript.language.script].name} script, and still ${measured(metric, otherScript.score)}.`,
    });
  } else if (distance) {
    let best: { row: RankingRow; km: number } | null = null;
    for (const row of rest) {
      if (row.score < bounds[0]!) break;
      const km = distance(selected.id, row.language.id);
      if (km !== null && km >= FAR_KM && (!best || row.score > best.row.score)) best = { row, km };
    }
    if (best) {
      out.push({
        kind: 'surprise',
        label: 'Far away',
        row: best.row,
        text: `${best.row.language.name} is at home about ${round(best.km)} km away, and still ${measured(metric, best.row.score)}.`,
      });
    }
  }

  // Least alike: the lowest score among languages that are national somewhere; of several
  // at the same score, the one spoken in the most countries (the one people know).
  let last: RankingRow | null = null;
  for (const row of rows) {
    if (row.countryCodes.length === 0 || out.some((h) => h.row === row)) continue;
    if (!last || row.score < last.score || (row.score === last.score && row.countryCodes.length > last.countryCodes.length)) {
      last = row;
    }
  }
  if (last && last.score < bounds[0]!) {
    out.push({
      kind: 'farthest',
      label: 'Least alike',
      row: last,
      text: `${last.language.name}: ${formatPercent(last.score)}, nothing beyond chance.`,
    });
  }
  return out;
}

/** Great-circle distance in kilometres between two [longitude, latitude] points. */
export function greatCircleKm(a: readonly [number, number], b: readonly [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
