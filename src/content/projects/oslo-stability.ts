import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'oslo-stability',
  date: '2026-12-23',
  title: 'How stable is a street?',
  description:
    'A map of how often homes change hands in Oslo, by postcode, street and block: the share whose latest registered transfer was within the last 1 to 20 years. Every figure says how many homes it rests on.',
  tags: ['TypeScript', 'Data Visualization', 'Maps', 'Statistics', 'Canvas', 'Leaflet'],
  liveUrl: '/demos/oslo-stability/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/oslo-stability',
  screenshot: '/projects/oslo-stability/preview.png',
  screenshotAlt:
    'Dark page titled “How stable is a street?” with a map of streets in Oslo drawn as dots, coloured from purple for few homes changing hands to pale yellow for many',
  longDescription: `
Some streets hardly ever have a home for sale. I wanted to see which ones, and whether it
is the street, the neighbourhood or just a few houses. This is a close-up next to
[World Statistics](/demos/world-statistics/): one city instead of the whole world.

## What it shows

Every address is a dot on the map, in the colour of its street. The measure is one
sentence: how many of the homes changed hands in the last N years, with N on a control
from 1 to 20. Drag it and the colours follow. The same figure can be shown by postcode,
by street, or by block, a grid of hexagons 150 metres across. Tap any of them for the
count behind the percentage ("5 of 35 homes"), the median time since the latest transfer,
its place among those shown, a small chart of when its homes last changed hands and the
streets around it. A ranking lists the most stable and the ones with most turnover, and
every view has its own address to share.

## What the number is, and is not

The land register gives one date per property: the latest registered transfer. So the
page can say how many homes changed hands within a number of years, but not how many
times, and not how a street was before. A transfer is any change of owner: a sale, but
also inheritance, a gift or a divorce settlement. It is not people moving: tenants do not
show up.

A home is counted only if it has a transfer date of its own. Where many homes share one
property, as in a housing co-op, the register's date is that of whichever home sold last,
and counting it for every address makes a quiet street look as if everybody had just
moved in. Those addresses are left out, and the page says how many they are and why.

Small numbers get the same care. No figure is shown for fewer than five homes, the
ranking starts at ten unless you lower it, and each detail says what one more transfer
would do to its percentage.

## How much of Oslo

The page reads its coverage from its data file and says it in the open. It started with
the streets around Tåsen, Korsvoll and Nordberg; the same page and the same script take
the whole city.

## Under the hood

Vanilla TypeScript and Vite, like World Statistics, with its typefaces and the magma
scale in light and dark. Leaflet handles panning, zooming and the background tiles; one
canvas on top draws all the dots and hexagons, batched by colour and only for the streets
in view, which keeps a hundred thousand points quick on a phone. The data file holds
counts per year for groups of at least five homes and the public address points, nothing
about a single home and no names. A test suite checks the maths against figures worked
out separately. Like the rest of this site, the page records anonymous usage statistics
with Mixpanel. Its own events say which level, years and type are chosen and never
name a street; the page address, which Mixpanel also gets, does hold what is open.

## Data and credits

The date of the latest registered transfer of each property is read from 1881
Eiendomspriser; addresses and postcodes come from Kartverket through Geonorge's address
API, and building types and sections from Kartverket's Eiendomsregisteret. Background
map: © OpenStreetMap contributors, tiles by CARTO. The figures are worked out for this
page and are nobody's official statistics.
  `.trim(),
}

export default project
