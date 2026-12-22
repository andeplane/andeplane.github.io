import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'ergodicity',
  date: '2026-12-13',
  title: 'The Ergodic Hypothesis',
  description:
    'Can one trajectory tell us how a whole ensemble behaves? Reverse a gas, turn a collision into a mirror and watch a tiny change to a billiard table break a conserved angle.',
  tags: ['Slides', 'Physics', 'Statistical Mechanics', 'Mathematics'],
  liveUrl: '/slides/ergodicity/',
  screenshot: '/projects/ergodicity/preview.jpg',
  screenshotAlt: 'An amber particle traces a ring of turquoise chords inside a circular billiard.',
  longDescription: `
A detector lights up when a particle is on the left side of a box. What fraction of
the time does it shine? Would you get the same answer by checking many copies of
the box at once?

This [28-slide walkthrough](/slides/ergodicity/) starts with that experiment.
Each chapter works through a different proof. Open the notes on a slide for
the assumptions, the original paper and the corresponding page of the
[illustrated study guide (PDF)](/slides/ergodicity/guide.pdf).

## Three places to start

- [Hard balls](/slides/ergodicity/#4). See how two grazing rays eliminate a possible obstruction to ergodicity in [Simányi’s 2013 proof](https://arxiv.org/abs/1205.0061).
- [The kinetic limit](/slides/ergodicity/#11). Reverse every velocity to see why [Deng, Hani and Ma](https://arxiv.org/abs/2408.07818) need to remember how correlations arose. A [2026 preprint by Deng, Jiang and Wu](https://arxiv.org/abs/2611.20208) extends the approach to short-range repulsive forces.
- [Lemon billiards](/slides/ergodicity/#20). Compare a disk with a two-arc table, then see how [Fan and Hasselblatt](https://arxiv.org/abs/2610.28247) use forward and backward time to get around singularities in their 2026 preprint.

The gas reversal uses elastic hard-disk dynamics. The two-arc experiment exaggerates the
geometry so its effect is visible. The proof applies to a more restricted family of tables.

Use the arrow keys or swipe to advance. Press **F** for full screen, **P** to pause,
**R** to replay and **C** to choose a chapter.
  `.trim(),
}

export default project
