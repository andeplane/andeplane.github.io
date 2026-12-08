# Maxi Yatzy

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
strike a box), a seeded Mulberry32 generator so a game replays exactly from
its seed and action list, and the action log. `web/src/solverTypes.ts` is the
interface for hints: ranked options for the current decision, each with the
total expected final score. For GitHub Pages subpaths build with
`BASE_PATH=/demos/maxi-yatzy/`.

## Native solver

```sh
make            # build/maxi-yatzy
make test       # reference comparison, properties, score fixture (about 2 min)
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

Optimal play scores **496.63** points on average (simulated: 496.33 ± 0.29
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

Following the shipped hints loses on average **0.0077 points per game** against
optimal play (95% CI 0.0074 to 0.0080; 20,000 games; no decision lost anything
in 75.1% of them). The provisional heuristic used before lost 68.1 points per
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

