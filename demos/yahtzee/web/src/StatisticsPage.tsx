import { useEffect, useMemo, useState, type ReactNode } from "react";
import { IN_APP, SHARE_BASE } from "./app.ts";
import { CATEGORIES } from "./engine.ts";
import { GUIDE_URLS } from "./labels.ts";
import { replayHref } from "./replayLink.ts";
import { SiteCredit } from "./SiteCredit.tsx";
import { BarChart, Heatmap, LineChart, fixed, formatCount, formatPercent, signed, type Bar } from "./StatisticsCharts.tsx";
import {
  atLeast,
  cohortAtLeast,
  cohortCurve,
  describeCohort,
  expand,
  maxOf,
  quantileOf,
  rebin,
  selectCohort,
  streak,
  sum,
  total,
  validateStatistics,
  wilson,
  type Dense,
  type Example,
  type StatisticsData,
  type Variable,
} from "./statistics.ts";
import { track } from "./usage.ts";
import "./statistics.css";

const BASE = import.meta.env.BASE_URL;
const DATA_URL = `${BASE}stats/analysis.json`;
const boxName = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? id;
const interval = (value: [number, number] | null, digits = 2) =>
  value ? `${formatPercent(value[0], digits)} to ${formatPercent(value[1], digits)}` : "No observations";
/** A probability that may be far below 0.01% or within it of 100%: never rounded to 0% or 100%. */
const formatExtreme = (p: number) =>
  p <= 0 || p >= 1
    ? formatPercent(p, 2)
    : p < 1e-4
      ? `1 in ${formatCount(Number((1 / p).toPrecision(2)))}`
      : p > 0.9999
        ? `> 99.99%`
        : formatPercent(p, 2);
const oneIn = (p: number) => (p > 0 ? `about 1 in ${formatCount(Math.round(1 / p))}` : "never observed");
const clampInt = (value: string, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(Number(value) || 0)));

/** Bars for every integer of a dense histogram. */
const denseBars = (d: Dense, label = (v: number) => String(v), accent?: (v: number) => boolean): Bar[] =>
  d.counts.map((count, i) => ({ key: d.offset + i, label: label(d.offset + i), count, accent: accent?.(d.offset + i) }));

export default function StatisticsPage() {
  const [data, setData] = useState<StatisticsData | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    fetch(DATA_URL, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Could not load the simulation results.");
        return response.json();
      })
      .then((loaded: StatisticsData) => {
        const checked = validateStatistics(loaded);
        if (!controller.signal.aborted) setData(checked);
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Could not load the simulation results.");
      });
    return () => controller.abort();
  }, [attempt]);
  if (error)
    return (
      <main className="statistics">
        <h1>Maxi Yahtzee statistics</h1>
        <p role="alert">{error}</p>
        <button onClick={() => setAttempt(attempt + 1)}>Retry loading statistics</button>
        <SiteCredit />
      </main>
    );
  if (!data)
    return (
      <main className="statistics" aria-busy="true">
        <h1>Maxi Yahtzee statistics</h1>
        <p role="status">Loading and checking one million simulated games…</p>
        <div className="stats-loading" />
        <SiteCredit />
      </main>
    );
  return <StatisticsExplorer data={data} />;
}

function StatisticsExplorer({ data }: { data: StatisticsData }) {
  const n = data.experiment.games;
  const f = data.final;
  return (
    <main className="statistics" data-testid="statistics">
      <header className="stats-heading">
        <div>
          <h1>Maxi Yahtzee: one million optimal games</h1>
          <p>
            Every game played with the strategy that maximizes the expected final score, read from the exact solved
            table. Explore the scores, every box, the bonus, saved rolls, luck, and how other strategies and rules
            compare.
          </p>
        </div>
        {/* The app's web view has no downloads (as with Download log in the game); see MethodSection. */}
        {!IN_APP && (
          <a className="stats-download" href={DATA_URL} download>
            Download data
          </a>
        )}
      </header>
      <nav className="stats-jumps" aria-label="Statistics sections">
        <a href="#scores">Scores</a>
        <a href="#boxes">Boxes</a>
        <a href="#bonus">Bonus & Maxi Yahtzee</a>
        <a href="#rolls">Saved rolls</a>
        <a href="#conditional">After turn t</a>
        <a href="#luck">Luck</a>
        <a href="#strategies">Strategies & rules</a>
        <a href="#head-to-head">Head to head</a>
        <a href="#games">Replay games</a>
        <a href="#method">Method & data</a>
      </nav>
      <dl className="stats-summary" aria-label="Overview">
        <div>
          <dt>Mean final score</dt>
          <dd>
            {fixed(f.mean, 2)}
            <small>
              95% CI {fixed(f.ci95[0], 2)} to {fixed(f.ci95[1], 2)} · exact {fixed(data.experiment.expectedScore, 3)}
            </small>
          </dd>
        </div>
        <div>
          <dt>Median · middle 80%</dt>
          <dd>
            {f.percentiles["50"]}
            <small>
              {f.percentiles["10"]} to {f.percentiles["90"]} · sd {fixed(f.sd, 1)}
            </small>
          </dd>
        </div>
        <div>
          <dt>Upper bonus</dt>
          <dd>
            {formatPercent(f.bonus / n, 1)}
            <small>95% CI {interval(wilson(f.bonus, n))}</small>
          </dd>
        </div>
        <div>
          <dt>Maxi Yahtzee scored</dt>
          <dd>
            {formatPercent(f.maxiYatzy / n, 1)}
            <small>95% CI {interval(wilson(f.maxiYatzy, n))}</small>
          </dd>
        </div>
        <div>
          <dt>Games</dt>
          <dd>
            {formatCount(n)}
            <small>
              seeds {data.experiment.firstSeed} to {data.experiment.lastSeed}
            </small>
          </dd>
        </div>
      </dl>
      <ScoresSection data={data} />
      <BoxesSection data={data} />
      <BonusSection data={data} />
      <RollsSection data={data} />
      <ConditionalSection data={data} />
      <LuckSection data={data} />
      <StrategiesSection data={data} />
      <HeadToHeadSection data={data} />
      <GamesSection data={data} />
      <MethodSection data={data} />
      <SiteCredit />
    </main>
  );
}

// ------------------------------------------------------------------ scores

function ScoresSection({ data }: { data: StatisticsData }) {
  const n = data.experiment.games;
  const [width, setWidth] = useState(5);
  const [group, setGroup] = useState("all");
  const [target, setTarget] = useState(550);
  const groups = data.groups;
  const groupName = (g: (typeof groups)[number]) =>
    g.bonus && g.maxiYatzy ? "Bonus and Maxi Yahtzee" : g.bonus ? "Bonus, no Maxi Yahtzee" : g.maxiYatzy ? "Maxi Yahtzee, no bonus" : "Neither";
  const shown = group === "all" ? data.final.histogram : groups[Number(group)].histogram;
  const binned = rebin(shown, width);
  const bars = denseBars(binned, (k) => (width === 1 ? String(k) : String(k * width)));
  const percentiles = Object.entries(data.final.percentiles).sort((a, b) => Number(a[0]) - Number(b[0]));
  const reached = atLeast(data.final.histogram, target);
  const p = reached / n;
  return (
    <section className="stats-section" id="scores">
      <div className="stats-section-heading">
        <div>
          <h2>Final scores</h2>
          <p>
            The distribution has several humps: the +100 bonus and the 100 points of Maxi Yahtzee each come or not.
            Choose a group to see its own distribution.
          </p>
        </div>
        <div className="stats-controls-inline">
          <label>
            Games
            <select aria-label="Games shown in the score histogram" value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="all">All games</option>
              {groups.map((g, i) => (
                <option key={i} value={i}>
                  {groupName(g)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bar width
            <select aria-label="Bar width in points" value={width} onChange={(e) => setWidth(Number(e.target.value))}>
              <option value={1}>1 point</option>
              <option value={5}>5 points</option>
              <option value={10}>10 points</option>
            </select>
          </label>
        </div>
      </div>
      <BarChart
        title={`Final score · ${group === "all" ? "all games" : groupName(groups[Number(group)]).toLowerCase()}`}
        bars={bars}
        total={n}
        ticks={bars.filter((b) => (b.key * width) % 100 === 0).map((b) => b.key)}
        heading={(b) => (width === 1 ? `${b.key} points` : `${b.key * width} to ${b.key * width + width - 1} points`)}
        describe={(b) => (
          <>
            {formatCount(b.count)} games · {formatPercent(b.count / n, 3)} of all games
          </>
        )}
      />
      <p className="stats-note">Heights are shares of all {formatCount(n)} games, also for a group.</p>
      <div className="stats-table-scroll">
        <table>
          <caption>The four groups</caption>
          <thead>
            <tr>
              <th>Group</th>
              <th>Games</th>
              <th>Share</th>
              <th>Mean final</th>
              <th>Range</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g, i) => (
              <tr key={i}>
                <th scope="row">{groupName(g)}</th>
                <td>{formatCount(g.games)}</td>
                <td>{formatPercent(g.games / n, 2)}</td>
                <td>{fixed(g.mean, 1)}</td>
                <td>{g.games ? `${g.histogram.offset} to ${maxOf(g.histogram)}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="stats-table-scroll">
        <table>
          <caption>Percentiles of the final score</caption>
          <thead>
            <tr>
              {percentiles.map(([q]) => (
                <th key={q}>{q}%</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {percentiles.map(([q, v]) => (
                <td key={q}>{v}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="stats-note">
        Lowest {data.final.min}, highest {data.final.max}. A percentile is the smallest score with at least that share
        of the games at or below it.
      </p>
      <h3>How often do you reach a score?</h3>
      <div className="conditional-controls">
        <label>
          At least
          <input
            aria-label="Target final score"
            type="number"
            min={0}
            max={700}
            step={10}
            value={target}
            onChange={(e) => setTarget(clampInt(e.target.value, 0, 700))}
          />
        </label>
      </div>
      <div className="stats-presets" aria-label="Score presets">
        {[300, 400, 450, 500, 550, 600].map((x) => (
          <button key={x} aria-pressed={target === x} onClick={() => setTarget(x)}>
            {x}
          </button>
        ))}
      </div>
      <p className="stats-answer" aria-live="polite">
        <strong>{formatPercent(p, 3)}</strong> of the games ended with at least {target} points ({formatCount(reached)}{" "}
        games, {oneIn(p)}; 95% Wilson interval {interval(wilson(reached, n), 3)}).
      </p>
    </section>
  );
}

// ------------------------------------------------------------------- boxes

function BoxesSection({ data }: { data: StatisticsData }) {
  const n = data.experiment.games;
  const [selected, setSelected] = useState("sixes");
  const box = data.boxes.find((b) => b.id === selected)!;
  const meanTurn = (counts: number[]) => sum(counts.map((c, t) => c * (t + 1))) / sum(counts);
  const mostCommon = (values: [number, number][]) => values.reduce((a, b) => (b[1] > a[1] ? b : a));
  return (
    <section className="stats-section" id="boxes">
      <h2>Box by box</h2>
      <p>
        Mean points, how often the box ends with 0 (struck, or filled without the combination), and when optimal
        play fills it. The bonus adds {fixed((100 * data.final.bonus) / n, 2)} points per game on average.
      </p>
      <div className="stats-table-scroll">
        <table className="box-table">
          <caption>All twenty boxes · {formatCount(n)} games</caption>
          <thead>
            <tr>
              <th>Box</th>
              <th>Mean</th>
              <th>0 points</th>
              <th>Most common</th>
              <th>Mean turn filled</th>
            </tr>
          </thead>
          <tbody>
            {data.boxes.map((b) => {
              const [v, c] = mostCommon(b.values);
              return (
                <tr key={b.id} aria-selected={b.id === selected}>
                  <th scope="row">{boxName(b.id)}</th>
                  <td>{fixed(b.mean, 2)}</td>
                  <td>{formatPercent(b.struck / n, 1)}</td>
                  <td>
                    {v} <small>{formatPercent(c / n, 0)}</small>
                  </td>
                  <td>{fixed(meanTurn(b.turnCounts), 1)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="conditional-controls">
        <label>
          Box
          <select aria-label="Box to inspect" value={selected} onChange={(e) => setSelected(e.target.value)}>
            {data.boxes.map((b) => (
              <option key={b.id} value={b.id}>
                {boxName(b.id)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="two-charts">
        <BarChart
          title={`${boxName(box.id)}: points written`}
          bars={box.values.map(([v, c]) => ({ key: v, label: String(v), count: c, accent: v === 0 }))}
          total={n}
          unit="points"
          ticks={box.values.length <= 12 ? box.values.map(([v]) => v) : undefined}
          note={<p className="stats-note">Blue bar: 0 points (struck).</p>}
        />
        <BarChart
          title={`${boxName(box.id)}: turn in which it was filled`}
          bars={box.turnCounts.map((c, t) => ({ key: t + 1, label: String(t + 1), count: c }))}
          total={n}
          ticks={[1, 5, 10, 15, 20]}
          heading={(b) => `Turn ${b.key}`}
          describe={(b) => (
            <>
              {formatCount(b.count)} games ({formatPercent(b.count / n, 1)}), mean{" "}
              {fixed(b.count ? box.turnPointSums[b.key - 1] / b.count : null, 1)} points,{" "}
              {formatPercent(b.count ? box.turnStruck[b.key - 1] / b.count : null, 0)} with 0
            </>
          )}
        />
      </div>
      <div className="chart-scroll">
        <Heatmap
          title="Fill order: which box is filled in which turn"
          rows={data.boxes.map((b) => boxName(b.id))}
          columns={Array.from({ length: 20 }, (_, t) => String(t + 1))}
          cells={data.boxes.map((b) => b.turnCounts)}
          columnLabel="Turn (1 to 20). Each row is shaded by its own share; darker = more often."
          ariaLabel="Heatmap of boxes by the turn in which they were filled. Use the arrow keys or the readout below for the numbers."
          describe={(row, t) => {
            const b = data.boxes[row];
            const c = b.turnCounts[t];
            return (
              <>
                <strong>
                  {boxName(b.id)}, turn {t + 1}
                </strong>
                <span>
                  {formatCount(c)} games ({formatPercent(c / n, 2)}) · mean {fixed(c ? b.turnPointSums[t] / c : null, 1)} points
                </span>
              </>
            );
          }}
        />
      </div>
      <p className="stats-note">
        On a phone the heatmap scrolls sideways. Move the cursor with the pointer or the arrow keys to read a cell.
      </p>
    </section>
  );
}

// ------------------------------------------------------ bonus, Maxi Yahtzee

function BonusSection({ data }: { data: StatisticsData }) {
  const n = data.experiment.games;
  const threshold = data.experiment.rules.threshold;
  const bonusTurn = data.upper.bonusTurn;
  const scored = data.maxiYatzy.scoredTurn;
  const cumulative = (counts: number[], t: number) => sum(counts.slice(1, t + 1));
  const upperFinal = data.upper.after[19];
  const notScored = n - data.final.maxiYatzy;
  return (
    <section className="stats-section" id="bonus">
      <h2>The upper bonus and Maxi Yahtzee</h2>
      <p>
        The bonus (+{data.experiment.rules.bonus} at {threshold} in Ones to Sixes) came in{" "}
        <strong>{formatPercent(data.final.bonus / n, 2)}</strong> of the games (95% CI{" "}
        {interval(wilson(data.final.bonus, n))}). Maxi Yahtzee was scored in{" "}
        <strong>{formatPercent(data.final.maxiYatzy / n, 2)}</strong> (95% CI {interval(wilson(data.final.maxiYatzy, n))}).
      </p>
      <div className="two-charts">
        <BarChart
          title="Turn in which the bonus was secured"
          bars={bonusTurn.slice(1).map((c, t) => ({ key: t + 1, label: String(t + 1), count: c }))}
          total={n}
          ticks={[1, 5, 10, 15, 20]}
          heading={(b) => `Turn ${b.key}`}
          describe={(b) => (
            <>
              {formatCount(b.count)} games · by then {formatPercent(cumulative(bonusTurn, b.key) / n, 1)} had it
            </>
          )}
        />
        <BarChart
          title="Upper total (Ones to Sixes) at the end"
          bars={denseBars(upperFinal, String, (v) => v >= threshold)}
          total={n}
          ticks={[0, 20, 40, 60, 84, 100, 120].filter((v) => v >= upperFinal.offset && v <= maxOf(upperFinal))}
          unit="points"
          note={<p className="stats-note">Blue bars: {threshold} or more, the bonus.</p>}
        />
        <BarChart
          title="Turn in which Maxi Yahtzee was scored"
          bars={scored.slice(1).map((c, t) => ({ key: t + 1, label: String(t + 1), count: c }))}
          total={n}
          ticks={[1, 5, 10, 15, 20]}
          heading={(b) => `Turn ${b.key}`}
          describe={(b) => (
            <>
              {formatCount(b.count)} games · by then {formatPercent(cumulative(scored, b.key) / n, 1)} had it
            </>
          )}
        />
        <BarChart
          title={`Turn in which Maxi Yahtzee was struck (${formatCount(notScored)} games)`}
          bars={data.maxiYatzy.struckTurn.map((c, t) => ({ key: t + 1, label: String(t + 1), count: c }))}
          total={notScored}
          ticks={[1, 5, 10, 15, 20]}
          heading={(b) => `Turn ${b.key}`}
          describe={(b) => (
            <>
              {formatCount(b.count)} games · {formatPercent(notScored ? b.count / notScored : null, 1)} of the games
              without Maxi Yahtzee
            </>
          )}
        />
      </div>
      <p className="stats-note">
        Optimal play keeps Maxi Yahtzee open as long as it can: it is struck mostly in the last turn, when nothing else
        is left.
      </p>
    </section>
  );
}

// -------------------------------------------------------------- saved rolls

function RollsSection({ data }: { data: StatisticsData }) {
  const n = data.experiment.games;
  const [turn, setTurn] = useState(10);
  const saved = data.rolls.savedBefore;
  const rows = saved.map((d, t) => ({
    turn: t + 1,
    mean: (expand(d).reduce((a, c, v) => a + c * v, 0) / n) as number,
    p10: quantileOf(d, 0.1)!,
    p50: quantileOf(d, 0.5)!,
    p90: quantileOf(d, 0.9)!,
    max: maxOf(d),
    rerolls: expand(data.rolls.rerolls[t]).reduce((a, c, v) => a + c * v, 0) / n,
    early: data.rolls.stopsWithRollsLeft[t] / n,
    first: data.rolls.stopsAfterFirstRoll[t] / n,
  }));
  const maxMean = Math.max(...rows.map((r) => r.p90));
  const peak = rows.reduce((a, b) => (b.mean > a.mean ? b : a));
  const left = data.rolls.leftAtEnd;
  return (
    <section className="stats-section" id="rolls">
      <h2>Saved rolls</h2>
      <p>
        Rerolls not used in a turn are saved. Optimal play builds a bank early and spends it late: on average it holds{" "}
        {fixed(peak.mean, 1)} saved rolls at the start of turn {peak.turn}, its largest, and {fixed(rows[19].mean, 1)}{" "}
        before the last turn. On average a game uses{" "}
        {fixed(data.final.meanRerolls, 2)} of its 40 rerolls and loses {fixed(data.final.meanRollsLeftAtEnd, 3)} unused
        at the end.
      </p>
      <LineChart
        title="Saved rolls at the start of each turn"
        series={[
          {
            id: "mean",
            label: "Mean, with the 10th to 90th percentile",
            className: "curve-one",
            points: rows.map((r) => ({ x: r.turn, y: r.mean, lo: r.p10, hi: r.p90 })),
          },
          { id: "median", label: "Median", className: "curve-two", dashed: true, points: rows.map((r) => ({ x: r.turn, y: r.p50 })) },
        ]}
        xDomain={[1, 20]}
        yDomain={[0, Math.ceil(maxMean + 1)]}
        xTicks={[1, 5, 10, 15, 20]}
        yTicks={Array.from({ length: Math.ceil(maxMean + 1) / 2 + 1 }, (_, i) => i * 2).filter((v) => v <= maxMean + 1)}
        xLabel="Turn"
        selected={turn}
        onPick={setTurn}
        ariaLabel="Saved rolls at the start of each turn: mean, median and 10th to 90th percentile by turn."
        readout={(t) => {
          const r = rows[t - 1];
          return (
            <>
              <strong>Turn {t}</strong>
              <span>
                mean {fixed(r.mean, 2)} · median {r.p50} · 10th to 90th percentile {r.p10} to {r.p90} · most {r.max}
              </span>
            </>
          );
        }}
      />
      <label className="score-slider">
        Turn <strong>{turn}</strong>
        <input aria-label="Turn for the saved-roll distribution" type="range" min={1} max={20} value={turn} onChange={(e) => setTurn(Number(e.target.value))} />
      </label>
      <div className="two-charts">
        <BarChart title={`Saved rolls at the start of turn ${turn}`} bars={denseBars(saved[turn - 1])} total={n} unit="saved" />
        <BarChart
          title={`Rerolls made in turn ${turn}`}
          bars={denseBars(data.rolls.rerolls[turn - 1])}
          total={n}
          unit="rerolls"
        />
      </div>
      <div className="stats-table-scroll">
        <table>
          <caption>Turn by turn</caption>
          <thead>
            <tr>
              <th>Turn</th>
              <th>Saved before (mean)</th>
              <th>Median</th>
              <th>Rerolls made (mean)</th>
              <th>Stopped with rolls left</th>
              <th>Stopped after the first roll</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.turn} aria-selected={r.turn === turn}>
                <th scope="row">{r.turn}</th>
                <td>{fixed(r.mean, 2)}</td>
                <td>{r.p50}</td>
                <td>{fixed(r.rerolls, 2)}</td>
                <td>{formatPercent(r.early, 1)}</td>
                <td>{formatPercent(r.first, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="stats-note">
        “Stopped with rolls left” means the turn ended while rerolls were still available, so they were saved;
        “after the first roll” means no reroll at all (two or more saved).
      </p>
      <div className="two-charts">
        <BarChart title="Rolls left unused at the end of the game" bars={denseBars(left)} total={n} unit="lost" />
        <BarChart
          title="Rerolls made in the whole game"
          bars={denseBars(data.rolls.perGame)}
          total={n}
          unit="rerolls"
          ticks={[20, 25, 30, 35, 40].filter((v) => v >= data.rolls.perGame.offset)}
        />
      </div>
    </section>
  );
}

// ------------------------------------------------------- conditional curves

const VARIABLES: Record<Variable, { label: string; noun: string }> = {
  score: { label: "Score so far", noun: "score" },
  upper: { label: "Upper total (Ones to Sixes)", noun: "upper total" },
  saved: { label: "Saved rolls", noun: "saved rolls" },
};

function ConditionalSection({ data }: { data: StatisticsData }) {
  const n = data.experiment.games;
  const width = data.experiment.finalBinWidth;
  const [turn, setTurn] = useState(10);
  const [variable, setVariable] = useState<Variable>("score");
  const [condition, setCondition] = useState<"exact" | "atLeast" | "atMost" | "range">("range");
  const [value, setValue] = useState(200);
  const [upperValue, setUpperValue] = useState(220);
  const [outcome, setOutcome] = useState<"final" | "bonus" | "maxi">("final");
  const [target, setTarget] = useState(500);
  const rows = data.cohorts[variable][turn - 1];
  const lo = rows[0][0],
    hi = rows[rows.length - 1][0];
  const min = condition === "atMost" ? -Infinity : condition === "range" ? Math.min(value, upperValue) : value;
  const max = condition === "atLeast" ? Infinity : condition === "range" ? Math.max(value, upperValue) : value;
  const cohort = useMemo(() => selectCohort(rows, min, max), [rows, min, max]);
  const described = describeCohort(cohort);
  const all = useMemo(() => selectCohort(rows, -Infinity, Infinity), [rows]);
  const successes = (c: typeof cohort) =>
    outcome === "final" ? cohortAtLeast(c, target, width) : outcome === "bonus" ? c.bonus : c.maxiYatzy;
  const p = cohort.games ? successes(cohort) / cohort.games : null;
  const base = successes(all) / n;
  const minGames = 30;
  const curve = useMemo(() => cohortCurve(rows), [rows]);
  const shown = curve.filter((c) => c.games >= minGames);
  const xLo = shown.length ? shown[0].value : lo,
    xHi = shown.length ? shown[shown.length - 1].value : hi;
  const outcomeLabel =
    outcome === "final" ? `final ≥ ${target}` : outcome === "bonus" ? "bonus" : "Maxi Yahtzee scored";
  const conditionLabel =
    condition === "exact"
      ? `= ${value}`
      : condition === "atLeast"
        ? `≥ ${value}`
        : condition === "atMost"
          ? `≤ ${value}`
          : `∈ [${Math.min(value, upperValue)}, ${Math.max(value, upperValue)}]`;
  const choose = (v: number) => {
    setCondition("exact");
    setValue(v);
  };
  const changeVariable = (v: Variable) => {
    setVariable(v);
    const r = data.cohorts[v][turn - 1];
    const median = r.reduce((acc, row) => (acc.n < n / 2 ? { n: acc.n + row[1], v: row[0] } : acc), { n: 0, v: r[0][0] }).v;
    setValue(median);
    setUpperValue(median + (v === "score" ? 20 : v === "upper" ? 5 : 1));
  };
  const yMax = Math.max(...shown.map((c) => c.ci95[1]), data.final.mean) + 10;
  const yMin = Math.max(0, Math.min(...shown.map((c) => c.ci95[0])) - 10);
  const tickStep = (span: number) => (span > 200 ? 100 : span > 80 ? 50 : span > 30 ? 10 : span > 12 ? 5 : 1);
  const xs = tickStep(xHi - xLo);
  const ys = tickStep(yMax - yMin);
  const pCurve = curve.map((c) => {
    const row = rows.find((r) => r[0] === c.value)!;
    const s = successes(selectCohort([row], c.value, c.value));
    const w = wilson(s, c.games)!;
    return { x: c.value, y: c.games >= minGames ? s / c.games : null, lo: c.games >= minGames ? w[0] : null, hi: c.games >= minGames ? w[1] : null, games: c.games, s };
  });
  return (
    <section className="stats-section" id="conditional">
      <h2>What does the position after turn t tell you?</h2>
      <p>
        Pick a turn and a cohort of games by their score, upper total or saved rolls after that turn. The numbers
        are counted from the actual games in that cohort (not from separate histograms), with sample sizes and 95%
        intervals. The table's exact expectation for the same games is shown beside the observed mean.
      </p>
      <div className="conditional-controls">
        <label>
          After turn
          <select aria-label="After turn" value={turn} onChange={(e) => setTurn(Number(e.target.value))}>
            {Array.from({ length: 19 }, (_, t) => (
              <option key={t + 1} value={t + 1}>
                {t + 1}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cohort by
          <select aria-label="Cohort variable" value={variable} onChange={(e) => changeVariable(e.target.value as Variable)}>
            {(Object.keys(VARIABLES) as Variable[]).map((v) => (
              <option key={v} value={v}>
                {VARIABLES[v].label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Condition
          <select aria-label="Condition type" value={condition} onChange={(e) => setCondition(e.target.value as typeof condition)}>
            <option value="exact">Exactly</option>
            <option value="atLeast">At least</option>
            <option value="atMost">At most</option>
            <option value="range">Between</option>
          </select>
        </label>
        <label>
          {condition === "range" ? "From" : "Value"}
          <input aria-label="Condition value" type="number" value={value} onChange={(e) => setValue(clampInt(e.target.value, 0, 700))} />
        </label>
        {condition === "range" && (
          <label>
            To
            <input aria-label="Condition upper value" type="number" value={upperValue} onChange={(e) => setUpperValue(clampInt(e.target.value, 0, 700))} />
          </label>
        )}
        <label>
          Outcome
          <select aria-label="Outcome" value={outcome} onChange={(e) => setOutcome(e.target.value as typeof outcome)}>
            <option value="final">Final score at least…</option>
            <option value="bonus">Upper bonus</option>
            <option value="maxi">Maxi Yahtzee scored</option>
          </select>
        </label>
        {outcome === "final" && (
          <label>
            Target
            <input
              aria-label="Outcome target score"
              type="number"
              step={width}
              value={target}
              onChange={(e) => setTarget(Math.round(clampInt(e.target.value, 0, 700) / width) * width)}
            />
          </label>
        )}
      </div>
      <p className="stats-note">
        Observed after turn {turn}: {VARIABLES[variable].noun} from {lo} to {hi}. Final-score targets are multiples of{" "}
        {width}.
      </p>
      <div className="conditional-layout">
        <div className="conditional-result" aria-live="polite" data-testid="conditional-result" data-games={cohort.games}>
          <p className="probability-expression">
            P({outcomeLabel} | {VARIABLES[variable].noun} after turn {turn} {conditionLabel})
          </p>
          <strong className="conditional-probability">{formatPercent(p)}</strong>
          {cohort.games && described ? (
            <>
              <p>
                {formatCount(successes(cohort))} of {formatCount(cohort.games)} games ({formatPercent(cohort.games / n, 2)} of
                all). 95% Wilson interval: <strong>{interval(wilson(successes(cohort), cohort.games))}</strong>
              </p>
              <p>
                All games: {formatPercent(base)}
                {p !== null ? ` · ${signed(100 * (p - base), 2)} percentage points` : ""}
              </p>
              <dl className="conditional-details">
                <div>
                  <dt>Mean final score</dt>
                  <dd>
                    {fixed(described.mean, 1)} <small>± {fixed(described.ci95[1] - described.mean, 1)}</small>
                  </dd>
                </div>
                <div>
                  <dt>Table's expectation</dt>
                  <dd>{fixed(described.expected, 1)}</dd>
                </div>
                <div>
                  <dt>Spread (sd)</dt>
                  <dd>{fixed(described.sd, 1)}</dd>
                </div>
              </dl>
              {cohort.games < 200 && (
                <p className="stats-caution">Small cohort: the uncertainty is large. An observed 0% or 100% is not a certainty.</p>
              )}
            </>
          ) : (
            <p>No game matched this condition. That is missing evidence, not a 0% chance; try a range.</p>
          )}
        </div>
        <BarChart
          title="Final scores in this cohort"
          bars={denseBars(cohort.bins, (k) => String(k * width), (k) => outcome === "final" && k * width >= target)}
          total={cohort.games}
          ticks={cohort.bins.counts.map((_, i) => cohort.bins.offset + i).filter((k) => (k * width) % 100 === 0)}
          heading={(b) => `${b.key * width} to ${b.key * width + width - 1} points`}
          describe={(b) => (
            <>
              {formatCount(b.count)} games · {formatPercent(cohort.games ? b.count / cohort.games : null)} of the cohort
            </>
          )}
          note={outcome === "final" ? <p className="stats-note">Blue bars: at least {target}.</p> : undefined}
        />
      </div>
      <LineChart
        title={`Mean final score by ${VARIABLES[variable].noun} after turn ${turn}`}
        series={[
          {
            id: "observed",
            label: "Observed mean, with 95% interval",
            className: "curve-one",
            points: shown.map((c) => ({ x: c.value, y: c.mean, lo: c.ci95[0], hi: c.ci95[1] })),
          },
          { id: "table", label: "Table's exact expectation (mean over the same games)", className: "curve-two", dashed: true, points: shown.map((c) => ({ x: c.value, y: c.expected })) },
        ]}
        xDomain={[xLo, xHi]}
        yDomain={[yMin, yMax]}
        xTicks={Array.from({ length: Math.floor(xHi / xs) - Math.ceil(xLo / xs) + 1 }, (_, i) => (Math.ceil(xLo / xs) + i) * xs)}
        yTicks={Array.from({ length: Math.floor(yMax / ys) - Math.ceil(yMin / ys) + 1 }, (_, i) => (Math.ceil(yMin / ys) + i) * ys)}
        xLabel={`${VARIABLES[variable].label} after turn ${turn} (values with at least ${minGames} games)`}
        selected={Math.max(xLo, Math.min(xHi, value))}
        onPick={choose}
        ariaLabel={`Mean final score for each ${VARIABLES[variable].noun} after turn ${turn}, observed and expected by the table.`}
        readout={(x) => {
          const c = curve.find((k) => k.value === x);
          return c ? (
            <>
              <strong>
                {VARIABLES[variable].noun} {x}
              </strong>
              <span>
                {formatCount(c.games)} games · mean final {fixed(c.mean, 1)} (95% CI {fixed(c.ci95[0], 1)} to {fixed(c.ci95[1], 1)}) · table {fixed(c.expected, 1)}
              </span>
            </>
          ) : (
            <>
              <strong>
                {VARIABLES[variable].noun} {x}
              </strong>
              <span>No games with this value after turn {turn}.</span>
            </>
          );
        }}
      />
      <LineChart
        title={`P(${outcomeLabel}) by ${VARIABLES[variable].noun} after turn ${turn}`}
        series={[{ id: "p", label: "Observed share, with 95% Wilson interval", className: "curve-one", points: pCurve }]}
        xDomain={[xLo, xHi]}
        yDomain={[0, 1]}
        xTicks={Array.from({ length: Math.floor(xHi / xs) - Math.ceil(xLo / xs) + 1 }, (_, i) => (Math.ceil(xLo / xs) + i) * xs)}
        yTicks={[0, 0.25, 0.5, 0.75, 1]}
        yFormat={(y) => `${y * 100}%`}
        xLabel={`${VARIABLES[variable].label} after turn ${turn}`}
        selected={Math.max(xLo, Math.min(xHi, value))}
        onPick={choose}
        ariaLabel={`Probability of ${outcomeLabel} for each ${VARIABLES[variable].noun} after turn ${turn}, with 95% Wilson intervals.`}
        readout={(x) => {
          const c = pCurve.find((k) => k.x === x);
          return (
            <>
              <strong>
                {VARIABLES[variable].noun} {x}
              </strong>
              <span>
                {c
                  ? `${formatCount(c.s)} of ${formatCount(c.games)} games · ${formatPercent(c.s / c.games)} (95% CI ${interval(wilson(c.s, c.games))})`
                  : `No games with this value after turn ${turn}.`}
              </span>
            </>
          );
        }}
      />
      <p className="stats-note">
        Click a curve or use the arrow keys to pick a single value. These curves compare different games; they do not
        say what one more point would cause. Values with fewer than {minGames} games are left out of the curves but
        can still be selected above. Under optimal play the observed mean of a cohort should equal the table's
        expectation within its interval: that is a check of the simulation.
      </p>
    </section>
  );
}

// -------------------------------------------------------------------- luck

function LuckSection({ data }: { data: StatisticsData }) {
  const n = data.experiment.games;
  const luck = data.luck;
  const [turn, setTurn] = useState(1);
  const start = data.experiment.expectedScore;
  const sel = luck.turns[turn - 1];
  const totalVariance = luck.sumOfTurnVariances;
  // Final score minus the expectation, in bins of 10 points of that difference.
  const diff = (() => {
    const counts: number[] = [];
    const first = Math.floor((data.final.histogram.offset - start) / 10);
    data.final.histogram.counts.forEach((c, i) => {
      const k = Math.floor((data.final.histogram.offset + i - start) / 10) - first;
      counts[k] = (counts[k] ?? 0) + c;
    });
    return { offset: first, counts: Array.from(counts, (c) => c ?? 0) };
  })();
  return (
    <section className="stats-section" id="luck">
      <h2>Luck</h2>
      <p>
        Before the first roll the table expects {fixed(start, 2)} points. After every turn it gives the exact expected
        final score from the new position. With optimal play no decision changes that expectation on average, so every
        change from turn to turn is luck: the dice of that turn. The changes add up to the final score minus{" "}
        {fixed(start, 2)} (sd {fixed(luck.finalMinusStart.sd, 1)} points), and their variances add up to its variance
        ({fixed(totalVariance, 0)} against {fixed(luck.finalMinusStart.variance, 0)}).
      </p>
      <div className="two-charts">
        <BarChart
          title={`Luck over the whole game: final score − ${fixed(start, 2)}`}
          bars={denseBars(diff, (k) => signed(k * 10, 0))}
          total={n}
          ticks={diff.counts.map((_, i) => diff.offset + i).filter((k) => (k * 10) % 100 === 0)}
          heading={(b) => `${signed(b.key * 10, 0)} to ${signed(b.key * 10 + 10, 0)} points`}
          describe={(b) => (
            <>
              {formatCount(b.count)} games · {formatPercent(b.count / n)}
            </>
          )}
        />
        <BarChart
          title="Which turns decide the game: share of the variance"
          bars={luck.turns.map((t) => ({ key: t.turn, label: String(t.turn), count: t.variance }))}
          total={totalVariance}
          ticks={[1, 5, 10, 15, 20]}
          selected={turn}
          onPick={setTurn}
          heading={(b) => `Turn ${b.key}`}
          describe={(b) => {
            const t = luck.turns[b.key - 1];
            return (
              <>
                sd {fixed(t.sd, 1)} points · {formatPercent(t.variance / totalVariance, 1)} of the variance
              </>
            );
          }}
        />
      </div>
      <label className="score-slider">
        Turn <strong>{turn}</strong>
        <input aria-label="Turn for the luck distribution" type="range" min={1} max={20} value={turn} onChange={(e) => setTurn(Number(e.target.value))} />
      </label>
      <BarChart
        title={`Change of the expected final score in turn ${turn}`}
        bars={sel.histogram.counts.map((c, i) => {
          const k = sel.histogram.firstBin + i;
          return { key: k, label: signed(k * luck.binWidth, 0), count: c, accent: k < 0 };
        })}
        total={n}
        ticks={sel.histogram.counts
          .map((_, i) => sel.histogram.firstBin + i)
          .filter((k) => (k * luck.binWidth) % (sel.max - sel.min > 150 ? 50 : 20) === 0)}
        heading={(b) => `${signed(b.key * luck.binWidth, 0)} to ${signed(b.key * luck.binWidth + luck.binWidth, 0)} points`}
        describe={(b) => (
          <>
            {formatCount(b.count)} games · {formatPercent(b.count / n)}
          </>
        )}
        note={<p className="stats-note">Blue bars: the turn lowered the expectation.</p>}
      />
      <dl className="conditional-details luck-details">
        <div>
          <dt>Mean change</dt>
          <dd>{signed(sel.mean, 3)}</dd>
        </div>
        <div>
          <dt>Standard deviation</dt>
          <dd>{fixed(sel.sd, 2)}</dd>
        </div>
        <div>
          <dt>Middle 90%</dt>
          <dd>
            {signed(sel.p5, 1)} to {signed(sel.p95, 1)}
          </dd>
        </div>
        <div>
          <dt>Median</dt>
          <dd>{signed(sel.p50, 1)}</dd>
        </div>
        <div>
          <dt>Extremes</dt>
          <dd>
            {signed(sel.min, 0)} / {signed(sel.max, 0)}
          </dd>
        </div>
      </dl>
      <p className="stats-note">
        The spread grows from an sd of {fixed(luck.turns[0].sd, 1)} points in turn 1 to {fixed(luck.turns[19].sd, 1)}{" "}
        in turn 20: late turns decide more, because the bonus or Maxi Yahtzee can hang on the few chances left. The
        largest single change in a game averaged {fixed(luck.biggestSwing.mean, 1)} points; it came in turn{" "}
        {luck.biggestSwing.turnCounts.indexOf(Math.max(...luck.biggestSwing.turnCounts)) + 1} most often.
      </p>
    </section>
  );
}

// ---------------------------------------------------- strategies and rules

function StrategiesSection({ data }: { data: StatisticsData }) {
  const [compare, setCompare] = useState("myopic");
  const optimal = data.experiments.find((e) => e.id === "optimal")!;
  const nosave = data.experiments.find((e) => e.id === "nosave");
  const other = data.experiments.find((e) => e.id === compare) ?? optimal;
  const exact = (e: (typeof data.experiments)[number]) =>
    e.policy === "optimal" ? e.expectedScore : optimal.expectedScore - e.regret.mean;
  const strategies = data.experiments.filter((e) => e.kind === "strategy");
  const rules = data.experiments.filter((e) => e.kind === "rules");
  const maxMean = Math.max(...data.experiments.map(exact));
  const table = (rows: typeof data.experiments, caption: string) => (
    <div className="stats-table-scroll">
      <table className="strategy-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th>Experiment</th>
            <th>Expected score</th>
            <th>Simulated mean (95% CI)</th>
            <th>Median</th>
            <th>Bonus</th>
            <th>Maxi Yahtzee</th>
            <th>Rerolls per game</th>
            <th>Rolls lost at end</th>
            <th>Games</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id}>
              <th scope="row">
                <span>{e.label}</span>
                <div className="strategy-track" aria-hidden="true">
                  <span style={{ width: `${Math.max(0, (exact(e) / maxMean) * 100)}%` }} />
                </div>
                <small>{e.description}</small>
              </th>
              <td>
                {fixed(exact(e), 2)}
                <small>{e.policy === "optimal" ? "exact (table)" : `optimum − exact loss ${fixed(e.regret.mean, 2)}`}</small>
              </td>
              <td>
                {fixed(e.mean, 2)}
                <small>
                  {fixed(e.ci95[0], 2)} to {fixed(e.ci95[1], 2)}
                </small>
              </td>
              <td>{e.percentiles["50"]}</td>
              <td>{formatPercent(e.bonus / e.games, 1)}</td>
              <td>{formatPercent(e.maxiYatzy / e.games, 1)}</td>
              <td>{fixed(e.meanRerolls, 2)}</td>
              <td>{fixed(e.meanRollsLeftAtEnd, 2)}</td>
              <td>{formatCount(e.games)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <section className="stats-section" id="strategies">
      <h2>Other strategies and rules</h2>
      <p>
        Each row is a separate experiment of {formatCount(strategies[0]?.games ?? 0)} games with its own seeds.
        “Expected score” is exact for the optimal rows (the solved table of those rules). For the other strategies it
        is the optimum minus the exact expected loss of every decision they made, measured against the table: an
        unbiased estimate with a far smaller interval than the simulated mean.
      </p>
      {nosave && (
        <p className="stats-answer">
          <strong>Saving rolls is worth {fixed(optimal.expectedScore - nosave.expectedScore, 2)} points</strong> per game
          to an optimal player: {fixed(optimal.expectedScore, 2)} with saved rolls against{" "}
          {fixed(nosave.expectedScore, 2)} when unused rerolls are lost (both exact).
        </p>
      )}
      {table(strategies, "Strategies · Alga rules (+100 at 84, full straight 21, saved rolls)")}
      {table([optimal, ...rules], "Rule variants · each played optimally for its own rules")}
      <p className="stats-note">
        The 75/50 bonus variant gives +50 at 75 instead of +100 at 84, a common variant that Swedish rule guides (
        <a href={GUIDE_URLS.reglerIo} rel="noreferrer">
          regler.io
        </a>
        ,{" "}
        <a href={GUIDE_URLS.yatzyregler} rel="noreferrer">
          Yatzyregler.se
        </a>
        ) report for Tactic's editions; the full-straight variant only changes that box from 21 to 30 points.
        Each variant has its own exact solve. Scores under different rules are not comparable as play: they show what
        each rule is worth.
      </p>
      <div className="conditional-controls">
        <label>
          Compare with optimal
          <select aria-label="Experiment to compare" value={compare} onChange={(e) => setCompare(e.target.value)}>
            {data.experiments
              .filter((e) => e.id !== "optimal")
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.label}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="two-charts">
        {[optimal, other].map((e, i) => {
          const h = rebin(e.histogram, 10);
          return (
            <BarChart
              key={i}
              title={`${e.label}: final score`}
              bars={denseBars(h, (k) => String(k * 10))}
              total={e.games}
              ticks={h.counts.map((_, i) => h.offset + i).filter((k) => (k * 10) % 100 === 0)}
              heading={(b) => `${b.key * 10} to ${b.key * 10 + 9} points`}
              describe={(b) => (
                <>
                  {formatCount(b.count)} games · {formatPercent(b.count / e.games)}
                </>
              )}
            />
          );
        })}
      </div>
    </section>
  );
}

function HeadToHeadSection({ data }: { data: StatisticsData }) {
  const ids = [...new Set(data.headToHead.map((h) => h.a))];
  const label = (id: string) => data.experiments.find((e) => e.id === id)?.label ?? id;
  const cell = (a: string, b: string) => data.headToHead.find((h) => h.a === a && h.b === b)!;
  const strategies = data.experiments.filter((e) => e.kind === "strategy");
  const [who, setWho] = useState("optimal");
  const [event, setEvent] = useState<"score" | "beat">("score");
  const [target, setTarget] = useState(600);
  const [opponent, setOpponent] = useState("optimal");
  const [games, setGames] = useState(10);
  const player = data.experiments.find((e) => e.id === who)!;
  const p =
    event === "score"
      ? atLeast(player.histogram, target) / player.games
      : cell(who, opponent).win;
  const result = streak(p, games);
  return (
    <section className="stats-section" id="head-to-head">
      <h2>Head to head</h2>
      <p>
        Two players play independent games; what is the chance that the row player scores more than the column
        player? Computed from the two score distributions; a tie (equal scores) counts as neither. Intervals are 95%
        bootstrap intervals over the simulated games.
      </p>
      <div className="stats-table-scroll">
        <table className="h2h-table">
          <caption>P(row beats column) · ties in small print</caption>
          <thead>
            <tr>
              <th>Row beats column</th>
              {ids.map((b) => (
                <th key={b}>{label(b)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ids.map((a) => (
              <tr key={a}>
                <th scope="row">{label(a)}</th>
                {ids.map((b) => {
                  const h = cell(a, b);
                  return (
                    <td key={b}>
                      {formatPercent(h.win, h.win > 0.999 || h.win < 0.001 ? 4 : 1)}
                      <small>
                        tie {formatPercent(h.tie, 2)} · {formatPercent(h.winCi95[0], 1)} to {formatPercent(h.winCi95[1], 1)}
                      </small>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="stats-note">
        Two optimal players: the first wins {formatPercent(cell("optimal", "optimal").win, 2)}, ties{" "}
        {formatPercent(cell("optimal", "optimal").tie, 2)}. Shown as 100% or 0% only when no game in the samples
        went the other way.
      </p>
      <h3>Streaks over many games</h3>
      <p>Assuming independent games, how likely is a streak without success?</p>
      <div className="streak-controls">
        <label>
          Player
          <select aria-label="Streak player strategy" value={who} onChange={(e) => setWho(e.target.value)}>
            {strategies.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Success
          <select aria-label="Streak success" value={event} onChange={(e) => setEvent(e.target.value as typeof event)}>
            <option value="score">Scoring at least…</option>
            <option value="beat">Beating an opponent…</option>
          </select>
        </label>
        {event === "score" ? (
          <label>
            Points
            <input aria-label="Streak target score" type="number" min={0} max={700} value={target} onChange={(e) => setTarget(clampInt(e.target.value, 0, 700))} />
          </label>
        ) : (
          <label>
            Opponent
            <select aria-label="Streak opponent" value={opponent} onChange={(e) => setOpponent(e.target.value)}>
              {strategies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Games
          <input
            aria-label="Streak game count"
            type="number"
            min={1}
            max={10000}
            value={games}
            onChange={(e) => setGames(clampInt(e.target.value, 1, 10000))}
          />
        </label>
      </div>
      <div className="stats-presets">
        {[5, 10, 20, 50, 100].map((k) => (
          <button key={k} aria-pressed={games === k} onClick={() => setGames(k)}>
            {k} games
          </button>
        ))}
      </div>
      <dl className="streak-results" aria-live="polite">
        <div>
          <dt>Success in one game</dt>
          <dd>{formatExtreme(p)}</dd>
        </div>
        <div>
          <dt>No success in {games} games</dt>
          <dd>{formatExtreme(result.none)}</dd>
        </div>
        <div>
          <dt>At least one</dt>
          <dd>{formatExtreme(result.atLeastOne)}</dd>
        </div>
        <div>
          <dt>Mean wait</dt>
          <dd>{Number.isFinite(result.expectedWait) ? `${fixed(result.expectedWait, 1)} games` : "never observed"}</dd>
        </div>
      </dl>
      <p className="stats-note">
        The one-game probability is the share observed in the simulation, so a target never reached shows 0%, not a
        proven impossibility. The mean wait includes the successful game.
      </p>
    </section>
  );
}

// -------------------------------------------------------------- replays

function ReplayLink({ example }: { example: Example }) {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    let canceled = false;
    replayHref(BASE, example.seed, example.actions)
      .then((h) => !canceled && setHref(h))
      .catch(() => !canceled && setHref(null));
    return () => {
      canceled = true;
    };
  }, [example]);
  return href ? (
    <a href={href} target="_blank" rel="noopener" onClick={() => track("Stats Replay Opened", { example: example.id })}>
      Replay this game
      <span className="sr-only">: {example.title}, opens in a new tab</span>
    </a>
  ) : (
    <span className="replay-pending">Preparing replay…</span>
  );
}

function GamesSection({ data }: { data: StatisticsData }) {
  return (
    <section className="stats-section" id="games">
      <h2>Replay actual games</h2>
      <p>
        These games happened in the sample. <strong>Replay this game</strong> opens it in a new tab, finished, with
        every roll and box recorded: Back and History step through it. It replaces the game saved in that browser,
        after asking if that game is unfinished.{" "}
        <strong>Play these dice</strong> starts the same seed so you can try to do better; the dice follow your own
        choices.
      </p>
      <div className="example-list">
        {data.examples.map((example) => (
          <ExampleRow key={example.id} example={example} />
        ))}
      </div>
    </section>
  );
}

function ExampleRow({ example }: { example: Example }): ReactNode {
  return (
    <article>
      <div>
        <h3>{example.title}</h3>
        <p>
          {example.note ? `${example.note} · ` : ""}final {example.final} · bonus {example.bonusTurn ? `in turn ${example.bonusTurn}` : "missed"} ·
          Maxi Yahtzee {example.maxiTurn ? `in turn ${example.maxiTurn}` : "missed"} · game {formatCount(example.game + 1)},
          seed {example.seed}
        </p>
      </div>
      <div className="example-links">
        <ReplayLink example={example} />
        <a href={`${BASE}?seed=${example.seed}`} target="_blank" rel="noopener">
          Play these dice
          <span className="sr-only">: seed {example.seed}, opens in a new tab</span>
        </a>
      </div>
    </article>
  );
}

// ------------------------------------------------------------------ method

function MethodSection({ data }: { data: StatisticsData }) {
  const e = data.experiment;
  const files = [
    ["analysis.json", "Everything on this page (JSON)"],
    ["final-scores.csv", "Final score counts of every experiment"],
    ["experiments.csv", "Strategy and rule comparison"],
    ["boxes.csv", "Points per box"],
    ["fill-order.csv", "Box by turn filled"],
    ["turns.csv", "Saved rolls, rerolls and upper totals per turn"],
    ["cohorts.csv", "Joint cohorts after every turn"],
  ];
  return (
    <section className="stats-section" id="method">
      <h2>Method, definitions and data</h2>
      <div className="method-layout">
        <div>
          <h3>What is exact and what is simulated?</h3>
          <p>
            <strong>Exact:</strong> the expected score of optimal play ({fixed(e.expectedScore, 3)}), the expected
            scores of the rule variants, the expected final score after every turn of every game (read from the
            solved table, used for the luck section and the dashed curves), and the expected loss of every decision of
            the other strategies.
          </p>
          <p>
            <strong>Simulated:</strong> everything else: distributions, percentiles, probabilities and cohorts come
            from {formatCount(e.games)} games with the optimal strategy (seeds {e.firstSeed} to {e.lastSeed}) and{" "}
            {formatCount(data.experiments.find((x) => x.id !== "optimal")?.games ?? 0)} games for each other
            experiment, each with its own seeds. Intervals are 95%: Wilson for probabilities, the normal
            approximation for means, a bootstrap for head-to-head.
          </p>
          <h3>How were the games played?</h3>
          <p>
            A native C++ simulator plays each turn with the exact in-turn program and the solved table for the next
            turn, and checks at every turn that the program reproduces the table's value of the position (no
            inconsistency in any game). Dice come from the web game's own generator (xoshiro128**, with a 128-bit state
            seeded from each game's seed by SplitMix64), with the same positions and holds, so every recorded game
            replays exactly in this page's game; a test replays games of every strategy. No two games of any
            experiment share a stretch of dice: a test follows the first 1,000 draws of every game and finds none
            that reaches the start of another game.
          </p>
          <h3>How are cohorts counted?</h3>
          <p>
            Each game records its box, points, upper total, total, saved rolls and rerolls for every turn. A cohort
            “after turn t” is the set of games with that value after t turns; its numbers are counted from those
            games. Cohorts with no game have no probability. The bundle stores, for every turn and value, the count,
            the sum and sum of squares of the final scores, the table's expectation, bonus and Maxi Yahtzee counts, and
            the final scores in bins of {e.finalBinWidth}.
          </p>
          <h3>Checks</h3>
          <p>
            Before publishing, the exporter checks every game (each box filled once, totals, upper totals, the bonus
            turn, saved rolls carried between turns, and that the expected score after the last turn equals the final
            score) and checks the records against the simulator's own summaries. This page checks again on loading
            that every chart's numbers follow from the cohort tables.
          </p>
        </div>
        <div className="stats-provenance">
          <h3>Experiment record</h3>
          <dl>
            <dt>Rules</dt>
            <dd>
              {e.rules.label}: six dice, 20 boxes, 3 rolls per turn, unused rolls saved without limit, +{e.rules.bonus} at{" "}
              {e.rules.threshold}, full straight {e.rules.fullStraight}, Maxi Yahtzee 100
            </dd>
            <dt>Games / seeds</dt>
            <dd>
              {formatCount(e.games)} / {e.firstSeed} to {e.lastSeed}
            </dd>
            <dt>Simulation time</dt>
            <dd>{fixed(e.seconds / 60, 1)} minutes on two cores</dd>
            <dt>Source revision</dt>
            <dd>
              <code>{e.sourceRevision}</code>
            </dd>
            <dt>Raw records SHA-256</dt>
            <dd>
              <code>{e.recordsSha256}</code>
            </dd>
            <dt>Simulator SHA-256</dt>
            <dd>
              <code>{e.simulatorSha256}</code>
            </dd>
          </dl>
          {IN_APP ? (
            // A download link would open the raw file in the app's only window, with no way back.
            <ul className="stats-downloads">
              <li>
                <a href={`${SHARE_BASE}?view=stats`}>Data files: this page on the website (opens in Safari)</a>
              </li>
            </ul>
          ) : (
            <ul className="stats-downloads">
              {files.map(([file, label]) => (
                <li key={file}>
                  <a href={`${BASE}stats/${file}`} download>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <p>
            <a href={`${BASE}?view=theory`}>The rules and how the game is solved</a>
          </p>
        </div>
      </div>
    </section>
  );
}
