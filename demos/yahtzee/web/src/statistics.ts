/**
 * The simulation results behind the Statistics view (web/public/stats/,
 * written by tools/build_statistics.py from the native per-game records),
 * their checks, and the pure queries the view makes.
 */

/** Counts of the integers offset, offset + 1, ... */
export interface Dense {
  offset: number;
  counts: number[];
}

export interface Summary {
  games: number;
  mean: number;
  sd: number;
  se: number;
  ci95: [number, number];
  min: number;
  max: number;
  percentiles: Record<string, number>;
  bonus: number;
  maxiYatzy: number;
  meanRerolls: number;
  meanRollsLeftAtEnd: number;
  stopsWithRollsLeft: number;
  /** Exact expected points lost by the decisions, per game (0 for optimal play). */
  regret: { mean: number; ci95: [number, number] };
  histogram: Dense;
}

export interface Experiment extends Summary {
  id: string;
  label: string;
  kind: "strategy" | "rules";
  description: string;
  policy: string;
  rules: string;
  rulesLabel: string;
  firstSeed: number;
  /** Exact expected final score of optimal play under the experiment's rules (from its table). */
  expectedScore: number;
  recordsSha256: string;
  seconds: number;
}

export interface BoxStats {
  id: string;
  mean: number;
  sd: number;
  struck: number;
  /** [points, games] for every observed score. */
  values: [number, number][];
  /** Games in which the box was filled in turn t + 1. */
  turnCounts: number[];
  turnPointSums: number[];
  turnStruck: number[];
}

export interface LuckTurn {
  turn: number;
  mean: number;
  sd: number;
  variance: number;
  p5: number;
  p50: number;
  p95: number;
  min: number;
  max: number;
  histogram: { binWidth: number; firstBin: number; counts: number[] };
}

export interface HeadToHead {
  a: string;
  b: string;
  win: number;
  tie: number;
  loss: number;
  winCi95: [number, number];
}

export interface Example {
  id: string;
  title: string;
  note: string;
  game: number;
  seed: number;
  final: number;
  bonusTurn: number;
  maxiTurn: number;
  expectedAfter: number[];
  totalAfter: number[];
  actions: string;
}

/** [value, games, sumFinal, sumSqFinal, sumExpected, bonus, maxi, firstBin, ...finalBins] */
export type CohortRow = number[];
export type Variable = "score" | "upper" | "saved";

export interface StatisticsData {
  schemaVersion: 1;
  experiment: {
    id: string;
    games: number;
    firstSeed: number;
    lastSeed: number;
    policy: string;
    rules: { label: string; threshold: number; bonus: number; fullStraight: number; savedRolls: boolean };
    expectedScore: number;
    sourceRevision: string;
    recordsSha256: string;
    simulatorSha256: string;
    seconds: number;
    finalBinWidth: number;
  };
  final: Summary;
  boxes: BoxStats[];
  groups: { bonus: boolean; maxiYatzy: boolean; games: number; mean: number | null; histogram: Dense }[];
  upper: { after: Dense[]; bonusTurn: number[] };
  maxiYatzy: { scoredTurn: number[]; struckTurn: number[] };
  rolls: {
    savedBefore: Dense[];
    rerolls: Dense[];
    stopsWithRollsLeft: number[];
    stopsAfterFirstRoll: number[];
    leftAtEnd: Dense;
    perGame: Dense;
  };
  luck: {
    binWidth: number;
    turns: LuckTurn[];
    finalMinusStart: { mean: number; sd: number; variance: number };
    sumOfTurnVariances: number;
    biggestSwing: { histogram: Dense; binWidth: number; mean: number; turnCounts: number[] };
  };
  cohorts: Record<Variable, CohortRow[][]>;
  experiments: Experiment[];
  headToHead: HeadToHead[];
  examples: Example[];
}

export const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
export const total = (d: Dense) => sum(d.counts);
export const maxOf = (d: Dense) => d.offset + d.counts.length - 1;

/** Count of each integer from 0 to the largest observed. */
export function expand(d: Dense, length = d.offset + d.counts.length): number[] {
  const out = Array<number>(Math.max(length, 0)).fill(0);
  d.counts.forEach((c, i) => {
    if (d.offset + i < out.length) out[d.offset + i] += c;
  });
  return out;
}

export function meanOf(d: Dense): number | null {
  const n = total(d);
  return n ? d.counts.reduce((acc, c, i) => acc + c * (d.offset + i), 0) / n : null;
}

/** Smallest value with at least the fraction q of the games at or below it. */
export function quantileOf(d: Dense, q: number): number | null {
  const n = total(d);
  if (!n) return null;
  const target = Math.max(1, Math.ceil(q * n));
  let acc = 0;
  for (let i = 0; i < d.counts.length; i++) {
    acc += d.counts[i];
    if (acc >= target) return d.offset + i;
  }
  return maxOf(d);
}

/** Games with a value of at least x. */
export function atLeast(d: Dense, x: number): number {
  let n = 0;
  d.counts.forEach((c, i) => {
    if (d.offset + i >= x) n += c;
  });
  return n;
}

/** 95% Wilson score interval; null without observations. */
export function wilson(successes: number, trials: number): [number, number] | null {
  if (!trials) return null;
  const z = 1.959963984540054,
    p = successes / trials,
    divisor = 1 + (z * z) / trials;
  const center = (p + (z * z) / (2 * trials)) / divisor;
  const radius = (z * Math.sqrt((p * (1 - p)) / trials + (z * z) / (4 * trials * trials))) / divisor;
  return [Math.max(0, center - radius), Math.min(1, center + radius)];
}

/** Values grouped into bins of `width` starting at a multiple of it. */
export function rebin(d: Dense, width: number): Dense {
  if (width <= 1) return d;
  const first = Math.floor(d.offset / width);
  const counts: number[] = [];
  d.counts.forEach((c, i) => {
    const k = Math.floor((d.offset + i) / width) - first;
    counts[k] = (counts[k] ?? 0) + c;
  });
  return { offset: first, counts: Array.from(counts, (c) => c ?? 0) };
}

export interface Cohort {
  games: number;
  sumFinal: number;
  sumSqFinal: number;
  sumExpected: number;
  bonus: number;
  maxiYatzy: number;
  /** Final scores in bins of finalBinWidth; offset is a bin index. */
  bins: Dense;
}

/** All games whose value of the variable after the turn is in [min, max]. */
export function selectCohort(rows: readonly CohortRow[], min: number, max: number): Cohort {
  const out: Cohort = { games: 0, sumFinal: 0, sumSqFinal: 0, sumExpected: 0, bonus: 0, maxiYatzy: 0, bins: { offset: 0, counts: [] } };
  const bins: number[] = [];
  for (const row of rows) {
    if (row[0] < min || row[0] > max) continue;
    out.games += row[1];
    out.sumFinal += row[2];
    out.sumSqFinal += row[3];
    out.sumExpected += row[4];
    out.bonus += row[5];
    out.maxiYatzy += row[6];
    for (let k = 8; k < row.length; k++) bins[row[7] + k - 8] = (bins[row[7] + k - 8] ?? 0) + row[k];
  }
  const first = bins.findIndex((c) => c !== undefined);
  if (first >= 0) out.bins = { offset: first, counts: Array.from(bins.slice(first), (c) => c ?? 0) };
  return out;
}

export function describeCohort(c: Cohort) {
  if (!c.games) return null;
  const mean = c.sumFinal / c.games;
  const variance = c.games > 1 ? Math.max(0, (c.sumSqFinal - c.games * mean * mean) / (c.games - 1)) : 0;
  const se = Math.sqrt(variance / c.games);
  return {
    mean,
    sd: Math.sqrt(variance),
    ci95: [mean - 1.96 * se, mean + 1.96 * se] as [number, number],
    expected: c.sumExpected / c.games,
    bonus: c.bonus / c.games,
    maxiYatzy: c.maxiYatzy / c.games,
  };
}

/** Games in the cohort whose final score is at least x (x a multiple of the bin width). */
export const cohortAtLeast = (c: Cohort, x: number, width: number) => atLeast(c.bins, Math.ceil(x / width));

/** One point per observed value: mean final with its interval, and the table's expectation. */
export function cohortCurve(rows: readonly CohortRow[]) {
  return rows.map((row) => {
    const c = selectCohort([row], row[0], row[0]);
    return { value: row[0], games: row[1], ...describeCohort(c)! };
  });
}

/** Probability of at least one success in n independent games, and more. */
export function streak(probability: number, games: number) {
  if (probability <= 0) return { none: 1, atLeastOne: 0, expectedWait: Infinity };
  if (probability >= 1) return { none: 0, atLeastOne: 1, expectedWait: 1 };
  const logNone = games * Math.log1p(-probability);
  return { none: Math.exp(logNone), atLeastOne: -Math.expm1(logNone), expectedWait: 1 / probability };
}

/**
 * Checks the bundle before anything is shown: every marginal must follow from
 * the joint cohort tables, as the exporter checked against the raw records.
 */
export function validateStatistics(data: StatisticsData): StatisticsData {
  const fail = (what: string): never => {
    throw new Error(`The statistics data failed a check: ${what}`);
  };
  if (data?.schemaVersion !== 1 || !Number.isSafeInteger(data.experiment?.games) || data.experiment.games < 1)
    fail("unsupported data");
  const n = data.experiment.games;
  const width = data.experiment.finalBinWidth;
  const final = data.final.histogram;
  if (total(final) !== n || data.final.games !== n) fail("final scores");
  const finalSum = final.counts.reduce((acc, c, i) => acc + c * (final.offset + i), 0);
  if (Math.abs(finalSum / n - data.final.mean) > 1e-3) fail("mean final score");
  const binned = rebin(final, width);
  for (const variable of ["score", "upper", "saved"] as const) {
    const turns = data.cohorts[variable];
    if (turns?.length !== 20) fail(`${variable} cohorts`);
    turns.forEach((rows, t) => {
      const c = selectCohort(rows, -Infinity, Infinity);
      if (c.games !== n || c.sumFinal !== finalSum || c.bonus !== data.final.bonus || c.maxiYatzy !== data.final.maxiYatzy)
        fail(`${variable} cohorts after turn ${t + 1}`);
      const bins = expand(c.bins, binned.offset + binned.counts.length);
      if (!expand(binned).every((v, i) => v === bins[i]) || bins.length !== binned.offset + binned.counts.length)
        fail(`${variable} cohort final scores after turn ${t + 1}`);
      for (let k = 1; k < rows.length; k++) if (rows[k][0] <= rows[k - 1][0]) fail(`${variable} cohort order`);
    });
  }
  data.upper.after.forEach((d, t) => {
    const rows = data.cohorts.upper[t];
    const nonzero = d.counts.map((c, i) => [d.offset + i, c]).filter(([, c]) => c);
    if (nonzero.length !== rows.length || nonzero.some(([v, c], i) => rows[i][0] !== v || rows[i][1] !== c))
      fail(`upper totals after turn ${t + 1}`);
  });
  data.rolls.savedBefore.slice(1).forEach((d, t) => {
    const rows = data.cohorts.saved[t];
    if (rows.some((row) => (d.counts[row[0] - d.offset] ?? 0) !== row[1]) || total(d) !== n)
      fail(`saved rolls before turn ${t + 2}`);
  });
  if (data.boxes.length !== 20) fail("boxes");
  for (const box of data.boxes)
    if (sum(box.turnCounts) !== n || sum(box.values.map(([, c]) => c)) !== n) fail(`box ${box.id}`);
  for (let t = 0; t < 20; t++)
    if (sum(data.boxes.map((b) => b.turnCounts[t])) !== n) fail(`boxes filled in turn ${t + 1}`);
  const boxMeans = sum(data.boxes.map((b) => b.mean)) + (100 * data.final.bonus) / n;
  if (Math.abs(boxMeans - data.final.mean) > 2e-3) fail("box means and bonus");
  if (sum(data.groups.map((g) => g.games)) !== n || data.groups.some((g) => total(g.histogram) !== g.games))
    fail("bonus and Maxi Yatzy groups");
  if (sum(data.upper.bonusTurn) !== n || sum(data.upper.bonusTurn.slice(1)) !== data.final.bonus) fail("bonus turns");
  if (sum(data.maxiYatzy.scoredTurn) !== n || sum(data.maxiYatzy.scoredTurn.slice(1)) !== data.final.maxiYatzy)
    fail("Maxi Yatzy turns");
  const optimal = data.experiments.find((e) => e.id === "optimal");
  if (
    !optimal ||
    optimal.games !== n ||
    optimal.histogram.offset !== final.offset ||
    optimal.histogram.counts.some((c, i) => c !== final.counts[i])
  )
    fail("the optimal experiment");
  for (const e of data.experiments) if (total(e.histogram) !== e.games) fail(`experiment ${e.id}`);
  return data;
}
