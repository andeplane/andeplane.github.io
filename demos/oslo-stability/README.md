# How stable is a street?

A map of how often homes change hands in Oslo, by neighbourhood, street and block. A sibling of
[World Statistics](../world-statistics/), built the same way: vanilla TypeScript and Vite, the same
typefaces and tokens, the magma scale, light and dark. It is served at `/demos/oslo-stability/` and is
made to be read on a phone.

The folder is called `oslo-stability`; that is the page's address and stays.

## What the page does

- **One measure.** "Changed hands in the last N years": the share of counted homes whose latest registered
  transfer is less than N years old, with N from 1 to 20 on a control. The second reading is the median
  time since the latest transfer.
- **Three levels in one switch.** Areas (named neighbourhoods; the word comes from one place,
  `setAreaKind` in `src/core/text.ts`, and reads "postcode" if the file holds postcodes), Streets and Blocks (hexagons). The city opens on Areas,
  which is what reads at that scale. Every address with a dwelling is a dot in the colour of its street,
  or on Areas of its own neighbourhood; never of the homes there. A unit without a figure is grey, and its
  detail says why.
- **Homes with no transfer since 2006.** The file counts co-op homes that have not changed hands since the
  share register began (`o` beside each histogram). They are in every count and never among those that
  changed hands; a median that falls among them is "more than 20 years"; the chart gives them a bar of
  their own.
- **New buildings.** The file counts homes in new buildings (`new`). Where they are half or more of a
  place, its detail says so, its rows are marked, and the ranking leaves it out unless asked (`new=in`).
- **A finder** for any street or neighbourhood, at the top, whatever the level and the ranking show.
- **A type filter** that offers only the types in the data file.
- **A detail** for whatever is tapped: the count behind the percentage, the median, its place among those
  shown, how it stands against everything covered, a chart of when its homes last changed hands, what is
  around it, and what one more transfer would do to the percentage.
- **A ranking**, most stable or most turnover first. It starts at 30 homes; 10 and 5 are a tap away,
  never fewer. Every row shows its count. The type filter is repeated there, with one computed sentence
  on how far apart flats and houses are, because a ranking of all homes mostly sorts by type of home.
- **The selection in the address**, so any view can be shared and the Back button works.
- **What this counts**: what the number is and is not, what is left out and why, and how much of Oslo is
  covered, all read from the data file. No text in the page hardcodes how many streets there are; a test
  holds that.

## The address

| Parameter | Values | Default |
|---|---|---|
| `level` | `areas`, `streets`, `blocks` | `areas` |
| `years` | `1` to `20` | `10` |
| `type` | `all`, `house`, `semi`, `row`, `flat` (only those in the data) | `all` |
| `sort` | `stable`, `turnover` | `stable` |
| `min` | `30`, `10`, `5`; always written | 30 |
| `new` | `out`, `in`: whether the ranking leaves out places where most homes are in new buildings; always written | `out` |
| `sel` | the id of the area, street or block whose detail is open; left out when none is | none |

`?level=streets&years=10&type=all&sort=stable&min=30&sel=aamotveien` opens Åmotveien. A value the page does not
know is ignored and the address is rewritten, never shown as an error. Opening a detail and changing the
level add an entry to the history; the other controls rewrite the current one.

## Data

`public/data/oslo.json` covers all of Oslo as of 25 December 2026. It is built from what `collect_oslo.py`
in the owner's `andeplane/taasen` repository collects: every dwelling, from Kartverket, and every home's
latest registered transfer, from 1881. The areas are Kartverket's basic statistical areas (grunnkretser), with
the numbered pieces of the inner city joined.

```bash
python3 tools/build_data.py /path/to/taasen/oslo/oslo_transfers.json
python3 tools/check_data.py /path/to/taasen/oslo/oslo_transfers.json    # recount by a separate route
python3 -m unittest discover -s tools                                   # tests, no input needed
```

What the figures mean, which homes count, what is left out and why: `sources/SOURCE.md`.

The page reads only that file (`src/core/data.ts` checks its form). Nothing in the code knows how many
streets there are, so the same page shows the first streets and the whole city.

## How it is put together

```
src/core/     no DOM: the data file, the measure, the colour scale, the ranking, the address, the words
src/view/     the map (Leaflet and one canvas), the detail, the chart, the lists
src/main.ts   loads the file, keeps the selection in the address, renders
tests/        node --test, for everything in src/core
review/       scripts for the design review and the performance check (not shipped)
```

- **The numbers** (`src/core/measure.ts`). From a histogram `H` of whole years since the latest transfer:
  changed hands within N years is `H[0] + … + H[N-1]`; the median is interpolated inside the year that
  holds the middle home, so the page gives it in whole years, with "about".
- **The colours** (`src/core/scale.ts`). Six classes, 5 or 10 points wide, placed around the share for
  everything covered with the same years and type, and the same for all three levels. They move with the
  control because the share does (a few percent for one year, most homes for twenty); the legend always
  shows the boundaries in use. Magma over a stretch where even the quiet end stands 2:1 off the map
  surface, since the marks are small dots. Both ramps pass the dataviz palette validator as ordinal ramps.
- **The map** (`src/view/map.ts`). Leaflet does panning, zooming and the background, which is
  OpenStreetMap's own tiles, greyed on the light page and turned dark on the dark one in CSS. (CARTO's
  tiles, which the owner's Tåsen map uses, answered every request with an "API key required" picture on
  2026-12-25, so they are not used.) Everything else is one canvas, a Leaflet renderer of its own: it
  rides along while the map is dragged and is redrawn for what is in view only, batched by colour. The
  map reads without tiles too: until one has arrived, the page writes street names itself.
- **Words** (`src/core/text.ts`). Every sentence with a number in it is put together from the data.

## Develop

```bash
npm install
npm run dev        # http://127.0.0.1:5173/demos/oslo-stability/
npm test           # the maths, against the check values of the first edition
npm run build      # typecheck, tests, bundle
```

### Design review and performance

The review scripts need Playwright with a Chromium (`PLAYWRIGHT` may point at its `index.mjs` when it is
not installed here) and the page served by `npm run dev` or `vite preview`. Without `TILES=1` they block
the tile server, to show the page without a background map.

```bash
TILES=1 node review/shots.mjs [base URL] [out dir] [filter]   # every state, four sizes, light and dark, with the real background
node review/flow.mjs    [base URL]                      # taps, Back, controls, search, share, 44 px targets, contrast
node review/make-fixture.mjs                            # a made-up city: 2,500 streets, about 120,000 points
node review/perf.mjs    [base URL] [data file]          # load, redraw, drag and control times with that city
node review/pictures.mjs [base URL]                     # og.png, the project preview, the World Statistics card
```

Measured on 2026-12-25 with the real file (all of Oslo: 2,318 streets, 96,270 address points, 6,167
hexagons, 3.3 MB, 0.73 MB gzipped), packaged build, headless Chromium on a shared two-core machine, tiles
blocked for the measurement:

| | Phone 390x844, CPU slowed 4x | Desktop 1280x800 |
|---|--:|--:|
| Map on screen after the page is asked for | 1.8 to 2.0 s | 0.65 to 0.68 s |
| One redraw of the whole city | 30 to 43 ms | 9 to 18 ms |
| One redraw zoomed in | 12 to 73 ms | 0 to 17 ms |
| Frames while dragging (the canvas rides along) | 17 ms median and 95th percentile | 17 ms median and 95th percentile |
| The slowest single frame of a drag | 417 to 517 ms, once, when the finger lets go | 100 to 183 ms |
| One step of the years control, everything included | 45 to 80 ms | 16 to 21 ms |

The file is served from the same machine, so the first row has no network in it. These are from a
simulation of a slow phone, not from a phone. `review/make-fixture.mjs` still makes a made-up city for
trying larger sizes (`node review/perf.mjs URL review/out/oslo-100k.json`).

After the data grows, run `review/pictures.mjs` again, then `python3 scripts/build-thumbnails.py` at the
root of the site (the card crop for this project is in that script).

## Tracking, links and credit

As every demo of this site (see `AGENTS.md` at the root): the site's tracker is added at build time, the
page links to the main page and to `/projects`, and credits Anders Hafreager. Its own events are in
`src/core/usage.ts`. They say which level, how many years and which type of home were on screen, and
nothing else about the selection: never a street, an area, a block or what was typed. The tab's title
is the same for every view, because the tracker reports it.

One thing the page cannot keep back is its own address. Mixpanel attaches it to every event, and the
address holds the id of whatever detail is open (that is what makes a view shareable). So Mixpanel can
see which street's detail was open, though no event of this page says so. The page says this under
"Usage statistics". Keeping it out altogether would take a change to the site's tracker (dropping the
query from the address it sends), which is the owner's decision for the whole site.

## Sources

The date of the latest registered transfer: 1881 Eiendomspriser (<https://www.eiendomspriser.no>).
Addresses, postcodes and property numbers: Kartverket, through Geonorge's address API
(<https://ws.geonorge.no/adresser/v1/>). Background map: © OpenStreetMap contributors. Details and what was not checked: `sources/SOURCE.md`.
