import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORY_IDS, newGame, NO_HOLD, type Action, type GameState } from "../src/engine.ts";
import { computeHint, evaluateAction } from "../src/hints.ts";
import {
  alertText,
  alertThreshold,
  choiceWords,
  costText,
  isDecision,
  mistakeThreshold,
  optionOfAction,
  optionWords,
  parseAlertLevel,
  reviewDecision,
  shouldAlert,
  summarize,
  type DecisionReview,
} from "../src/mistakes.ts";
import {
  anyUndoneAfterAlert,
  appendAction,
  createSession,
  currentState,
  fromCompact,
  markUndoneAfterAlert,
  parentCursor,
  seekSession,
  sessionLog,
  toCompact,
} from "../src/session.ts";
import type { HintOption } from "../src/solverTypes.ts";

/** A state after the first roll of a turn with chosen dice and filled boxes. */
function position(dice: number[], filled: Partial<Record<string, number>> = {}, saved = 0, rollsUsed = 1): GameState {
  const base = newGame(7);
  const scores = CATEGORY_IDS.map((id) => filled[id] ?? null);
  return {
    ...base,
    scores,
    struck: scores.map((s) => s === 0),
    turn: scores.filter((s) => s !== null).length,
    savedRolls: saved,
    dice,
    rollsUsed,
  };
}

const hold = (...indices: number[]) => Array.from({ length: 6 }, (_, i) => indices.includes(i));
const roll = (...indices: number[]): Action => ({ type: "roll", hold: hold(...indices) });

test("alert levels: thresholds, parsing and the default", () => {
  assert.equal(parseAlertLevel(null), "mistakes");
  assert.equal(parseAlertLevel("nonsense"), "mistakes");
  assert.equal(parseAlertLevel("big"), "big");
  assert.equal(alertThreshold("big"), 5);
  assert.equal(alertThreshold("mistakes"), 1);
  assert.equal(alertThreshold("everything"), 0.1);
  // At the threshold alerts; below does not; Off never does.
  assert.equal(shouldAlert(1, "mistakes"), true);
  assert.equal(shouldAlert(1 - 1e-12, "mistakes"), true, "rounding noise at the threshold still alerts");
  assert.equal(shouldAlert(0.99, "mistakes"), false);
  assert.equal(shouldAlert(4.99, "big"), false);
  assert.equal(shouldAlert(5, "big"), true);
  assert.equal(shouldAlert(0.1, "everything"), true);
  assert.equal(shouldAlert(0.09, "everything"), false);
  assert.equal(shouldAlert(0, "everything"), false);
  assert.equal(shouldAlert(1000, "off"), false);
  assert.equal(mistakeThreshold("off"), 1, "the summary still counts mistakes of a point or more");
  assert.equal(mistakeThreshold("everything"), 0.1);
});

test("a reroll is valued by its kept dice, the same as the solver's evaluation", () => {
  const state = position([5, 5, 2, 5, 1, 3]);
  const { hint } = computeHint(state);
  for (const action of [roll(0, 1, 3), roll(1, 3, 0), roll(0), roll(), roll(2, 4, 5)]) {
    const review = reviewDecision(hint, state, action)!;
    const evaluation = evaluateAction(state, action)!;
    assert.ok(review, "every reroll with a die rerolled is an option");
    assert.equal(review.chosenOption.kind, "reroll");
    assert.ok(Math.abs(review.loss - evaluation.loss) < 1e-9, `loss of ${JSON.stringify(action)}`);
    assert.ok(Math.abs(review.best - evaluation.best) < 1e-9);
    assert.ok(review.loss >= 0);
  }
  // Holding the same faces on other dice is the same option.
  assert.equal(optionOfAction(hint, state, roll(0, 1, 3)), optionOfAction(hint, state, roll(1, 3, 0)));
  // Holding all six is not a reroll.
  assert.equal(optionOfAction(hint, state, roll(0, 1, 2, 3, 4, 5)), null);
});

test("a box is valued by its category, scored or struck, the same as the solver's evaluation", () => {
  const state = position([6, 6, 6, 6, 2, 2], { ones: 3, twos: 6 }, 2, 2);
  const { hint } = computeHint(state);
  const actions: Action[] = [
    { type: "score", category: "tower" },
    { type: "score", category: "sixes" },
    { type: "score", category: "chance" },
    { type: "strike", category: "maxiYatzy" },
    { type: "strike", category: "smallStraight" },
  ];
  for (const action of actions) {
    const review = reviewDecision(hint, state, action)!;
    const evaluation = evaluateAction(state, action)!;
    assert.equal(review.chosenOption.kind, "box");
    assert.ok(Math.abs(review.loss - evaluation.loss) < 1e-9, `loss of ${JSON.stringify(action)}`);
  }
  // The best option itself costs nothing.
  const best = hint.options[0];
  const bestAction: Action =
    best.kind === "box"
      ? { type: best.points ? "score" : "strike", category: best.category }
      : { type: "roll", hold: best.hold };
  assert.equal(reviewDecision(hint, state, bestAction)!.loss, 0);
  // Striking Maxi Yatzy with four sixes is a real mistake.
  assert.ok(reviewDecision(hint, state, { type: "strike", category: "maxiYatzy" })!.loss >= 1);
});

test("only rerolls and boxes are decisions", () => {
  const start = newGame(3);
  assert.equal(isDecision(start, { type: "roll", hold: [...NO_HOLD] }), false, "the first roll of a turn");
  const rolled = position([1, 2, 3, 4, 5, 6]);
  assert.equal(isDecision(rolled, roll(0)), true);
  assert.equal(isDecision(rolled, { type: "score", category: "fullStraight" }), true);
  const noRolls = position([1, 2, 3, 4, 5, 6], {}, 0, 3);
  assert.equal(isDecision(noRolls, roll(0)), false, "no reroll is left");
  // The first roll has no hint options to match.
  assert.equal(optionOfAction(computeHint(start).hint, start, { type: "roll", hold: [...NO_HOLD] }), null);
});

test("alert words: cost, the best option and the player's choice", () => {
  assert.equal(costText(3.4), "That cost 3.4 points");
  assert.equal(costText(1.0), "That cost 1.0 point");
  assert.equal(costText(0.123), "That cost 0.1 points");
  const keep: HintOption = { kind: "reroll", keep: [0, 0, 0, 0, 3, 0], hold: hold(0, 1, 2), rerolledDice: 3, expectedFinalScore: 400 };
  const all: HintOption = { kind: "reroll", keep: [0, 0, 0, 0, 0, 0], hold: hold(), rerolledDice: 6, expectedFinalScore: 399 };
  const one: HintOption = { kind: "reroll", keep: [0, 0, 0, 0, 5, 0], hold: hold(0, 1, 2, 3, 4), rerolledDice: 1, expectedFinalScore: 398 };
  const cabin: HintOption = { kind: "box", category: "cabin", points: 22, bonusPoints: 0, savedRolls: 1, expectedFinalScore: 401 };
  const strike: HintOption = { kind: "box", category: "maxiYatzy", points: 0, bonusPoints: 0, savedRolls: 2, expectedFinalScore: 390 };
  const sixes: HintOption = { kind: "box", category: "sixes", points: 24, bonusPoints: 100, savedRolls: 0, expectedFinalScore: 500 };
  assert.equal(optionWords(keep), "keep 5 5 5 and reroll 3 dice");
  assert.equal(optionWords(all), "reroll all 6 dice");
  assert.equal(optionWords(one), "keep 5 5 5 5 5 and reroll 1 die");
  assert.equal(optionWords(cabin), "Cabin (Hytte) for 22, saving 1 roll");
  assert.equal(optionWords(strike), "strike Maxi Yatzy, saving 2 rolls");
  assert.equal(optionWords(sixes), "Sixes for 24 (+100 bonus)");
  assert.equal(choiceWords(keep), "kept 5 5 5 and rerolled 3 dice");
  assert.equal(choiceWords(cabin), "wrote Cabin (Hytte) for 22, saving 1 roll");
  assert.equal(choiceWords(strike), "struck Maxi Yatzy, saving 2 rolls");
  const review: DecisionReview = {
    turn: 4, best: 401, chosen: 397.6, loss: 3.4, bestOption: cabin, chosenOption: keep, exact: false, source: "solver table",
  };
  assert.deepEqual(alertText(review), {
    cost: "That cost 3.4 points",
    best: "Best: Cabin (Hytte) for 22, saving 1 roll",
    yours: "You kept 5 5 5 and rerolled 3 dice",
  });
});

test("the game summary adds up losses, counts mistakes and finds the biggest", () => {
  const option: HintOption = { kind: "reroll", keep: [0, 0, 0, 0, 0, 0], hold: hold(), rerolledDice: 6, expectedFinalScore: 0 };
  const r = (turn: number, loss: number): DecisionReview => ({
    turn, best: 400, chosen: 400 - loss, loss, bestOption: option, chosenOption: option, exact: false, source: "",
  });
  const summary = summarize([r(1, 0), r(2, 2.5), null, r(3, 0.4), undefined, r(9, 7.25)], 1);
  assert.ok(Math.abs(summary.lost - 10.15) < 1e-9);
  assert.equal(summary.mistakes, 2);
  assert.equal(summary.biggest?.turn, 9);
  assert.equal(summary.reviewed, 4);
  assert.equal(summary.pending, 1);
  const clean = summarize([r(1, 0), r(2, 0.01)], 0.1);
  assert.equal(clean.mistakes, 0);
  assert.equal(clean.biggest, null, "nothing worth showing");
});

test("Undo after an alert restores the decision point and is recorded in the log", () => {
  let session = createSession(4242);
  session = appendAction(session, { type: "roll", hold: [...NO_HOLD] }, "player");
  const decisionPoint = session.data.cursor;
  const before = currentState(session);
  const reroll = roll(0, 1);
  session = appendAction(session, reroll, "player");
  const mistake = session.data.cursor;
  const seen = currentState(session).dice;
  // Undo: mark the node, go back to its parent.
  session = markUndoneAfterAlert(session, mistake);
  session = seekSession(session, parentCursor(session));
  assert.equal(session.data.cursor, decisionPoint);
  assert.deepEqual(currentState(session), before, "the same dice, rolls and scores as before the decision");
  assert.equal(anyUndoneAfterAlert(session), true);
  // The flag survives saving, sharing and the downloadable log.
  const restored = fromCompact(JSON.parse(JSON.stringify(toCompact(session))));
  assert.equal(restored.data.nodes[mistake - 1].undoneAfterAlert, true);
  assert.equal(restored.data.nodes[decisionPoint - 1].undoneAfterAlert, undefined);
  assert.equal(sessionLog(restored).tree[mistake - 1].undoneAfterAlert, true);
  // Old saves without the flag still load, and a damaged flag does not.
  assert.equal(anyUndoneAfterAlert(fromCompact({ v: 1, seed: 1, cursor: 1, nodes: [[0, 0, "r0"]] })), false);
  assert.throws(() => fromCompact({ v: 1, seed: 1, cursor: 1, nodes: [[0, 0, "r0", 2]] }));
  // Choosing again is a new branch; the same choice repeats the same dice (the game is deterministic).
  const again = appendAction(session, reroll, "player");
  assert.deepEqual(currentState(again).dice, seen);
  assert.equal(again.data.nodes[again.data.cursor - 1].undoneAfterAlert, undefined);
  const other = appendAction(session, roll(2), "player");
  assert.equal(other.data.nodes[other.data.cursor - 1].parent, decisionPoint);
  // Marking twice changes nothing.
  assert.equal(markUndoneAfterAlert(session, mistake), session);
});
