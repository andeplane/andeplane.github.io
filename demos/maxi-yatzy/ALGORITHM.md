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

## Hint quality

The web game plays every turn with the exact in-turn program above, but it
cannot download the 712 million values of `V` it needs for the next turn.
What it ships instead, and how much that costs, was measured as follows.

### Measuring a value source

`build/hint-quality regret` (`src/hint_quality.cpp`) plays games with a hint
policy: at each turn it runs `solveMaskRows` with the approximate `V` of the
next layer, ranks the options exactly as `web/src/hints.ts` does (ties: boxes
before rerolls, category order, fewer kept dice), and plays the best. At every
decision it also takes, from the exact table, the value of the best option
(`W_j(d)`) and of the chosen one (`score + bonus + V(next)` or `E_{j-1}(K)`).
Their difference is the expected loss of that decision, and the sum over a game
is the expected loss of the game (the differences telescope). This is far less
noisy than comparing final scores (sd 0.02 points per game for the shipped
hints, against 65 for the score). Game `g` rolls with seed `1 + g` for every
source. With `--source exact` every loss is 0.

### Compressing the table

For a layer `t` and a set `F` of filled upper boxes, every mask has a block
of the same shape: `2t + 1` saved-roll rows by the `n` upper classes of `F`.
Along saved rolls the values are smooth (about +6.5 points for the first
saved roll, slowly decreasing; cubic interpolation of odd rows from even ones
is off by 0.007 points RMS). Along the classes they are not: the bonus
probability jumps where a total crosses what the open upper boxes can add
(with only Sixes open, totals that differ by less than 6 often behave alike,
and then jump), so interpolating between classes is off by 2.7 points RMS.
But those jumps depend only on `F`, which all blocks of the group share. So
each group gets two orthonormal bases from the eigenvectors of the summed
row and column products (a higher-order SVD, Tucker-2),

```text
X_m ≈ Bs · C_m · Bcᵀ     Bs: rows × ks,  Bc: n × kc,  C_m: ks × kc
```

with the smallest `ks · kc` whose estimated truncation error is below a target
RMS error. `C_m` is rounded to multiples of `q` and stored as varints after the
float32 bases; files are gzip. Most masks get `ks` 4 to 6 and `kc` 6 to 17,
about 0.1 coefficients per value at a target of 0.05 points. The format is in
`web/public/values/FORMAT.md`; `src/compact.hpp` and `web/src/valueTable.ts`
decode it with the same double arithmetic in the same order, so the measured
policy and the browser's are the same (tested on 2,000 values and 766
decisions).

Positions with at most three open boxes are not stored: the browser solves
them exactly (the turn program recursively, memoized), so hints with at most
three boxes open after the move are exact.

### Results

20,000 games each (seeds 1 to 20,000), mean loss per game against optimal
play with its 95% confidence interval, and the share of games in which no
decision lost anything:

| option | size (gzip) | largest file | value RMS error | loss per game (95% CI) | games with no loss |
| --- | --- | --- | --- | --- | --- |
| Provisional heuristic (before) | – | – | – | 68.1 (67.8 to 68.5) | 0.0% |
| (a) Full table, uint16 at 0.01, delta + gzip | 765.5 MB | (one file per layer) | 0.0029 | 0.00007 (0.00006 to 0.00007) | 96.9% |
| Tucker shards, RMS 0.4 | 12.8 MB | 52 kB | 0.3391 | 0.1318 (0.1290 to 0.1346) | 32.1% |
| Tucker shards, RMS 0.2 | 19.9 MB | 80 kB | 0.1761 | 0.0500 (0.0487 to 0.0513) | 50.1% |
| Tucker shards, RMS 0.1 | 30.5 MB | 127 kB | 0.0951 | 0.0252 (0.0245 to 0.0259) | 60.2% |
| **Tucker shards, RMS 0.05 (shipped)** | 46.9 MB | 206 kB | 0.0494 | 0.0077 (0.0074 to 0.0080) | 75.1% |
| Tucker shards, RMS 0.03 | 66.7 MB | 302 kB | 0.0299 | 0.0026 (0.0025 to 0.0028) | 84.5% |

The heuristic row is the previous browser source (exact with at most three
open boxes, a rough price per open box before), measured with the same
games; it lost 68 points per game. The full-table row is the exact table
rounded to 0.01 points (simulated in place, not shipped): it shows that the
loss of the shards comes from their approximation, not from the measurement.

Other ideas were checked on the data before building them. A shared
saved-roll basis alone, or knots in saved rolls, leaves the 44 classes
uncompressed; interpolating classes fails (2.7 points RMS, above); the
quantized full table is lossless enough but 10 times over the budget. A
trained model (MLP or boosted trees) was not needed: the Tucker shards reach
0.05 points per game at 20 MB. Independent noise of standard deviation 0.05,
0.2 and 1 point on every value costs about 0.013, 0.20 and 4.3 points per game
(2,000 games), so the loss grows with the square of the value error, and the
structured error of the shards costs less than noise of the same size.

The shipped option is the RMS 0.05 shards: the best that fits the budget (60
MB in all, 5 MB per file). Hosted elsewhere, the full table as uint16 at 0.01
points would be 1.42 GB raw (a hint would range-request at most 20 blocks of
at most 3.6 kB each), or 766 MB delta-coded and gzipped.


## Simulation for the statistics

`build/maxi-stats` (`src/stats.cpp`) plays the games behind the Statistics
view. A game needs the turn program only for the position it is in: one upper
class, and only `W_0 .. W_{2+s}` for the `s` rolls actually saved, not every
`j` up to `2(t + 1)` for all classes of the mask as the full solve does. The
simulator therefore has its own scalar turn solver for a single class and
`j <= 2 + s` (the same recursion, the same keep lattice), which makes a game
about 20 times cheaper than recomputing the whole mask as `maxi-yatzy
simulate` does: one million optimal games take 7 minutes on two cores.

Checks inside the simulator, on every game:

- at the start of every turn, `Σ_d P(d) W_{2+s}(d)` must equal the stored
  `V(mask, class, s)` (within 1e-7);
- at every decision of the optimal policy, the best of the options it
  enumerates (every open box, every proper sub-multiset to keep) must equal
  `W_j(d)`, and the exact loss of the chosen option must be 0;
- the final score is recomputed from the boxes, with the bonus at the end
  (independent of the bonus credited during play).

No game of any experiment had an inconsistency.

Dice keep their positions as in the web game: the first roll draws six dice
left to right, a reroll redraws the dice that are not held left to right, and
a keep is held on the leftmost matching dice (`holdForKeep` in
`web/src/engine.ts`), all from the same generator stream as `newGame(seed)`
(see "Dice" below).
So a recorded game (seed and actions) replays in the browser exactly;
`web/tests/statsReplay.test.ts` replays games of every strategy.

Every policy plays each turn with the exact in-turn program, with its own
value of the position after the turn:

| policy | value of the next position |
| --- | --- |
| optimal | the exact table of the rules played |
| never saves on purpose (`myopic`) | the exact table of the game without saved rolls, whatever is saved |
| greedy | 0: the most expected points this turn |
| old heuristic | `web/src/provisionalValue.ts` (exact with at most three boxes open) |
| random | none: a uniformly random legal action of `legalActions()` |

For the policies other than optimal, every decision is also valued with the
exact table, as in `hint-quality regret`: the sum of the losses of a game is
an unbiased estimate of what the policy costs against optimal play, with far
less variance than the score. The rule variants (`--rules nosave`, `tactic`,
`fs30`; `Config::named` in `src/solver.hpp`) are separate exact solves; the
reference solver (`tests/reference.hpp`) has the same options and verifies
them on reduced games.

Each game is a 276-byte record (`struct Record` in `src/stats.cpp`): the box,
points, saved rolls before, rerolls, upper total, total and exact expected
final score after each of the 20 turns, the hold mask of every reroll, the
bonus turn, the rolls lost at the end and the exact loss. Records are written
in chunks of 50,000 games, fsynced and renamed, so a run resumes after a
restart of the machine.


## Dice

Every simulation and the web game roll with one generator, implemented
twice and identically: `src/dice.hpp` and `web/src/engine.ts`.

- **Generator: xoshiro128\*\* 1.1** (David Blackman and Sebastiano Vigna),
  128 bits of state in four 32-bit words, period 2^128 − 1, 32-bit outputs.
  The code follows the authors' reference implementation
  `xoshiro128starstar.c` at <https://prng.di.unimi.it/>. The generators and
  their analysis are in D. Blackman and S. Vigna, "Scrambled Linear
  Pseudorandom Number Generators", *ACM Transactions on Mathematical
  Software* 47(4), article 36 (2021), doi:10.1145/3460772 (preprint
  arXiv:1805.01407).
- **Seeding: SplitMix64**, as the same page recommends for initializing the
  state of the xoshiro generators from a 64-bit seed (reference code
  `splitmix64.c` there; the generator is from G. L. Steele, D. Lea and C. H.
  Flood, "Fast splittable pseudorandom number generators", OOPSLA 2014,
  doi:10.1145/2660193.2660195). Seeds stay 32-bit integers (URLs, share
  links, game ids): SplitMix64 starts from the seed, and its first two
  outputs `a`, `b` give the state `(low a, high a, low b, high b)`, the
  little-endian order of `seed_from_u64` in the `rand_xoshiro` crate.
- **Faces:** rejection sampling on the 32-bit output (outputs of at least
  4,294,967,292 = 6 × 715,827,882 are drawn again), then `x % 6 + 1`, so
  every face has probability exactly 1/6.

**Why.** The previous generator, Mulberry32, has one 32-bit state that
advances by a constant (`0x6D2B79F5`), so all seeds lie on one cycle of
2^32 states, and seed `a` after `k` draws is in the state that seed
`a + k·0x6D2B79F5 (mod 2^32)` starts in. Within one experiment's million
consecutive seeds that never happened in the first thousand draws, but the
experiments' seed ranges (`tools/run_statistics.sh`) lie at fixed distances,
and between them it did. Counted from the records of the earlier runs (the
draws each game actually used, 227 on average and at most 288): 40.9% of
the optimal games shared on average 135 consecutive draws with a game of
the full-straight-30 experiment, and 10.3% shared on average 55 draws with
a game of the old heuristic; a few hundred more pairs touched other
experiments. Such games are not independent, which the head-to-head
probabilities and the comparisons between experiments assume.

**Why it cannot happen now.** The first SplitMix64 output is a bijection of
the 64-bit seed, so distinct seeds give distinct start states (none of them
the forbidden all-zero state). Two games share dice only if, within the
draws they use, one game reaches the other's start state (the xoshiro
transition is invertible, so streams that meet later met there). The start
states of the 2^32 seeds are scattered over a cycle of length 2^128 − 1:
the expected number of pairs among all of them within 1,000 draws of each
other is about 2^64 · 2,000 / 2^128 ≈ 10^-16.

`build/dice-tests` (`tests/dice_tests.cpp`, part of `make test`) checks
this directly:

- the reference values of xoshiro128\*\* 1.1 and SplitMix64 (as quoted from
  the reference implementations in the tests of the `rand_xoshiro` crate),
  and uniform faces;
- distinct start states for all 8,020,000 seeds used (the eight ranges of
  `tools/run_statistics.sh` and the hint-quality games 1 to 20,000);
- the window check: for each game, each of its states after 1 to 1,000 draws
  (a game uses at most 6·20 + 6·40 = 360) is inverted through SplitMix64,
  and is a collision if it is the start state of *any* 32-bit seed. `make
  test` checks 2,000 seeds of each range; `build/dice-tests --full` checks all
  8,020,000 × 1,000 states (20 s on two cores): no collision. The same check
  of Mulberry32 flags 10% to 100% of the games of five of the experiments.

`tests/fixtures/dice-streams.json` (`build/dice-tests fixture`) holds the
start state, the first 1,000 dice and the state after them for 29 seeds (the
first and last of every range among them; the first 1,000 raw outputs for six
of them), and `web/tests/dice.test.ts` checks that the web engine draws
exactly the same.

