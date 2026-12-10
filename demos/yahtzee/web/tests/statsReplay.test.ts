import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { CATEGORY_IDS, totalScore, type CategoryId } from "../src/engine.ts";
import { currentState, decodeShare } from "../src/session.ts";
import { recordedSession, replayHref } from "../src/replayLink.ts";

// tests/fixtures/stats-replays.json is written by tools/build_statistics.py
// from the native simulator's records: a few games of every experiment under
// the standard rules (optimal, greedy, heuristic, random, ...), including the
// best and worst of each. The native dice come from the same seeded
// mulberry32 stream as newGame(seed), so replaying the recorded actions with
// the web engine must give the same boxes, points, saved rolls and total.
interface Recorded {
  experiment: string;
  seed: number;
  actions: string;
  points: number[];
  boxes: number[];
  savedBefore: number[];
  final: number;
}
const fixture = JSON.parse(
  readFileSync(new URL("../../tests/fixtures/stats-replays.json", import.meta.url), "utf8"),
) as { games: Recorded[] };

test("games recorded by the native simulator replay exactly in the web engine", () => {
  assert.ok(fixture.games.length >= 20);
  assert.ok(new Set(fixture.games.map((g) => g.experiment)).size >= 4);
  for (const game of fixture.games) {
    const state = currentState(recordedSession(game.seed, game.actions));
    const boxes = state.log.filter((entry) => entry.action.type !== "roll");
    assert.equal(boxes.length, 20, `${game.experiment} ${game.seed}`);
    boxes.forEach((entry, turn) => {
      const action = entry.action as { category: CategoryId };
      assert.equal(CATEGORY_IDS.indexOf(action.category), game.boxes[turn], `${game.seed} turn ${turn + 1} box`);
      assert.equal(entry.points, game.points[turn], `${game.seed} turn ${turn + 1} points`);
      assert.equal(entry.turn, turn);
    });
    // Saved rolls before each turn: the previous box entry's savedRolls.
    const saved = [0, ...boxes.slice(0, -1).map((entry) => entry.savedRolls ?? 0)];
    assert.deepEqual(saved, game.savedBefore, `${game.seed} saved rolls`);
    assert.equal(totalScore(state), game.final, `${game.experiment} seed ${game.seed} final`);
  }
});

test("a replay link opens the recorded game", async () => {
  const game = fixture.games[0];
  const href = await replayHref("./", game.seed, game.actions);
  assert.match(href, new RegExp(`^\\./\\?game=maxi&seed=${game.seed}#game=v1\\.`));
  const session = await decodeShare(href.slice(href.indexOf("#")));
  assert.equal(session.data.seed, game.seed);
  assert.equal(totalScore(currentState(session)), game.final);
  assert.ok(session.data.nodes.every((node) => node.actor === "computer"));
});
