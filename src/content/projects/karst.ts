import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'karst',
  date: '2026-12-09',
  title: 'Karst',
  description:
    'Water carving a river network through a crystal that dissolves and regrows, one atom at a time. Real lattice Boltzmann flow, seepage through rock, percolation and crystal growth by neighbour counting, live in your browser.',
  tags: ['TypeScript', 'WebGL', 'Physics', 'Simulation', 'Fluid Dynamics', 'Porous Media'],
  liveUrl: '/demos/karst/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/karst',
  screenshot: '/projects/karst/preview.png',
  longDescription: `
Caves, sinkholes and underground rivers form when water slowly dissolves limestone.
Karst is that process in a browser tab: water pumped through a random crystal finds the
few connected paths, erodes the thin walls it is forced against, and carves a river
network that keeps rearranging as the rock dissolves in one place and grows back in another.

## What you can do

Press *Start the water* and watch the channels form. Drag on the rock to dissolve it, or
switch to *Build rock* and dam a river to see the water find a way around, or through.
Change the flow rate, the solubility and the crystal growth rate, fix or free the flow
direction, and start again from a new rock with a different porosity.

The panel measures the rock as it changes: its permeability from Darcy's law (the push
needed for the flow you set), its porosity, and how much of the flow the fastest 10% of the
pores carry, which shows how strongly the flow has collected into a few rivers.

## What is simulated

- **Water:** a D2Q9 lattice Boltzmann fluid in the creeping-flow regime, driven by a body
  force that a controller adjusts to hold the total flow rate.
- **Seepage:** crystal cells are "grey" lattice Boltzmann cells that reflect 99.6% of the
  fluid, so a thin wall under a large pressure difference leaks and is washed out.
- **Crystal growth:** a kinetic Monte Carlo crystal. An atom breaks loose at a rate set by
  how many of its eight neighbours are crystal and how fast the water next to it moves; a
  loose atom sticks at a rate that rises with its crystal neighbours and falls in fast water.
  Like the Game of Life, the rules only count neighbours, but each count gives a probability.
- **Loose atoms:** conserved particles carried by the local flow with Brownian motion.

There is no real chemistry (no acidity or concentration field), loose atoms do not
interact, the model is two-dimensional, and time is sped up enormously.
  `.trim(),
}

export default project
