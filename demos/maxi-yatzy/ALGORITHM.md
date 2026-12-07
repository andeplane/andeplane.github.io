# Algorithms and verification

The solver computes the strategy that maximizes the **expected final score**
of a single player of Maxi Yatzy with saved rolls (rules in `RULES.md`), and
the exact value of every position under that strategy. It is exact in the
sense of dynamic programming: no heuristics, no caps on saved rolls, no
sampling. The only approximation is floating-point arithmetic (double).

## State

Between turns the future depends only on

- the set of filled boxes, a 20-bit `mask` (`t` = number of filled boxes);
- the upper-section total, reduced to an *upper class* (below);
- `s`, the rerolls saved from earlier turns.

Scores already written and a bonus already credited are sunk; they add a
constant to the final score. `V(mask, class, s)` is the expected number of
points still to come (including a bonus not yet credited) under optimal play,
before the mandatory first roll. The expected final score is the points
written so far, plus the bonus if already credited, plus `V`.

**Saved rolls are bounded by `2t`.** Every turn adds two rerolls and the bank
can only grow by stopping right after the first roll, so after `t` turns at
most `2t` are saved. This is an exact bound, not a cap: no state outside it
is reachable. Layer `t` therefore stores `s = 0..2t`.

### Upper classes

For a set `F` of filled upper faces, the reachable upper totals are the sums
`Σ_{f∈F} f·k_f` with `k_f ∈ 0..6`. Two kinds of totals have the same future:

- totals `>= 84`: the bonus has been credited, and nothing more depends on
  the upper total;
- totals from which 84 can no longer be reached even if every open upper box
  gets six dice of its face (`total + Σ_{open f} 6f < 84`).

In both cases the bonus is no longer at stake, so they share **class 0**
(`V` excludes a bonus already credited, so the two really are equal). Every
other reachable total is its own class. When no upper box is open, every
total is in class 0. The bonus (100) is added in the transition that first
reaches 84. The largest `F` has 44 classes (43 live totals plus class 0).

State space for the full game:

| | count |
| --- | --- |
| masks | 1,048,576 |
| (mask, class) pairs | 33,177,600 (+ padding of the unused class 0 at the start) |
| (mask, class, s) values | 711,999,447 |
| (mask, class, j) within-turn levels | about 773 million |
| largest layer (t = 11) | 133.8 million values |

## Recursion

Inside a turn, let `j` be the rerolls still available and `d` the current
roll (one of 462 multisets of six dice). Stopping now fills a box and saves
exactly `j` rerolls; rerolling keeps a proper sub-multiset `K` of `d` and
uses one. So the value of the position inside a turn,

```text
W_0(d) = max_c [ score(c, d) + bonus + V(mask | c, class', 0) ]
W_j(d) = max( max_c [ score(c, d) + bonus + V(mask | c, class', j) ],
              max_{K ⊊ d} E_{j-1}(K) )
E_j(K) = expected W_j(K + the reroll of 6 - |K| dice)
V(mask, class, s) = Σ_d P(d) · W_{2+s}(d)
```

**Key insight: `W_j` does not depend on `s`.** Once the turn has started, the
only thing that matters about the bank is how many rerolls are left now, and
stopping with `j` left hands exactly `j` to the next turn, whatever mixture
of this turn's rolls and saved rolls they were. So for each `(mask, class)`
the solver computes `W_0, W_1, ..., W_{2+2t}` once and reads off every
`V(mask, class, s)` for `s = 0..2t` as the first-roll expectation of
`W_{2+s}`. This is what makes the bank cost a factor of about `2t`, not
`(2t)^2`.

Layers are solved from `t = 19` down to `t = 0`; layer 20 is all zeros. Layer
`t` only reads layer `t + 1`, so only two layers are ever in memory.

## The keep lattice

All 924 multisets of 0..6 dice form a lattice under "add one die". For each
`j`:

1. **Expectations, top down.** With `E(d) = W_{j-1}(d)` for the 462 rolls,
   `E(K) = (1/6) Σ_f E(K + f)` for every `K` of size 5, 4, ..., 0. This is the
   exact expectation over the rerolled dice (rolling them one at a time).
   2,772 additions.
2. **Best sub-keep, bottom up.** `M(K) = max(E(K), max_{f ∈ K} M(K - f))` is
   the best expectation of any sub-multiset of `K` (including `K`).
3. **Best reroll.** The proper sub-multisets of a roll `d` are exactly the
   sub-multisets of `d - f` for the faces `f` in `d`, so the best reroll is
   `max_{f ∈ d} M(d - f)`. Keeping all six is excluded (it would waste a roll).

Each of the three steps costs a few thousand operations per `(class, j)`,
compared to the tens of thousands that enumerating keeps explicitly would.

### Stop values

For each `j` the best strike over the open boxes is a baseline for all rolls;
then each open box is applied only to the rolls where it scores. Lower boxes
keep the class and read a contiguous row of `V(mask | c, ·, j)`. For an upper
box with face `f`, the next class and the bonus depend only on the class and
the number `k` of dice showing `f`; a precomputed table gives both, so the
seven possible rows (`k = 0..6`) are formed once and applied to every roll.

### Vectorization and parallelism

All classes of one mask share the same lattice and stop structure, differing
only in their values. Each lattice row therefore holds the values of all
classes of the mask (padded to 16), and every step is a straight vector
operation over that row. Masks within a layer are independent and are
handed out to worker threads in batches of 16.

## Storage

`build/solve/layer-TT.bin`: a 64-byte header (magic `MAXIYTZ1`, version, layer,
number of boxes, bytes per value, value count, configuration hash) followed by
the doubles of layer `TT`, masks in increasing numeric order, each a block of
`(2t + 1) × classes` values in `[s][class]` order. A layer is written to a
temporary file and renamed when complete, so an interrupted run resumes from
the finished layers. Doubles take 5.7 GB in total (float would take 2.85 GB).

## Verification

1. **Scoring.** The C++ scores equal an independent subset-enumeration
   implementation on all 462 rolls × 20 boxes (`tests/solver_tests.cpp`);
   the native table is exported to `tests/fixtures/scores.json`, and the
   TypeScript engine must equal it exactly (`web/tests/native-scores.test.ts`).
   The TypeScript engine is also compared with its own subset-enumeration
   reference.
2. **Reference solver.** `tests/reference.hpp` solves reduced games directly:
   ordered dice, holds as subsets of positions, every ordered outcome of the
   rerolled dice, an explicit bank of saved rolls in the state, the exact
   uncapped upper total, and the bonus only at the end of the game. It shares
   no code with the solver. On seven reduced games of 3 to 5 boxes (with and
   without upper boxes and bonus, and with 1, 2 and 3 rerolls per turn), every
   one of the 4,297 states it visits matches the production solver within
   1.1e-10 in double precision (and 4.3e-4 in float).
3. **Closed forms.** Chance alone with no rerolls is 21; Sixes alone with a
   bonus for any six is `6 + bonus·(1 - (5/6)^6)`; Maxi Yatzy alone in one roll
   is `100·6/6^6`.
4. **Properties.** `V` is nondecreasing in the saved rolls for every state
   (a saved reroll can always be left unused), and the final layer is zero.
   `maxi-yatzy check` verifies this over the whole full-game table.
5. **End-to-end simulation.** `maxi-yatzy simulate` plays games with the
   policy read from the table, rolling with the web engine's generator and
   keeping score independently (exact upper total, bonus only at the end). At
   every decision it also checks that the recomputed turn values equal the
   stored table and that the upper-class transitions agree with the exact
   total. See the results below.

## Results

| | value |
| --- | --- |
| Expected final score of optimal play | **496.633** points |
| Same, if the upper bonus were impossible (class 0 at the start) | 425.282 points |
| Simulated mean, 50,000 games (seed 20261207) | 496.33 ± 0.29 (sd 64.5; z = −1.05) |
| Upper bonus reached | 97.6% of games |
| Maxi Yatzy (100) scored | 84.0% of games |
| Internal inconsistencies in the simulation | 0 |
| Monotonicity in saved rolls (`check`) | 678,526,976 pairs, 0 violations |

Per-box means and the score histogram are in
`results/optimal-simulation-50k.json`.

### Run time (2-core Xeon at 2.3 GHz with AVX-512, 7 GB RAM)

| | time |
| --- | --- |
| `bench`, float, single thread (extrapolated from 40 masks per layer) | 8.7 min |
| `bench`, double, single thread (extrapolated) | 17.0 min |
| Full solve, double, 2 threads (actual) | 11.3 min |
| `check` over the whole table | 5 s |
| `simulate`, 50,000 games, 2 threads | 9.2 min |

The table holds 711,999,447 doubles: 5.70 GB (5.3 GiB) on disk, the largest
layer (t = 11) 1.07 GB.
