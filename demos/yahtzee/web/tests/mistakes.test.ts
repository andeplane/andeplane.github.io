import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORY_IDS, newGame, NO_HOLD, type Action, type GameState } from "../src/engine.ts";
import { computeHint, evaluateAction } from "../src/hints.ts";
import {
  alertText,
  alertThreshold,
  bestMoveHighlight,
  isIncomplete,
  isRoughHint,
  PROVISIONAL_SOURCE,
  roughCostText,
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
  assert.equal(optionWords(strike), "strike Maxi Yahtzee, saving 2 rolls");
  assert.equal(optionWords(sixes), "Sixes for 24 (+100 bonus)");
  assert.equal(choiceWords(keep), "kept 5 5 5 and rerolled 3 dice");
  assert.equal(choiceWords(cabin), "wrote Cabin (Hytte) for 22, saving 1 roll");
  assert.equal(choiceWords(strike), "struck Maxi Yahtzee, saving 2 rolls");
  const review: DecisionReview = {
    turn: 4, best: 401, chosen: 397.6, loss: 3.4, bestOption: cabin, chosenOption: keep, exact: false, source: "solver table",
    rough: false,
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
    rough: false,
  });
  const summary = summarize([r(1, 0), r(2, 2.5), null, r(3, 0.4), undefined, r(9, 7.25)], 1);
  assert.ok(Math.abs(summary.lost - 10.15) < 1e-9);
  assert.equal(summary.mistakes, 2);
  assert.equal(summary.biggest?.turn, 9);
  assert.equal(summary.reviewed, 4);
  assert.equal(summary.pending, 1);
  assert.equal(summary.failed, 1);
  assert.equal(summary.rough, 0);
  assert.equal(isIncomplete(summary), true, "a decision that could not be reviewed");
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

test("rough fallback hints: the alert says so, and the summary leaves them out", () => {
  // The provisional fallback is rough except in the endgame (exact), and the table is never rough.
  assert.equal(isRoughHint({ source: PROVISIONAL_SOURCE, exact: false }), true);
  assert.equal(isRoughHint({ source: PROVISIONAL_SOURCE, exact: true }), false);
  assert.equal(isRoughHint({ source: "solver table", exact: false }), false);
  const state = position([6, 6, 6, 6, 2, 2], { ones: 3, twos: 6 }, 2, 2);
  const { hint } = computeHint(state);
  const strike: Action = { type: "strike", category: "maxiYatzy" };
  const rough = reviewDecision(hint, state, strike, { source: PROVISIONAL_SOURCE, exact: false })!;
  const exact = reviewDecision(hint, state, strike, { source: PROVISIONAL_SOURCE, exact: true })!;
  const table = reviewDecision(hint, state, strike, { source: "solver table", exact: false })!;
  assert.equal(rough.rough, true);
  assert.equal(exact.rough, false);
  assert.equal(table.rough, false);
  // The alert of a rough review never claims an exact cost.
  const text = alertText(rough);
  assert.doesNotMatch(text.cost, /^That cost/);
  assert.equal(text.cost, roughCostText(rough.loss));
  assert.match(text.cost, /^Rough estimate: maybe \d+\.\d points? lost$/);
  assert.match(text.best, /^Estimated best: /);
  assert.match(text.note ?? "", /Hint data unavailable/);
  assert.equal(alertText(table).note, undefined);
  assert.match(alertText(table).cost, /^That cost/);
  assert.equal(roughCostText(1), "Rough estimate: maybe 1.0 point lost");
  // The summary: rough losses are not points lost, mistakes or the biggest mistake.
  const summary = summarize([table, rough, rough], 1);
  assert.ok(Math.abs(summary.lost - table.loss) < 1e-9);
  assert.equal(summary.mistakes, 1);
  assert.equal(summary.biggest, table);
  assert.equal(summary.reviewed, 1);
  assert.equal(summary.rough, 2);
  assert.equal(isIncomplete(summary), true);
  const onlyRough = summarize([rough], 1);
  assert.equal(onlyRough.lost, 0);
  assert.equal(onlyRough.mistakes, 0);
  assert.equal(onlyRough.biggest, null);
  assert.equal(isIncomplete(summarize([table, exact], 1)), false, "exact endgame hints of the fallback are measured");
});

test("Best move describes the best decision and changes nothing", () => {
  // Before the first roll of a turn: roll all six.
  const start = newGame(11);
  const first = bestMoveHighlight({ ...computeHint(start), source: "solver table" })!;
  assert.equal(first.kind, "firstRoll");
  assert.match(first.text, /^Best: roll all the dice \(expected \d+\.\d\)$/);
  // A reroll: the dice to hold, as a mask over the dice on the table, and words.
  const state = position([5, 5, 2, 5, 1, 3]);
  const frozen = JSON.stringify(state);
  const result = computeHint(state);
  const hintBefore = JSON.stringify(result.hint);
  const best = result.hint.options[0];
  const highlight = bestMoveHighlight({ ...result, source: "solver table", exact: false })!;
  assert.equal(JSON.stringify(state), frozen, "the position is not changed");
  assert.equal(JSON.stringify(result.hint), hintBefore, "the hint is not changed");
  if (best.kind === "reroll") {
    assert.equal(highlight.kind, "reroll");
    assert.deepEqual(highlight.hold, best.hold);
    const kept = state.dice!.filter((_, i) => highlight.hold![i]).sort().join(" ");
    assert.equal(kept, best.keep.flatMap((n, f) => Array(n).fill(f + 1)).join(" "));
    assert.match(highlight.text, /^Best: (hold [1-6]( [1-6])*, reroll \d dic?e|reroll all 6 dice) \(expected \d+\.\d\)$/);
  } else assert.equal(highlight.kind, "box");
  // A box: the option, with the rolls it saves.
  const boxState = position([6, 6, 6, 6, 2, 2], { ones: 3, twos: 6 }, 2, 1);
  const boxResult = computeHint(boxState);
  const forced = { ...boxResult, hint: { ...boxResult.hint, options: boxResult.hint.options.filter((o) => o.kind === "box") } };
  const box = bestMoveHighlight({ ...forced, source: "solver table", exact: true })!;
  assert.equal(box.kind, "box");
  assert.equal(box.hold, null);
  assert.equal(box.box!.category, forced.hint.options[0].kind === "box" ? forced.hint.options[0].category : "");
  assert.ok(box.box!.savedRolls >= 1, "stopping with rerolls left saves them");
  assert.match(box.text, /saving \d rolls?/);
  // Rough hints say so instead of an expected score; game over has nothing to show.
  const rough = bestMoveHighlight({ ...result, source: PROVISIONAL_SOURCE, exact: false })!;
  assert.match(rough.text, /\(rough estimate: hint data unavailable\)$/);
  assert.equal(bestMoveHighlight({ hint: { decision: "gameOver", expectedFinalScore: 1, options: [] }, source: "x", exact: true }), null);
});
