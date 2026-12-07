import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'maxi-yatzy',
  title: 'Maxi Yatzy',
  description:
    'Play Maxi Yatzy with six dice, twenty boxes and saved rolls, and compare every choice with the best one in Learning mode.',
  tags: ['TypeScript', 'React', 'C++', 'Probability', 'Dynamic programming', 'Games'],
  liveUrl: '/demos/maxi-yatzy/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/maxi-yatzy',
  longDescription: `
Maxi Yatzy is Yatzy with six dice and twenty boxes, among them Three pairs,
Cabin (Hytte), House (Hus) and Tower (Tårn), and a +100 bonus when Ones to
Sixes reach 84. One rule changes the strategy: rerolls you do not use are saved
for later turns.

## Play and learn

The [game](/demos/maxi-yatzy/) shows the points every open box would give for
the dice on the table. **Best move** plays the recommended choice: which dice to
hold, or which box to fill and when stopping early to save rolls is worth it.
**Learning** shows the best expected final score for the current decision, the
value of your own choice and the points lost, added up over the game. Back,
History, share links and a downloadable log make every game reproducible from
its seed.

Each turn is solved exactly in the browser. The value of the turns after it
comes from a provisional estimate for now, so most hints are labelled
provisional; near the end of a game they are exact. An exact solver for the
whole game is in progress.

## Why it is hard

The [theory page](/demos/maxi-yatzy/?view=theory) explains the rules and why
saved rolls make Maxi Yatzy far larger to solve than five-dice Yatzy.
  `.trim(),
}

export default project
