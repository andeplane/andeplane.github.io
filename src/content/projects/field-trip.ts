import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'field-trip',
  date: '2026-12-09',
  title: 'Field Trip',
  description:
    'An open world drawn without a single triangle: a generated city with traffic and people, farmland, forest and snowy mountains, all one distance function you can walk and fly through.',
  tags: ['WebGL', 'Raymarching', 'Signed Distance Functions', 'Procedural', 'Shaders', 'Game'],
  liveUrl: '/demos/field-trip/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/field-trip',
  screenshot: '/projects/field-trip/preview.png',
  screenshotAlt:
    'A city of towers on a green coast at golden hour, seen from over the sea, with a snowy mountain range behind it.',
  screenshots: [
    {
      src: '/projects/field-trip/night.jpg',
      alt: 'The same city at night under a cloudy moonlit sky, with lit windows and street lamps reflected in the sea.',
      caption: 'Night. The windows, the street lamps and the moonlight are all part of the same function.',
      width: 1280, height: 720,
    },
    {
      src: '/projects/field-trip/street.jpg',
      alt: 'A street junction between tall sandstone and glass buildings with zebra crossings, street lamps, cars and people on the pavements.',
      caption: 'Down in the streets: cars, people on the pavements, and you can stand on anything you see.',
      width: 1280, height: 720,
    },
    {
      src: '/projects/field-trip/ray-steps.jpg',
      alt: 'The street junction drawn in blue and yellow, brighter where a ray needed more steps.',
      caption: 'The "Ray steps" view of the same street: how often each pixel asked "how far is the nearest surface?"',
      width: 1280, height: 720,
    },
    {
      src: '/projects/field-trip/mountains.jpg',
      alt: 'Green foothills with scattered trees and fields below steep rock faces and snowy peaks in low sunlight.',
      caption: 'Out of town: fields, trees and a mountain range with snow on the gentler slopes.',
      width: 1280, height: 720,
    },
    {
      src: '/projects/field-trip/rooms.jpg',
      alt: 'A glass office building at night beside a lit street, with furnished rooms visible through its windows.',
      caption: 'Every window shows a room behind it, traced as a box behind the glass. No extra geometry.',
      width: 1280, height: 720,
    },
  ],
  longDescription: `
Walk through a city, take off, and fly over farmland and forest to a snowy mountain range.
The sun sets, the street lamps and windows come on, the moon rises. There is nothing to win;
the point is to look around.

## No triangles, no textures, no map

Nothing in this world is stored. There are no meshes, no image textures and no height map.
The whole world is one function, \`map(p)\`, that answers a single question for any point in
space: *how far is the nearest surface?* The ground, every building, every car, tree and
lamp post is part of that one answer.

To draw a pixel, the graphics card sends a ray out from the eye. It asks the function for
the distance, and because nothing can be closer than that, it can safely step that far. Then
it asks again. After some tens of steps the ray has crept up to a surface (or left for the
sky). This is called sphere tracing. Switch the view to **Ray steps** to see how many
questions each pixel needed.

Shadows are the same question asked on the way to the sun. Reflections in the sea are a
second ray. Even walking uses it: two extra pixels evaluate the same function at your body
and under your feet, so you can stand on a roof, a car or a treetop, and the collision can
never disagree with the picture.

## What the world is made of

- **Terrain**: layers of noise, each one damped where the layers before it are already
  steep. That gives ridges, gullies and flat valley floors without simulating erosion. It is
  the recipe from the demoscene production *Elevated*.
- **City**: the streets are grown when the page loads, by following a *tensor field*
  (Chen and others, SIGGRAPH 2008): ring roads and spokes around an old centre, grid
  districts meeting at different angles, and streets that bend along the shore. Buildings
  line each street; houses with gardens take over further out. The plan goes to the
  graphics card as a few small tables, and a precomputed "what is near" map lets each ray
  step ask about the whole city with one lookup.
- **Traffic and people**: a car's or a walker's position is a pure function of the clock and
  its distance along the road. Nothing is simulated. Cars do not yet wait for each other at
  junctions.
- **Rooms**: each window shows a furnished room, found by following the ray into a box
  behind the glass (*interior mapping*).
- **Sky**: sunlight and moonlight scattered by air, haze and ozone on a round planet,
  integrated again every frame. The same result colours the fog, the ambient light and the
  reflections, which is why they agree at sunset.

## What it is not

It is a picture of a world, not a simulation of one. The erosion, the weather and the
traffic are formulas chosen to look right; the atmosphere is the only part that follows
real physics, and only single scattering. A day lasts ten minutes.

Inspired by *Elevated* (Rgba & TBC, 2009) and by Inigo Quilez's articles on distance
functions. The world itself, and all of its code, is original. WebGL2, no dependencies.
`,
}

export default project
