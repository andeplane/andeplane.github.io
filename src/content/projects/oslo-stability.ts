import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'oslo-stability',
  date: '2026-12-23',
  title: 'How stable is a street?',
  description:
    'A map of how often homes change hands in Oslo, by neighbourhood, street and block: the share whose latest registered transfer was within the last 1 to 20 years. Every figure says how many homes it rests on.',
  tags: ['TypeScript', 'Data Visualization', 'Maps', 'Statistics', 'Canvas', 'Leaflet'],
  liveUrl: '/demos/oslo-stability/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/oslo-stability',
  screenshot: '/projects/oslo-stability/preview.png',
  screenshotAlt:
    'Dark page titled “How stable is a street?” with a map of Oslo, every address a dot coloured by neighbourhood, from purple for few homes changing hands to pale yellow for many',
  longDescription: `
Some streets hardly ever have a home for sale. I wanted to see which ones, and whether it
is the street, the neighbourhood or just a few houses. This is a close-up next to
[World Statistics](/demos/world-statistics/): one city instead of the whole world.

## What it shows

Every address is a dot on the map, in the colour of its street. The measure is one
sentence: how many of the homes changed hands in the last N years, with N on a control
from 1 to 20. Drag it and the colours follow. The same figure can be shown by neighbourhood,
by street, or by block, a grid of hexagons 150 metres across. Tap any of them for the
count behind the percentage ("5 of 35 homes"), the median time since the latest transfer,
its place among those shown, a small chart of when its homes last changed hands and the
streets around it. A ranking lists the most stable and the ones with most turnover, and
every view has its own address to share.

## What the number is, and is not

The source gives one date per home: the latest registered transfer. So the page can say
how many homes changed hands within a number of years, but not how many times, and not
how a street was before. A transfer is any change of owner: a sale, but also inheritance,
a gift or a divorce settlement. It is not people moving: tenants do not show up.

A home is counted when it can change hands by itself: a house, an owner-occupied flat, a
home in a housing co-op. Co-op homes took some care. Their transfers have only been
registered since 2006, and a co-op home that has not changed hands since then is not in
the source at all. Counting only the ones that are would make every co-op look restless.
So the page works out how many such homes there are, from the dwellings each co-op has in
the address register, counts them as homes and never as changed hands, and shows them as
a bar of their own. Rented and municipal blocks have one owner on paper and are left out;
the page lists what is left out, with counts.

Flats change hands far more often than houses, so a ranking of all homes mostly sorts
streets by the kind of homes they have. The page says so next to the ranking, with the
figures, and a type filter compares like with like. No figure is shown for fewer than
five homes, the ranking starts at thirty unless you lower it, and each detail says what
one more transfer would do to its percentage. A new building is all first sales, so
places where most homes are new are marked, and left out of the ranking unless you ask.

## How much of Oslo

The whole city, by neighbourhood when it opens. The page reads its coverage from its data file
and says it in the open, with the date.

## Under the hood

Vanilla TypeScript and Vite, like World Statistics, with its typefaces and the magma
scale in light and dark. Leaflet handles panning, zooming and the OpenStreetMap background; one
canvas on top draws all the dots and hexagons, batched by colour and only for the streets
in view, which keeps a hundred thousand points quick on a phone. The data file holds
counts per year for groups of at least five homes and the public address points, nothing
about a single home and no names. A test suite checks the maths against figures worked
out separately. Like the rest of this site, the page records anonymous usage statistics
with Mixpanel. Its own events say which level, years and type are chosen and never
name a street; the page address, which Mixpanel also gets, does hold what is open.

## Data and credits

The latest registered transfer of each home is read from 1881 Eiendomspriser; addresses,
postcodes and the dwellings at each address come from Kartverket through Geonorge's
address API. Background
map: © OpenStreetMap contributors. The figures are worked out for this
page and are nobody's official statistics.
  `.trim(),
}

export default project
