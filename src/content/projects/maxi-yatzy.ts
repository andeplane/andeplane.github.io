import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'maxi-yatzy',
  date: '2026-12-08',
  title: 'Maxi Yatzy',
  description:
    'Play Maxi Yatzy with six dice, twenty boxes and saved rolls, compare every choice with near-optimal hints from an exact solver, and explore one million optimally played games.',
  tags: ['TypeScript', 'React', 'C++', 'Probability', 'Dynamic programming', 'Monte Carlo', 'Games'],
  liveUrl: '/demos/maxi-yatzy/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/maxi-yatzy',
  longDescription: `
Maxi Yatzy is Yatzy with six dice and twenty boxes, among them Three pairs,
Cabin (Hytte), House (Hus) and Tower (Tårn), and a +100 bonus when Ones to
Sixes reach 84. One rule changes the strategy: rerolls you do not use are saved
for later turns.

## Play and learn

The [game](/demos/maxi-yatzy/) shows the points every open box would give for
the dice on the table. **Best move** shows the recommended choice and leaves
the move to you: which dice to hold, or which box to fill and when stopping
early to save rolls is worth it.
**Learning** shows the best expected final score for the current decision, the
value of your own choice and the points lost, added up over the game. Back,
History, share links and a downloadable log make every game reproducible from
its seed.

A native C++ solver computes the exact value of all 712 million positions;
optimal play scores 496.63 points on average. Each turn is solved exactly in
the browser, and the value of the turns after it comes from a 47 MB compressed
copy of that table, fetched a few shards at a time. With at most three boxes
left after the move the browser solves the rest of the game, so those hints are
exact; the others are near-optimal: over 20,000 games, following them loses on
average 0.008 points per game against the exact optimum.

## One million games

The [interactive statistics](/demos/maxi-yatzy/?view=stats) show one million
games played with the optimal strategy: the score distribution, every box and
the turn it is filled, the bonus and Maxi Yatzy, saved rolls turn by turn,
cohorts after any turn with Wilson intervals, the luck of every turn measured
with the exact table, head-to-head odds and recorded games that open in the
game for replay. Optimal play averaged **496.67** points (95% interval
496.54–496.80; exact 496.63), with a median of 511; the bonus came in
**97.6%** of the games and Maxi Yatzy in **84.1%**.

Seven more experiments of one million games each compare strategies and
rules. Saving rolls is worth **102.08 points** per game: the exact optimum
without saved rolls is 394.56. A player who plays each turn perfectly but
never stops early to save a roll scores 413.3, the old provisional heuristic
428.5, a greedy player 336.2 and random play 34.7. The 75/50 bonus variant
(+50 at 75, which Swedish rule guides report for Tactic's editions) gives
462.46, a full straight worth 30 gives 500.24.

## Why it is hard

The [theory page](/demos/maxi-yatzy/?view=theory) explains the rules and why
saved rolls make Maxi Yatzy far larger to solve than five-dice Yatzy.
  `.trim(),
}

export default project
