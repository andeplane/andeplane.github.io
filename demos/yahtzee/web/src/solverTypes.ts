/**
 * The interface between the game UI and the optimal-strategy solver.
 *
 * The solver maximizes the expected final score of a single player (see
 * ../../ALGORITHM.md). Every `expectedFinalScore` here is the TOTAL expected
 * final score of the game: the points already written, plus the upper bonus
 * if it has been reached, plus the expected points still to come when the
 * player follows the option and plays optimally afterwards.
 */
import type { CategoryId, GameState } from "./engine.ts";

/**
 * A multiset of dice as face counts: counts[f - 1] = number of dice showing f.
 * Its length is 6 and its sum is the number of dice.
 */
export type FaceCounts = readonly number[];

/** Hold the dice in `keep` and reroll the rest (uses one reroll). */
export interface RerollOption {
  kind: "reroll";
  /** The dice to hold, as face counts (sum 0..5; zero means reroll all six). */
  keep: FaceCounts;
  /** A hold mask on the current dice that realizes `keep` (leftmost matching dice). */
  hold: readonly boolean[];
  /** Number of dice that are rerolled (all dice less the kept ones). */
  rerolledDice: number;
  expectedFinalScore: number;
}

/**
 * Stop rolling and fill a box now. The rerolls still available in this turn
 * are saved for later turns.
 */
export interface BoxOption {
  kind: "box";
  category: CategoryId;
  /** Points written now; 0 means the box is struck. */
  points: number;
  /** Bonus points this box earns now: Maxi's upper bonus (100), or Yahtzee's upper bonus (35) plus any Yahtzee bonus (100). */
  bonusPoints: number;
  /** Rerolls carried to the next turn by stopping now. */
  savedRolls: number;
  /** Yahtzee: writing 0 is a "scratch" (Maxi: a strike, the default). */
  zero?: "scratch";
  expectedFinalScore: number;
}

export type HintOption = RerollOption | BoxOption;

/**
 * - `firstRoll`: the turn has not been rolled yet; the only action is the
 *   mandatory roll of all six dice, so `options` is empty and
 *   `expectedFinalScore` is the value of the position before that roll.
 * - `afterRoll`: choose a reroll (if any rerolls remain) or a box.
 * - `gameOver`: no decision; `expectedFinalScore` is the final score.
 */
export type DecisionKind = "firstRoll" | "afterRoll" | "gameOver";

export interface Hint {
  decision: DecisionKind;
  /** Total expected final score under optimal play from this state (= best option). */
  expectedFinalScore: number;
  /**
   * Every distinct option, best first. Rerolls are listed once per distinct
   * kept multiset (holding either of two equal dice is the same option); each
   * open box is listed once, with the points the dice score in it.
   * Ties are ordered boxes before rerolls, then by category order, then by
   * fewer kept dice.
   */
  options: readonly HintOption[];
}

export interface MaxiYatzySolver {
  /** Ranked options for the current decision in `state`. */
  hint(state: GameState): Promise<Hint>;
}

/** Expected points lost by choosing `option` instead of the best option (>= 0). */
export const regret = (hint: Hint, option: HintOption): number =>
  Math.max(0, hint.expectedFinalScore - option.expectedFinalScore);
