# Yahtzee

A game for learning perfect play, with two games on one table:

- **Yahtzee** (the default): five dice, 13 boxes, official Hasbro rules (+35
  at 63, +100 for each further Yahtzee once the Yahtzee box holds 50, forced
  Joker rules). Solved exactly: `web/src/yahtzeeSolver.ts` computes the value
  of every position offline (`npx tsx web/tools/build-yahtzee-table.ts`,
  about 40 s) into `web/public/values/yahtzee.bin.gz` (1.2 MB), so every
  hint is exact. Perfect play averages 254.5877; with Tom Verhoeff's
  free-choice Joker the same code gives his published 254.5896. Tests:
  `web/tests/yahtzee.test.ts`. The Perfect streak counts decisions in a row
  that matched perfect play.
- **Maxi** (`?game=maxi`): Maxi Yatzy, described in the rest of this file.

The page was called Maxi Yatzy at `/demos/maxi-yatzy/` until 2026-12-09; that
address forwards here with `game=maxi`, and old links without `?game=` open
Maxi. Saved games, statistics and settings of Maxi keep their storage keys.

## Maxi

Maxi Yatzy (six dice, 20 boxes, saved rolls) with a rendering-independent
TypeScript rules engine, a React web game in `web/`, and an exact native solver
for the strategy that maximizes the expected final score. Native code is
C++20 without third-party dependencies. All code, identifiers and text are in
English; the Norwegian box names are kept in parentheses (Cabin (Hytte), House
(Hus), Tower (Tårn)).

- `RULES.md`: the confirmed rules, worked examples and edge-case decisions.
- `ALGORITHM.md`: the solver's state space, recursion, keep lattice and
  verification.

## Web game

```sh
npm --prefix web ci
npm run dev
npm --prefix web test
```

`web/src/engine.ts` is the pure, deterministic engine: scoring for every box,
game state (scores, upper total and bonus, saved rolls, dice, held dice,
rolls used, turn), legal actions (roll/reroll with a hold mask, score a box,
strike a box), a seeded generator so a game replays exactly from its seed and
action list, and the action log. `web/src/solverTypes.ts` is the
interface for hints: ranked options for the current decision, each with the
total expected final score. For GitHub Pages subpaths build with
`BASE_PATH=/demos/yahtzee/`.

### Play mode and mistake alerts

**Best move** shows the best decision and leaves it to the player: it marks
the dice to hold ("Hold") and to reroll ("Reroll") on the table, or lights the
box to fill ("Best · saves N rolls" when stopping early saves rerolls,
scrolled into view), or the Roll button before the first roll of a turn, with
one line such as "Best: hold 5 5 5, reroll 3 dice (expected 498.2)". It never
acts and never changes the holds. The marks stay while the player follows
them and clear on a different hold, a roll, a box, Back or a second press of
Best move. Using it is recorded in the game (`bestMoveShown`, kept in saves
and shares), so the game is not clean.

Play (the default mode) shows no hints, but the worker computes the hint of
every position before the player acts, and every decision (a reroll with a
hold, or a box) is valued against the best option of its position
(`web/src/mistakes.ts`, the same numbers as Learning). A decision that loses
at least the chosen threshold gets a compact, non-blocking alert: what it cost,
the best option in plain words and Undo, which takes the decision back to its
decision point (the hold of a reroll is restored) and marks it "undone after
alert" in the log. A tap elsewhere, Escape or the next roll dismisses it. The
threshold (Off, Big mistakes ≥ 5, Mistakes ≥ 1 (default), Everything ≥ 0.1
points) is remembered. Game over shows a summary (points lost to decisions,
mistakes, the biggest one) and "My stats" keeps the player's finished games on
the device (`web/src/personalStats.ts`): games played, average and best of the
clean games, points lost per game and the last ten games.

A game is **clean** only if it was played in Play mode without Best move,
without Learning and without going back at all: no Back, no History step to
an earlier position, no Undo. Every game state stores its dice generator, so
going back would let a player see the next dice and then choose again. The
session records it (`web/src/session.ts`): a node whose parent is not the node
before it is a decision taken again, and `rewound` marks any move of the
cursor back before the game was over, even when nothing new was played (it is
kept in saves, shares and the downloadable log). Looking back over a finished
game does not count. Records saved before this rule keep the `clean` flag they
were saved with (then only an undo after an alert excluded a game).

If the hint data cannot be loaded, hints come from the provisional fallback,
a rough estimate except with three or fewer boxes open. A decision valued by
it is not measured: its alert says "Rough estimate: maybe … points lost" with
"Hint data unavailable", and the summary and the statistics leave it out of
the points lost and the mistakes. The game's loss is then marked incomplete
(≥ in the summary, + in the last ten games) and kept out of points lost per
game.

Opening a link that would replace an unfinished game (a shared game, a replay
or "Play these dice" from the Statistics view, or another `?seed=`) asks
first: Keep my game (also Escape or a tap outside the dialog) or open the
link. `web/tests/play-review.mjs` is the browser review of all of it.

### iOS app

The same game ships as the iPhone app **Beat Yahtzee** (Capacitor 8, fully
offline, no tracking): see [IOS.md](IOS.md). In short, on a Mac:
`cd web && npm ci && npm run ios:open`, then pick your team and the phone in
Xcode and Run.

### Dice

Dice come from **xoshiro128\*\* 1.1** (Blackman and Vigna, "Scrambled Linear
Pseudorandom Number Generators", ACM TOMS 47(4), 2021,
doi:10.1145/3460772; reference code `xoshiro128starstar.c` at
<https://prng.di.unimi.it/>), with its 128-bit state seeded from the 32-bit
game seed by SplitMix64 (`splitmix64.c` on the same page, which recommends it
for seeding), and rejection sampling for exactly uniform faces. The web engine
and the native simulators (`src/dice.hpp`) are identical, checked on 1,000
draws of 29 seeds (`tests/fixtures/dice-streams.json`). It replaced Mulberry32,
whose single 32-bit state put every seed on one 2^32 cycle: games of different
experiments replayed stretches of each other's dice (40.9% of the optimal
games shared about 135 draws with a full-straight-30 game). Now no game's
first 1,000 draws reach the start of any seed (`build/dice-tests --full`, every
seed used); see "Dice" in `ALGORITHM.md`.

## Native solver

```sh
make            # build/maxi-yatzy
make test       # dice, reference comparison, properties, score fixture (about 2 min)
```

Requires a C++20 compiler and Make.

```sh
./build/maxi-yatzy bench --samples 40 --real double   # estimate the full solve
nohup ./build/maxi-yatzy solve --dir build/solve --threads 2 >> build/solve.log 2>&1 &
./build/maxi-yatzy check --dir build/solve            # monotonicity over the table
./build/maxi-yatzy value --dir build/solve 0 0 0      # expected score at the start
./build/maxi-yatzy simulate --dir build/solve --games 20000 --threads 2 \
  --output results/optimal-simulation.json
./build/maxi-yatzy scores > tests/fixtures/scores.json
```

`solve` computes the layers from 20 boxes filled down to 0 and writes each to
`build/solve/layer-TT.bin` (ignored by git) as soon as it is finished. It logs
progress to standard output, about once a minute inside a layer. If it is
interrupted, running the same command again resumes after the last finished
layer. Peak memory is two layers, about 2.2 GB in double precision; the
finished table takes 5.7 GB on disk (`--real float` halves both, at an error
of about 1e-3 points).

`value MASK UPPER SAVED` prints the expected points still to come before the
first roll of a turn: `MASK` has bit `i` set for each filled box in the order
of `CATEGORY_IDS`, `UPPER` is the upper total so far and `SAVED` the saved
rerolls. Add the points written so far, and 100 if the bonus is already
credited, to get the expected final score.

`simulate` plays games with the optimal policy from the table, rolling dice
with the same generator as the web engine and keeping score independently
(exact upper total, bonus at the end), and checks the mean against the table.

## Results

Optimal play scores **496.63** points on average (simulated: 496.89 ± 0.29
over 50,000 games). The full solve takes about 11 minutes on two cores. See
"Results" in `ALGORITHM.md` and `results/optimal-simulation-50k.json`.

## Hint quality

The browser cannot download the 5.7 GB table. It ships `web/public/values/`:
887 gzip shards, 47 MB in all (largest 206 kB), one per layer and set of
filled upper boxes, holding a compressed copy of the table for every position
with at least four open boxes (format: `web/public/values/FORMAT.md`). A hint
fetches only the shards of the positions one box later, at most seven. With
three or fewer boxes open after the move the browser solves the rest of the
game exactly, as before, so those hints are exact. Everything else in a turn
(which dice to keep, when to stop and save rolls) is the exact in-turn dynamic
program; only `V` of the next turn is approximate.

Following the shipped hints loses on average **0.0076 points per game** against
optimal play (95% CI 0.0073 to 0.0078; 20,000 games; no decision lost anything
in 75.1% of them). The provisional heuristic used before lost 68.3 points per
game. All options measured are in `results/hint-quality.json` and in "Hint
quality" in `ALGORITHM.md`.

```sh
make                                                # also builds build/hint-quality
./build/hint-quality layout --output build/layout.bin   # layout for the Python tools
python3 tools/hint_tables.py --out build/values-r0.05-q0.2 --rmse 0.05 --q 0.2   # 2 min
cp build/values-r0.05-q0.2/*.bin.gz web/public/values/
./build/hint-quality regret --source file:web/public/values --games 20000 --seed 1 \
  --threads 2 --output build/hq/web_public_values.json  # about 8 min
./build/hint-quality regret --source heuristic --games 20000 --seed 1
python3 tools/full_table_size.py --output build/hq/full-table.json
python3 tools/hint_quality_report.py                # results/hint-quality.json
# fixtures for web/tests/valueTable.test.ts, from the shipped shards
./build/hint-quality export-values --source file:web/public/values --samples 2000 \
  --seed 7 --output tests/fixtures/hint-values.json
./build/hint-quality regret --source file:web/public/values --games 300 --seed 5000 \
  --threads 1 --fixture tests/fixtures/hint-decisions.json --fixture-every 23
```

`regret` plays games with the hint policy (same dice stream for every source)
and charges each decision the exact value of the best option minus the exact
value of the chosen one, both from the solved table. The sum per game is an
unbiased estimate of the points the approximation costs, with far less
variance than comparing final scores. `--source exact` must give 0, and does.
The web tests check that the TypeScript decoder returns bit-identical values to
the native one and that the TypeScript hints choose what the native
measurement chose.


## Statistics

The Statistics view (`?view=stats`) shows one million games played with the
optimal strategy, and seven other experiments of one million games each:
four other strategies under the same rules and three rule variants, each
played optimally for its own exact table. Everything shown comes from
per-game records; conditional numbers are counted from the joint records of
the games in a cohort, with sample sizes and Wilson intervals.

- Final scores: distribution (by bonus and Maxi Yatzy group), percentiles,
  mean with its interval against the exact 496.633, P(final ≥ X).
- Every box: points, how often 0, mean turn filled, the box × turn heatmap.
- Bonus and Maxi Yatzy: when they come, the final upper total.
- Saved rolls: the bank before every turn (mean, quantiles, distribution),
  rerolls per turn, how often a turn stops with rolls left, rolls lost.
- After turn t: cohorts by score, upper total or saved rolls (exactly, at
  least, at most, between) with the final distribution, P(final ≥ X), P(bonus),
  P(Maxi Yatzy), and the table's exact expectation for the same games.
- Luck: the exact expected final score after every turn; its changes are the
  luck of each turn (their variances add up to the variance of the score).
- Strategies and rule variants, head to head (P(A beats B) for independent
  games), a streak calculator, and replay links to recorded games.

Results (one million games per row; seeds in `tools/run_statistics.sh`).
"Expected" is exact for optimal play (the table of those rules); for the
other strategies it is 496.633 minus the exact expected loss of their
decisions, valued with the table (95% intervals about ±0.05 points).

| experiment | expected | simulated mean (95% CI) | median | bonus | Maxi Yatzy |
| --- | --- | --- | --- | --- | --- |
| optimal | 496.633 | 496.67 (496.54 to 496.80) | 511 | 97.6% | 84.1% |
| never saves on purpose | 413.28 | 413.35 (413.20 to 413.51) | 415 | 79.3% | 28.8% |
| old provisional heuristic | 428.51 | 428.43 (428.26 to 428.61) | 423 | 64.8% | 49.9% |
| greedy (this turn only) | 336.19 | 336.16 (336.04 to 336.29) | 322 | 4.3% | 27.7% |
| random legal play | 34.65 | 34.60 (34.56 to 34.64) | 33 | 0.0% | 0.006% |
| optimal, no saved rolls | 394.558 | 394.56 (394.41 to 394.71) | 401 | 72.0% | 22.9% |
| optimal, 75/50 bonus variant (+50 at 75) | 462.458 | 462.42 (462.31 to 462.54) | 473 | 97.8% | 90.2% |
| optimal, full straight 30 | 500.238 | 500.13 (500.00 to 500.26) | 514 | 97.5% | 83.6% |

Saving rolls is worth 102.08 points per game (496.633 − 394.558, exact). Two
optimal players: the first wins 49.73% (ties 0.54%); optimal beats the old
heuristic 72.2%, the never-saving player 79.2% and greedy play 94.5% of
independent games. Run times on two cores: 1,000,000 optimal games in 8.1 min;
solves of the variants 1.2 min (no saved rolls), 15 min (75/50 bonus) and 7.8 min
(full straight 30); the other experiments 3 to 9 min each (longer after a
restart of the machine, with the table not yet in the page cache, which is
why the script reads it first). `build_statistics.py` takes 35 s; the
published bundle is 2.3 MB (`analysis.json` 1.1 MB, 0.47 MB gzipped).

```sh
make                                     # build/maxi-yatzy, build/maxi-stats, ...
./build/maxi-yatzy solve --dir build/solve --threads 2      # if not done (11 min)
nohup sh tools/run_statistics.sh >> build/statistics.log 2>&1 &
python3 tools/build_statistics.py        # web/public/stats/, tests/fixtures/stats-replays.json
```

`tools/run_statistics.sh` solves the three rule variants
(`maxi-yatzy solve --rules nosave|tactic|fs30`) and plays the eight
experiments with `maxi-stats play` (seeds, policies and rules are in the
script), one job at a time; run it again after an interruption and every step
resumes (solves by layer, games by chunk of 50,000). Raw records (276 bytes a
game, 2.2 GB in all) stay in ignored `build/stats/`. `build_statistics.py`
checks every game (boxes, totals, upper totals, bonus turn, saved rolls
carried between turns, expected score after the last turn equal to the final
score) and the records against the simulator's own chunk summaries, then
checks every published marginal against the cohort tables; the page checks
the bundle again when it loads. `web/tests/statsReplay.test.ts` replays
recorded games of every strategy with the web engine.
