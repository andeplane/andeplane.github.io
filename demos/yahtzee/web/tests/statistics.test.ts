import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  atLeast,
  cohortAtLeast,
  describeCohort,
  expand,
  quantileOf,
  rebin,
  selectCohort,
  streak,
  validateStatistics,
  wilson,
  type StatisticsData,
} from "../src/statistics.ts";

const bundle = () =>
  JSON.parse(readFileSync(new URL("../public/stats/analysis.json", import.meta.url), "utf8")) as StatisticsData;

test("histogram helpers", () => {
  const d = { offset: 3, counts: [1, 0, 2, 1] }; // 3, 5, 5, 6
  assert.deepEqual(expand(d), [0, 0, 0, 1, 0, 2, 1]);
  assert.equal(quantileOf(d, 0.25), 3);
  assert.equal(quantileOf(d, 0.5), 5);
  assert.equal(quantileOf(d, 1), 6);
  assert.equal(atLeast(d, 5), 3);
  assert.deepEqual(rebin(d, 5), { offset: 0, counts: [1, 3] });
  assert.deepEqual(rebin({ offset: 12, counts: [1, 1] }, 10), { offset: 1, counts: [2] });
});

test("Wilson interval and streaks", () => {
  assert.equal(wilson(0, 0), null);
  const [lo, hi] = wilson(5, 10)!;
  assert.ok(Math.abs(lo - 0.2366) < 1e-3 && Math.abs(hi - 0.7634) < 1e-3);
  assert.ok(wilson(0, 100)![0] < 1e-12 && Math.abs(wilson(0, 100)![1] - 0.037) < 1e-3);
  const s = streak(0.5, 3);
  assert.ok(Math.abs(s.none - 0.125) < 1e-12 && Math.abs(s.atLeastOne - 0.875) < 1e-12 && s.expectedWait === 2);
  assert.equal(streak(0, 5).expectedWait, Infinity);
});

test("cohorts add up rows and their final-score bins", () => {
  // [value, games, sumFinal, sumSqFinal, sumExpected, bonus, maxi, firstBin, ...bins]
  const rows = [
    [10, 2, 900, 405000, 905, 1, 2, 45, 2],
    [12, 1, 520, 270400, 500, 1, 0, 52, 1],
    [15, 3, 1500, 750200, 1490, 3, 3, 49, 2, 1],
  ];
  const c = selectCohort(rows, 11, 20);
  assert.equal(c.games, 4);
  assert.deepEqual(c.bins, { offset: 49, counts: [2, 1, 0, 1] });
  assert.equal(cohortAtLeast(c, 500, 10), 2);
  const d = describeCohort(c)!;
  assert.equal(d.mean, 2020 / 4);
  assert.equal(d.bonus, 1);
  assert.equal(selectCohort(rows, 13, 14).games, 0);
  assert.equal(describeCohort(selectCohort(rows, 13, 14)), null);
});

test("the published bundle passes its own checks and is complete", () => {
  const data = validateStatistics(bundle());
  assert.equal(data.experiment.games, 1_000_000);
  const ids = data.experiments.map((e) => e.id).sort();
  assert.deepEqual(ids, ["fs30", "greedy", "heuristic", "myopic", "nosave", "optimal", "random", "tactic"]);
  assert.ok(Math.abs(data.experiment.expectedScore - 496.63326) < 1e-4);
  // The simulated mean agrees with the exact expectation (within 4 standard errors).
  assert.ok(Math.abs(data.final.mean - data.experiment.expectedScore) < 4 * data.final.se);
  assert.ok(data.examples.length >= 6);
});

test("a damaged bundle is rejected", () => {
  const data = bundle();
  data.cohorts.score[4][0][1] += 1;
  assert.throws(() => validateStatistics(data), /failed a check/);
  const other = bundle();
  other.final.histogram.counts[10] += 1;
  assert.throws(() => validateStatistics(other), /failed a check/);
});
