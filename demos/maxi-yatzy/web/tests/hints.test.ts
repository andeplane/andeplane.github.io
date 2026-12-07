import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyAction,
  CATEGORY_IDS,
  keepOfHold,
  newGame,
  NO_HOLD,
  openCategories,
  rerollsLeft,
  scoreCategory,
  totalScore,
  type GameState,
} from "../src/engine.ts";
import {
  actionValue,
  computeHint,
  evaluateAction,
  setValueSource,
  valueSource,
} from "../src/hints.ts";
import { createProvisionalSource } from "../src/provisionalValue.ts";
import { regret, type HintOption } from "../src/solverTypes.ts";
import { FULL_MASK } from "../src/turnSolver.ts";

const ROLL = { type: "roll" as const, hold: [...NO_HOLD] };

/** A state with chosen dice after the first roll, with some boxes filled. */
function position(dice: number[], filled: Partial<Record<string, number>> = {}, saved = 0): GameState {
  const base = newGame(7);
  const scores = CATEGORY_IDS.map((id) => filled[id] ?? null);
  return {
    ...base,
    scores,
    struck: scores.map((s) => s === 0),
    turn: scores.filter((s) => s !== null).length,
    savedRolls: saved,
    dice,
    rollsUsed: 1,
  };
}

function checkInvariants(state: GameState) {
  const { hint } = computeHint(state);
  assert.equal(hint.decision, "afterRoll");
  const options = hint.options;
  assert.equal(hint.expectedFinalScore, options[0].expectedFinalScore);
  for (let i = 1; i < options.length; i++)
    assert.ok(options[i - 1].expectedFinalScore >= options[i].expectedFinalScore - 1e-9, "sorted best first");
  for (const option of options) assert.ok(regret(hint, option) >= 0);
  const boxes = options.filter((o) => o.kind === "box");
  assert.deepEqual(
    boxes.map((o) => o.category).sort(),
    openCategories(state).sort(),
    "each open box once",
  );
  for (const box of boxes) {
    assert.equal(box.points, scoreCategory(box.category, state.dice!));
    assert.equal(box.savedRolls, rerollsLeft(state));
    assert.ok(box.expectedFinalScore >= totalScore(state) + box.points + box.bonusPoints - 1e-9);
  }
  const rerolls = options.filter((o) => o.kind === "reroll");
  if (rerollsLeft(state) === 0) assert.equal(rerolls.length, 0);
  const keys = new Set<string>();
  for (const reroll of rerolls) {
    const key = reroll.keep.join("");
    assert.ok(!keys.has(key), "each kept multiset once");
    keys.add(key);
    assert.deepEqual(keepOfHold(state.dice!, reroll.hold), [...reroll.keep], "hold realizes keep");
    assert.equal(reroll.rerolledDice, 6 - reroll.keep.reduce((a, b) => a + b, 0));
    assert.ok(reroll.rerolledDice >= 1);
    assert.equal(
      actionValue(state, { type: "roll", hold: [...reroll.hold] }),
      reroll.expectedFinalScore,
    );
  }
  // Ties: boxes before rerolls, then category order, then fewer kept dice.
  for (let i = 1; i < options.length; i++) {
    const [a, b] = [options[i - 1], options[i]];
    if (Math.abs(a.expectedFinalScore - b.expectedFinalScore) > 1e-9) continue;
    if (a.kind === "reroll") assert.equal(b.kind, "reroll", "box after a tied reroll");
    if (a.kind === "box" && b.kind === "box")
      assert.ok(CATEGORY_IDS.indexOf(a.category) < CATEGORY_IDS.indexOf(b.category));
  }
  return hint;
}

test("hint invariants at the start, mid game and near the end", () => {
  checkInvariants(applyAction(newGame(42), ROLL));
  checkInvariants(position([6, 6, 6, 2, 3, 6], { ones: 3, twos: 6, chance: 22 }, 3));
  const late = Object.fromEntries(
    CATEGORY_IDS.filter((id) => !["fours", "house", "maxiYatzy"].includes(id)).map((id) => [id, 10]),
  );
  const hint = checkInvariants(position([4, 4, 4, 1, 1, 1], late, 2));
  // Three open boxes: every next position is solved exactly.
  assert.equal(computeHint(position([4, 4, 4, 1, 1, 1], late, 2)).exact, true);
  assert.equal(hint.options.filter((o) => o.kind === "box").length, 3);
});

test("no rerolls left: only boxes", () => {
  let state = applyAction(newGame(3), ROLL);
  state = applyAction(state, { type: "roll", hold: [true, true, true, false, false, false] });
  state = applyAction(state, { type: "roll", hold: [true, true, true, false, false, false] });
  assert.equal(rerollsLeft(state), 0);
  const hint = checkInvariants(state);
  assert.ok(hint.options.every((o) => o.kind === "box"));
});

test("the last box: expected final score is exact and the obvious choice wins", () => {
  const filled = Object.fromEntries(CATEGORY_IDS.filter((id) => id !== "maxiYatzy").map((id) => [id, 5]));
  const state = position([3, 3, 3, 3, 3, 3], filled, 0);
  const { hint, exact } = computeHint(state);
  assert.equal(exact, true);
  const best = hint.options[0] as HintOption & { kind: "box" };
  assert.equal(best.kind, "box");
  assert.equal(best.category, "maxiYatzy");
  assert.equal(hint.expectedFinalScore, totalScore(state) + 100);
});

test("first roll and game over decisions", () => {
  const start = computeHint(newGame(1));
  assert.equal(start.hint.decision, "firstRoll");
  assert.equal(start.hint.options.length, 0);
  assert.equal(start.exact, false, "the provisional source is not exact with 20 boxes open");
  let state = newGame(9);
  while (state.turn < 20) {
    state = applyAction(state, ROLL);
    state = applyAction(state, { type: "strike", category: openCategories(state)[0] });
  }
  const over = computeHint(state);
  assert.equal(over.hint.decision, "gameOver");
  assert.equal(over.hint.expectedFinalScore, 0);
});

test("evaluating a decision: best has no loss, a worse strike has a loss", () => {
  const state = position([6, 6, 6, 6, 6, 5], { ones: 2 }, 0);
  const { hint } = computeHint(state);
  const best = hint.options[0];
  const action =
    best.kind === "box"
      ? { type: "score" as const, category: best.category }
      : { type: "roll" as const, hold: [...best.hold] };
  assert.equal(evaluateAction(state, action)!.loss, 0);
  const strike = evaluateAction(state, { type: "strike", category: "sixes" })!;
  assert.ok(strike.loss > 20, `striking 30 in Sixes loses points (${strike.loss})`);
});

test("the value source is pluggable", () => {
  const original = valueSource();
  try {
    setValueSource({ name: "zero", isExact: () => true, value: () => 0 });
    const state = position([1, 2, 3, 4, 5, 6], {}, 0);
    const { hint, source, exact } = computeHint(state);
    assert.equal(source, "zero");
    assert.equal(exact, true);
    // With no future value the best is the best box now, or a reroll that beats it.
    assert.ok(hint.expectedFinalScore >= 21);
  } finally {
    setValueSource(original);
  }
  assert.equal(valueSource().name, "provisional");
  assert.equal(createProvisionalSource().isExact(FULL_MASK), true);
});
