import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CATEGORY_IDS, newGame, totalScore, type GameState } from "../src/engine.ts";
import { computeHint, prepareHint, setValueSource } from "../src/hints.ts";
import { createProvisionalSource } from "../src/provisionalValue.ts";
import {
  classOf,
  decodeBlock,
  ENDGAME_OPEN_LIMIT,
  indexInGroup,
  inflate,
  parseShard,
  popcount,
  shardName,
  TableValueSource,
  upperClasses,
  type ShardLoader,
} from "../src/valueTable.ts";

// The shards shipped with the game, read from disk as the browser would fetch them.
const valuesDir = new URL("../public/values/", import.meta.url);
const diskLoader: ShardLoader = async (name) => new Uint8Array(readFileSync(new URL(name, valuesDir)));

// Written by the native tools from the same shards (see README "Hint quality"):
// hint-values.json by `hint-quality export-values`, hint-decisions.json by
// `hint-quality regret --fixture`.
const fixture = <T>(name: string): T =>
  JSON.parse(readFileSync(new URL(`../../tests/fixtures/${name}`, import.meta.url), "utf8")) as T;

interface ValueSample {
  mask: number;
  upperClass: number;
  upperTotal: number;
  saved: number;
  value: number;
}
interface DecisionCase {
  game: number;
  scores: (number | null)[];
  saved: number;
  rerollsLeft: number;
  dice: string;
  best: { box?: string; keep?: string };
  future: number;
  gap: number;
}

test("upper classes match the native layout (at most 44 classes)", () => {
  // Nothing filled: only the total 0, plus class 0.
  assert.equal(upperClasses(0).count, 2);
  assert.equal(Math.max(...Array.from({ length: 64 }, (_, F) => upperClasses(F).count)), 44);
  assert.equal(upperClasses(63).count, 1);
  // Sixes alone filled: totals 0, 6, ..., 36 can all still reach 84.
  assert.equal(upperClasses(1 << 5).count, 8);
  assert.equal(classOf(0, 84), 0);
  assert.equal(classOf(0, 90), 0);
});

test("the mask index within a shard counts masks of the same layer and upper set in order", () => {
  const seen = new Map<string, number>();
  for (let mask = 0; mask < 1 << 20; mask += 1) {
    const key = `${popcount(mask)}:${mask & 63}`;
    const index = seen.get(key) ?? 0;
    if ((mask & 0x3ff) === 0x155) assert.equal(indexInGroup(mask), index);
    seen.set(key, index + 1);
  }
});

test("the TypeScript decoder gives exactly the values of the native decoder", async () => {
  const { samples } = fixture<{ samples: ValueSample[] }>("hint-values.json");
  assert.ok(samples.length >= 500);
  const source = new TableValueSource(diskLoader, { maxGroups: 16 });
  const shardOf = (mask: number) => shardName(popcount(mask), mask & 63);
  const sorted = [...samples].sort((a, b) => shardOf(a.mask).localeCompare(shardOf(b.mask)));
  let name = "";
  let group: ReturnType<typeof parseShard> | null = null;
  for (const sample of sorted) {
    if (shardOf(sample.mask) !== name) {
      name = shardOf(sample.mask);
      group = parseShard(await inflate(await diskLoader(name)));
    }
    assert.equal(group!.t, popcount(sample.mask));
    const block = decodeBlock(group!, indexInGroup(sample.mask));
    assert.equal(block[sample.saved * group!.n + sample.upperClass], sample.value, `mask ${sample.mask}`);
    assert.equal(classOf(sample.mask, sample.upperTotal), sample.upperClass);
    // Through the value source, as hints use it (after the parent position is prepared).
    const parent = sample.mask & ~(1 << (31 - Math.clz32(sample.mask)));
    await source.prepare(parent);
    assert.equal(source.value(sample.mask, sample.upperTotal, sample.saved), sample.value);
  }
});

test("every shard of the shipped table parses and has the layout's shape", async () => {
  for (let t = 1; t <= 20 - ENDGAME_OPEN_LIMIT - 1; t++)
    for (let F = 0; F < 64; F++) {
      if (popcount(F) > t || t - popcount(F) > 14) continue;
      const group = parseShard(await inflate(await diskLoader(shardName(t, F))));
      assert.equal(group.t, t);
      assert.equal(group.F, F);
      assert.equal(group.R, 2 * t + 1);
      assert.equal(group.n, upperClasses(F).count);
    }
});

function stateOf(c: DecisionCase): GameState {
  const base = newGame(1);
  const filled = c.scores.filter((s) => s !== null).length;
  return {
    ...base,
    scores: c.scores,
    struck: c.scores.map((s) => s === 0),
    turn: filled,
    savedRolls: c.saved,
    dice: [...c.dice].map(Number),
    rollsUsed: 1 + 2 + c.saved - c.rerollsLeft,
  };
}

test("hints with the shipped table choose what the native measurement chose", async () => {
  const { cases } = fixture<{ cases: DecisionCase[] }>("hint-decisions.json");
  assert.ok(cases.length >= 200);
  setValueSource(new TableValueSource(diskLoader));
  try {
    let ties = 0;
    for (const c of cases) {
      const state = stateOf(c);
      await prepareHint(state);
      const { hint, source } = computeHint(state);
      assert.equal(source, "solver table");
      const best = hint.options[0];
      const future = hint.expectedFinalScore - totalScore(state);
      assert.ok(Math.abs(future - c.future) < 1e-6, `value of game ${c.game}: ${future} vs ${c.future}`);
      if (c.gap < 1e-6) {
        ties++;
        continue;
      }
      if (c.best.box) assert.deepEqual(best.kind === "box" && best.category, c.best.box, `game ${c.game}`);
      else {
        assert.equal(best.kind, "reroll", `game ${c.game}`);
        const keep = best.kind === "reroll" ? best.keep.flatMap((n, f) => Array(n).fill(f + 1)).join("") : "";
        assert.equal(keep, c.best.keep, `game ${c.game}`);
      }
    }
    assert.ok(ties < cases.length / 10);
    assert.ok(CATEGORY_IDS.length === 20);
  } finally {
    setValueSource(createProvisionalSource());
  }
});
