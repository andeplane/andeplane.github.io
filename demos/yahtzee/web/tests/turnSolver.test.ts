/**
 * The turn dynamic program against an independent brute force that works on
 * dice positions: every hold mask of six dice, every outcome of the rerolled
 * dice enumerated explicitly, scores from the engine, the bonus applied by
 * hand. Only the expectation of "keep these dice, reroll the rest" is cached
 * (by the sorted kept dice), which does not change what is computed.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BONUS_THRESHOLD,
  BONUS_VALUE,
  CATEGORY_IDS,
  scoreCategory,
} from "../src/engine.ts";
import {
  createProvisionalSource,
  heuristicValue,
} from "../src/provisionalValue.ts";
import {
  canonicalUpper,
  FULL_MASK,
  KEEP_COUNT,
  KEEPS,
  ROLLS,
  TurnSolver,
  type ValueFunction,
} from "../src/turnSolver.ts";

const close = (actual: number, expected: number, message?: string) =>
  assert.ok(
    Math.abs(actual - expected) < 1e-9 * Math.max(1, Math.abs(expected)),
    `${message ?? ""} ${actual} != ${expected}`,
  );

const diceOfCounts = (counts: readonly number[]) =>
  counts.flatMap((n, f) => Array<number>(n).fill(f + 1));

/** Brute-force W_j(dice) for one turn position, given V for later turns. */
function bruteTurn(mask: number, upper: number, V: ValueFunction) {
  const open = CATEGORY_IDS.map((_, c) => c).filter((c) => !(mask & (1 << c)));
  const wMemo = new Map<string, number>();
  const keepMemo = new Map<string, number>();
  const stop = (dice: number[], j: number) => {
    let best = -Infinity;
    for (const c of open) {
      const points = scoreCategory(CATEGORY_IDS[c], dice);
      let bonus = 0;
      let nextUpper = upper;
      if (c < 6) {
        nextUpper = upper + points;
        if (upper < BONUS_THRESHOLD && nextUpper >= BONUS_THRESHOLD) bonus = BONUS_VALUE;
      }
      const nextMask = mask | (1 << c);
      const future =
        nextMask === FULL_MASK ? 0 : V(nextMask, Math.min(BONUS_THRESHOLD, nextUpper), j);
      best = Math.max(best, points + bonus + future);
    }
    return best;
  };
  const afterKeep = (keptDice: number[], j: number): number => {
    const key = `${[...keptDice].sort().join("")}|${j}`;
    const cached = keepMemo.get(key);
    if (cached !== undefined) return cached;
    const n = 6 - keptDice.length;
    let total = 0;
    for (let outcome = 0; outcome < 6 ** n; outcome++) {
      const dice = [...keptDice];
      let rest = outcome;
      for (let i = 0; i < n; i++) {
        dice.push((rest % 6) + 1);
        rest = Math.floor(rest / 6);
      }
      total += W(dice, j);
    }
    const value = total / 6 ** n;
    keepMemo.set(key, value);
    return value;
  };
  const W = (dice: number[], j: number): number => {
    const key = `${[...dice].sort().join("")}|${j}`;
    const cached = wMemo.get(key);
    if (cached !== undefined) return cached;
    let best = stop(dice, j);
    if (j > 0)
      for (let hold = 0; hold < 63; hold++) {
        const keptDice = dice.filter((_, i) => hold & (1 << i));
        best = Math.max(best, afterKeep(keptDice, j - 1));
      }
    wMemo.set(key, best);
    return best;
  };
  return { W, start: (saved: number) => afterKeep([], 2 + saved) };
}

const bit = (id: (typeof CATEGORY_IDS)[number]) => 1 << CATEGORY_IDS.indexOf(id);
const openOnly = (...ids: (typeof CATEGORY_IDS)[number][]) =>
  ids.reduce((mask, id) => mask & ~bit(id), FULL_MASK);

/**
 * An arbitrary but saved-roll- and upper-sensitive test value function. A real
 * V depends on the upper total only through its canonical form (totals from
 * which the bonus is out of reach are all alike), and so does this one.
 */
const testV: ValueFunction = (mask, upper, saved) =>
  7 + 2.5 * saved + 0.3 * canonicalUpper(mask, upper) + (mask % 7);

test("the multiset lattice has 924 keeps and 462 rolls", () => {
  assert.equal(KEEP_COUNT, 924);
  assert.equal(ROLLS.length, 462);
});

for (const [label, mask, upper] of [
  ["one lower box (Two pairs)", openOnly("twoPairs"), 0],
  ["one upper box (Fives) with the bonus in reach", openOnly("fives"), 60],
  ["two boxes (Sixes, Small straight)", openOnly("sixes", "smallStraight"), 70],
  ["two boxes (Maxi Yatzy, Tower)", openOnly("maxiYatzy", "tower"), 0],
] as const) {
  test(`W_j matches brute force for ${label}, j <= 3`, () => {
    const brute = bruteTurn(mask, upper, testV);
    const context = new TurnSolver(testV).context(mask, upper);
    for (let j = 0; j <= 3; j++)
      for (const roll of ROLLS)
        close(
          context.decisionValue(roll, j),
          brute.W(diceOfCounts(KEEPS[roll]), j),
          `${label} roll ${KEEPS[roll]} j=${j}`,
        );
    for (let saved = 0; saved <= 1; saved++)
      close(context.startValue(saved), brute.start(saved), `start saved=${saved}`);
  });
}

test("the provisional source is exact with few boxes open (full brute force)", () => {
  const source = createProvisionalSource();
  // One box open: nothing after it.
  for (const [id, upper] of [
    ["chance", 0],
    ["fours", 70],
    ["maxiYatzy", 0],
  ] as const) {
    const mask = openOnly(id);
    const brute = bruteTurn(mask, upper, () => 0);
    for (let saved = 0; saved <= 2; saved++)
      close(source.value(mask, upper, saved), brute.start(saved), `${id} saved=${saved}`);
    assert.ok(source.isExact(mask));
  }
  // Two boxes open: the brute force of the second turn feeds the first.
  const mask = openOnly("threes", "onePair");
  const upper = 78;
  const later = new Map<string, number>();
  const bruteV: ValueFunction = (m, u, s) => {
    const key = `${m}:${u}:${s}`;
    if (!later.has(key)) later.set(key, bruteTurn(m, u, () => 0).start(s));
    return later.get(key)!;
  };
  const brute = bruteTurn(mask, upper, bruteV);
  close(source.value(mask, upper, 0), brute.start(0), "two open boxes");
});

test("with no rerolls left, a decision only fills a box", () => {
  const mask = openOnly("chance", "ones");
  const context = new TurnSolver(() => 0).context(mask, 0);
  for (const roll of ROLLS) {
    const dice = diceOfCounts(KEEPS[roll]);
    const sum = dice.reduce((a, b) => a + b, 0);
    close(context.decisionValue(roll, 0), Math.max(sum, dice.filter((d) => d === 1).length));
  }
});

test("upper totals are canonical for look-ups", () => {
  assert.equal(canonicalUpper(openOnly("sixes"), 90), BONUS_THRESHOLD);
  assert.equal(canonicalUpper(openOnly("sixes"), 47), 0, "47 + 36 < 84: unreachable");
  assert.equal(canonicalUpper(openOnly("sixes"), 48), 48);
  assert.equal(canonicalUpper(openOnly("chance"), 50), 0, "no upper box open");
});

test("the heuristic is documented-shaped: more open boxes and saved rolls are worth more", () => {
  // Aiming only for Ones with three rolls: each die ends as a one with
  // probability 1 - (5/6)^3, a check of the multiset lattice against a formula.
  const ones = new TurnSolver(() => 0).context(openOnly("ones"), 0);
  close(ones.startValue(0), 6 * (1 - (5 / 6) ** 3));
  assert.ok(heuristicValue(0, 0, 0) > heuristicValue(1, 0, 0));
  assert.ok(heuristicValue(0, 0, 3) > heuristicValue(0, 0, 0));
});
