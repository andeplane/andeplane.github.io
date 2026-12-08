/**
 * PROVISIONAL value function. The game now uses the solver table
 * (valueTable.ts); this source remains as the fallback when the table's data
 * cannot be loaded (offline), and the interface then says "provisional". It is
 * NOT optimal: measured natively (src/hint_quality.cpp, source "heuristic")
 * it loses 68.1 points per game against optimal play (results/hint-quality.json).
 *
 * V(mask, upperTotal, savedRolls) = expected future points from the start of a
 * turn (points already written excluded; the bonus counted when it is earned).
 *
 * - With at most EXACT_OPEN_LIMIT boxes open, V is EXACT: it is solved in the
 *   browser by the same turn dynamic program (turnSolver.ts), recursively and
 *   memoized, down to the end of the game.
 * - With more boxes open, V is a simple heuristic:
 *
 *     V ≈ Σ_open BOX_VALUE[c]  +  ROLL_VALUE × savedRolls  +  100 × P(bonus)
 *
 *   BOX_VALUE[c] is the average score box c received in 300 games played by
 *   this provisional policy itself (seeds 1000-1299, two rounds of self-play
 *   starting from the box averages, see tools/calibrate-provisional.ts),
 *   rounded to 0.5 points: a rough "what is this box usually worth" price,
 *   not an optimal value.
 *   P(bonus) is a normal approximation: the open upper boxes are expected to
 *   give BOX_VALUE[c] each, with the variance of a binomial count of that face
 *   after three rolls aimed at it. ROLL_VALUE is a hand-set constant.
 */
import { BONUS_THRESHOLD, BONUS_VALUE, CATEGORY_COUNT } from "./engine.ts";
import {
  bonusReachable,
  canonicalUpper,
  FULL_MASK,
  openBoxes,
  TurnSolver,
  type ValueFunction,
} from "./turnSolver.ts";

export const EXACT_OPEN_LIMIT = 3;
/**
 * Rough price of each open box (CATEGORY_IDS order), from self-play of the
 * provisional policy; see the module comment.
 */
export const BOX_VALUE: readonly number[] = [
  2.5, 7.5, 11.5, 16.5, 21.5, 28, // Ones .. Sixes
  11, 20, 18, 15.5, 18.5, 11, // pairs, of a kind
  11, 17, 6, // straights
  24.5, 12.5, 13, // Cabin, House, Tower
  27.5, 55.5, // Chance, Maxi Yatzy
];
/** Points credited to each saved roll by the heuristic. */
export const ROLL_VALUE = 3;

/** A value function plus what the interface may say about it. */
export interface ValueSource {
  /** Short name shown in the interface, e.g. "provisional" or "solver table". */
  readonly name: string;
  /** True when V for positions with this filled mask is the exact optimal value. */
  isExact(mask: number): boolean;
  /** Expected future points; see the module comment for the exact meaning. */
  readonly value: ValueFunction;
  /**
   * Loads what `value` needs for a hint at a position with this filled mask
   * (the positions after one more box). Sources that need nothing omit it.
   */
  prepare?(mask: number): Promise<void>;
}

const countOpen = (mask: number): number => openBoxes(mask).length;

/** Standard normal cumulative distribution (Abramowitz-Stegun 26.2.17). */
function normalCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const density = Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);
  const tail =
    density *
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}

export function heuristicValue(
  mask: number,
  upperTotal: number,
  savedRolls: number,
): number {
  let total = ROLL_VALUE * savedRolls;
  let mean = 0;
  let variance = 0;
  const p = 1 - (5 / 6) ** 3;
  for (const c of openBoxes(mask)) {
    total += BOX_VALUE[c];
    if (c < 6) {
      const face = c + 1;
      mean += BOX_VALUE[c];
      variance += face * face * 6 * p * (1 - p);
    }
  }
  // The bonus is still to be earned only below 84 and while 84 is reachable.
  if (bonusReachable(mask, upperTotal) && variance > 0) {
    const needed = BONUS_THRESHOLD - upperTotal;
    total += BONUS_VALUE * normalCdf((mean - needed) / Math.sqrt(variance));
  }
  return total;
}

/** The provisional source: exact near the end of the game, heuristic before. */
export function createProvisionalSource(
  exactOpenLimit = EXACT_OPEN_LIMIT,
): ValueSource {
  const memo = new Map<string, number>();
  let solver: TurnSolver;
  const value: ValueFunction = (mask, upperTotal, savedRolls) => {
    if (mask === FULL_MASK) return 0;
    if (countOpen(mask) > exactOpenLimit)
      return heuristicValue(mask, upperTotal, savedRolls);
    const upper = canonicalUpper(mask, upperTotal);
    const key = `${mask}:${upper}:${savedRolls}`;
    let result = memo.get(key);
    if (result === undefined) {
      // Bound memory over long sessions; contexts in use stay valid.
      if (solver.size > 3000) {
        solver.clear();
        memo.clear();
      }
      result = solver.context(mask, upper).startValue(savedRolls);
      memo.set(key, result);
    }
    return result;
  };
  solver = new TurnSolver(value);
  return {
    name: "provisional",
    isExact: (mask) => mask === FULL_MASK || countOpen(mask) <= exactOpenLimit,
    value,
  };
}
