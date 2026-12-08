import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addGame,
  emptyStats,
  loadStats,
  markLearning,
  markNotMine,
  parseStats,
  saveStats,
  STATS_KEY,
  summarizeStats,
  type GameRecord,
} from "../src/personalStats.ts";

const game = (seed: number, score: number, lost: number | null, clean = true): GameRecord => ({
  seed,
  score,
  lost,
  mistakes: 0,
  bonus: score > 450,
  clean,
  undoneAfterAlert: !clean,
  usedBestMove: false,
  usedLearning: false,
  finishedAt: 1_700_000_000_000 + seed,
});

test("games are recorded once, and shared games never", () => {
  let stats = addGame(emptyStats(), game(1, 480, 12));
  assert.equal(addGame(stats, game(1, 500, 0)), stats, "the same game again");
  stats = markNotMine(stats, 2);
  assert.equal(addGame(stats, game(2, 520, 3)).games.length, 1, "a game loaded from a shared link");
  stats = markLearning(stats, 3);
  assert.deepEqual(stats.learningSeeds, [3]);
  stats = addGame(stats, game(3, 400, 40, false));
  assert.deepEqual(stats.learningSeeds, [], "forgotten once the game is recorded");
  assert.equal(stats.games.length, 2);
});

test("the summary separates clean games and lists the last ten, newest first", () => {
  let stats = emptyStats();
  assert.deepEqual(summarizeStats(stats), {
    played: 0, clean: 0, average: null, cleanAverage: null, best: null, bestIsClean: false, averageLost: null, last10: [],
  });
  for (let i = 1; i <= 12; i++) stats = addGame(stats, game(i, 400 + i * 10, i === 5 ? null : i, i !== 12));
  const summary = summarizeStats(stats);
  assert.equal(summary.played, 12);
  assert.equal(summary.clean, 11);
  assert.equal(summary.average, (12 * 400 + 10 * 78) / 12);
  assert.equal(summary.cleanAverage, (11 * 400 + 10 * 66) / 11);
  assert.equal(summary.best, 510, "the best clean game, not the better game with an undo");
  assert.equal(summary.bestIsClean, true);
  assert.equal(summary.averageLost, (78 - 5) / 11, "games that could not be reviewed are left out");
  assert.deepEqual(summary.last10.map((g) => g.seed), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
  // Without clean games the best of all games is shown.
  const unclean = summarizeStats(addGame(emptyStats(), game(1, 300, 1, false)));
  assert.equal(unclean.best, 300);
  assert.equal(unclean.bestIsClean, false);
});

test("storage: round trip, damaged data and missing storage", () => {
  const memory = new Map<string, string>();
  const store = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
  const stats = addGame(emptyStats(), game(7, 499, 2.5));
  assert.equal(saveStats(store, stats), true);
  assert.deepEqual(loadStats(store), stats);
  memory.set(STATS_KEY, "{not json");
  assert.deepEqual(loadStats(store), emptyStats());
  assert.deepEqual(parseStats(JSON.stringify({ version: 2, games: [] })), emptyStats());
  assert.equal(parseStats(JSON.stringify({ version: 1, games: [{ seed: "x" }, game(1, 1, 1)] })).games.length, 1);
  assert.deepEqual(loadStats(null), emptyStats());
  assert.equal(saveStats(null, stats), false);
  const full = { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } };
  assert.equal(saveStats(full, stats), false);
});
