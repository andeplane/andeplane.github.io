import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'why-ice-is-so-slippery',
  date: '2026-11-30',
  title: 'Why Ice Is So Slippery',
  description:
    'An animated slide deck on a 2026 Physical Review Letters paper: a liquid-like film is already there at rest, and frictional heating is what makes ice slipperier the faster you slide.',
  tags: ['Slides', 'Physics', 'Tribology', 'Molecular Dynamics'],
  liveUrl: '/slides/why-ice-is-so-slippery/',
  screenshot: '/projects/why-ice-is-so-slippery/preview.jpg',
  screenshotAlt: 'Title slide: a glass slider gliding over an ice lattice with a liquid-like film between them',
  paper: {
    title: 'Why Ice Is So Slippery',
    citation: 'S. L. Bore, B. N. J. Persson and H. A. Sveinsson, Phys. Rev. Lett. 137, 216201 (2026)',
    url: 'https://doi.org/10.1103/9wv5-ypdm',
  },
  longDescription: `
A 22-slide walkthrough of [Why Ice Is So Slippery](https://doi.org/10.1103/9wv5-ypdm)
(Bore, Persson and Sveinsson, *Phys. Rev. Lett.* **137**, 216201, 2026), written for readers with
school physics and no background in friction. Three explanations have competed since the 1800s:
premelting, pressure melting and frictional heating. The paper tests all three by simulating one
ice–glass contact atom by atom and then scaling it up with a model of frictional heating.

## What the deck covers

- What the friction coefficient μ measures, and why solids touch only at small bumps.
- What each old explanation predicts if it is true: a film at rest, a dependence on load,
  or a dependence on speed.
- What a molecular dynamics simulation is, and the liquid-like film it finds before anything moves.
- Why the simulated friction law alone gets the speed trend wrong.
- How rubbing heats each tiny contact toward 0 °C, with a live sweep computed from the
  paper's equations, and why a thicker, runnier film cuts friction.
- How well the model matches 88 measurements (with the R² score explained), the robustness
  checks, and what is still open.

## Try the model

The [Ice Friction Explorer](/slides/why-ice-is-so-slippery/explorer/) reimplements the
paper's friction law and heating model. Change the sliding speed, the ice temperature and
the contact size, or switch heating off to see the nanoscale law on its own.

Figures from the paper are reused under its CC BY 4.0 licence. The animations of the
interface are illustrations of the findings, not simulation output.
  `.trim(),
}

export default project
