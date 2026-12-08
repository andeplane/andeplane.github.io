/**
 * Maxi Yatzy rules engine (Alga rules, see ../../RULES.md).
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

export const CATEGORY_IDS = [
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

export type CategoryId = (typeof CATEGORY_IDS)[number];
export const CATEGORY_COUNT = CATEGORY_IDS.length; // 20 boxes = 20 turns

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
  ["maxiYatzy", "Maxi Yatzy", "Maxi Yatzy", "All six dice equal: 100 points"],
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

export function validateDice(dice: Dice): void {
  if (!Array.isArray(dice) || dice.length !== DICE_COUNT)
    throw new Error("Six dice are required");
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
export function scoreCategory(category: CategoryId, dice: Dice): number {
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
}

export interface GameState {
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
  /** 0-based current turn = number of filled boxes; CATEGORY_COUNT when over. */
  readonly turn: number;
  readonly log: readonly LogEntry[];
}

export const NO_HOLD: readonly boolean[] = Object.freeze(Array(DICE_COUNT).fill(false));

export function validateSeed(seed: number): void {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new Error("The seed must be an integer in 0..4294967295");
}

export function newGame(seed: number): GameState {
  validateSeed(seed);
  return {
    seed,
    rng: rngOfSeed(seed),
    scores: Array(CATEGORY_COUNT).fill(null),
    struck: Array(CATEGORY_COUNT).fill(false),
    savedRolls: 0,
    dice: null,
    held: NO_HOLD,
    rollsUsed: 0,
    turn: 0,
    log: [],
  };
}

export const isGameOver = (state: GameState): boolean =>
  state.turn >= CATEGORY_COUNT;

/**
 * Rerolls available in this turn: two per turn plus the saved ones, less
 * those already made. Before the first roll this is 2 + savedRolls.
 */
export const rerollsLeft = (state: GameState): number =>
  REROLLS_PER_TURN + state.savedRolls - Math.max(0, state.rollsUsed - 1);

export const openCategories = (state: GameState): CategoryId[] =>
  CATEGORY_IDS.filter((_, index) => state.scores[index] === null);

/** Sum of Ones..Sixes written so far. */
export const upperTotal = (state: Pick<GameState, "scores">): number =>
  state.scores.slice(0, 6).reduce<number>((a, b) => a + (b ?? 0), 0);

/** 100 once the upper total reaches 84, else 0. */
export const bonus = (state: Pick<GameState, "scores">): number =>
  upperTotal(state) >= BONUS_THRESHOLD ? BONUS_VALUE : 0;

/** Points written in all boxes plus the bonus. */
export const totalScore = (state: Pick<GameState, "scores">): number =>
  state.scores.reduce<number>((a, b) => a + (b ?? 0), 0) + bonus(state);

/** Bitmask of filled boxes, bit i = CATEGORY_IDS[i]; the solver's key. */
export const filledMask = (state: Pick<GameState, "scores">): number =>
  state.scores.reduce<number>((mask, value, index) => (value === null ? mask : mask | (1 << index)), 0);

function validateHold(hold: readonly boolean[]): void {
  if (!Array.isArray(hold) || hold.length !== DICE_COUNT || hold.some((h) => typeof h !== "boolean"))
    throw new Error("A hold mask has six booleans");
}

/** Why an action is illegal in this state, or null if it is legal. */
export function illegalReason(state: GameState, action: Action): string | null {
  if (isGameOver(state)) return "The game is over";
  if (action.type === "roll") {
    validateHold(action.hold);
    if (state.dice === null)
      return action.hold.some(Boolean) ? "The first roll uses all six dice" : null;
    if (rerollsLeft(state) <= 0) return "No rerolls left";
    if (action.hold.every(Boolean)) return "Reroll at least one die";
    return null;
  }
  if (action.type === "score" || action.type === "strike") {
    if (!CATEGORY_IDS.includes(action.category)) return "Unknown box";
    if (state.dice === null) return "Roll before filling a box";
    if (state.scores[categoryIndex(action.category)] !== null) return "That box is already filled";
    return null;
  }
  return "Unknown action";
}

export const isLegal = (state: GameState, action: Action): boolean =>
  illegalReason(state, action) === null;

/** Every legal action: 63 reroll holds (if rerolls remain) and two per open box. */
export function legalActions(state: GameState): Action[] {
  if (isGameOver(state)) return [];
  if (state.dice === null) return [{ type: "roll", hold: [...NO_HOLD] }];
  const actions: Action[] = [];
  if (rerollsLeft(state) > 0)
    for (let bits = 0; bits < (1 << DICE_COUNT) - 1; bits++)
      actions.push({
        type: "roll",
        hold: Array.from({ length: DICE_COUNT }, (_, i) => Boolean(bits & (1 << i))),
      });
  for (const category of openCategories(state)) {
    actions.push({ type: "score", category });
    actions.push({ type: "strike", category });
  }
  return actions;
}

/** Points a box action would write now (0 for a strike). */
export function pointsFor(state: GameState, action: Action): number {
  if (action.type === "roll" || state.dice === null) return 0;
  return action.type === "strike" ? 0 : scoreCategory(action.category, state.dice);
}

export function applyAction(state: GameState, action: Action): GameState {
  const reason = illegalReason(state, action);
  if (reason) throw new Error(reason);
  if (action.type === "roll") {
    const first = state.dice === null;
    const hold = first ? [...NO_HOLD] : [...action.hold];
    const dice = first ? Array(DICE_COUNT).fill(1) : [...state.dice!];
    let rng = state.rng;
    for (let i = 0; i < DICE_COUNT; i++)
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
  const index = categoryIndex(action.category);
  const points = pointsFor(state, action);
  const scores = [...state.scores];
  scores[index] = points;
  const struck = [...state.struck];
  struck[index] = points === 0;
  const awarded = bonus({ scores }) - bonus(state);
  const savedRolls = rerollsLeft(state);
  return {
    ...state,
    scores,
    struck,
    savedRolls,
    dice: null,
    held: NO_HOLD,
    rollsUsed: 0,
    turn: state.turn + 1,
    log: [
      ...state.log,
      {
        turn: state.turn,
        action: { ...action },
        dice: [...state.dice!],
        points,
        bonus: awarded,
        savedRolls,
      },
    ],
  };
}

/** Replay a game from its seed and actions; throws on the first illegal action. */
export function replay(seed: number, actions: readonly Action[]): GameState {
  return actions.reduce(applyAction, newGame(seed));
}

/** Change which dice are held without rolling (UI selection; not logged). */
export function withHeld(state: GameState, held: readonly boolean[]): GameState {
  validateHold(held);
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
