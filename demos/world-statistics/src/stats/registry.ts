/**
 * The statistics of the atlas. To add one, write its entry in `entries/` and add it to
 * this list (see "How to add a statistic" in the README). The gallery shows the newest
 * first; statistics added on the same day keep the order of this list.
 */
import { childMortality } from './entries/child-mortality.ts';
import { co2Emissions } from './entries/co2-emissions.ts';
import { electricityAccess } from './entries/electricity-access.ts';
import { electricityGeneration } from './entries/electricity-generation.ts';
import { extremePoverty } from './entries/extreme-poverty.ts';
import { fertilityRate } from './entries/fertility-rate.ts';
import { forestArea } from './entries/forest-area.ts';
import { healthSpending } from './entries/health-spending.ts';
import { housePrices } from './entries/house-prices.ts';
import { immigrants } from './entries/immigrants.ts';
import { internetAccess } from './entries/internet-access.ts';
import { income } from './entries/income.ts';
import { incomeInequality } from './entries/income-inequality.ts';
import { languageSimilarity } from './entries/language-similarity.ts';
import { lifeExpectancy } from './entries/life-expectancy.ts';
import { maternalMortality } from './entries/maternal-mortality.ts';
import { medianAge } from './entries/median-age.ts';
import { population } from './entries/population.ts';
import { remittances } from './entries/remittances.ts';
import { tobacco } from './entries/tobacco.ts';
import { trafficDeaths } from './entries/traffic-deaths.ts';
import { unemployment } from './entries/unemployment.ts';
import { universityDegrees } from './entries/university-degrees.ts';
import { womenInParliament } from './entries/women-in-parliament.ts';
import type { Statistic } from './types.ts';

export const STATISTICS: readonly Statistic[] = [
  population,
  unemployment,
  maternalMortality,
  healthSpending,
  remittances,
  immigrants,
  womenInParliament,
  tobacco,
  forestArea,
  universityDegrees,
  electricityAccess,
  extremePoverty,
  incomeInequality,
  childMortality,
  fertilityRate,
  internetAccess,
  income,
  electricityGeneration,
  medianAge,
  housePrices,
  trafficDeaths,
  co2Emissions,
  lifeExpectancy,
  languageSimilarity,
];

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
