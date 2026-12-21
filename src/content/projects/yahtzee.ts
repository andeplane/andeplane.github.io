import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'yahtzee',
  date: '2026-12-08',
  title: 'Yahtzee',
  description:
    'Learn to play Yahtzee perfectly: every decision is compared with an exact solver, with a perfect-move streak, mistake alerts and Best move. Maxi mode adds six dice, twenty boxes and saved rolls, solved over 712 million positions.',
  tags: ['TypeScript', 'React', 'C++', 'Probability', 'Dynamic programming', 'Monte Carlo', 'Games'],
  liveUrl: '/demos/yahtzee/',
  screenshot: '/projects/yahtzee/preview.png',
  screenshotAlt: 'Five dice on the Yahtzee table with the solver showing which dice to hold and which to roll again.',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/yahtzee',
  longDescription: `
A Yahtzee game for learning perfect play. Two games share one table:
**Yahtzee** (five dice, thirteen boxes, the default) and **Maxi** (six dice,
twenty boxes, among them Three pairs, Cabin, House and Tower, a +100 bonus at
84, and rerolls you do not use saved for later turns).

## Play perfectly

The [game](/demos/yahtzee/) shows the points every open box would give for
the dice on the table. In Play mode every decision is checked against the best
one, a short alert says what a mistake cost and offers Undo, and the
**Perfect streak** counts decisions in a row that matched perfect play.
**Best move** marks the best choice and leaves the move to you.
**Learning** shows the best expected final score for the current decision, the
value of your own choice and the points lost, added up over the game. Back,
History, share links and a downloadable log make every game reproducible from
its seed.

In Yahtzee every hint is exact. The whole game (official rules: +35 at 63,
+100 for each further Yahtzee, forced Joker rules) is solved in advance: about
half a million positions, a 1.2 MB table, and perfect play averages
**254.59** points. The same solver with the free-choice Joker gives 254.5896,
exactly the optimum Tom Verhoeff published in 1999.

## Maxi: saved rolls

In [Maxi](/demos/yahtzee/?game=maxi) a native C++ solver computes the exact
value of all 712 million positions; optimal play scores 496.63 points on
average. Each turn is solved exactly in the browser, and the value of the turns
after it comes from a 47 MB compressed copy of that table, fetched a few shards
at a time. With at most three boxes left after the move the browser solves the
rest of the game, so those hints are exact; the others are near-optimal: over
20,000 games, following them loses on average 0.008 points per game against
the exact optimum.

The [interactive statistics](/demos/yahtzee/?game=maxi&view=stats) show one
million Maxi games played with the optimal strategy: the score distribution,
every box and the turn it is filled, the bonus and Maxi Yahtzee, saved rolls
turn by turn, cohorts after any turn with Wilson intervals, the luck of every
turn measured with the exact table, head-to-head odds and recorded games that
open in the game for replay. Optimal play averaged **496.67** points (95%
interval 496.54–496.80; exact 496.63), with a median of 511; the bonus came in
**97.6%** of the games and Maxi Yahtzee in **84.1%**.

Seven more experiments of one million games each compare strategies and
rules. Saving rolls is worth **102.08 points** per game: the exact optimum
without saved rolls is 394.56. A player who plays each turn perfectly but
never stops early to save a roll scores 413.3, the old provisional heuristic
428.5, a greedy player 336.2 and random play 34.7. The 75/50 bonus variant
(+50 at 75, which Swedish rule guides report for Tactic's editions) gives
462.46, a full straight worth 30 gives 500.24.

## Why it is hard

The [theory page](/demos/yahtzee/?game=maxi&view=theory) explains the Maxi
rules and why saved rolls make Maxi far larger to solve than five-dice Yahtzee.
  `.trim(),
}

export default project
