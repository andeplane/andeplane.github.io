/**
 * The exact optimal strategy for Yahtzee (five dice, 13 boxes, official
 * rules: +35 at 63, +100 for every further Yahtzee once the Yahtzee box holds
 * 50, forced Joker rules), maximizing the expected final score.
 *
 * A turn starts in a position (filled mask, upper total capped at 63, flag
 * "the Yahtzee box holds 50"). V(position) is the expected FUTURE points from
 * the start of a turn under optimal play. Within the turn, with dice d (a
 * multiset of five) and j rerolls left:
 *
 *     W_0(d) = max over the boxes d may fill (Joker rules) of
 *              [ points + upper bonus now + Yahtzee bonus now + V(next) ]
 *     W_j(d) = max( W_0(d), max over proper keeps K of d of E_{j-1}(K) )
 *     E_j(K) = W_j(K) if |K| = 5, else (1/6) sum_f E_j(K + f)
 *
 * and V(position) = E_2(empty). The whole table of V (2 x 8192 x 64 values)
 * is computed offline by tools/build-yahtzee-table.ts and shipped as
 * public/values/yahtzee.bin.gz; hints read it and solve the current turn
 * exactly, so every hint is exact.
 *
 * The optimal expected score from the start under these (Hasbro's, forced
 * Joker) rules is 254.5877. Cross-check: with Tom Verhoeff's free-choice
 * Joker instead (a Yahtzee may fill any open box; Full house and the
 * straights score in full only once its upper box is filled too) this code
 * gives 254.5896, exactly Verhoeff's published optimum ("Optimal Solitaire
 * Yahtzee Player", TU Eindhoven, 1999).
 */
import {
  faceCounts,
  isJoker,
  scoreYahtzee,
  YAHTZEE_IDS,
  YAHTZEE_INDEX,
  yahtzeeAllowedBoxes,
} from "./engine.ts";

const DICE = 5;
const FACES = 6;
export const Y_BOXES = YAHTZEE_IDS.length; // 13
export const Y_FULL = (1 << Y_BOXES) - 1;
const UPPER_BITS = 0b111111;
export const Y_UPPER_CAP = 63;
const UPPER_BONUS = 35;
const YAHTZEE_BONUS = 100;
/** Entries of the value table: flag x mask x upper total (0..63). */
export const Y_TABLE_SIZE = 2 * (1 << Y_BOXES) * (Y_UPPER_CAP + 1);

// ------------------------------------------------------------ the lattice

/** Every multiset of 0..5 dice as face counts (index 0 = face 1). */
export const Y_KEEPS: readonly (readonly number[])[] = (() => {
  const result: number[][] = [];
  const walk = (prefix: number[], face: number, left: number) => {
    if (face === FACES) {
      result.push(prefix);
      return;
    }
    for (let n = 0; n <= left; n++) walk([...prefix, n], face + 1, left - n);
  };
  walk([], 0, DICE);
  return result;
})();
const KEEP_COUNT = Y_KEEPS.length; // 462
const keyOf = (counts: readonly number[]): number =>
  counts.reduce((key, count) => key * (DICE + 1) + count, 0);
const indexByKey = new Int16Array((DICE + 1) ** FACES).fill(-1);
Y_KEEPS.forEach((counts, index) => (indexByKey[keyOf(counts)] = index));
export const yKeepIndex = (counts: readonly number[]): number => {
  const index = counts.length === FACES ? indexByKey[keyOf(counts)] : -1;
  if (index < 0) throw new Error("Not a multiset of at most five dice");
  return index;
};
const sizeOf = Y_KEEPS.map((counts) => counts.reduce((a, b) => a + b, 0));
const BY_SIZE_DESC = Y_KEEPS.map((_, i) => i).sort((a, b) => sizeOf[b] - sizeOf[a]);
const children = new Int16Array(KEEP_COUNT * FACES).fill(-1);
Y_KEEPS.forEach((counts, index) => {
  if (sizeOf[index] === DICE) return;
  for (let f = 0; f < FACES; f++) {
    const next = [...counts];
    next[f]++;
    children[index * FACES + f] = yKeepIndex(next);
  }
});
/** Indices of the 252 full rolls. */
const ROLLS: readonly number[] = Y_KEEPS.map((_, i) => i).filter((i) => sizeOf[i] === DICE);
const properKeeps: number[][] = [];
for (const roll of ROLLS) {
  const counts = Y_KEEPS[roll];
  const subs: number[] = [];
  const walk = (prefix: number[], face: number) => {
    if (face === FACES) {
      const index = yKeepIndex(prefix);
      if (index !== roll) subs.push(index);
      return;
    }
    for (let n = 0; n <= counts[face]; n++) walk([...prefix, n], face + 1);
  };
  walk([], 0);
  properKeeps[roll] = subs;
}
export const yProperKeepsOf = (roll: number): readonly number[] => properKeeps[roll];
export const Y_EMPTY_KEEP = yKeepIndex([0, 0, 0, 0, 0, 0]);
const diceOf = (counts: readonly number[]): number[] =>
  counts.flatMap((count, f) => Array<number>(count).fill(f + 1));
/** plain[c * KEEP_COUNT + roll], joker[...]: points of box c without and with the Joker. */
const plain = new Int16Array(Y_BOXES * KEEP_COUNT);
const joker = new Int16Array(Y_BOXES * KEEP_COUNT);
const isYahtzeeRoll = new Uint8Array(KEEP_COUNT);
for (const roll of ROLLS) {
  const dice = diceOf(Y_KEEPS[roll]);
  isYahtzeeRoll[roll] = Y_KEEPS[roll].includes(DICE) ? 1 : 0;
  YAHTZEE_IDS.forEach((id, c) => {
    plain[c * KEEP_COUNT + roll] = scoreYahtzee(id, dice, false);
    joker[c * KEEP_COUNT + roll] = scoreYahtzee(id, dice, true);
  });
}

export const yRollIndexOfDice = (dice: readonly number[]): number => yKeepIndex(faceCounts(dice));

// ---------------------------------------------------------- positions

/** The position as the table stores it: the upper total capped at 63 (0 once all upper boxes are filled), the flag only while the Yahtzee box is filled. */
export function yCanonical(mask: number, upper: number, flag: number): { upper: number; flag: number } {
  return {
    upper: (mask & UPPER_BITS) === UPPER_BITS ? 0 : Math.min(Y_UPPER_CAP, upper),
    flag: mask & (1 << YAHTZEE_INDEX) ? (flag ? 1 : 0) : 0,
  };
}
export const yTableIndex = (mask: number, upper: number, flag: number): number =>
  ((flag ? 1 << Y_BOXES : 0) + mask) * (Y_UPPER_CAP + 1) + upper;

/** Expected future points of a position (see the module comment). */
export type YValueFunction = (mask: number, upper: number, flag: number) => number;

/** A value function reading a table of V (canonical positions). */
export function tableValue(table: Float32Array): YValueFunction {
  if (table.length !== Y_TABLE_SIZE) throw new Error("Wrong Yahtzee table size");
  return (mask, upper, flag) => {
    if (mask === Y_FULL) return 0;
    const c = yCanonical(mask, upper, flag);
    return table[yTableIndex(mask, c.upper, c.flag)];
  };
}

/** What filling box c with this roll does, from a position. */
export function yFill(
  mask: number,
  upper: number,
  flag: number,
  category: number,
  roll: number,
): { points: number; bonus: number; yahtzeeBonus: number; mask: number; upper: number; flag: number } {
  const j = isYahtzeeRoll[roll] && mask & (1 << YAHTZEE_INDEX);
  const points = (j ? joker : plain)[category * KEEP_COUNT + roll];
  const yahtzeeBonus = j && flag ? YAHTZEE_BONUS : 0;
  let nextUpper = upper;
  let bonus = 0;
  if (category < 6) {
    nextUpper = Math.min(Y_UPPER_CAP, upper + points);
    if (upper < Y_UPPER_CAP && nextUpper >= Y_UPPER_CAP) bonus = UPPER_BONUS;
  }
  const nextFlag = category === YAHTZEE_INDEX ? (points === 50 ? 1 : 0) : flag;
  return { points, bonus, yahtzeeBonus, mask: mask | (1 << category), upper: nextUpper, flag: nextFlag };
}

/** The boxes a roll may fill from this mask (Joker rules), as indices. */
export const yAllowed = (mask: number, roll: number): number[] => yahtzeeAllowedBoxes(mask, Y_KEEPS[roll]);
const allowedCache = new Map<number, number[]>();
function allowedFor(mask: number, roll: number): number[] {
  if (!isYahtzeeRoll[roll] || !(mask & (1 << YAHTZEE_INDEX))) {
    let open = allowedCache.get(mask);
    if (!open) {
      open = [];
      for (let c = 0; c < Y_BOXES; c++) if (!(mask & (1 << c))) open.push(c);
      allowedCache.set(mask, open);
      if (allowedCache.size > 20000) allowedCache.clear();
    }
    return open;
  }
  return yahtzeeAllowedBoxes(mask, Y_KEEPS[roll]);
}

/** The levels of one turn position, built on demand (E_j of every keep; W_j for full rolls). */
export class YahtzeeTurn {
  readonly mask: number;
  readonly upper: number;
  readonly flag: number;
  private readonly V: YValueFunction;
  private readonly levels: Float64Array[] = [];

  constructor(mask: number, upper: number, flag: number, V: YValueFunction) {
    if (mask === Y_FULL) throw new Error("The game is over");
    const c = yCanonical(mask, upper, flag);
    this.mask = mask;
    this.upper = c.upper;
    this.flag = c.flag;
    this.V = V;
  }

  /** The boxes this roll may fill. */
  allowed(roll: number): number[] {
    return allowedFor(this.mask, roll);
  }

  /** Points now (with bonuses) plus expected future points of filling box c with this roll. */
  boxValue(category: number, roll: number): number {
    const f = yFill(this.mask, this.upper, this.flag, category, roll);
    const future = f.mask === Y_FULL ? 0 : this.V(f.mask, f.upper, f.flag);
    return f.points + f.bonus + f.yahtzeeBonus + future;
  }

  level(j: number): Float64Array {
    if (!Number.isInteger(j) || j < 0 || j > 2) throw new Error("Invalid reroll count");
    while (this.levels.length <= j) this.build(this.levels.length);
    return this.levels[j];
  }

  private build(j: number): void {
    const E = new Float64Array(KEEP_COUNT);
    const previous = j > 0 ? this.levels[j - 1] : null;
    if (previous) {
      // W_0 (the best box) is level 0's value of each roll.
      const stop = this.levels[0];
      for (const roll of ROLLS) {
        let best = stop[roll];
        for (const keep of properKeeps[roll]) if (previous[keep] > best) best = previous[keep];
        E[roll] = best;
      }
    } else
      for (const roll of ROLLS) {
        let best = -Infinity;
        for (const c of this.allowed(roll)) {
          const value = this.boxValue(c, roll);
          if (value > best) best = value;
        }
        E[roll] = best;
      }
    for (const index of BY_SIZE_DESC) {
      if (sizeOf[index] === DICE) continue;
      let total = 0;
      for (let f = 0; f < FACES; f++) total += E[children[index * FACES + f]];
      E[index] = total / FACES;
    }
    this.levels.push(E);
  }

  /** Expected future points from the start of the turn. */
  startValue(): number {
    return this.level(2)[Y_EMPTY_KEEP];
  }
  /** W_j of a roll with j rerolls left. */
  decisionValue(roll: number, rerollsLeft: number): number {
    return this.level(rerollsLeft)[roll];
  }
  /** E_{j-1} of keeping `keep` and rerolling the rest, with j rerolls left now. */
  rerollValue(keep: number, rerollsLeft: number): number {
    if (rerollsLeft < 1) throw new Error("No rerolls left");
    return this.level(rerollsLeft - 1)[keep];
  }
}

/** Upper totals 0..63 that the filled upper boxes can make (63 stands for 63 or more). */
function reachableUppers(mask: number): number[] {
  let reachable = new Set([0]);
  for (let face = 1; face <= 6; face++) {
    if (!(mask & (1 << (face - 1)))) continue;
    const next = new Set<number>();
    for (const s of reachable) for (let k = 0; k <= DICE; k++) next.add(Math.min(Y_UPPER_CAP, s + face * k));
    reachable = next;
  }
  return [...reachable].sort((a, b) => a - b);
}

/**
 * Solves the whole game backwards: V of every reachable canonical position.
 * About a minute in Node; `progress` is called per layer.
 */
export function solveYahtzeeTable(progress?: (filled: number) => void): Float32Array {
  const table = new Float32Array(Y_TABLE_SIZE);
  const V = tableValue(table);
  const masksByLayer: number[][] = Array.from({ length: Y_BOXES + 1 }, () => []);
  for (let mask = 0; mask < Y_FULL; mask++) {
    let n = 0;
    for (let v = mask; v; v &= v - 1) n++;
    masksByLayer[n].push(mask);
  }
  for (let filled = Y_BOXES - 1; filled >= 0; filled--) {
    for (const mask of masksByLayer[filled]) {
      const uppers = (mask & UPPER_BITS) === UPPER_BITS ? [0] : reachableUppers(mask);
      const flags = mask & (1 << YAHTZEE_INDEX) ? [0, 1] : [0];
      for (const flag of flags)
        for (const upper of uppers)
          table[yTableIndex(mask, upper, flag)] = new YahtzeeTurn(mask, upper, flag, V).startValue();
    }
    progress?.(filled);
  }
  return table;
}

export { isJoker };

/** The table from the bytes of public/values/yahtzee.bin.gz after inflating (format: tools/build-yahtzee-table.ts). */
export function parseYahtzeeTable(raw: Uint8Array): Float32Array {
  if (raw.byteLength !== 8 + 4 * Y_TABLE_SIZE || String.fromCharCode(raw[0], raw[1], raw[2], raw[3]) !== "YHZV" || raw[4] !== 1)
    throw new Error("Not a Yahtzee value table");
  const view = new DataView(raw.buffer, raw.byteOffset + 8, 4 * Y_TABLE_SIZE);
  const table = new Float32Array(Y_TABLE_SIZE);
  for (let i = 0; i < Y_TABLE_SIZE; i++) table[i] = view.getFloat32(4 * i, true);
  return table;
}
