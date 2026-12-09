import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { applyAction, newGame, NO_HOLD, rngOfSeed, rollDie, xoshiro128ss, type RngState } from "../src/engine.ts";

// tests/fixtures/dice-streams.json is written by the native code
// (`build/dice-tests fixture`; `make test` checks that it is current): for
// each seed the start state, the first 1,000 raw outputs (first six seeds),
// the first 1,000 dice and the state after them. The seeds include the first
// and last of every simulated experiment. The web engine must draw the same.
interface SeedStream {
  seed: number;
  state: number[];
  raw?: string;
  dice: string;
  stateAfterDice: number[];
}
const fixture = JSON.parse(
  readFileSync(new URL("../../tests/fixtures/dice-streams.json", import.meta.url), "utf8"),
) as { generator: string; draws: number; seeds: SeedStream[] };

test("the web engine draws exactly the native dice streams", () => {
  assert.match(fixture.generator, /xoshiro128\*\* 1\.1/);
  assert.ok(fixture.seeds.length >= 20);
  assert.ok(fixture.seeds.filter((s) => s.raw).length >= 6);
  for (const stream of fixture.seeds) {
    let state: RngState = rngOfSeed(stream.seed);
    assert.deepEqual([...state], stream.state, `start state of seed ${stream.seed}`);
    if (stream.raw) {
      const raw: string[] = [];
      for (let k = 0; k < fixture.draws; k++) {
        const step = xoshiro128ss(state);
        raw.push(step.value.toString(16).padStart(8, "0"));
        state = step.state;
      }
      assert.equal(raw.join(""), stream.raw, `raw outputs of seed ${stream.seed}`);
      state = rngOfSeed(stream.seed);
    }
    let dice = "";
    for (let k = 0; k < fixture.draws; k++) {
      const step = rollDie(state);
      dice += step.die;
      state = step.state;
    }
    assert.equal(dice, stream.dice, `dice of seed ${stream.seed}`);
    assert.deepEqual([...state], stream.stateAfterDice, `state after the dice of seed ${stream.seed}`);
  }
});

test("a game's first roll is the first six dice of its seed's stream", () => {
  for (const stream of fixture.seeds.slice(0, 8)) {
    const game = applyAction(newGame(stream.seed), { type: "roll", hold: [...NO_HOLD] });
    assert.equal(game.dice!.join(""), stream.dice.slice(0, 6), `seed ${stream.seed}`);
  }
});

test("distinct seeds start in distinct states", () => {
  const seen = new Set<string>();
  for (let seed = 0; seed < 20000; seed++) seen.add(rngOfSeed(seed).join(","));
  for (let seed = 4294967295; seed > 4294967295 - 2000; seed--) seen.add(rngOfSeed(seed).join(","));
  assert.equal(seen.size, 22000);
});
