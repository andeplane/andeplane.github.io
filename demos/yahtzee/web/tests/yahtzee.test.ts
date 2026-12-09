import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import {
  applyAction,
  boxPoints,
  isGameOver,
  isLegal,
  legalActions,
  newGame,
  scoreYahtzee,
  totalScore,
  type Action,
  type GameState,
} from "../src/engine.ts";
import { computeHint, evaluateAction, setYahtzeeValue } from "../src/hints.ts";
import { parseYahtzeeTable, tableValue, yTableIndex } from "../src/yahtzeeSolver.ts";

const table = parseYahtzeeTable(gunzipSync(readFileSync(new URL("../public/values/yahtzee.bin.gz", import.meta.url))));
setYahtzeeValue(tableValue(table));

/** A Yahtzee state with these dice rolled and these boxes already written. */
function position(dice: number[], written: Partial<Record<string, number>> = {}, rollsUsed = 1): GameState {
  const base = newGame(1, "yahtzee");
  const ids = ["ones", "twos", "threes", "fours", "fives", "sixes", "threeOfAKind", "fourOfAKind", "fullHouse", "smallStraight", "largeStraight", "yahtzee", "chance"];
  const scores = ids.map((id) => written[id] ?? null);
  const turn = scores.filter((s) => s !== null).length;
  return { ...base, scores, struck: scores.map((s) => s === 0), dice, held: [false, false, false, false, false], rollsUsed, turn };
}

test("Yahtzee scoring of every box", () => {
  const s = (id: Parameters<typeof scoreYahtzee>[0], dice: number[]) => scoreYahtzee(id, dice, false);
  assert.equal(s("fours", [4, 4, 1, 4, 2]), 12);
  assert.equal(s("threeOfAKind", [3, 3, 3, 5, 6]), 20);
  assert.equal(s("threeOfAKind", [3, 3, 2, 5, 6]), 0);
  assert.equal(s("fourOfAKind", [6, 6, 6, 6, 1]), 25);
  assert.equal(s("fullHouse", [2, 2, 5, 5, 5]), 25);
  assert.equal(s("fullHouse", [5, 5, 5, 5, 5]), 0);
  assert.equal(s("smallStraight", [1, 2, 3, 4, 6]), 30);
  assert.equal(s("smallStraight", [3, 4, 5, 6, 6]), 30);
  assert.equal(s("smallStraight", [1, 2, 3, 5, 6]), 0);
  assert.equal(s("largeStraight", [2, 3, 4, 5, 6]), 40);
  assert.equal(s("largeStraight", [1, 2, 3, 4, 6]), 0);
  assert.equal(s("yahtzee", [4, 4, 4, 4, 4]), 50);
  assert.equal(s("chance", [1, 2, 3, 4, 6]), 16);
});

test("a game has 13 turns, five dice, three rolls a turn and no saved rolls", () => {
  let state = newGame(7, "yahtzee");
  state = applyAction(state, { type: "roll", hold: [false, false, false, false, false] });
  assert.equal(state.dice!.length, 5);
  state = applyAction(state, { type: "roll", hold: [true, false, false, false, false] });
  state = applyAction(state, { type: "roll", hold: [true, true, false, false, false] });
  assert.equal(isLegal(state, { type: "roll", hold: [true, false, false, false, false] }), false);
  state = applyAction(state, { type: "score", category: "chance" });
  assert.equal(state.savedRolls, 0);
  assert.equal(isLegal(state, { type: "strike", category: "ones" }), false);
  while (!isGameOver(state)) {
    const actions = legalActions(state);
    state = applyAction(state, actions.find((a) => a.type === "score") ?? actions[0]);
  }
  assert.equal(state.turn, 13);
});

test("upper bonus 35 at 63, Yahtzee bonus and forced Joker rules", () => {
  // 63 reached: +35.
  const upper = position([6, 6, 6, 1, 2], { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15 });
  const after = applyAction(upper, { type: "score", category: "sixes" });
  assert.equal(totalScore(after), 45 + 18 + 35);
  // A second Yahtzee with 50 in the box: +100, and it must go in its upper box.
  const joker = position([3, 3, 3, 3, 3], { yahtzee: 50 });
  assert.equal(isLegal(joker, { type: "score", category: "fullHouse" }), false);
  const scored = applyAction(joker, { type: "score", category: "threes" });
  assert.equal(totalScore(scored), 50 + 15 + 100);
  // Upper box filled: any lower box, Full house and straights in full.
  const lower = position([3, 3, 3, 3, 3], { yahtzee: 50, threes: 9 });
  assert.equal(isLegal(lower, { type: "score", category: "ones" }), false);
  assert.equal(boxPoints(lower, "largeStraight"), 40);
  assert.equal(boxPoints(lower, "fullHouse"), 25);
  // Yahtzee box scratched: Joker still applies, no bonus.
  const zero = position([2, 2, 2, 2, 2], { yahtzee: 0, twos: 4 });
  const filled = applyAction(zero, { type: "score", category: "smallStraight" });
  assert.equal(totalScore(filled), 4 + 30);
  // Everything lower filled: an upper box for 0.
  const last = position([5, 5, 5, 5, 5], {
    fives: 15, threeOfAKind: 1, fourOfAKind: 1, fullHouse: 25, smallStraight: 30, largeStraight: 40, yahtzee: 50, chance: 20,
  });
  assert.equal(isLegal(last, { type: "score", category: "ones" }), true);
  assert.equal(boxPoints(last, "ones"), 0);
});

test("the shipped table is the optimum: 254.5877 from the start", () => {
  assert.ok(Math.abs(table[yTableIndex(0, 0, 0)] - 254.5877) < 1e-3);
  const { hint, exact } = computeHint(newGame(3, "yahtzee"));
  assert.equal(exact, true);
  assert.ok(Math.abs(hint.expectedFinalScore - 254.5877) < 1e-3);
});

test("hints rank every legal option and evaluations agree with them", () => {
  let state = newGame(11, "yahtzee");
  for (let step = 0; step < 60 && !isGameOver(state); step++) {
    const result = computeHint(state);
    if (state.dice === null) {
      state = applyAction(state, { type: "roll", hold: [false, false, false, false, false] });
      continue;
    }
    const { options, expectedFinalScore } = result.hint;
    assert.ok(options.length > 0);
    for (let i = 1; i < options.length; i++) assert.ok(options[i - 1].expectedFinalScore >= options[i].expectedFinalScore - 1e-9);
    const best = options[0];
    const action: Action =
      best.kind === "box" ? { type: "score", category: best.category } : { type: "roll", hold: [...best.hold] };
    assert.ok(isLegal(state, action));
    const evaluation = evaluateAction(state, action)!;
    assert.ok(evaluation.loss < 1e-9);
    assert.ok(Math.abs(evaluation.best - expectedFinalScore) < 1e-9);
    state = applyAction(state, action);
  }
});

test("a Yahtzee session survives the save and share format; old saves stay Maxi", async () => {
  const { appendAction, createSession, currentState, decodeShare, encodeShare, fromCompact, toCompact, variantOfSession } =
    await import("../src/session.ts");
  let session = createSession(42, "yahtzee");
  session = appendAction(session, { type: "roll", hold: [false, false, false, false, false] }, "player");
  session = appendAction(session, { type: "score", category: "fullHouse" }, "player");
  const compact = toCompact(session);
  assert.equal(compact.g, "y");
  const back = fromCompact(JSON.parse(JSON.stringify(compact)));
  assert.equal(variantOfSession(back), "yahtzee");
  assert.deepEqual(currentState(back).scores, currentState(session).scores);
  const shared = await decodeShare(await encodeShare(session));
  assert.equal(variantOfSession(shared), "yahtzee");
  const old = fromCompact({ v: 1, seed: 5, cursor: 1, nodes: [[0, 0, "r0"]] });
  assert.equal(variantOfSession(old), "maxi");
  assert.equal(currentState(old).dice!.length, 6);
});
