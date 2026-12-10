/**
 * Personal statistics: the player's finished games, kept only in this
 * browser (or app) under STATS_KEY. A game is recorded once, when it is over
 * and every decision on its line has been reviewed, with its score, the
 * points its decisions lost and whether it was played "clean": in Play mode,
 * without Best move, without Learning, and without going back at all (Back,
 * History or Undo; see wentBack in session.ts), since going back lets a
 * player see the next dice and choose again. Games loaded from a shared link
 * are not the player's and are not recorded.
 *
 * Records saved before going back was tracked (December 2026) have no
 * `usedBack` and keep the `clean` they were saved with, which only excluded
 * an undo after a mistake alert. Records without `lostIncomplete` were
 * measured completely.
 */
export interface GameRecord {
  seed: number;
  score: number;
  /**
   * Points lost to decisions that were measured (sum over the line), or null
   * if none could be. With `lostIncomplete` it is a lower bound.
   */
  lost: number | null;
  /**
   * True when some decisions were not measured: their hint came from the
   * rough fallback (hint data unavailable) or could not be computed.
   */
  lostIncomplete?: boolean;
  mistakes: number;
  bonus: boolean;
  /** Played in Play mode without Best move, Learning, Back, History or Undo. */
  clean: boolean;
  /** Back, History or Undo was used before the game was over. */
  usedBack?: boolean;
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
/** Each game keeps its own statistics: Maxi under STATS_KEY (as before), Yahtzee under its own key. */
export const statsKey = (variant: "yahtzee" | "maxi" = "maxi"): string =>
  variant === "maxi" ? STATS_KEY : "yahtzee-personal-stats-v1";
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
/** True if Learning was on at some point during the game with this seed (in progress or recorded). */
export const learningUsed = (stats: PersonalStats, seed: number): boolean =>
  stats.learningSeeds.includes(seed) || stats.games.some((g) => g.seed === seed && g.usedLearning);
/** Whether a finished game counts as clean (see the module comment). */
export const isClean = (game: { usedBack: boolean; usedBestMove: boolean; usedLearning: boolean }): boolean =>
  !game.usedBack && !game.usedBestMove && !game.usedLearning;
/** The points lost of a game that were measured completely, or null. */
const completeLoss = (game: GameRecord): number | null => (game.lostIncomplete ? null : game.lost);

export interface StatsSummary {
  played: number;
  clean: number;
  /** Mean score of all games, and of the clean ones (null without games). */
  average: number | null;
  cleanAverage: number | null;
  /** Best score of a clean game (of any game if none is clean). */
  best: number | null;
  bestIsClean: boolean;
  /** Mean points lost to decisions per game (games whose decisions were all measured). */
  averageLost: number | null;
  /** Games left out of averageLost because some of their decisions were not measured. */
  incompleteLost: number;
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
    averageLost: mean(games.flatMap((g) => (completeLoss(g) === null ? [] : [completeLoss(g)!]))),
    incompleteLost: games.filter((g) => completeLoss(g) === null).length,
    last10: games.slice(-10).reverse(),
  };
}

/** Storage that may be missing or full: reading never throws, writing reports failure. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadStats(store: KeyValueStore | null, variant: "yahtzee" | "maxi" = "maxi"): PersonalStats {
  try {
    return parseStats(store?.getItem(statsKey(variant)) ?? null);
  } catch {
    return emptyStats();
  }
}

export function saveStats(
  store: KeyValueStore | null,
  stats: PersonalStats,
  variant: "yahtzee" | "maxi" = "maxi",
): boolean {
  try {
    store?.setItem(statsKey(variant), JSON.stringify(stats));
    return !!store;
  } catch {
    return false;
  }
}
