/**
 * Hints for a game state: every option of the current decision with its
 * expected final score, built from the exact turn dynamic program
 * (turnSolver.ts) and a pluggable value function for later turns.
 *
 * The value source is set with `setValueSource`: the worker uses the solver
 * table (valueTable.ts); the default here, and the fallback when the table
 * cannot be loaded, is the provisional source (provisionalValue.ts).
 * `HintResult.exact` says whether this particular hint used only exact
 * values, and `HintResult.source` names the source.
 */
import {
  CATEGORY_IDS,
  DICE_COUNT,
  filledMask,
  holdForKeep,
  isGameOver,
  keepOfHold,
  rerollsLeft,
  totalScore,
  upperTotal,
  type Action,
  type GameState,
  variantOf,
  YAHTZEE_IDS,
} from "./engine.ts";
import {
  parseYahtzeeTable,
  tableValue,
  YahtzeeTurn,
  yFill,
  yKeepIndex,
  Y_KEEPS,
  yProperKeepsOf,
  yRollIndexOfDice,
  type YValueFunction,
} from "./yahtzeeSolver.ts";
import { inflate } from "./valueTable.ts";
import { createProvisionalSource, type ValueSource } from "./provisionalValue.ts";
import type { BoxOption, Hint, HintOption, RerollOption } from "./solverTypes.ts";
import {
  fillBox,
  KEEPS,
  keepIndex,
  properKeepsOf,
  rollIndexOfDice,
  TurnSolver,
} from "./turnSolver.ts";

export type { ValueSource } from "./provisionalValue.ts";

/** A hint plus where its values came from. */
export interface HintResult {
  hint: Hint;
  /** Name of the value source: "solver table", or "provisional" (fallback). */
  source: string;
  /** True when every value this hint used is exact, so the ranking is optimal. */
  exact: boolean;
}

let source: ValueSource = createProvisionalSource();
let solver = new TurnSolver(source.value);
const MAX_CONTEXTS = 400;

/** Replace the value function for later turns (for example with the solver table). */
export function setValueSource(next: ValueSource): void {
  source = next;
  solver = new TurnSolver(next.value);
}
export const valueSource = (): ValueSource => source;

// ------------------------------------------------------------ Yahtzee

/** Loads the raw (possibly gzip) bytes of a hint data file by name. */
export type DataLoader = (name: string) => Promise<Uint8Array>;
export const YAHTZEE_TABLE_FILE = "yahtzee.bin.gz";
let yahtzeeLoader: DataLoader | null = null;
let yahtzeeValue: Promise<YValueFunction> | null = null;
let yahtzeeReady: YValueFunction | null = null;
const yahtzeeTurns = new Map<number, YahtzeeTurn>();

/** Where the Yahtzee table comes from (the worker sets it; tests may set a value function directly). */
export function setYahtzeeLoader(loader: DataLoader): void {
  yahtzeeLoader = loader;
  yahtzeeValue = null;
  yahtzeeReady = null;
  yahtzeeTurns.clear();
}
export function setYahtzeeValue(value: YValueFunction): void {
  yahtzeeReady = value;
  yahtzeeValue = Promise.resolve(value);
  yahtzeeTurns.clear();
}

async function loadYahtzee(): Promise<void> {
  if (yahtzeeReady) return;
  if (!yahtzeeLoader) throw new Error("Yahtzee hint data is not configured");
  const loader = yahtzeeLoader;
  yahtzeeValue ??= loader(YAHTZEE_TABLE_FILE)
    .then(inflate)
    .then((raw) => tableValue(parseYahtzeeTable(raw)));
  try {
    yahtzeeReady = await yahtzeeValue;
  } catch (error) {
    yahtzeeValue = null;
    throw error;
  }
}

const yahtzeeFlag = (state: GameState): number => (state.scores[YAHTZEE_IDS.indexOf("yahtzee")] === 50 ? 1 : 0);

function yahtzeeTurn(state: GameState): YahtzeeTurn {
  if (!yahtzeeReady) throw new Error("Yahtzee hint data is not loaded yet");
  const mask = filledMask(state);
  const upper = Math.min(63, upperTotal(state));
  const flag = yahtzeeFlag(state);
  const key = (mask * 64 + upper) * 2 + flag;
  let turn = yahtzeeTurns.get(key);
  if (!turn) {
    if (yahtzeeTurns.size > MAX_CONTEXTS) yahtzeeTurns.clear();
    turn = new YahtzeeTurn(mask, upper, flag, yahtzeeReady);
    yahtzeeTurns.set(key, turn);
  }
  return turn;
}

function computeYahtzeeHint(state: GameState): HintResult {
  const name = "Yahtzee solver";
  const written = totalScore(state);
  if (isGameOver(state))
    return { hint: { decision: "gameOver", expectedFinalScore: written, options: [] }, source: name, exact: true };
  const turn = yahtzeeTurn(state);
  if (state.dice === null)
    return {
      hint: { decision: "firstRoll", expectedFinalScore: written + turn.startValue(), options: [] },
      source: name,
      exact: true,
    };
  const roll = yRollIndexOfDice(state.dice);
  const j = rerollsLeft(state);
  const options: HintOption[] = [];
  for (const c of turn.allowed(roll)) {
    const fill = yFill(turn.mask, turn.upper, turn.flag, c, roll);
    options.push({
      kind: "box",
      category: YAHTZEE_IDS[c],
      points: fill.points,
      bonusPoints: fill.bonus + fill.yahtzeeBonus,
      savedRolls: 0,
      zero: "scratch",
      expectedFinalScore: written + turn.boxValue(c, roll),
    } satisfies BoxOption);
  }
  if (j > 0)
    for (const keep of yProperKeepsOf(roll)) {
      const counts = Y_KEEPS[keep];
      const keptDice = counts.reduce((a, b) => a + b, 0);
      options.push({
        kind: "reroll",
        keep: [...counts],
        hold: holdForKeep(state.dice, counts),
        rerolledDice: 5 - keptDice,
        expectedFinalScore: written + turn.rerollValue(keep, j),
      } satisfies RerollOption);
    }
  options.sort((a, b) => compareOptions(a, b, YAHTZEE_IDS));
  return {
    hint: { decision: "afterRoll", expectedFinalScore: options[0].expectedFinalScore, options },
    source: name,
    exact: true,
  };
}

function yahtzeeActionValue(state: GameState, action: Action): number | null {
  const written = totalScore(state);
  const turn = yahtzeeTurn(state);
  const j = rerollsLeft(state);
  if (action.type === "roll") {
    if (j < 1 || action.hold.every(Boolean)) return null;
    return written + turn.rerollValue(yKeepIndex(keepOfHold(state.dice!, action.hold)), j);
  }
  if (action.type === "strike") return null;
  const roll = yRollIndexOfDice(state.dice!);
  const c = YAHTZEE_IDS.indexOf(action.category);
  if (c < 0 || !turn.allowed(roll).includes(c)) return null;
  return written + turn.boxValue(c, roll);
}

// ------------------------------------------------------------ both games

/** Loads what the value source needs for a hint (or an evaluation) at this state. */
export async function prepareHint(state: GameState): Promise<void> {
  if (isGameOver(state)) return;
  if (variantOf(state) === "yahtzee") await loadYahtzee();
  else await source.prepare?.(filledMask(state));
}

function contextFor(state: GameState) {
  if (solver.size > MAX_CONTEXTS) solver.clear();
  return solver.context(filledMask(state), upperTotal(state));
}

/** Exact iff V is exact for every position the next turn can start from. */
function hintIsExact(state: GameState): boolean {
  const mask = filledMask(state);
  return CATEGORY_IDS.every(
    (_, c) => mask & (1 << c) || source.isExact(mask | (1 << c)),
  );
}

const EPSILON = 1e-9;
const kept = (option: HintOption) =>
  option.kind === "reroll" ? option.keep.reduce((a, b) => a + b, 0) : 0;

/** Best first; ties: boxes before rerolls, then category order, then fewer kept dice. */
export function compareOptions(a: HintOption, b: HintOption, ids: readonly string[] = CATEGORY_IDS): number {
  if (Math.abs(a.expectedFinalScore - b.expectedFinalScore) > EPSILON)
    return b.expectedFinalScore - a.expectedFinalScore;
  if (a.kind !== b.kind) return a.kind === "box" ? -1 : 1;
  if (a.kind === "box" && b.kind === "box")
    return ids.indexOf(a.category) - ids.indexOf(b.category);
  return kept(a) - kept(b);
}

export function computeHint(state: GameState): HintResult {
  if (variantOf(state) === "yahtzee") return computeYahtzeeHint(state);
  const exact = hintIsExact(state);
  const name = source.name;
  if (isGameOver(state))
    return {
      hint: { decision: "gameOver", expectedFinalScore: totalScore(state), options: [] },
      source: name,
      exact: true,
    };
  const written = totalScore(state);
  const context = contextFor(state);
  if (state.dice === null)
    return {
      hint: {
        decision: "firstRoll",
        expectedFinalScore: written + context.startValue(state.savedRolls),
        options: [],
      },
      source: name,
      exact,
    };
  const roll = rollIndexOfDice(state.dice);
  const j = rerollsLeft(state);
  const options: HintOption[] = [];
  for (const c of context.open) {
    const { points, bonus } = fillBox(context.upper, c, roll);
    const option: BoxOption = {
      kind: "box",
      category: CATEGORY_IDS[c],
      points,
      bonusPoints: bonus,
      savedRolls: j,
      expectedFinalScore: written + context.boxValue(c, roll, j),
    };
    options.push(option);
  }
  if (j > 0)
    for (const keep of properKeepsOf(roll)) {
      const counts = KEEPS[keep];
      const keptDice = counts.reduce((a, b) => a + b, 0);
      const option: RerollOption = {
        kind: "reroll",
        keep: [...counts],
        hold: holdForKeep(state.dice, counts),
        rerolledDice: DICE_COUNT - keptDice,
        expectedFinalScore: written + context.rerollValue(keep, j),
      };
      options.push(option);
    }
  options.sort(compareOptions);
  return {
    hint: {
      decision: "afterRoll",
      expectedFinalScore: options[0].expectedFinalScore,
      options,
    },
    source: name,
    exact,
  };
}

/** The expected final score of taking `action` now (null if it is not a decision). */
export function actionValue(state: GameState, action: Action): number | null {
  if (isGameOver(state) || state.dice === null) return null;
  if (variantOf(state) === "yahtzee") return yahtzeeActionValue(state, action);
  const written = totalScore(state);
  const context = contextFor(state);
  const j = rerollsLeft(state);
  if (action.type === "roll") {
    if (j < 1 || action.hold.every(Boolean)) return null;
    return written + context.rerollValue(keepIndex(keepOfHold(state.dice, action.hold)), j);
  }
  const c = CATEGORY_IDS.indexOf(action.category);
  if (action.type === "strike") return written + context.strikeValue(c, j);
  return written + context.boxValue(c, rollIndexOfDice(state.dice), j);
}

/** How good a decision was: the best expected final score and that of the choice. */
export interface Evaluation {
  best: number;
  chosen: number;
  /** best - chosen, never negative. */
  loss: number;
  exact: boolean;
  /** Name of the value source, as in HintResult. */
  source: string;
}

export function evaluateAction(state: GameState, action: Action): Evaluation | null {
  const chosen = actionValue(state, action);
  if (chosen === null) return null;
  const { hint, exact, source: name } = computeHint(state);
  const best = hint.expectedFinalScore;
  return { best, chosen, loss: Math.max(0, best - chosen), exact, source: name };
}
