import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { allDiceMultisets, CATEGORY_IDS, scoreAll } from "../src/engine.ts";

// tests/fixtures/scores.json is written by the native solver
// (`build/maxi-yatzy scores`; `make test` checks that it is current), so this
// test pins the TypeScript engine and the C++ solver to the same scores.
const fixture = JSON.parse(
  readFileSync(new URL("../../tests/fixtures/scores.json", import.meta.url), "utf8"),
) as { categories: string[]; rolls: { dice: string; scores: number[] }[] };

test("the engine scores all 462 rolls x 20 boxes exactly like the native solver", () => {
  assert.deepEqual(fixture.categories, [...CATEGORY_IDS]);
  const rolls = allDiceMultisets().map((dice) => dice.join(""));
  assert.deepEqual(fixture.rolls.map((roll) => roll.dice).sort(), [...rolls].sort());
  for (const roll of fixture.rolls) {
    const scores = scoreAll([...roll.dice].map(Number));
    assert.deepEqual(
      CATEGORY_IDS.map((id) => scores[id]),
      roll.scores,
      roll.dice,
    );
  }
});
