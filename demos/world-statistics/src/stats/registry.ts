/**
 * The statistics of the atlas. To add one, write its entry in `entries/` and add it to
 * this list (see "How to add a statistic" in the README). The order here does not
 * matter: the gallery shows the newest first.
 */
import { co2Emissions } from './entries/co2-emissions.ts';
<<<<<<< HEAD
import { electricityGeneration } from './entries/electricity-generation.ts';
=======
import { housePrices } from './entries/house-prices.ts';
>>>>>>> worktree-agent-aac5b9e6297cf52ac
import { languageSimilarity } from './entries/language-similarity.ts';
import { lifeExpectancy } from './entries/life-expectancy.ts';
<<<<<<< HEAD
import { medianAge } from './entries/median-age.ts';
import type { Statistic } from './types.ts';

<<<<<<< HEAD
export const STATISTICS: readonly Statistic[] = [
  electricityGeneration,
  medianAge,
  housePrices,
  trafficDeaths,
  co2Emissions,
  lifeExpectancy,
  languageSimilarity,
];
=======
export const STATISTICS: readonly Statistic[] = [
  electricityGeneration,
  medianAge,
  housePrices,
  trafficDeaths,
  co2Emissions,
  lifeExpectancy,
  languageSimilarity,
];
>>>>>>> worktree-agent-aac5b9e6297cf52ac
=======
import { trafficDeaths } from './entries/traffic-deaths.ts';
import type { Statistic } from './types.ts';

export const STATISTICS: readonly Statistic[] = [
  electricityGeneration,
  medianAge,
  housePrices,
  trafficDeaths,
  co2Emissions,
  lifeExpectancy,
  languageSimilarity,
];
>>>>>>> worktree-agent-a5fff76786b6cd4a0

/**
 * Ids that were renamed: old id → the id it has now. A shared link with an old id then
 * still opens the right map. An id that is retired for good is simply removed from the
 * registry: the page falls back to the gallery and says so.
 */
export const RENAMED: Readonly<Record<string, string>> = {};

/** The id every link to the old Language Similarity Map resolves to. */
export const LANGUAGE_SIMILARITY_ID = 'language-similarity';

/** Newest first; statistics added on the same day keep the order of `stats`. */
export function newestFirst(stats: readonly Statistic[]): Statistic[] {
  return stats
    .map((stat, index) => ({ stat, index }))
    .sort((a, b) => (a.stat.added < b.stat.added ? 1 : a.stat.added > b.stat.added ? -1 : a.index - b.index))
    .map((entry) => entry.stat);
}

/** The statistic an id from a URL means, following renames; undefined when there is none. */
export function findStatistic(id: string | null | undefined, stats: readonly Statistic[] = STATISTICS): Statistic | undefined {
  if (!id) return undefined;
  const wanted = id.trim().toLowerCase();
  const seen = new Set<string>();
  let current = wanted;
  while (RENAMED[current] && !seen.has(current)) {
    seen.add(current);
    current = RENAMED[current]!;
  }
  return stats.find((stat) => stat.id === current);
}

/**
 * The sources of a statistic in a few words: "UN World Population Prospects 2024", or
 * "FrequencyWords and 2 more" when there are more than `show`.
 */
export function sourceSummary(stat: Statistic, show = 1): string {
  const names = stat.sources.map((source) => source.shortName);
  if (names.length <= show) return names.join(', ');
  const rest = names.length - show;
  return `${names.slice(0, show).join(', ')} and ${rest} more`;
}
