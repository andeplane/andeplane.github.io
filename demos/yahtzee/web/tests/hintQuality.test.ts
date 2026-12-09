import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { HINT_QUALITY } from "../src/hintQuality.ts";
import { ENDGAME_OPEN_LIMIT } from "../src/valueTable.ts";

// results/hint-quality.json is written by tools/hint_quality_report.py from
// the native measurements; the interface must quote the shipped option.
const report = JSON.parse(
  readFileSync(new URL("../../results/hint-quality.json", import.meta.url), "utf8"),
) as {
  shipped: string;
  options: {
    id: string;
    games: number;
    meanLossPerGame: number;
    lossCi95: [number, number];
    zeroLossGames: number;
    shippedBytesGzip: number | null;
  }[];
};

test("the interface quotes the measured quality of the shipped hints", () => {
  const shipped = report.options.find((o) => o.id === report.shipped);
  assert.ok(shipped, "the shipped option is in the report");
  assert.equal(HINT_QUALITY.meanLossPerGame, shipped.meanLossPerGame);
  assert.deepEqual([...HINT_QUALITY.lossCi95], shipped.lossCi95);
  assert.equal(HINT_QUALITY.games, shipped.games);
  assert.ok(shipped.games >= 20000);
  assert.equal(HINT_QUALITY.zeroLossGames, shipped.zeroLossGames);
  assert.equal(HINT_QUALITY.exactOpenLimit, ENDGAME_OPEN_LIMIT);
});

test("the shipped shards are the measured ones and fit the size budget", () => {
  const dir = new URL("../public/values/", import.meta.url);
  const shards = readdirSync(dir).filter((name) => /^t\d+-f\d+\.bin\.gz$/.test(name));
  const sizes = shards.map((name) => statSync(new URL(name, dir)).size);
  const total = sizes.reduce((a, b) => a + b, 0);
  const shipped = report.options.find((o) => o.id === report.shipped)!;
  assert.equal(total, shipped.shippedBytesGzip);
  assert.ok(total <= 60e6, `total ${total}`);
  assert.ok(Math.max(...sizes) <= 5e6);
});
