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
  /** Number of dice that are rerolled (6 - kept dice). */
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
  /** Upper bonus (0 or 100) this box triggers now. */
  bonusPoints: number;
  /** Rerolls carried to the next turn by stopping now. */
  savedRolls: number;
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
