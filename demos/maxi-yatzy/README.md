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
