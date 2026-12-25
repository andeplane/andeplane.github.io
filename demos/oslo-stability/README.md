# How stable is a street?

A map of how often homes change hands in Oslo, by postcode, street and block. A sibling of
[World Statistics](../world-statistics/), built the same way: vanilla TypeScript and Vite, the same
typefaces and tokens, the magma scale, light and dark. It is served at `/demos/oslo-stability/` and is
made to be read on a phone.

The folder is called `oslo-stability`; that is the page's address and stays.

## What the page does

- **One measure.** "Changed hands in the last N years": the share of counted homes whose latest registered
  transfer is less than N years old, with N from 1 to 20 on a control. The second reading is the median
  time since the latest transfer.
- **Three levels in one switch.** Areas (postcodes), Streets and Blocks (hexagons). Every address is a dot
  in the colour of its street, or on Areas of the postcode most of the street lies in; never of the home
  itself. A unit without a figure is grey, and its detail says why.
- **A type filter** that offers only the types in the data file.
- **A detail** for whatever is tapped: the count behind the percentage, the median, its place among those
  shown, how it stands against everything covered, a chart of when its homes last changed hands, what is
  around it, and what one more transfer would do to the percentage.
- **A ranking**, most stable or most turnover first, searchable by street. It starts at 10 homes; the
  visitor can lower that to 5, never further. Every row shows its count.
- **The selection in the address**, so any view can be shared and the Back button works.
- **What this counts**: what the number is and is not, what is left out and why, and how much of Oslo is
  covered, all read from the data file. No text in the page hardcodes how many streets there are; a test
  holds that.

## The address

| Parameter | Values | Default |
|---|---|---|
| `level` | `areas`, `streets`, `blocks` | `streets` |
| `years` | `1` to `20` | `10` |
| `type` | `all`, `house`, `semi`, `row`, `flat` (only those in the data) | `all` |
| `sort` | `stable`, `turnover` | `stable` |
| `min` | `5`; left out when it is 10 | 10 |
| `sel` | the id of the area, street or block whose detail is open; left out when none is | none |

`?level=streets&years=10&type=all&sort=stable&sel=aamotveien` opens Åmotveien. A value the page does not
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
- **The map** (`src/view/map.ts`). Leaflet does panning, zooming and the background tiles (CARTO's raster
  tiles of OpenStreetMap, as in the owner's Tåsen map, light or dark with the page). Everything else is
  one canvas, a Leaflet renderer of its own: it rides along while the map is dragged and is redrawn for
  the streets in view only, batched by colour. The map reads without tiles too: street names and
  postcodes are drawn on the canvas.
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
not installed here) and the page served by `npm run dev` or `vite preview`. They block the tile servers,
so what they show is the page without a background map.

```bash
node review/shots.mjs   [base URL] [out dir] [filter]   # every state, four sizes, light and dark
node review/flow.mjs    [base URL]                      # taps, Back, controls, search, share, 44 px targets, contrast
node review/make-fixture.mjs                            # a made-up city: 2,500 streets, about 120,000 points
node review/perf.mjs    [base URL] [data file]          # load, redraw, drag and control times with that city
node review/pictures.mjs [base URL]                     # og.png, the project preview, the World Statistics card
```

Measured on 2026-12-23 with the made-up city (2,500 streets, 121,591 points, 9,011 hexagons, a 4.5 MB
file), headless Chromium on a shared two-core machine, tiles blocked:

| | Phone 390x844, CPU slowed 4x | Desktop 1280x800 |
|---|--:|--:|
| Map on screen after the page is asked for | 2.3 to 2.9 s | 0.6 to 0.8 s |
| One redraw of the whole city | 50 to 79 ms | 13 to 15 ms |
| One redraw zoomed in to a neighbourhood | 6 to 24 ms | 4 to 16 ms |
| Frames while dragging (the canvas rides along) | 17 ms median and 95th percentile | 17 ms median and 95th percentile |
| The slowest single frame of a drag | 17 ms in two runs, 483 ms in one | 100 to 167 ms |
| One step of the years control, everything included | 71 to 105 ms | 17 to 33 ms |

The file is served from the same machine, so the first row has no network in it: on a phone the download
of the file (about 0.8 MB compressed for a city this size) comes on top.

These are from a simulation of a slow phone, not from a phone.

After the data grows, run `review/pictures.mjs` again, then `python3 scripts/build-thumbnails.py` at the
root of the site (the card crop for this project is in that script).

## Tracking, links and credit

As every demo of this site (see `AGENTS.md` at the root): the site's tracker is added at build time, the
page links to the main page and to `/projects`, and credits Anders Hafreager. Its own events are in
`src/core/usage.ts`. They say which level, how many years and which type of home were on screen, and
nothing else about the selection: never a street, a postcode, a block or what was typed. The tab's title
is the same for every view, because the tracker reports it.

One thing the page cannot keep back is its own address. Mixpanel attaches it to every event, and the
address holds the id of whatever detail is open (that is what makes a view shareable). So Mixpanel can
see which street's detail was open, though no event of this page says so. The page says this under
"Usage statistics". Keeping it out altogether would take a change to the site's tracker (dropping the
query from the address it sends), which is the owner's decision for the whole site.

## Sources

The date of the latest registered transfer: 1881 Eiendomspriser (<https://www.eiendomspriser.no>).
Addresses, postcodes and property numbers: Kartverket, through Geonorge's address API
(<https://ws.geonorge.no/adresser/v1/>). Building types and sections: Kartverket's Eiendomsregisteret
(<https://eiendomsregisteret.kartverket.no>). Background map: © OpenStreetMap contributors, tiles by
CARTO. Details and what was not checked: `sources/SOURCE.md`.
