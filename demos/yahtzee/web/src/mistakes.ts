/**
 * Mistake alerts of Play mode: how much a decision cost, measured with the
 * hint of the position it was made in, and the words the alert and the
 * game-over summary use. Pure: no DOM, no storage.
 *
 * The cost of a decision is the expected final score of the best option
 * minus that of the option taken, both from the same hint (solverTypes.ts),
 * so it is the same number Learning shows. A reroll is matched to its option
 * by the multiset of held dice; a box (scored or struck) by its category.
 *
 * When the hint data could not be loaded, a hint comes from the provisional
 * fallback (provisionalValue.ts), a rough estimate except in the endgame. A
 * decision reviewed with such a hint is `rough`: its alert says so, and the
 * summary leaves it out of the points lost and the mistakes, which are then
 * incomplete.
 */
import { keepOfHold, rerollsLeft, type Action, type GameState } from "./engine.ts";
import { boxName } from "./labels.ts";
import type { Hint, HintOption } from "./solverTypes.ts";

export type AlertLevel = "off" | "big" | "mistakes" | "everything";

export const ALERT_LEVELS: readonly { id: AlertLevel; label: string; threshold: number }[] = [
  { id: "off", label: "Off", threshold: Infinity },
  { id: "big", label: "Big mistakes (≥ 5 points)", threshold: 5 },
  { id: "mistakes", label: "Mistakes (≥ 1 point)", threshold: 1 },
  { id: "everything", label: "Everything (≥ 0.1 points)", threshold: 0.1 },
];
export const DEFAULT_ALERT_LEVEL: AlertLevel = "mistakes";
export const ALERT_LEVEL_KEY = "maxi-yatzy-alert-level";
/** A decision costing at least this much counts as a mistake in the summary when alerts are off. */
export const MISTAKE_POINTS = 1;
/** Expected final score of perfect play from the start (ALGORITHM.md, "Results"). */
export const PERFECT_PLAY_AVERAGE = 496.6;
const EPSILON = 1e-9;
/** HintResult.source of the fallback used when the hint data cannot be loaded. */
export const PROVISIONAL_SOURCE = "provisional";

export const parseAlertLevel = (text: string | null | undefined): AlertLevel =>
  ALERT_LEVELS.some((level) => level.id === text) ? (text as AlertLevel) : DEFAULT_ALERT_LEVEL;

export const alertThreshold = (level: AlertLevel): number =>
  ALERT_LEVELS.find((entry) => entry.id === level)!.threshold;

/** True when a decision with this loss is to be pointed out at this level. */
export const shouldAlert = (loss: number, level: AlertLevel): boolean =>
  level !== "off" && loss >= alertThreshold(level) - EPSILON;

/** The threshold that makes a decision a "mistake" in the game summary. */
export const mistakeThreshold = (level: AlertLevel): number =>
  level === "off" ? MISTAKE_POINTS : alertThreshold(level);

const keyOf = (keep: readonly number[]) => keep.join(",");

/** True if `action` at `state` is a decision (a reroll or a box), not the first roll of a turn. */
export const isDecision = (state: GameState, action: Action): boolean =>
  state.dice !== null && (action.type !== "roll" || rerollsLeft(state) > 0);

/** The option of `hint` that `action` takes at `state`, or null if it is not one of them. */
export function optionOfAction(hint: Hint, state: GameState, action: Action): HintOption | null {
  if (hint.decision !== "afterRoll" || state.dice === null) return null;
  if (action.type === "roll") {
    if (action.hold.every(Boolean)) return null;
    const key = keyOf(keepOfHold(state.dice, action.hold));
    return hint.options.find((o) => o.kind === "reroll" && keyOf(o.keep) === key) ?? null;
  }
  return hint.options.find((o) => o.kind === "box" && o.category === action.category) ?? null;
}

/** A decision measured against the best option of its position. */
export interface DecisionReview {
  /** Turn of the decision, 1-based. */
  turn: number;
  /** Expected final score of the best option and of the option taken. */
  best: number;
  chosen: number;
  /** best - chosen, never negative. */
  loss: number;
  bestOption: HintOption;
  chosenOption: HintOption;
  /** True when the hint used only exact values (the endgame). */
  exact: boolean;
  /** Name of the value source, as in HintResult. */
  source: string;
  /** Valued by the rough fallback (hint data unavailable, not the endgame): not a measurement. */
  rough: boolean;
}

/** True when a hint with this source and exactness is only a rough estimate. */
export const isRoughHint = (meta: { exact: boolean; source: string }): boolean =>
  meta.source === PROVISIONAL_SOURCE && !meta.exact;

/** Reviews `action` at `state` with the hint of `state`; null if it is not a decision of the hint. */
export function reviewDecision(
  hint: Hint,
  state: GameState,
  action: Action,
  meta: { exact: boolean; source: string } = { exact: false, source: "" },
): DecisionReview | null {
  const chosenOption = optionOfAction(hint, state, action);
  const bestOption = hint.options[0];
  if (!chosenOption || !bestOption) return null;
  const best = hint.expectedFinalScore;
  const chosen = chosenOption.expectedFinalScore;
  return {
    turn: state.turn + 1,
    best,
    chosen,
    loss: Math.max(0, best - chosen),
    bestOption,
    chosenOption,
    exact: meta.exact,
    source: meta.source,
    rough: isRoughHint(meta),
  };
}

// ------------------------------------------------------------------ words

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const diceWord = (n: number) => (n === 1 ? "1 die" : `${n} dice`);
const keptDice = (keep: readonly number[]) => keep.flatMap((count, f) => Array<number>(count).fill(f + 1));
const saving = (option: HintOption) =>
  option.kind === "box" && option.savedRolls ? `, saving ${plural(option.savedRolls, "roll")}` : "";

/** "That cost 3.4 points". */
export function costText(loss: number): string {
  const text = loss.toFixed(1);
  return `That cost ${text} ${text === "1.0" ? "point" : "points"}`;
}

/** The best option in plain words: "keep 5 5 5 and reroll 3 dice", "Cabin (Hytte) for 22, saving 1 roll". */
export function optionWords(option: HintOption): string {
  if (option.kind === "reroll") {
    const kept = keptDice(option.keep);
    return kept.length
      ? `keep ${kept.join(" ")} and reroll ${diceWord(option.rerolledDice)}`
      : `reroll all ${option.rerolledDice} dice`;
  }
  const bonus = option.bonusPoints ? ` (+${option.bonusPoints} bonus)` : "";
  return option.points
    ? `${boxName(option.category)} for ${option.points}${bonus}${saving(option)}`
    : `${option.zero ?? "strike"} ${boxName(option.category)}${saving(option)}`;
}

/** What the player did, in the past tense: "kept 5 5 and rerolled 4 dice", "wrote Chance for 21". */
export function choiceWords(option: HintOption): string {
  if (option.kind === "reroll") {
    const kept = keptDice(option.keep);
    return kept.length ? `kept ${kept.join(" ")} and rerolled ${diceWord(option.rerolledDice)}` : `rerolled all ${option.rerolledDice} dice`;
  }
  const bonus = option.bonusPoints ? ` (+${option.bonusPoints} bonus)` : "";
  return option.points
    ? `wrote ${boxName(option.category)} for ${option.points}${bonus}${saving(option)}`
    : `${option.zero === "scratch" ? "scratched" : "struck"} ${boxName(option.category)}${saving(option)}`;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Rough estimate: maybe 3.4 points", for a decision valued by the fallback. */
export function roughCostText(loss: number): string {
  const text = loss.toFixed(1);
  return `Rough estimate: maybe ${text} ${text === "1.0" ? "point" : "points"} lost`;
}
/** Why a rough alert is rough. */
export const ROUGH_NOTE = "Hint data unavailable, so this is not exact.";

// ------------------------------------------------------------- best move

/** What Best move shows: the decision, the dice to hold for a reroll, and one line of words. */
export interface BestMoveHighlight {
  kind: "firstRoll" | "reroll" | "box";
  /** For a reroll: true for each die to hold, false for each to reroll. */
  hold: readonly boolean[] | null;
  /** For a box: the option (box, points, rerolls it saves). */
  box: (HintOption & { kind: "box" }) | null;
  /** "Best: hold 5 5 5, reroll 3 dice (expected 498.2)". */
  text: string;
}

/**
 * The highlight of the best option of a hint (null at game over). It only
 * describes the decision; Best move never makes it.
 */
export function bestMoveHighlight(meta: { hint: Hint; exact: boolean; source: string }): BestMoveHighlight | null {
  const { hint } = meta;
  const value = isRoughHint(meta)
    ? "(rough estimate: hint data unavailable)"
    : `(expected ${hint.expectedFinalScore.toFixed(1)})`;
  if (hint.decision === "firstRoll")
    return { kind: "firstRoll", hold: null, box: null, text: `Best: roll all the dice ${value}` };
  const best = hint.options[0];
  if (hint.decision !== "afterRoll" || !best) return null;
  if (best.kind === "reroll") {
    const kept = keptDice(best.keep);
    const words = kept.length
      ? `hold ${kept.join(" ")}, reroll ${diceWord(best.rerolledDice)}`
      : `reroll all ${best.rerolledDice} dice`;
    return { kind: "reroll", hold: [...best.hold], box: null, text: `Best: ${words} ${value}` };
  }
  return { kind: "box", hold: null, box: best, text: `Best: ${optionWords(best)} ${value}` };
}

/** The lines of an alert; `note` only for a rough one. */
export function alertText(review: DecisionReview): { cost: string; best: string; yours: string; note?: string } {
  if (review.rough)
    return {
      cost: roughCostText(review.loss),
      best: `Estimated best: ${optionWords(review.bestOption)}`,
      yours: `You ${choiceWords(review.chosenOption)}`,
      note: ROUGH_NOTE,
    };
  return {
    cost: costText(review.loss),
    best: `Best: ${optionWords(review.bestOption)}`,
    yours: `You ${choiceWords(review.chosenOption)}`,
  };
}

// ---------------------------------------------------------------- summary

export interface GameReview {
  /** Sum of the losses of the measured decisions (rough ones are left out). */
  lost: number;
  /** Measured decisions whose loss reaches `threshold`. */
  mistakes: number;
  /** The costliest measured decision (null if none lost anything worth showing). */
  biggest: DecisionReview | null;
  /** Decisions measured (not rough). */
  reviewed: number;
  /** Decisions not reviewed yet. */
  pending: number;
  /** Decisions valued only roughly (hint data unavailable): not in `lost`. */
  rough: number;
  /** Decisions that could not be reviewed at all. */
  failed: number;
}

/** True when some decisions are left out of `lost`, so it is a lower bound. */
export const isIncomplete = (review: GameReview): boolean => review.rough + review.failed > 0;

/**
 * Sums up the decisions of a game's line; `undefined` entries are not
 * reviewed yet, `null` could not be. Rough reviews are counted apart.
 */
export function summarize(
  reviews: readonly (DecisionReview | null | undefined)[],
  threshold: number,
): GameReview {
  let lost = 0;
  let mistakes = 0;
  let biggest: DecisionReview | null = null;
  let reviewed = 0;
  let pending = 0;
  let rough = 0;
  let failed = 0;
  for (const review of reviews) {
    if (review === undefined) {
      pending++;
      continue;
    }
    if (review === null) {
      failed++;
      continue;
    }
    if (review.rough) {
      rough++;
      continue;
    }
    reviewed++;
    lost += review.loss;
    if (review.loss >= threshold - EPSILON) mistakes++;
    if (review.loss >= 0.05 && (!biggest || review.loss > biggest.loss)) biggest = review;
  }
  return { lost, mistakes, biggest, reviewed, pending, rough, failed };
}
