/**
 * Rules engine for two games (see ../../RULES.md):
 *
 * - Maxi Yatzy (Alga rules): six dice, 20 boxes, saved rolls, +100 at 84.
 * - Yahtzee (Hasbro rules): five dice, 13 boxes, +35 at 63, Yahtzee bonus
 *   of +100 for every further Yahtzee once the Yahtzee box holds 50, and the
 *   forced Joker rules.
 *
 * A game state names its variant; the exported constants without a variant
 * in their name (DICE_COUNT, CATEGORY_IDS, ...) are Maxi Yatzy's, used by the
 * Maxi solver and statistics.
 *
 * Pure, deterministic and independent of rendering: every function returns a
 * new value and never mutates its arguments. A game is reproducible from its
 * seed and its action list (`replay`).
 */

export const DICE_COUNT = 6;
export const FACES = 6;
/** Rerolls granted each turn after the mandatory first roll. */
export const REROLLS_PER_TURN = 2;
export const BONUS_THRESHOLD = 84;
export const BONUS_VALUE = 100;
export const MAXI_YATZY_SCORE = 100;

const MAXI_IDS = [
  "ones",
  "twos",
  "threes",
  "fours",
  "fives",
  "sixes",
  "onePair",
  "twoPairs",
  "threePairs",
  "threeOfAKind",
  "fourOfAKind",
  "fiveOfAKind",
  "smallStraight",
  "largeStraight",
  "fullStraight",
  "cabin",
  "house",
  "tower",
  "chance",
  "maxiYatzy",
] as const;

const YAHTZEE_ID_LIST = [
  "ones",
  "twos",
  "threes",
  "fours",
  "fives",
  "sixes",
  "threeOfAKind",
  "fourOfAKind",
  "fullHouse",
  "smallStraight",
  "largeStraight",
  "yahtzee",
  "chance",
] as const;

export type MaxiCategoryId = (typeof MAXI_IDS)[number];
export type YahtzeeCategoryId = (typeof YAHTZEE_ID_LIST)[number];
export type CategoryId = MaxiCategoryId | YahtzeeCategoryId;
/** Maxi's 20 boxes in scorecard (and native solver) order. */
export const CATEGORY_IDS: readonly CategoryId[] = MAXI_IDS;
/** Yahtzee's 13 boxes in scorecard order. */
export const YAHTZEE_IDS: readonly CategoryId[] = YAHTZEE_ID_LIST;
export const CATEGORY_COUNT = CATEGORY_IDS.length; // 20 boxes = 20 turns

/** The two games. */
export type VariantId = "yahtzee" | "maxi";
export const VARIANTS: readonly VariantId[] = ["yahtzee", "maxi"];

export interface CategoryInfo {
  id: CategoryId;
  /** Index 0..19; the native solver uses the same order. */
  index: number;
  section: "upper" | "lower";
  /** English name; Norwegian in parentheses where natural. */
  name: string;
  norwegian: string;
  description: string;
}

const info: [CategoryId, string, string, string][] = [
  ["ones", "Ones", "Enere", "Sum of all dice showing 1"],
  ["twos", "Twos", "Toere", "Sum of all dice showing 2"],
  ["threes", "Threes", "Treere", "Sum of all dice showing 3"],
  ["fours", "Fours", "Firere", "Sum of all dice showing 4"],
  ["fives", "Fives", "Femmere", "Sum of all dice showing 5"],
  ["sixes", "Sixes", "Seksere", "Sum of all dice showing 6"],
  ["onePair", "One pair", "Ett par", "Two equal dice: the highest pair"],
  ["twoPairs", "Two pairs", "To par", "Two pairs of different values"],
  ["threePairs", "Three pairs", "Tre par", "Three pairs of different values: sum of all six"],
  ["threeOfAKind", "Three of a kind", "Tre like", "Three equal dice"],
  ["fourOfAKind", "Four of a kind", "Fire like", "Four equal dice"],
  ["fiveOfAKind", "Five of a kind", "Fem like", "Five equal dice"],
  ["smallStraight", "Small straight", "Liten straight", "1-2-3-4-5: 15 points"],
  ["largeStraight", "Large straight", "Stor straight", "2-3-4-5-6: 20 points"],
  ["fullStraight", "Full straight", "Full straight", "1-2-3-4-5-6: 21 points"],
  ["cabin", "Cabin (Hytte)", "Hytte", "Three of one value and two of another: sum of those five"],
  ["house", "House (Hus)", "Hus", "Two different triples: sum of all six"],
  ["tower", "Tower (Tårn)", "Tårn", "Four of one value and two of another: sum of all six"],
  ["chance", "Chance", "Sjanse", "Sum of all six dice"],
  ["maxiYatzy", "Maxi Yahtzee", "Maxi Yatzy", "All six dice equal: 100 points"],
];

export const CATEGORIES: readonly CategoryInfo[] = info.map(
  ([id, name, norwegian, description], index) => ({
    id,
    index,
    section: index < 6 ? "upper" : "lower",
    name,
    norwegian,
    description,
  }),
);

const yahtzeeInfo: [YahtzeeCategoryId, string, string][] = [
  ["ones", "Ones", "Sum of all dice showing 1"],
  ["twos", "Twos", "Sum of all dice showing 2"],
  ["threes", "Threes", "Sum of all dice showing 3"],
  ["fours", "Fours", "Sum of all dice showing 4"],
  ["fives", "Fives", "Sum of all dice showing 5"],
  ["sixes", "Sixes", "Sum of all dice showing 6"],
  ["threeOfAKind", "Three of a kind", "At least three equal dice: sum of all five"],
  ["fourOfAKind", "Four of a kind", "At least four equal dice: sum of all five"],
  ["fullHouse", "Full house", "Three of one value and two of another: 25 points"],
  ["smallStraight", "Small straight", "Four in a row: 30 points"],
  ["largeStraight", "Large straight", "Five in a row: 40 points"],
  ["yahtzee", "Yahtzee", "All five dice equal: 50 points"],
  ["chance", "Chance", "Sum of all five dice"],
];
export const YAHTZEE_CATEGORIES: readonly CategoryInfo[] = yahtzeeInfo.map(
  ([id, name, description], index) => ({
    id,
    index,
    section: index < 6 ? "upper" : "lower",
    name,
    norwegian: name,
    description,
  }),
);

/** Everything that differs between the two games. */
export interface Rules {
  id: VariantId;
  /** Display name of the game. */
  name: string;
  diceCount: number;
  /** Rerolls granted each turn after the mandatory first roll. */
  rerollsPerTurn: number;
  /** Unused rerolls carry over to later turns (Maxi Yatzy). */
  savesRolls: boolean;
  ids: readonly CategoryId[];
  categories: readonly CategoryInfo[];
  /** Upper total that earns the upper bonus. */
  bonusThreshold: number;
  bonusValue: number;
  /** Dice of each face that make "par" toward the bonus (4 in Maxi, 3 in Yahtzee). */
  parPerFace: number;
  /** A box may be filled with 0 although the dice score in it (Maxi only). */
  canStrike: boolean;
  /** The word for writing 0: "strike" (Maxi) or "scratch" (Yahtzee). */
  zeroWord: "strike" | "scratch";
  /** Index of the all-equal box (Maxi Yatzy or Yahtzee). */
  jackpotIndex: number;
}

export const RULES: Readonly<Record<VariantId, Rules>> = {
  maxi: {
    id: "maxi",
    name: "Maxi Yahtzee",
    diceCount: DICE_COUNT,
    rerollsPerTurn: REROLLS_PER_TURN,
    savesRolls: true,
    ids: CATEGORY_IDS,
    categories: CATEGORIES,
    bonusThreshold: BONUS_THRESHOLD,
    bonusValue: BONUS_VALUE,
    parPerFace: 4,
    canStrike: true,
    zeroWord: "strike",
    jackpotIndex: CATEGORY_IDS.indexOf("maxiYatzy"),
  },
  yahtzee: {
    id: "yahtzee",
    name: "Yahtzee",
    diceCount: 5,
    rerollsPerTurn: 2,
    savesRolls: false,
    ids: YAHTZEE_IDS,
    categories: YAHTZEE_CATEGORIES,
    bonusThreshold: 63,
    bonusValue: 35,
    parPerFace: 3,
    canStrike: false,
    zeroWord: "scratch",
    jackpotIndex: YAHTZEE_IDS.indexOf("yahtzee"),
  },
};
export const YAHTZEE_BONUS = 100;
export const YAHTZEE_INDEX = YAHTZEE_IDS.indexOf("yahtzee");

/** The variant of a state; states without one (older code) are Maxi Yatzy. */
export const variantOf = (state: Pick<GameState, "scores"> & { variant?: VariantId }): VariantId =>
  state.variant ?? (state.scores.length === YAHTZEE_IDS.length ? "yahtzee" : "maxi");
export const rulesOf = (state: Pick<GameState, "scores"> & { variant?: VariantId }): Rules => RULES[variantOf(state)];
export const isVariant = (value: unknown): value is VariantId => value === "yahtzee" || value === "maxi";

export const categoryIndex = (id: CategoryId): number => {
  const index = CATEGORY_IDS.indexOf(id);
  if (index < 0) throw new Error(`Unknown category ${String(id)}`);
  return index;
};
export const isUpper = (id: CategoryId): boolean => categoryIndex(id) < 6;

// ---------------------------------------------------------------- dice

/** A die value 1..6. */
export type Die = number;
/** Six dice; position matters for holding, not for scoring. */
export type Dice = readonly Die[];

export function validateDice(dice: Dice, count = DICE_COUNT): void {
  if (!Array.isArray(dice) || dice.length !== count)
    throw new Error(count === 6 ? "Six dice are required" : "Five dice are required");
  for (const die of dice)
    if (!Number.isInteger(die) || die < 1 || die > FACES)
      throw new Error(`Invalid die ${die}`);
}

/** counts[f - 1] = number of dice showing face f. */
export function faceCounts(dice: Dice): number[] {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const die of dice) counts[die - 1]++;
  return counts;
}

/** Dice sorted ascending, a canonical key for the multiset. */
export const sortedDice = (dice: Dice): number[] => [...dice].sort((a, b) => a - b);

const sum = (dice: Dice): number => dice.reduce((a, b) => a + b, 0);

/** Faces (6 down to 1) that appear at least `min` times. */
function facesWithAtLeast(counts: number[], min: number): number[] {
  const faces: number[] = [];
  for (let face = FACES; face >= 1; face--)
    if (counts[face - 1] >= min) faces.push(face);
  return faces;
}

/**
 * Best score of one box for these dice, 0 if the combination is absent.
 * Where several groupings qualify the highest-scoring legal one counts.
 * Groups in the same combination must use different values, so six equal
 * dice do not make two or three pairs, a cabin, a house or a tower, but they
 * do make one pair and three, four or five of a kind.
 */
export function scoreCategory(category: CategoryId, dice: Dice, variant: VariantId = "maxi"): number {
  if (variant === "yahtzee") return scoreYahtzee(category as YahtzeeCategoryId, dice, false);
  validateDice(dice);
  const counts = faceCounts(dice);
  const index = categoryIndex(category);
  if (index < 6) return (index + 1) * counts[index];
  switch (category) {
    case "onePair": {
      const pairs = facesWithAtLeast(counts, 2);
      return pairs.length ? 2 * pairs[0] : 0;
    }
    case "twoPairs": {
      const pairs = facesWithAtLeast(counts, 2);
      return pairs.length >= 2 ? 2 * pairs[0] + 2 * pairs[1] : 0;
    }
    case "threePairs": {
      const pairs = facesWithAtLeast(counts, 2);
      return pairs.length >= 3 ? 2 * (pairs[0] + pairs[1] + pairs[2]) : 0;
    }
    case "threeOfAKind":
    case "fourOfAKind":
    case "fiveOfAKind": {
      const size = { threeOfAKind: 3, fourOfAKind: 4, fiveOfAKind: 5 }[category];
      const faces = facesWithAtLeast(counts, size);
      return faces.length ? size * faces[0] : 0;
    }
    case "smallStraight":
      return [1, 2, 3, 4, 5].every((face) => counts[face - 1] >= 1) ? 15 : 0;
    case "largeStraight":
      return [2, 3, 4, 5, 6].every((face) => counts[face - 1] >= 1) ? 20 : 0;
    case "fullStraight":
      return counts.every((count) => count === 1) ? 21 : 0;
    case "cabin":
      return bestGroups(counts, 3, 2);
    case "house":
      return bestGroups(counts, 3, 3);
    case "tower":
      return bestGroups(counts, 4, 2);
    case "chance":
      return sum(dice);
    case "maxiYatzy":
      return counts.some((count) => count === DICE_COUNT) ? MAXI_YATZY_SCORE : 0;
  }
  throw new Error(`Unhandled category ${category}`);
}

/**
 * Points of a Yahtzee box for five dice. `joker` is true when the dice are a
 * Yahtzee used as a Joker (the Yahtzee box is already filled): Full house,
 * Small and Large straight then score their full value.
 */
export function scoreYahtzee(category: CategoryId, dice: Dice, joker: boolean): number {
  validateDice(dice, 5);
  const counts = faceCounts(dice);
  const index = YAHTZEE_IDS.indexOf(category);
  if (index < 0) throw new Error(`Unknown Yahtzee box ${String(category)}`);
  if (index < 6) return (index + 1) * counts[index];
  const has = (faces: number[]) => faces.every((face) => counts[face - 1] >= 1);
  switch (category) {
    case "threeOfAKind":
      return counts.some((count) => count >= 3) ? sum(dice) : 0;
    case "fourOfAKind":
      return counts.some((count) => count >= 4) ? sum(dice) : 0;
    case "fullHouse":
      return joker || (counts.includes(3) && counts.includes(2)) ? 25 : 0;
    case "smallStraight":
      return joker || has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6]) ? 30 : 0;
    case "largeStraight":
      return joker || has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6]) ? 40 : 0;
    case "yahtzee":
      return counts.includes(5) ? 50 : 0;
    case "chance":
      return sum(dice);
  }
  throw new Error(`Unhandled Yahtzee box ${category}`);
}

/**
 * The Yahtzee boxes these dice may fill (indices), under the forced Joker
 * rules: a Yahtzee rolled after the Yahtzee box was filled must go in its
 * upper box if that is open; otherwise in any open lower box (as a Joker);
 * otherwise in any open upper box (for 0). Any other roll may fill any
 * open box. `filled` is a bitmask of filled boxes.
 */
export function yahtzeeAllowedBoxes(filled: number, counts: readonly number[]): number[] {
  const open = (c: number) => !(filled & (1 << c));
  const all = YAHTZEE_IDS.map((_, c) => c).filter(open);
  const face = counts.indexOf(5);
  if (face < 0 || open(YAHTZEE_INDEX)) return all;
  if (open(face)) return [face];
  const lower = all.filter((c) => c >= 6);
  return lower.length ? lower : all;
}

/** True when these dice, with this filled mask, are a Yahtzee played as a Joker. */
export const isJoker = (filled: number, counts: readonly number[]): boolean =>
  counts.includes(5) && !!(filled & (1 << YAHTZEE_INDEX));

/** Best a*first + b*second over distinct faces a, b with enough dice. */
function bestGroups(counts: number[], first: number, second: number): number {
  let best = 0;
  for (let a = 1; a <= FACES; a++)
    for (let b = 1; b <= FACES; b++)
      if (a !== b && counts[a - 1] >= first && counts[b - 1] >= second)
        best = Math.max(best, first * a + second * b);
  return best;
}

export function scoreAll(dice: Dice): Record<CategoryId, number> {
  const result = {} as Record<CategoryId, number>;
  for (const id of CATEGORY_IDS) result[id] = scoreCategory(id, dice);
  return result;
}

/** All 462 multisets of six dice, each sorted ascending, in lexicographic order. */
export function allDiceMultisets(): number[][] {
  const result: number[][] = [];
  const walk = (prefix: number[], min: number) => {
    if (prefix.length === DICE_COUNT) {
      result.push(prefix);
      return;
    }
    for (let face = min; face <= FACES; face++) walk([...prefix, face], face);
  };
  walk([], 1);
  return result;
}

// ---------------------------------------------------------------- random

/**
 * The dice generator, identical to the native simulators (src/dice.hpp):
 * xoshiro128** 1.1 by David Blackman and Sebastiano Vigna, with its 128-bit
 * state seeded from the game's 32-bit seed by SplitMix64, as the authors
 * recommend for initializing their generators. References: Blackman and
 * Vigna, "Scrambled Linear Pseudorandom Number Generators", ACM Trans. Math.
 * Softw. 47(4), article 36 (2021), doi:10.1145/3460772; reference code
 * xoshiro128starstar.c and splitmix64.c at https://prng.di.unimi.it/.
 *
 * Why not a 32-bit generator: Mulberry32, used before, has one 32-bit state
 * advancing by a constant, so every seed lies on one cycle of 2^32 states and
 * simulated games of different seeds replayed stretches of each other's dice.
 * Here distinct seeds start at distinct, scattered points of a cycle of
 * length 2^128 - 1 (see "Dice" in ALGORITHM.md).
 *
 * Dice use rejection sampling on the 32-bit output (values >= 4294967292 are
 * redrawn) and then value % 6 + 1, so every face is exactly equally likely.
 */
export type RngState = readonly [number, number, number, number];

const MASK64 = (1n << 64n) - 1n;
const SPLITMIX_GAMMA = 0x9e3779b97f4a7c15n;

/** One step of SplitMix64 (splitmix64.c): add the golden gamma, then mix. */
export function splitMix64(x: bigint): { value: bigint; state: bigint } {
  const state = (x + SPLITMIX_GAMMA) & MASK64;
  let z = state;
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK64;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK64;
  return { value: z ^ (z >> 31n), state };
}

/**
 * The generator state of a game: two SplitMix64 outputs from the seed, each
 * split into its low and high 32 bits. The first output is a bijection of
 * the seed, so distinct seeds give distinct states, and never all zeros.
 */
export function rngOfSeed(seed: number): RngState {
  validateSeed(seed);
  const a = splitMix64(BigInt(seed));
  const b = splitMix64(a.state);
  const low = (v: bigint) => Number(v & 0xffffffffn);
  const high = (v: bigint) => Number(v >> 32n);
  return [low(a.value), high(a.value), low(b.value), high(b.value)];
}

const rotl = (x: number, k: number): number => ((x << k) | (x >>> (32 - k))) >>> 0;

/** One step of xoshiro128** 1.1 (xoshiro128starstar.c). */
export function xoshiro128ss(state: RngState): { value: number; state: RngState } {
  const [s0, s1, s2, s3] = state;
  const value = Math.imul(rotl(Math.imul(s1, 5), 7), 9) >>> 0;
  const t = s1 << 9;
  let n2 = s2 ^ s0;
  let n3 = s3 ^ s1;
  const n1 = s1 ^ n2;
  const n0 = s0 ^ n3;
  n2 ^= t;
  n3 = rotl(n3, 11);
  return { value, state: [n0 >>> 0, n1 >>> 0, n2 >>> 0, n3 >>> 0] };
}

const REJECT_FROM = 4294967296 - (4294967296 % FACES);

export function rollDie(state: RngState): { die: Die; state: RngState } {
  for (;;) {
    const step = xoshiro128ss(state);
    state = step.state;
    if (step.value < REJECT_FROM) return { die: (step.value % FACES) + 1, state };
  }
}

// ---------------------------------------------------------------- game

export type Action =
  /** Roll the dice that are not held. The first roll of a turn holds nothing. */
  | { type: "roll"; hold: readonly boolean[] }
  /** Write the best score of these dice in an open box (0 if absent). */
  | { type: "score"; category: CategoryId }
  /** Write 0 in an open box. Always allowed. */
  | { type: "strike"; category: CategoryId };

export interface LogEntry {
  /** 0-based turn in which the action happened. */
  turn: number;
  action: Action;
  /** Dice after the action. */
  dice: number[];
  /** Points written (box actions only). */
  points?: number;
  /** Upper bonus awarded by this box (box actions only). */
  bonus?: number;
  /** Rerolls carried to the next turn (box actions only). */
  savedRolls?: number;
  /** Yahtzee bonus awarded by this box (Yahtzee, box actions only). */
  yahtzeeBonus?: number;
}

export interface GameState {
  /** Which game: "yahtzee" or "maxi". */
  readonly variant: VariantId;
  /** Seed the game was created with (uint32). */
  readonly seed: number;
  /** Current dice generator state (four uint32 words of xoshiro128**). */
  readonly rng: RngState;
  /** One entry per category in CATEGORY_IDS order; null while the box is open. */
  readonly scores: readonly (number | null)[];
  /** True where the box was filled with 0 by striking or by a missing combination. */
  readonly struck: readonly boolean[];
  /** Rerolls banked from earlier turns and available in this turn. */
  readonly savedRolls: number;
  /** Current dice, or null before the first roll of the turn. */
  readonly dice: readonly number[] | null;
  /** Dice held in the most recent roll (all false after a box is filled). */
  readonly held: readonly boolean[];
  /** Rolls made this turn, including the mandatory first roll. */
  readonly rollsUsed: number;
  /** 0-based current turn = number of filled boxes; the box count when over. */
  readonly turn: number;
  /** Yahtzee bonus points earned so far (100 per extra Yahtzee; 0 in Maxi). */
  readonly yahtzeeBonus: number;
  readonly log: readonly LogEntry[];
}

export const NO_HOLD: readonly boolean[] = Object.freeze(Array(DICE_COUNT).fill(false));
/** A hold mask holding nothing, for this game's number of dice. */
export const noHold = (variant: VariantId): boolean[] => Array(RULES[variant].diceCount).fill(false);

export function validateSeed(seed: number): void {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new Error("The seed must be an integer in 0..4294967295");
}

export function newGame(seed: number, variant: VariantId = "maxi"): GameState {
  validateSeed(seed);
  if (!isVariant(variant)) throw new Error("Unknown game");
  const rules = RULES[variant];
  return {
    variant,
    seed,
    rng: rngOfSeed(seed),
    scores: Array(rules.ids.length).fill(null),
    struck: Array(rules.ids.length).fill(false),
    savedRolls: 0,
    dice: null,
    held: variant === "maxi" ? NO_HOLD : Object.freeze(noHold(variant)),
    rollsUsed: 0,
    turn: 0,
    yahtzeeBonus: 0,
    log: [],
  };
}

export const isGameOver = (state: GameState): boolean =>
  state.turn >= rulesOf(state).ids.length;

/**
 * Rerolls available in this turn: two per turn plus the saved ones, less
 * those already made. Before the first roll this is 2 + savedRolls.
 */
export const rerollsLeft = (state: GameState): number =>
  rulesOf(state).rerollsPerTurn + state.savedRolls - Math.max(0, state.rollsUsed - 1);

export const openCategories = (state: GameState): CategoryId[] =>
  rulesOf(state).ids.filter((_, index) => state.scores[index] === null);

type ScoreView = Pick<GameState, "scores"> & { variant?: VariantId; yahtzeeBonus?: number };

/** Sum of Ones..Sixes written so far. */
export const upperTotal = (state: ScoreView): number =>
  state.scores.slice(0, 6).reduce<number>((a, b) => a + (b ?? 0), 0);

/** The upper bonus once earned (100 at 84 in Maxi, 35 at 63 in Yahtzee), else 0. */
export const bonus = (state: ScoreView): number => {
  const rules = rulesOf(state);
  return upperTotal(state) >= rules.bonusThreshold ? rules.bonusValue : 0;
};

/** True once the upper bonus is earned. */
export const bonusEarned = (state: ScoreView): boolean => bonus(state) > 0;

/** Points written in all boxes plus the upper bonus and any Yahtzee bonus. */
export const totalScore = (state: ScoreView): number =>
  state.scores.reduce<number>((a, b) => a + (b ?? 0), 0) + bonus(state) + (state.yahtzeeBonus ?? 0);

/** Bitmask of filled boxes, bit i = CATEGORY_IDS[i]; the solver's key. */
export const filledMask = (state: Pick<GameState, "scores">): number =>
  state.scores.reduce<number>((mask, value, index) => (value === null ? mask : mask | (1 << index)), 0);

function validateHold(hold: readonly boolean[], count = DICE_COUNT): void {
  if (!Array.isArray(hold) || hold.length !== count || hold.some((h) => typeof h !== "boolean"))
    throw new Error(`A hold mask has ${count === 6 ? "six" : "five"} booleans`);
}

/** Yahtzee: the boxes the current dice may fill (Joker rules), as indices. */
function allowedBoxes(state: GameState): number[] | null {
  if (variantOf(state) !== "yahtzee" || state.dice === null) return null;
  return yahtzeeAllowedBoxes(filledMask(state), faceCounts(state.dice));
}

/** Why an action is illegal in this state, or null if it is legal. */
export function illegalReason(state: GameState, action: Action): string | null {
  if (isGameOver(state)) return "The game is over";
  const rules = rulesOf(state);
  if (action.type === "roll") {
    validateHold(action.hold, rules.diceCount);
    if (state.dice === null)
      return action.hold.some(Boolean) ? "The first roll uses all the dice" : null;
    if (rerollsLeft(state) <= 0) return "No rerolls left";
    if (action.hold.every(Boolean)) return "Reroll at least one die";
    return null;
  }
  if (action.type === "score" || action.type === "strike") {
    const index = rules.ids.indexOf(action.category);
    if (index < 0) return "Unknown box";
    if (state.dice === null) return "Roll before filling a box";
    if (state.scores[index] !== null) return "That box is already filled";
    if (action.type === "strike" && !rules.canStrike) return "In Yahtzee a box gets what the dice score";
    const allowed = allowedBoxes(state);
    if (allowed && !allowed.includes(index))
      return index < 6 || allowed[0] < 6
        ? "Joker rules: a Yahtzee goes in its own upper box while that is open"
        : "Joker rules: with the upper box filled, a Yahtzee goes in a lower box";
    return null;
  }
  return "Unknown action";
}

export const isLegal = (state: GameState, action: Action): boolean =>
  illegalReason(state, action) === null;

/** Every legal action: 63 reroll holds (if rerolls remain) and two per open box. */
export function legalActions(state: GameState): Action[] {
  if (isGameOver(state)) return [];
  const rules = rulesOf(state);
  const count = rules.diceCount;
  if (state.dice === null) return [{ type: "roll", hold: noHold(rules.id) }];
  const actions: Action[] = [];
  if (rerollsLeft(state) > 0)
    for (let bits = 0; bits < (1 << count) - 1; bits++)
      actions.push({
        type: "roll",
        hold: Array.from({ length: count }, (_, i) => Boolean(bits & (1 << i))),
      });
  for (const category of openCategories(state)) {
    const action: Action = { type: "score", category };
    if (!isLegal(state, action)) continue;
    actions.push(action);
    if (rules.canStrike) actions.push({ type: "strike", category });
  }
  return actions;
}

/** Points the current dice score in a box now (Yahtzee: with the Joker rules). */
export function boxPoints(state: GameState, category: CategoryId): number {
  if (state.dice === null) return 0;
  const variant = variantOf(state);
  if (variant === "maxi") return scoreCategory(category, state.dice);
  return scoreYahtzee(category as YahtzeeCategoryId, state.dice, isJoker(filledMask(state), faceCounts(state.dice)));
}

/** True when this box may be filled with the current dice (Yahtzee's Joker rules can forbid it). */
export const canFill = (state: GameState, category: CategoryId): boolean =>
  isLegal(state, { type: "score", category });

/** Yahtzee bonus (100) that filling any box with the current dice earns, else 0. */
export function yahtzeeBonusNow(state: GameState): number {
  if (variantOf(state) !== "yahtzee" || state.dice === null) return 0;
  const counts = faceCounts(state.dice);
  return counts.includes(5) && state.scores[YAHTZEE_INDEX] === 50 ? YAHTZEE_BONUS : 0;
}

/** Points a box action would write now (0 for a strike). */
export function pointsFor(state: GameState, action: Action): number {
  if (action.type === "roll" || state.dice === null) return 0;
  return action.type === "strike" ? 0 : boxPoints(state, action.category);
}

export function applyAction(state: GameState, action: Action): GameState {
  const reason = illegalReason(state, action);
  if (reason) throw new Error(reason);
  const rules = rulesOf(state);
  if (action.type === "roll") {
    const first = state.dice === null;
    const hold = first ? noHold(rules.id) : [...action.hold];
    const dice = first ? Array(rules.diceCount).fill(1) : [...state.dice!];
    let rng = state.rng;
    for (let i = 0; i < rules.diceCount; i++)
      if (!hold[i]) {
        const step = rollDie(rng);
        dice[i] = step.die;
        rng = step.state;
      }
    return {
      ...state,
      rng,
      dice,
      held: hold,
      rollsUsed: state.rollsUsed + 1,
      log: [...state.log, { turn: state.turn, action: { type: "roll", hold }, dice: [...dice] }],
    };
  }
  const index = rules.ids.indexOf(action.category);
  const points = pointsFor(state, action);
  const yahtzeeBonus = yahtzeeBonusNow(state);
  const scores = [...state.scores];
  scores[index] = points;
  const struck = [...state.struck];
  struck[index] = points === 0;
  const awarded = bonus({ scores, variant: rules.id }) - bonus(state);
  const savedRolls = rules.savesRolls ? rerollsLeft(state) : 0;
  return {
    ...state,
    scores,
    struck,
    savedRolls,
    dice: null,
    held: rules.id === "maxi" ? NO_HOLD : noHold(rules.id),
    rollsUsed: 0,
    turn: state.turn + 1,
    yahtzeeBonus: state.yahtzeeBonus + yahtzeeBonus,
    log: [
      ...state.log,
      {
        turn: state.turn,
        action: { ...action },
        dice: [...state.dice!],
        points,
        bonus: awarded,
        savedRolls,
        ...(yahtzeeBonus ? { yahtzeeBonus } : {}),
      },
    ],
  };
}

/** Replay a game from its seed and actions; throws on the first illegal action. */
export function replay(seed: number, actions: readonly Action[], variant: VariantId = "maxi"): GameState {
  return actions.reduce(applyAction, newGame(seed, variant));
}

/** Change which dice are held without rolling (UI selection; not logged). */
export function withHeld(state: GameState, held: readonly boolean[]): GameState {
  validateHold(held, rulesOf(state).diceCount);
  if (state.dice === null) throw new Error("Nothing to hold before the first roll");
  return { ...state, held: [...held] };
}

/**
 * A hold mask on these dice that keeps exactly the multiset `keep`
 * (keep[f - 1] = number of dice of face f to hold), holding the leftmost
 * matching dice. Throws if the dice do not contain `keep`.
 */
export function holdForKeep(dice: Dice, keep: readonly number[]): boolean[] {
  const remaining = [...keep];
  const hold = dice.map((die) => {
    if (remaining[die - 1] > 0) {
      remaining[die - 1]--;
      return true;
    }
    return false;
  });
  if (remaining.some((count) => count !== 0)) throw new Error("The dice do not contain that keep");
  return hold;
}

/** Face counts of the dice a hold mask keeps. */
export function keepOfHold(dice: Dice, hold: readonly boolean[]): number[] {
  return faceCounts(dice.filter((_, i) => hold[i]));
}
