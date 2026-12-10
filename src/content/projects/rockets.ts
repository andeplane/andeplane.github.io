import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'rockets',
  date: '2026-12-07',
  title: 'To Orbit',
  description:
    'How rockets work, from the first push to a stable orbit. Twelve chapters, each built around one question and an experiment you run yourself.',
  tags: ['Physics', 'Space', 'Simulation', 'TypeScript', 'Canvas'],
  liveUrl: '/demos/rockets/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/rockets',
  screenshot: '/projects/rockets/preview.png',
  screenshotAlt:
    'Twelve numbered chapters drawn along a rocket trajectory that rises from a launch pad and bends over into orbit',
  longDescription: `
I wanted to understand rocket engines properly, the way you understand something you could
explain to a friend at a whiteboard. To Orbit is how I am learning it: a series of twelve
chapters that starts with why a rocket moves at all and ends with a rocket in orbit, with
SpaceX's Merlin and Raptor as running examples.

## The path

**Why a rocket moves.** Thrust as thrown momentum, the rocket equation, where exhaust speed
comes from, and why a nozzle is shaped like a bell.

**Building an engine.** Pumps and the power they need, engine cycles as plumbing you can
watch run, why the chamber does not melt, and what makes Merlin and Raptor what they are.

**Other ways to push.** Solid boosters, whose thrust curve is cut into the propellant at
the factory, and engines that only ever run in vacuum, including ion engines.

**Getting to orbit.** Staging, what gravity and air take on the way up, and a launch you
fly yourself.

## How each chapter works

Every chapter is one question. Before each experiment you commit to a guess, then run it.
Every number on screen is computed by the model on the page, or is a published figure for
a real engine with its source: NASA reports, the builders' own documents, and the papers
of the people who did the work. The one equation of the chapter comes last, after you have
moved every symbol in it with a slider, and the full derivation is one tap away. Each
simulation says what it leaves out.

Real-engine figures are printed only where I could read them in a primary source. SpaceX
publishes less than you might expect, and the series says so where it matters.

## Under the hood

A small multi-page site with no framework: TypeScript, canvas and SVG. The page shell and
the maths are generated at build time, so each chapter ships as complete HTML. The physics
lives in pure functions with tests against published tables: NACA Report 1135 for nozzle
flow, the 1976 U.S. Standard Atmosphere, and the numeric cases from each chapter's research
notes, which are kept in the repository next to the code.
  `.trim(),
}

export default project
