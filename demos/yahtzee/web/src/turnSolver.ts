/**
 * The exact dynamic program for one turn of Maxi Yatzy.
 *
 * A turn starts in a position (filled mask, upper total, saved rolls). The
 * value of every later turn is supplied by an injected value function
 *
 *     V(mask, upperTotal, savedRolls) = expected FUTURE points from the start
 *     of a turn in that position, under optimal play; points already written
 *     are excluded, and the +100 upper bonus is included only if it is earned
 *     later (upperTotal is capped at 84 before V is called).
 *
 * Within the turn, with dice d (a multiset of six) and j rerolls left:
 *
 *     W_0(d) = max_c [ score_c(d) + bonusDelta + V(next_c, 0) ]
 *     W_j(d) = max( max_c [ score_c(d) + bonusDelta + V(next_c, j) ],
 *                   max over proper keeps K of d of E_{j-1}(K) )
 *     E_j(K) = W_j(K)                       if |K| = 6
 *            = (1/6) sum_f E_j(K + f)      otherwise
 *
 * Stopping with j rerolls left saves j rolls for the next turn. The expected
 * value of the mandatory first roll with J = 2 + saved rerolls is E_J(empty).
 * W_j does not depend on how many rerolls the turn started with, so one table
 * of levels j = 0, 1, 2, ... serves every number of saved rolls.
 */
import {
  BONUS_THRESHOLD,
  BONUS_VALUE,
  CATEGORY_COUNT,
  CATEGORY_IDS,
  DICE_COUNT,
  FACES,
  scoreCategory,
} from "./engine.ts";

export type ValueFunction = (
  mask: number,
  upperTotal: number,
  savedRolls: number,
) => number;

export const FULL_MASK = (1 << CATEGORY_COUNT) - 1;
const UPPER_COUNT = 6;

// ------------------------------------------------------------ the lattice

/** Every multiset of 0..6 dice as face counts (index 0 = face 1). */
export const KEEPS: readonly (readonly number[])[] = (() => {
  const result: number[][] = [];
  const walk = (prefix: number[], face: number, left: number) => {
    if (face === FACES) {
      result.push(prefix);
      return;
    }
    for (let n = 0; n <= left; n++) walk([...prefix, n], face + 1, left - n);
  };
  walk([], 0, DICE_COUNT);
  return result;
})();
export const KEEP_COUNT = KEEPS.length; // 924
const keySize = (DICE_COUNT + 1) ** FACES;
const keyOf = (counts: readonly number[]): number =>
  counts.reduce((key, count) => key * (DICE_COUNT + 1) + count, 0);
const indexByKey = new Int16Array(keySize).fill(-1);
KEEPS.forEach((counts, index) => (indexByKey[keyOf(counts)] = index));
export const keepIndex = (counts: readonly number[]): number => {
  const index = indexByKey[keyOf(counts)];
  if (index < 0) throw new Error("Not a multiset of at most six dice");
  return index;
};
const sizeOf = KEEPS.map((counts) => counts.reduce((a, b) => a + b, 0));
/** Keep indices ordered by decreasing size, so children are computed first. */
const BY_SIZE_DESC = KEEPS.map((_, i) => i).sort(
  (a, b) => sizeOf[b] - sizeOf[a],
);
/** children[i * 6 + f] = index of KEEPS[i] + one die showing f + 1. */
const children = new Int16Array(KEEP_COUNT * FACES).fill(-1);
KEEPS.forEach((counts, index) => {
  if (sizeOf[index] === DICE_COUNT) return;
  for (let f = 0; f < FACES; f++) {
    const next = [...counts];
    next[f]++;
    children[index * FACES + f] = keepIndex(next);
  }
});
/** Indices of the 462 full rolls. */
export const ROLLS: readonly number[] = KEEPS.map((_, i) => i).filter(
  (i) => sizeOf[i] === DICE_COUNT,
);
/** Proper sub-multisets (keeps that reroll at least one die) of each full roll. */
const properKeeps: number[][] = [];
for (const roll of ROLLS) {
  const counts = KEEPS[roll];
  const subs: number[] = [];
  const walk = (prefix: number[], face: number) => {
    if (face === FACES) {
      const index = keepIndex(prefix);
      if (index !== roll) subs.push(index);
      return;
    }
    for (let n = 0; n <= counts[face]; n++) walk([...prefix, n], face + 1);
  };
  walk([], 0);
  properKeeps[roll] = subs;
}
export const properKeepsOf = (roll: number): readonly number[] =>
  properKeeps[roll];
/** scores[c * KEEP_COUNT + roll] = points of box c for that roll. */
const scores = new Int16Array(CATEGORY_COUNT * KEEP_COUNT);
const diceOf = (counts: readonly number[]): number[] =>
  counts.flatMap((count, f) => Array<number>(count).fill(f + 1));
for (const roll of ROLLS) {
  const dice = diceOf(KEEPS[roll]);
  CATEGORY_IDS.forEach(
    (id, c) => (scores[c * KEEP_COUNT + roll] = scoreCategory(id, dice)),
  );
}
export const boxScore = (category: number, roll: number): number =>
  scores[category * KEEP_COUNT + roll];
export const EMPTY_KEEP = keepIndex([0, 0, 0, 0, 0, 0]);

// ---------------------------------------------------------- positions

export const openBoxes = (mask: number): number[] => {
  const open: number[] = [];
  for (let c = 0; c < CATEGORY_COUNT; c++) if (!(mask & (1 << c))) open.push(c);
  return open;
};

/**
 * The upper total that matters for the future: anything at or above 84 is
 * 84, and every total from which the bonus can no longer be reached (or for
 * which no upper box is open) behaves like 0.
 */
export function canonicalUpper(mask: number, upperTotal: number): number {
  if (upperTotal >= BONUS_THRESHOLD) return BONUS_THRESHOLD;
  return bonusReachable(mask, upperTotal) ? upperTotal : 0;
}

/** True while the bonus is still to be earned and the open upper boxes can still earn it. */
export function bonusReachable(mask: number, upperTotal: number): boolean {
  if (upperTotal >= BONUS_THRESHOLD) return false;
  let reachable = 0;
  for (let c = 0; c < UPPER_COUNT; c++)
    if (!(mask & (1 << c))) reachable += DICE_COUNT * (c + 1);
  return upperTotal + reachable >= BONUS_THRESHOLD;
}

/** Points and new upper total when box c is filled with this roll. */
export function fillBox(
  upperTotal: number,
  category: number,
  roll: number,
): { points: number; bonus: number; upper: number } {
  const points = boxScore(category, roll);
  if (category >= UPPER_COUNT) return { points, bonus: 0, upper: upperTotal };
  const upper = Math.min(BONUS_THRESHOLD, upperTotal + points);
  const bonus =
    upperTotal < BONUS_THRESHOLD && upper >= BONUS_THRESHOLD ? BONUS_VALUE : 0;
  return { points, bonus, upper };
}

/**
 * The levels of one turn position (mask, upper total). level(j)[k] is E_j of
 * keep k; for the 462 full rolls it is W_j. Levels are built on demand and
 * kept, so the same position serves hints and value look-ups alike.
 */
export class TurnContext {
  readonly mask: number;
  readonly upper: number;
  readonly open: readonly number[];
  private readonly V: ValueFunction;
  private readonly levels: Float64Array[] = [];
  /** stop[j][roll] = best value of filling a box now with j rerolls left. */
  private readonly stops: Float64Array[] = [];
  /** Cached V(next, j) per (box, points) so V is called once per distinct next position. */
  private readonly nextValue = new Map<number, number>();

  constructor(mask: number, upperTotal: number, V: ValueFunction) {
    if (mask === FULL_MASK) throw new Error("The game is over");
    this.mask = mask;
    this.upper = canonicalUpper(mask, upperTotal);
    this.open = openBoxes(mask);
    this.V = V;
  }

  /** Expected future points of the position after filling box c, j rolls saved. */
  futureAfter(category: number, upperAfter: number, saved: number): number {
    const nextMask = this.mask | (1 << category);
    if (nextMask === FULL_MASK) return 0;
    const upper = canonicalUpper(nextMask, upperAfter);
    const key = (category * (BONUS_THRESHOLD + 1) + upper) * 4096 + saved;
    let value = this.nextValue.get(key);
    if (value === undefined) {
      value = this.V(nextMask, upper, saved);
      this.nextValue.set(key, value);
    }
    return value;
  }

  /** Points now plus expected future points of filling box c with this roll. */
  boxValue(category: number, roll: number, rerollsLeft: number): number {
    const { points, bonus, upper } = fillBox(this.upper, category, roll);
    return points + bonus + this.futureAfter(category, upper, rerollsLeft);
  }

  /** Like boxValue, but for writing 0 (striking) whatever the dice show. */
  strikeValue(category: number, rerollsLeft: number): number {
    return this.futureAfter(category, this.upper, rerollsLeft);
  }

  stop(j: number): Float64Array {
    this.level(j);
    return this.stops[j];
  }

  level(j: number): Float64Array {
    if (!Number.isInteger(j) || j < 0) throw new Error("Invalid reroll count");
    while (this.levels.length <= j) this.build(this.levels.length);
    return this.levels[j];
  }

  private build(j: number): void {
    const E = new Float64Array(KEEP_COUNT);
    const stop = new Float64Array(KEEP_COUNT);
    const previous = j > 0 ? this.levels[j - 1] : null;
    for (const roll of ROLLS) {
      let best = -Infinity;
      for (const c of this.open) {
        const value = this.boxValue(c, roll, j);
        if (value > best) best = value;
      }
      stop[roll] = best;
      if (previous)
        for (const keep of properKeeps[roll])
          if (previous[keep] > best) best = previous[keep];
      E[roll] = best;
    }
    for (const index of BY_SIZE_DESC) {
      if (sizeOf[index] === DICE_COUNT) continue;
      let total = 0;
      for (let f = 0; f < FACES; f++) total += E[children[index * FACES + f]];
      E[index] = total / FACES;
    }
    this.levels.push(E);
    this.stops.push(stop);
  }

  /** Expected future points from the start of this turn with `saved` banked rolls. */
  startValue(saved: number): number {
    return this.level(2 + saved)[EMPTY_KEEP];
  }

  /** W_j of a roll: the expected future points from this decision. */
  decisionValue(roll: number, rerollsLeft: number): number {
    return this.level(rerollsLeft)[roll];
  }

  /** E_{j-1} of keeping `keep` and rerolling the rest, with j rerolls left now. */
  rerollValue(keep: number, rerollsLeft: number): number {
    if (rerollsLeft < 1) throw new Error("No rerolls left");
    return this.level(rerollsLeft - 1)[keep];
  }
}

/** A cache of turn positions sharing one value function. */
export class TurnSolver {
  private readonly contexts = new Map<number, TurnContext>();
  readonly V: ValueFunction;
  constructor(V: ValueFunction) {
    this.V = V;
  }
  context(mask: number, upperTotal: number): TurnContext {
    const upper = canonicalUpper(mask, upperTotal);
    const key = mask * (BONUS_THRESHOLD + 1) + upper;
    let context = this.contexts.get(key);
    if (!context) {
      context = new TurnContext(mask, upper, this.V);
      this.contexts.set(key, context);
    }
    return context;
  }
  get size(): number {
    return this.contexts.size;
  }
  clear(): void {
    this.contexts.clear();
  }
}

export const rollIndexOfDice = (dice: readonly number[]): number => {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const die of dice) counts[die - 1]++;
  return keepIndex(counts);
};
