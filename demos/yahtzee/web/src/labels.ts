/** Plain-words labels for hint options and roll counts. */
import {
  CATEGORIES,
  rulesOf,
  YAHTZEE_CATEGORIES,
  type CategoryId,
  type GameState,
} from "./engine.ts";
import type { HintOption } from "./solverTypes.ts";

/** A box's name; boxes both games have (Ones, Chance, ...) have the same name in both. */
export const boxName = (id: CategoryId): string =>
  (CATEGORIES.find((c) => c.id === id) ?? YAHTZEE_CATEGORIES.find((c) => c.id === id))!.name;

const keepDice = (keep: readonly number[]): number[] =>
  keep.flatMap((count, f) => Array<number>(count).fill(f + 1));

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function optionLabel(option: HintOption): string {
  if (option.kind === "reroll") {
    const kept = keepDice(option.keep);
    return kept.length
      ? `Keep ${kept.join(" ")}, reroll ${option.rerolledDice}`
      : `Reroll all ${option.rerolledDice}`;
  }
  const saved = option.savedRolls ? `, save ${plural(option.savedRolls, "roll")}` : "";
  const bonus = option.bonusPoints ? ` +${option.bonusPoints} bonus` : "";
  return option.points
    ? `${boxName(option.category)}: ${option.points}${bonus}${saved}`
    : `${option.zero === "scratch" ? "Scratch" : "Strike"} ${boxName(option.category)} (0)${saved}`;
}

/** Rolls left now: this turn's own rerolls first, then the saved ones. */
export function rollsLeft(state: GameState): { turn: number; saved: number } {
  const used = Math.max(0, state.rollsUsed - 1);
  return {
    turn: Math.max(0, rulesOf(state).rerollsPerTurn - used),
    saved: Math.max(0, state.savedRolls - Math.max(0, used - rulesOf(state).rerollsPerTurn)),
  };
}

export const formatScore = (value: number): string => value.toFixed(1);
/** A loss as shown in red: "−1.2". Losses under 0.05 round to no loss. */
export const formatLoss = (loss: number): string => `−${loss.toFixed(1)}`;
export const isLoss = (loss: number | null | undefined): loss is number =>
  loss !== null && loss !== undefined && loss >= 0.05;

/**
 * Swedish rule guides that report the 75/50 bonus variant (+50 at 75) as common
 * and associate it with Tactic's editions (RULES.md, "Sources").
 */
export const GUIDE_URLS = {
  reglerIo: "https://regler.io/maxi-yatzy-regler/",
  yatzyregler: "https://yatzyregler.se/maxi-yatzy/",
} as const;
