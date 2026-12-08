/**
 * Personal statistics: the player's finished games, kept only in this
 * browser (or app) under STATS_KEY. A game is recorded once, when it is over
 * and every decision on its line has been reviewed, with its score, the
 * points its decisions lost and whether it was played "clean": in Play mode,
 * without Best move, Learning, or taking a decision back after a mistake
 * alert. Games loaded from a shared link are not the player's and are not
 * recorded.
 */
export interface GameRecord {
  seed: number;
  score: number;
  /** Points lost to decisions (sum over the line), or null if they could not be reviewed. */
  lost: number | null;
  mistakes: number;
  bonus: boolean;
  /** Played without Best move, Learning, or an undo after a mistake alert. */
  clean: boolean;
  undoneAfterAlert: boolean;
  usedBestMove: boolean;
  usedLearning: boolean;
  /** When the game finished (ms since 1970). */
  finishedAt: number;
}

export interface PersonalStats {
  version: 1;
  /** Finished games, oldest first (at most MAX_GAMES). */
  games: GameRecord[];
  /** Seeds of games loaded from a shared link: never recorded. */
  notMine: number[];
  /** The game in progress used Learning (by seed). */
  learningSeeds: number[];
}

export const STATS_KEY = "maxi-yatzy-personal-stats-v1";
const MAX_GAMES = 1000;
const MAX_SEEDS = 50;

export const emptyStats = (): PersonalStats => ({ version: 1, games: [], notMine: [], learningSeeds: [] });

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Parses stored statistics; anything damaged gives empty statistics rather than an error. */
export function parseStats(text: string | null): PersonalStats {
  if (!text) return emptyStats();
  try {
    const value = JSON.parse(text) as Partial<PersonalStats>;
    if (value.version !== 1 || !Array.isArray(value.games)) return emptyStats();
    const games = value.games.filter(
      (g): g is GameRecord =>
        !!g && isNumber(g.seed) && isNumber(g.score) && (g.lost === null || isNumber(g.lost)) && isNumber(g.finishedAt),
    );
    const seeds = (list: unknown) => (Array.isArray(list) ? list.filter(isNumber).slice(-MAX_SEEDS) : []);
    return { version: 1, games, notMine: seeds(value.notMine), learningSeeds: seeds(value.learningSeeds) };
  } catch {
    return emptyStats();
  }
}

export const hasGame = (stats: PersonalStats, seed: number): boolean => stats.games.some((g) => g.seed === seed);

/** Adds a finished game once (by seed); games loaded from a shared link are skipped. */
export function addGame(stats: PersonalStats, record: GameRecord): PersonalStats {
  if (hasGame(stats, record.seed) || stats.notMine.includes(record.seed)) return stats;
  return {
    ...stats,
    games: [...stats.games, record].slice(-MAX_GAMES),
    learningSeeds: stats.learningSeeds.filter((s) => s !== record.seed),
  };
}

const remember = (list: number[], seed: number) => (list.includes(seed) ? list : [...list, seed].slice(-MAX_SEEDS));
export const markNotMine = (stats: PersonalStats, seed: number): PersonalStats => ({
  ...stats,
  notMine: remember(stats.notMine, seed),
});
export const markLearning = (stats: PersonalStats, seed: number): PersonalStats =>
  stats.learningSeeds.includes(seed) ? stats : { ...stats, learningSeeds: remember(stats.learningSeeds, seed) };

export interface StatsSummary {
  played: number;
  clean: number;
  /** Mean score of all games, and of the clean ones (null without games). */
  average: number | null;
  cleanAverage: number | null;
  /** Best score of a clean game (of any game if none is clean). */
  best: number | null;
  bestIsClean: boolean;
  /** Mean points lost to decisions per game (games that could be reviewed). */
  averageLost: number | null;
  /** Newest first. */
  last10: GameRecord[];
}

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

export function summarizeStats(stats: PersonalStats): StatsSummary {
  const games = stats.games;
  const clean = games.filter((g) => g.clean);
  const pool = clean.length ? clean : games;
  return {
    played: games.length,
    clean: clean.length,
    average: mean(games.map((g) => g.score)),
    cleanAverage: mean(clean.map((g) => g.score)),
    best: pool.length ? Math.max(...pool.map((g) => g.score)) : null,
    bestIsClean: clean.length > 0,
    averageLost: mean(games.flatMap((g) => (g.lost === null ? [] : [g.lost]))),
    last10: games.slice(-10).reverse(),
  };
}

/** Storage that may be missing or full: reading never throws, writing reports failure. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadStats(store: KeyValueStore | null): PersonalStats {
  try {
    return parseStats(store?.getItem(STATS_KEY) ?? null);
  } catch {
    return emptyStats();
  }
}

export function saveStats(store: KeyValueStore | null, stats: PersonalStats): boolean {
  try {
    store?.setItem(STATS_KEY, JSON.stringify(stats));
    return !!store;
  } catch {
    return false;
  }
}
