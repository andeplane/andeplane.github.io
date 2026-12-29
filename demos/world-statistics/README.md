# World Statistics

One world map, many statistics. The front page is a gallery of maps; each statistic puts
its numbers on the large map, says where the visitor's own country stands, ranks every
country and names its source. Twenty-four statistics today:

| Statistic | Kind | What it shows |
|---|---|---|
| **Population** (`population`) | `value` | The number of people living in each country on 1 July 2025 (default) or people per km², for 237 countries and areas, all 193 UN members: 2 series. UN World Population Prospects 2024 (medium projection, with the January 2026 update for Togo); national offices differ, the United States and Germany most, and the page says so. |
| **Unemployment** (`unemployment`) | `value` | The share of the labour force aged 15 and over without work but looking for it, in 2024, for both sexes (default), women or men: 3 series, 181 countries and areas (174 UN members). ILO modelled estimates, via the World Bank's World Development Indicators; the world figure is the World Bank's average (4.8%), the ILO's own 4.9%. |
| **Maternal deaths** (`maternal-mortality`) | `value` | Women who die from pregnancy or childbirth per 100,000 live births in 2023 (SDG 3.1.1), for 194 countries and areas (all UN members but Liechtenstein). UN Maternal Mortality Estimation Inter-Agency Group, *Trends in maternal mortality 2000 to 2023*, via the World Bank's World Development Indicators; modelled, with wide margins. |
| **Health spending** (`health-spending`) | `value` | Current health expenditure in 2023 per person in international dollars (default) or as a share of GDP, for 193 countries and areas (Ukraine 2021): 2 series. WHO Global Health Expenditure Database (December 2025), via the World Bank's World Development Indicators. |
| **Remittances** (`remittances`) | `value` | Personal remittances received, in the latest year from 2022 to 2024, as a share of GDP (default, 175 countries and areas) or in millions of US dollars (176): 2 series; under 90% of UN members, so with a coverage note. World Bank, World Development Indicators (staff estimates from IMF balance of payments data). |
| **Immigrants** (`immigrants`) | `value` | People living in a country other than the one they were born in, refugees included, in mid-2024, as a share of the population (default) or as a number of people, for 214 countries and areas (all 193 UN members): 2 series. UN Population Division, International Migrant Stock 2024, via the World Bank's World Development Indicators; some countries are counted by citizenship instead of place of birth. |
| **Women in parliament** (`women-in-parliament`) | `value` | The share of seats held by women in the only or lower chamber of each national parliament in 2025, for 184 countries, all UN members; nine members without a 2025 figure are left out. Inter-Parliamentary Union (SDG 5.5.1a), via the World Bank's World Development Indicators; upper chambers are not counted. |
| **Tobacco use** (`tobacco`) | `value` | The share of people aged 15 and over who use tobacco, smoked or smokeless, daily or less often, in 2024, for both sexes (default), women or men: 3 series, 166 countries and areas. World Health Organization estimates (SDG 3.a.1), via the World Bank's World Development Indicators; age-standardised and modelled from national surveys, e-cigarettes not counted; the world figures are the WHO's own. |
| **Forest** (`forest-area`) | `value` | The share of each country's land that is forest in 2024 (default, 213 countries and areas, all 193 UN members; 2023 for four of them), or the change in its forest area from 2000 to 2025 in percent (187, without places that had under 50 km² of forest in 2000): 2 series, no world figure. FAO, Global Forest Resources Assessment 2025, via the World Bank's World Development Indicators; planted forest counts, and the years between countries' reports are filled in. |
| **University degrees** (`university-degrees`) | `value` | The share of people aged 25 and over with at least a bachelor's or equivalent degree, in each country's latest year from 2015 on (2022 or later for 134 of 183 countries and areas), with a filter for both sexes / women / men: 3 series; no world figure. UNESCO Institute for Statistics, via the World Bank's World Development Indicators; shorter tertiary programmes are not counted, and Zimbabwe is left out because its figures contradict each other. |
| **Access to electricity** (`electricity-access`) | `value` | The share of each country's people with electricity at home in 2024, for the whole country (default, 214 countries and territories, all 193 UN members), towns and cities (212) or the countryside (209): 3 series. World Bank, Global Electrification Database (SDG 7.1.1), from the World Development Indicators; many figures are modelled between household surveys. |
| **Poverty** (`extreme-poverty`) | `value` | The share of each country's people living on less than $3.00 a day (default), $4.20 or $8.30 a day at 2021 prices adjusted for purchasing power, from its latest household survey from 2015 on (151 countries and areas, survey years 2015–2025): 3 series. World Bank, Poverty and Inequality Platform, via the World Development Indicators; the World Bank's world estimate for 2024 is 10.1%. |
| **Income inequality** (`income-inequality`) | `value` | The Gini index of income or consumption per person, from each country's latest household survey from 2015 on (2015–2025), for 151 countries and areas; no world figure. World Bank, Poverty and Inequality Platform, via the World Development Indicators; income and consumption surveys are mixed. |
| **Child mortality** (`child-mortality`) | `value` | The chance that a newborn dies before age five (default, SDG 3.2.1) or in its first year, per 1,000 live births, in 2024, for 196 countries and areas: 2 series. UN Inter-agency Group for Child Mortality Estimation (UNICEF, WHO, World Bank Group, UN Population Division), via the World Bank's World Development Indicators; estimates, survey- and model-based where deaths are not fully registered. |
| **Fertility rate** (`fertility-rate`) | `value` | The total fertility rate, children per woman at the year's birth rates, in 2023 for 237 countries and areas. UN World Population Prospects 2024 (estimates, with the January 2026 update for Togo); 2023 rather than the projected 2024, and the UN's harmonised figure, which in some countries differs from the national one. |
| **Internet access** (`internet-access`) | `value` | The share of each country's people who used the internet in the last three months, in the latest year from 2020 on (2024 for 182 of 188 countries and areas). International Telecommunication Union (SDG 17.8.1), via the World Bank's World Development Indicators; many figures are ITU estimates, not survey results. |
| **Income per person** (`income`) | `value` | The average income per person in each country in the latest year (2024 for nearly all), as gross national income adjusted for prices (default, 197 countries and territories), gross domestic product adjusted for prices (199) or gross national income in US dollars at exchange rates (201): 3 series. World Bank, World Development Indicators; averages, which say nothing about how income is shared. |
| **Electricity generation** (`electricity-generation`) | `value` | Electricity generated in each country in the latest year (2024 for most), by source (renewables, low-carbon, fossil fuels, wind and solar, coal, gas, oil and other fossil, nuclear, hydro, wind, solar, bioenergy) as a share of the mix (default: renewables), per person (MWh) or in total (TWh): 36 series, 193–208 countries and areas. Ember, Yearly Electricity Data; per person with UN World Population Prospects 2024 population. |
| **Median age** (`median-age`) | `value` | The age that splits each country's population in half, on 1 July 2024, for 237 countries and areas. UN World Population Prospects 2024 (medium projection, with the January 2026 update for Togo); the UN's definition runs about a year below national statistics offices. |
| **House price changes** (`house-prices`) | `value` | How much residential property prices changed to the fourth quarter of 2025 in 57 countries, since 2010 or over one year, after inflation (default) or nominal: changes only, as the indices cannot compare price levels. Bank for International Settlements, selected residential property prices, compiled from national sources. |
| **Road traffic deaths** (`traffic-deaths`) | `value` | Estimated deaths in road crashes per 100,000 people in 2019 for 182 countries. WHO Global Health Estimates 2019 (SDG 3.6.1), via the World Bank's World Development Indicators. |
| **Life expectancy** (`life-expectancy`) | `value` | Life expectancy at birth in 2025 for 236 countries and areas, with a filter for both sexes / women / men. UN World Population Prospects 2024, medium projection. |
| **CO₂ emissions** (`co2-emissions`) | `value` | Fossil CO₂ emitted within each country in 2025, per person (default) or in total, for all sources or for coal, oil, gas, cement or gas flaring: 12 series, 130–220 countries and areas. Global Carbon Project, Global Carbon Budget 2026; per person with UN World Population Prospects 2024 population. |
| **Language similarity** (`language-similarity`) | `language-similarity` | The former Language Similarity Map: every country coloured by how similar its language is to the one you pick. Its engine, data and method are unchanged; see [Language similarity](#language-similarity). |

The page (`index.html`, `src/main.ts`) is vanilla TypeScript; see [The page](#the-page).
To add a statistic, follow [How to add a statistic](#how-to-add-a-statistic).

## Commands

```sh
npm ci
npm run dev          # the page, at http://127.0.0.1:5173/demos/world-statistics/
npm run build        # typecheck + tests + vite build; needs no network
npm test             # unit tests and the checks over the registry and public/data

npm run build-stat -- <id>          # build, check and write the data of one value statistic
npm run build-stat -- <id> --check  # build again and compare with the committed files
npm run build-stat -- <id> --force  # download its sources again

npm run fetch-data   # language similarity: download the raw sources into data-cache/ (~40 MB)
npm run build-data   # language similarity: data-cache/ → public/data/language-similarity/ (about 80 s)
npm run build-preview  # language similarity: rewrite its gallery thumbnail from the scores
npm run report       # language similarity: nearest languages and score distributions
```

A statistic built from a staged folder (`sources/<id>/`) needs no network. One built from
pinned files, and `fetch-data`, need access to `raw.githubusercontent.com`; behind an
HTTPS proxy run them as `NODE_USE_ENV_PROXY=1 npm run build-stat -- <id>`. Every source is
pinned to a commit or committed, so a re-fetch gives byte-identical files and the committed data can
be reproduced exactly. Downloads are kept in `data-cache/` (gitignored). The build and the
tests never touch the network: the processed numbers are committed.

In `npm run dev` only, `?fixtures=40` fills the gallery with made-up statistics
(`tests/stats-fixtures.ts`), to review it full. They cannot be part of a build.

## Layout

```
src/stats/     the atlas: DOM-free, used by the page, the tools and the tests
  types.ts       what a statistic is: metadata, sources, format, scale, filters, data file
  categories.ts  the categories, in one list
  registry.ts    the list of statistics (and renamed ids)
  entries/       one file per statistic: its registry entry
  series.ts      filters: selections, series keys, a statistic seen through one series
  validate.ts    the rules every entry and every data file must meet
  scale.ts       colour classes and legends for any domain (linear, sqrt, log, quantile)
  format.ts      how numbers are written
  ranking.ts     ranks with shared places, neighbours, comparisons
  insight.ts     the sentences: your country, highlights, a country's detail
  gallery.ts     sections, category filter, search, "New", next and previous
  state.ts       the address of the atlas, and the old addresses
  memory.ts      what is remembered in this browser
  countries.ts   coverage against the 193 UN member states
  join.ts        map shapes → country codes
  data.ts        fetching the country table, a series, a gallery preview
src/kinds/     what is specific to a kind of statistic on the page
  controller.ts  the seam between the page and a kind
  value.ts       one number per country
  language.ts    language similarity (loaded on demand)
src/core/      language similarity: the engine (pure TypeScript)
src/ui/        language similarity: page decisions; shared: colours (scale.ts), time zone,
               the usage events (usage.ts)
src/view/      the DOM: map (map.ts, paint.ts, geometry.ts), gallery, thumbnails, legend,
               detail frame (sheet.ts), source section, share link and picture, picker
tools/
  build-stat.ts  builds one value statistic (see below)
  stats/<id>.ts  the build of each value statistic
  lib/           staged tables (staged.ts), pinned GitHub downloads, the R data reader,
                 UN codes, data file writer
  …              the language similarity pipeline (fetch-data, build-data, build-preview, report)
tests/         node --test
sources/<id>/  staged folders: the tables a statistic is built from, with SOURCE.md and CHECKS.md
public/data/
  countries.json            codes, names and ISO numbers of 257 territories (shared)
  stats/                    the numbers of the value statistics
  language-similarity/      the data of the language map
```

## The page

- **Two views.** Without `stat` in the address the page is the gallery; with it, a
  statistic. Both live in one document and share one map.
- **Gallery.** Every statistic is a plate: a small map drawn from its real data (the
  default series, fetched when the card comes into view), its category, title, hook,
  period and source, and "New" on the latest for 30 days. Newest first. From 7 statistics
  on (`GALLERY_TOOLS_FROM`) a category filter and a search field appear and "All" is
  grouped by category; below that they would only be in the way. Only categories that
  have a statistic are offered. A returning visitor gets "Continue with …".
- **Statistic.** The headline (a question), the map with a legend of real class
  boundaries and the lowest and highest value, the visitor's own country in words
  ("Mexico: 75.4 years, 121st of 236. That is 1.9 years above the world average of 73.5
  years."), highlights, the filters, a ranking that can be searched (it doubles as the
  table view), a detail for every country (value, rank, distance from the world and from
  your country, neighbours in the ranking, or why there is no figure), and the source
  section. The country comes from the browser's time zone, on the device; "This is my
  country" in a detail overrides it.
- **Moving around.** "All maps" goes back to the gallery, the arrows step through the
  statistics in gallery order, and the count between them opens the switcher, a compact
  gallery. Opening a card lets its small map fly to its place and become the large one;
  switching statistic or filter lets the new colours spread over the same map, keeping
  zoom, pan and the focused country.
- **The address is the selection.** See [The address](#the-address).
- **First visit.** The first statistic a visitor opens plays a short opening: the map
  lights up outwards from their country (or language), then the finding counts up, then
  the highlights. Any touch, key or scroll skips it; it is not played with reduced
  motion, for an address that names a country or a language, or twice.
- **Map.** Natural Earth 1:50m countries (`world-atlas`, fetched on demand) in an Equal
  Earth projection centred on 11°E, on a canvas, at one of five levels of detail.
  Antarctica is left out. Kosovo, Northern Cyprus, Somaliland and the British Indian
  Ocean Territory have no ISO id in the atlas and are matched by name (to `XK`, `CY`,
  `SO`, `IO`): Northern Cyprus and Somaliland take the figures of Cyprus and Somalia.
  The Siachen Glacier, which Natural Earth draws as nobody's, stays "no data". Places
  with a figure but no shape of their own (the French overseas departments, which are
  part of France's shape, Gibraltar, Tokelau, Tuvalu, the Caribbean Netherlands) are in
  the ranking only. A test lists both groups for life expectancy.
- **Colour.** Six classes in **magma** (`d3-scale-chromatic`'s `interpolateMagma`; a
  test checks the samples): on the dark theme low is a deep purple that recedes and high
  glows, on the light theme the direction is reversed. No data is neutral grey **and**
  hatched. The classes of a value statistic come from its `scale` (given `breaks`, or
  equal steps on a linear, square-root or log scale, or quantiles). Only the top class
  glows on a value statistic; "your country" keeps its colour and gets an outline. The
  legend writes each boundary as given in the registry, without a `%` or `$` (its title names
  the unit) and, once one reaches a million, shortened ("30k", "1M"); where the numbers would still run together, on a narrow phone, it writes every
  other one, and where long numbers ("15,000", "60,000") still would, only the second and
  the fifth.
- **Ranking rows** of a value statistic show a dot on a track from the lowest to the
  highest figure, with the world average as a line: a position, not a bar, because these
  numbers do not start at zero.
- **Sharing.** "Share" uses the Web Share API or copies the address. "Save as picture"
  draws the title, the map, the top of the ranking, the legend, the source and the
  address on a canvas (dark palette). `public/og.png` is that card, rendered by the page.
- **The way on.** "More to explore" with "See my other projects", and the credit "Made
  by Anders Hafreager", follow the visitor into both views, next to "← Anders Hafreager"
  at the top. Every demo on the site must have these; see `AGENTS.md` in the repository
  root.
- **Layout.** On a phone: headline, map from edge to edge, the finding, the rest; the
  first filter (or the language map's measure) is a bar at the thumb; a detail is a
  bottom sheet. From 700 px, or in a short landscape phone, the map fills the window and
  the panel floats on its left.
- `?debug` exposes `window.__worldStatistics` (where a country is on screen, the zoom,
  the last frame time, the share card) for browser-driven review scripts.

### The address

| Address | View |
|---|---|
| `/demos/world-statistics/` | the gallery |
| `?category=health` | the gallery, one category (ids in `src/stats/categories.ts`) |
| `?stat=life-expectancy` | a statistic |
| `?stat=life-expectancy&sex=women` | one of its series: each filter is a parameter named after the filter; defaults are left out, unknown options fall back to the default |
| `?stat=life-expectancy&sex=men&country=JP` | … with a country's detail open |
| `?stat=language-similarity&lang=nb&metric=similar&script=romanized&via=NO&country=SE&detail=sv` | the language map with its own parameters (`src/ui/state.ts`) |
| `?lang=nb&metric=similar` | an address of the old Language Similarity Map: opens the language map |
| `?stat=<unknown>` | the gallery, with a line saying there is no such map |

Opening a statistic, a detail, or another statistic adds a history entry; a filter, a
measure or a category replaces the current one. Closing a detail goes back when the entry
exists only for it. An id that was renamed is listed in `RENAMED` (`registry.ts`), so old
links follow it; an id that is retired falls back to the gallery.

What is typed into a search field is **not** in the address: the site's usage statistics
record the page address, and typed text must never reach them. The gallery's search is
kept in the history entry instead, so Back restores it.

The old address `/demos/language-map/` forwards here with its query kept and
`stat=language-similarity` added (`scripts/demo-redirects.mjs` in the repository root).

### What is remembered

In `localStorage`, in this browser only: `world-statistics:v1` holds the statistic looked
at last, the country the visitor chose as theirs, and that the opening has played;
`language-map:v1` (the key the Language Similarity Map always used) holds the language
map's last language, measure and script.

## How to add a statistic

A statistic is a registry entry, a build tool, and the data files the tool writes. The
tests then hold it to the rules. Nothing else needs to change: the gallery, the map, the
ranking, the detail, the address, sharing and tracking all follow the registry.

There are two routes for the numbers. **From a staged folder** (the usual one): the
tables were prepared and checked outside this repository in a fixed format, and the
folder is committed under `sources/<id>/`. **From pinned files**: the build tool downloads
files of a public GitHub repository at a fixed commit and reads them itself (life
expectancy is built this way). The entry, the tests and the checklist are the same.

### The standard for sources

**Primary sources only.** The source of a statistic is the body that produced the
numbers: an official statistics office or international organisation (UN, World Bank,
WHO, IEA, Eurostat, a national statistics office), or an established scientific dataset
with a citable publication. A mirror, a data package or an aggregator (a GitHub mirror,
DataHub, Our World in Data) may be the *route* the files are fetched by; it goes into
`retrievedVia`, with what it did to the data, and the primary publisher is still the one
named, cited, linked and licensed. **Never Wikipedia** (or Wikidata, or Wikimedia), and
never a news article, a listicle or an infographic, neither for the data nor for the
cross-check. Every value must be traceable to the primary source.

### From a staged folder

A staged folder `<stat-id>/` holds:

```
SOURCE.md        the primary source, the route, the licence, the citation, the year, the series
CHECKS.md        the checks that were run, with independent reference figures
fetch.py         the script that made the tables from pinned downloads (kept, not run here)
aggregates.csv   series,region,value,year,source_code,note    (region "World" is used)
data/<table>.csv iso2,iso3,name,value,year,source_code        (one table per series)
```

1. **Copy the folder** as it is to `sources/<stat-id>/` (the folder name is the statistic
   id). Leave out downloads and caches; keep `SOURCE.md`, `CHECKS.md`, the scripts,
   `aggregates.csv` and `data/`. Read `SOURCE.md` and `CHECKS.md` in full: they say which
   year, which series, which countries are missing and why, and often recommend a caveat.
2. **Write the entry** `src/stats/entries/<id>.ts` (see [The entry](#the-entry)) from
   `SOURCE.md`: the producer is `publisher` and goes into `citation`, `url` and `licence`;
   the repository or mirror it was fetched from is `retrievedVia`, with what that route
   did to the data. Add it to `STATISTICS` in `src/stats/registry.ts`.
3. **Write the build tool** `tools/stats/<id>.ts`. It is a list, nothing more:

   ```ts
   /** CO₂ emissions: the staged folder sources/co2-emissions/ (see its SOURCE.md and CHECKS.md). */
   import { stagedStatistic } from '../lib/staged.ts';

   export default stagedStatistic({
     // series key (as in the entry: '' without filters) → table in data/, without .csv
     series: { 'all.total': 'co2-total', 'all.per-person': 'co2-per-capita', /* … every series */ },
     // at least three, from CHECKS.md: independent primary publishers, never Wikipedia
     references: [
       { series: 'all.total', where: 'DE', expected: 573.7, tolerance: 5, from: 'Umweltbundesamt, 2025' },
       { series: 'all.total', where: 'NO', expected: 36.2, tolerance: 1, from: 'Statistics Norway, 2025' },
       { series: 'all.total', where: 'world', expected: 38400, tolerance: 1500, from: 'IEA Global Energy Review 2026' },
     ],
     // optional: codes to leave out, with the reason; and `noWorld: '<reason>'` to skip the world row
     drop: { AQ: 'uninhabited; the source gives 0' },
   });
   ```

   The world figure of each table is the row of `aggregates.csv` whose `series` is the
   table name and whose `region` is `World`. Tables in the folder that no series uses
   are fine; they stay as part of the record.
4. **Build**: `npm run build-stat -- <id>` (no network needed). It reads the tables
   strictly (an unknown country code, a duplicate, an empty or non-numeric value, a bad
   year stop it with every problem listed), checks every series with the rules of the
   tests, compares the reference figures, and prints the report: per series the coverage,
   the year or years, the world figure, the range, how many countries fall into each
   colour class, the five highest and lowest. Fix the entry and run it again until it
   writes the files. They record the sha256 of every table read (`builtFrom`); when the
   countries' years differ ("latest available"), the year of each value is stored too
   and a country's detail says which year its figure is from.
5. Continue with [Look, test, finish](#look-test-finish).

What usually needs a decision, as the report and the rules show it:

- **Codes.** `iso2` must be a code of `public/data/countries.json` (257 territories,
  Kosovo is `XK`). A code that is not there and should not be: `drop` with the reason.
- **The scale.** At least five of the six colour classes must be used, in every series.
  Series with another unit or another spread (a total next to a per-person figure, coal
  next to all fuels) need their own `scale` and often their own `format`. `quantile`
  fails on data with many equal values (zeros): give round `breaks` instead. The
  `domain` must hold every value **and** the world figure.
- **Decimals.** Choose them so that the countries a reader compares do not all show the
  same number (0.1 tonnes per person needs two decimals).
- **Coverage.** Under 90% of the 193 UN member states (coal and gas use, house prices,
  consumption-based figures) needs `lowCoverageNote`, saying why in plain words.
- **Years.** When `SOURCE.md` says "latest available", write the `period` that way
  ("Latest available, 2020–2024"). If a series mixes estimates and projections, say so.

### From pinned files

1. **Find the data** in a public GitHub repository and pin it: note the full commit hash.
   Read the licence. It must allow redistribution (CC0, CC BY, CC BY-SA, an open
   government licence …); if it does not, stop.
2. **Write the entry**, as below.
3. **Write the build tool**: `tools/stats/<id>.ts`, default-exporting a `StatBuilder`
   (copy `life-expectancy.ts`). It receives `fetch({ repo, commit, path })` (bytes of a
   file at the pinned commit), `countries` and `isoForM49` (UN location code → alpha-2),
   and returns `{ series, references, notes }`. `series` maps each series key to
   `{ values, aggregates, years? }`: alpha-2 code → number, unrounded, for every country
   or area the source reports, plus the source's own world figure when it publishes one
   (never compute one). A statistic without filters has one series with the key `''`.
   `references` are at least three figures from an independent primary source (the
   publisher's own summary report, another edition, another official body) with a
   tolerance; the build fails when the numbers are off. Helpers: `tools/lib/rdata.ts`
   reads tables from R `.rda` files, `parseCsv` in `tools/lib/staged.ts` reads CSV.
4. **Build**: `NODE_USE_ENV_PROXY=1 npm run build-stat -- <id>` (it downloads into
   `data-cache/`). Read the report as above.
5. Continue with [Look, test, finish](#look-test-finish).

### The entry

`src/stats/entries/<id>.ts`, exporting a `ValueStatistic` (copy `life-expectancy.ts`).

| Field | What goes in |
|---|---|
| `id` | the URL slug: lower-case words joined by hyphens; never reuse a retired id |
| `title`, `question`, `hook` | the name, the headline as a question, one line for the card |
| `category` | one id from `src/stats/categories.ts` |
| `tags` | lower-case words for the search |
| `measure` | what the number is, in full, with the unit |
| `period` | the time the numbers describe, honestly ("2025, UN medium projection", "Latest available, 2020–2024") |
| `added` | today, `YYYY-MM-DD` (not in the future); the newest statistic is marked "New" for 30 days |
| `format` | `decimals`, optional `prefix` / `suffix` (`$`, `%`), the `unit` as words (`{ one: 'year', other: 'years' }`, or `null` when the suffix says it), `legendUnit` |
| `inSentence` | a clause with `{value}` that follows "In Mexico, ": `life expectancy at birth is {value}` |
| `direction` | `higher-better`, `higher-worse` or `neutral`. It only steers wording; the page never says "best" or "worst". When in doubt, `neutral`. |
| `extremes` | optional names of the two ends ("Longest" / "Shortest") |
| `scale` | `{ kind: 'sequential', type, domain, breaks? }`: `domain` is the range every value must fall into (a unit mix-up then fails validation); give five round `breaks`, or let `type` (`linear`, `sqrt`, `log`, `quantile`) derive them |
| `sources` | at least one primary source: `publisher`, `shortName`, `dataset`, `url`, `licence` (name and URL), `retrievedVia` (name, URL, what the route did to the data) when the files did not come from the publisher's own site, `retrieved` (the day), `citation`, `processing` (what was done to the numbers, in plain words) |
| `coverage` | what is and is not covered, beyond the count the page works out itself |
| `caveats` | what a reader should keep in mind; at least one |
| `lowCoverageNote` | required when fewer than 90% of the UN member states have a value |
| `leftOut` | optional: country code → explanation for a country deliberately left out; its detail displays the reason |

### A statistic with filters (several series)

A filter is a `dimension`: an id (the address parameter), a label, two or more options
and a default. Every combination of options is a series with its own numbers.

```ts
dimensions: [
  { id: 'fuel', label: 'Fuel', default: 'all',
    options: [{ id: 'all', label: 'All' }, { id: 'coal', label: 'Coal' }, { id: 'oil', label: 'Oil' }] },
  { id: 'measure', label: 'Measure', default: 'total',
    options: [{ id: 'total', label: 'Total' }, { id: 'per-person', label: 'Per person' }] },
],
// What differs per series, by key: the option ids in dimension order, joined by dots.
series: {
  'all.per-person':  { measure: '…, tonnes per person', format: { … }, scale: { … }, inSentence: '…' },
  'coal.per-person': { … },
},
```

- A series may override `question`, `measure`, `period`, `format`, `inSentence`,
  `direction`, `scale`, `extremes`, `sources`, `coverage`, `lowCoverageNote`; its
  `caveats` are added to the statistic's. What it does not override is the statistic's.
  Give series with different units their own `format` and `scale`; series on one unit
  are best left on one scale, so the maps can be compared by eye.
- The build tool returns every series (`stagedStatistic` maps each key to its table).
  The files go to `public/data/stats/<id>/<key>.json`. Only the series on screen is
  fetched; those one change of filter away are fetched when the browser is idle.
- The gallery card shows the default series and says "Also by fuel and measure".
- A filter with up to four options is a segmented control (the first one sits in the bar
  at the thumb on a phone); with more it is a menu.
- A dimension id must not be a parameter the page already uses (`stat`, `country`,
  `category`, `lang`, `metric`, `script` … see `RESERVED_PARAMS`).

### Look, test, finish

1. **Look at it**: `npm run dev`, open the card and the map, every series. Change the
   `scale` until the classes tell the story (no class empty, the legend readable), and
   build again.
2. **Test**: `npm test`, then `npm run build`, then `npm run build-stat -- <id> --check`
   (it rebuilds and compares with the committed files).
3. **Pictures**: none to regenerate. The gallery thumbnail is drawn live from the data.
   `public/og.png` shows the statistic it was made from; remake it only if the new one
   should be the face of the atlas (open the page with `?debug` and call
   `__worldStatistics.card(1200, 630)`).
4. Add the statistic to the table at the top of this README and to the project
   description (`src/content/projects/world-statistics.ts` in the repository root), and
   its source to "Credits and licences" below and to "Data and credits" on the page if
   it adds a publisher that is not yet named there.

### Categories

`src/stats/categories.ts` is the one place they are defined: id, label and a one-line
description, in the order of the gallery. Rename or reorder them there; keep an id once
statistics use it (it is in shared links). Only categories with a statistic are offered
on the page; from 7 statistics on the gallery shows the category filter and the search.

### What the tests check

`npm test` runs these over the whole registry, every series and every data file
(`tests/stats-registry.test.ts`, rules in `src/stats/validate.ts`):

- every entry complete: title, question, hook, period, coverage, at least one caveat;
- a known category; an `added` date that is a real day and not in the future; ids
  unique, slugs well formed;
- at least one primary source, each with publisher, dataset, citation, processing, an
  https URL, a licence with a URL, a real `retrieved` date; no address on Wikipedia,
  Wikidata or Wikimedia, and no build tool that mentions them;
- format, sentence, direction and scale well formed (five rising breaks inside the
  domain; a log scale above zero);
- filters: valid ids and options, a default that exists, `series` keys that match a
  combination;
- data: a file for every series and no file without one; an entry file and a build tool
  for every statistic and none without; the right id and series key; only country codes
  of `countries.json`; finite values inside the declared domain, the world figure too;
  class boundaries that rise; at least 90% of the UN member states or a
  `lowCoverageNote`; at least five of the six colour classes in use; years, when given,
  for every value and not all the same;
- origins: every file names what it was built from, pinned files with a full commit, or
  tables under `sources/<id>/` that are still byte for byte what was read (sha256), with
  `SOURCE.md` and `CHECKS.md` beside them, and no folder in `sources/` that no statistic
  uses.

### Checklist

- [ ] The source is the primary publisher; a mirror or aggregator, if used, is only in
      `retrievedVia`. Nothing comes from Wikipedia, a news site or an infographic.
- [ ] The licence allows redistribution, and its name and URL are in the entry.
- [ ] The numbers are traceable: a staged folder committed under `sources/<id>/` with its
      notes, or sources pinned to a full commit hash; `build-stat -- <id> --check`
      reproduces the committed files.
- [ ] At least three values were checked against an independent primary reference, and
      the references are in the tool.
- [ ] The period is labelled honestly (estimate, projection, survey year, "latest
      available between … and …").
- [ ] Coverage is stated: which countries are missing and why.
- [ ] Caveats are written: what the number is not, how it is measured, where it is weak
      (including what `SOURCE.md` recommends).
- [ ] `direction` is right, and `neutral` when a high value is neither good nor bad.
- [ ] The colour scale was chosen and looked at, in the light and the dark theme, on a
      phone and on a wide screen.
- [ ] For filters: every series has data, and series with another unit have their own
      `format` and `scale`.
- [ ] `npm test` and `npm run build` pass.

### The data file

`public/data/stats/<id>.json`, or `public/data/stats/<id>/<series key>.json`
(type `StatDataFile` in `src/stats/types.ts`), written by `build-stat`, one country per
line so that a change of data is a readable diff:

```ts
{ id: string,
  series?: string,                         // the series key, for a statistic with filters
  years?: { [alpha2: string]: number },    // only when the values are of different years
  aggregates?: { world?: number },         // the source's own aggregates, never computed here
  builtFrom: ({ repo, commit, path, sha256 } | { file, sha256 })[],  // pinned files, or tables under sources/<id>/
  values: { [alpha2: string]: number } }   // countries without a figure are left out
```

### Life expectancy: how it was built

`tools/stats/life-expectancy.ts`. Source: United Nations, Department of Economic and
Social Affairs, Population Division, *World Population Prospects 2024* (CC BY 3.0 IGO),
retrieved via the UN Population Division's R data package `wpp2024` 1.1-3
(`PPgp/wpp2024` at `2da7768ae64fc74105d3f9e98f9a74d37b62f99a`).

- `data/e0proj1dt.rda`: projections 2024–2100, one row per location and year. Columns
  `e0B`, `e0F`, `e0M`: life expectancy at birth for both sexes combined, females, males,
  the median of the UN's probabilistic projection (its "medium variant"). The row for
  **2025** is used. `e0B` is the UN's own combined figure, not an average of the two.
  (Estimates for 1950–2023 are in `e01dt.rda`; 2025 lies in the projection.)
- `data/UNlocations.txt`: `location_type` 4 marks the 237 countries and areas; location
  900 is the world.
- UN location codes (M49) are ISO 3166-1 numeric codes, which `countries.json` maps to
  alpha-2; Kosovo is the UN's code 412 (`tools/lib/m49.ts`).
- Result: 236 countries and areas (all 193 UN member states and 43 others; the UN lists
  the Holy See without a figure), plus the UN's own world figure, for each of the three
  series. Values are stored as published (four decimals) and shown with one.
- The `.rda` files are read by `tools/lib/rdata.ts` (bzip2, then R's XDR serialisation);
  nothing from the package is executed. The output was compared with `pyreadr`.

## Usage statistics

Like every demo on the site, the packaged page carries the site's tracker (added by
`scripts/build-demos.mjs` in the repository root; nothing in this folder loads it). It
sends anonymous events to the site's Mixpanel project. In local development
(`npm run dev`, `npm run preview`) there is no tracker and nothing is sent.

Sent for every demo, with no code here: `Demo.Page Viewed`, `Demo.First Interaction`,
`Demo.Page Left`, `Demo.Site Link Clicked` (the links to the homepage and to "See my
other projects") and `Demo.Outbound Link Clicked` (which covers the links to sources).

Sent by this page through `window.siteTrack` (the whole vocabulary is typed in
`src/ui/usage.ts`; each arrives as `Demo.<name>` with `demo: "world-statistics"`):

| Event | Properties |
|---|---|
| `Statistic Opened` | `statistic`, `kind`, `category`, `how` (`gallery`, `continue`, `newest`, `switcher`, `next`, `previous`, `link`, `history`), `series` for a statistic with filters |
| `Gallery Shown` | `how` (`link`, `back`, `history`), `statistics` (how many) |
| `Gallery Filtered` | `filter` (`category`, `search`), `category`, `where` (`gallery`, `switcher`) |
| `Switcher Opened` | `statistic` |
| `Filter Changed` | `statistic`, `dimension`, `option`, `series` |
| `Country Opened` | `country`, `from` (`map`, `ranking`, `highlight`, `neighbour`), `statistic`; `language` on the language map |
| `Ranking Expanded` | `expanded`, `statistic`; `language` on the language map |
| `Ranking Searched` | `statistic` (once per statistic) |
| `Home Country Set` | `statistic`, `how` (`chosen`, `reset`) |
| `Source Opened` | `statistic` (the line under the headline that leads to the source section) |
| `Share Link Used` | `from` (`masthead`, `share-section`), `outcome` (`shared`, `copied`), `statistic`, `series` |
| `Picture Saved` | `outcome` (`shared`, `saved`), `statistic`, `series` |
| `Intro Finished` | `outcome` (`completed`, `skipped`), `seconds` |
| `Error Shown` | `error` (`data-load`, `map-load`, `gallery-map`, `word-lists`, `picture`, `share-link`), `http_status`, `statistic` |
| `Language Selected` | language map: `language`, `how` (`detected`, `remembered`, `link`, `picker`, `country-language`, `offer`, `compare-from`), `via_country`, `metric`, `mode`; `basis` when detected; `picked` and `searched` for the picker |
| `Measure Changed` | language map: `metric`, `from` (`control`, `nudge`, `detail`), `language` |
| `Script Mode Changed` | language map: `mode`, `from` (`control`, `detail`, `ranking`), `language` |
| `Comparison Opened` | language map: `language`, `compared_language`, `from` (`ranking`, `highlight`, `detail`), `rank` |
| `How It Works Opened` | language map |

The values are statistic ids, category ids, option ids, language ids, country codes and
fixed words. What a visitor types into a search field (the gallery, the switcher, the
ranking, the language picker) is never sent, only that a search was made; it is also
kept out of the page address, which Mixpanel records. The country guessed from the time
zone and the country a visitor sets as theirs are not sent either. Mixpanel itself adds
the usual technical details (browser, device, screen size, referrer, the page address)
and an approximate location derived from the IP address, and keeps a random visitor id
in `localStorage`. A browser that sends "Do Not Track" is not tracked at all (Mixpanel's
default, which the site keeps).

The page says so under "Data and credits" ("Usage statistics"). Keep that paragraph,
this section and `src/ui/usage.ts` in step: what the page says must be what it sends.

## Language similarity

The first statistic of the atlas, and a kind of its own: a relation between languages,
not a number per country. Pick a language; every country takes the colour of its closest
national language.

| | |
|---|---|
| **Shared words** (metric W) | How much the few thousand most common words of two languages overlap, once spellings are reduced to a simplified alphabet. Exact matches only, or also near matches ("fuzzy"). |
| **Same-meaning words** (metric C) | For 207 basic concepts (the Swadesh list: *water*, *two*, *to eat* …), how close the two languages' words for the same concept are spelled. |
| **Romanised** (`translit`) | Every word is first converted to Latin letters, so all languages can be compared. |
| **Own script** (`native`) | Words are compared as written. Languages with different scripts have no score. |

On the page: the question is the picker ("How close is the world to …" opens one
searchable list of languages and countries); the language starts from
`navigator.languages`, or from the country of the time zone when the browser's language
has no data; the classes roughly double in width because the scores are heavily
right-skewed (3 / 6 / 12 / 25 / 50 % for identical words and 5 / 10 / 20 / 40 / 70 % for
the other two); countries that speak the selected language take the far end of the ramp
plus an outline; a change of language spreads as a wave from the countries that speak
it, a change of measure or script cross-fades; a detail shows the actual words. Its page
logic is `src/kinds/language.ts` on top of `src/ui/` and `src/core/`.

### Data contract

All files are UTF-8 JSON under `public/data/language-similarity/`, except the country
table `public/data/countries.json`, which every statistic of the atlas shares. Types for
every file are in `src/core/data.ts`;
`new DataLoader(import.meta.env.BASE_URL + 'data/language-similarity/')` fetches them.
`preview.json` (written by `build-data` and by `npm run build-preview`) is the map as a
gallery thumbnail: the colour class of every country seen from English.

#### Ids

- **Language ids** are BCP-47 style: `en`, `nb` (Norwegian Bokmål), `nn`, `pt`,
  `zh-Hans` (Chinese, Simplified), `zh-Hant` (Chinese, Traditional), `fil` (Filipino /
  Tagalog), `sr` (Serbian, in Latin script), `yue` (Cantonese) … The full list is
  `LANGUAGES` in `src/core/languages.ts`.
- **Country codes** are ISO 3166-1 alpha-2 as used by Unicode CLDR (`NO`, `US`, also `XK`
  for Kosovo and a few CLDR extras such as `EA`, `IC`).
- **Script codes** are ISO 15924 (`Latn`, `Cyrl`, `Arab`, `Hans`, `Hant`, `Jpan` …).
- **Script modes** are `translit` and `native`. **Metrics** (type `Metric`) are
  `words-exact`, `words-fuzzy` and `concepts`.

#### `languages.json`

Array, sorted by English name, of every language the map can name (126):

```ts
{ id: string, name: string, nativeName: string, script: ScriptCode,
  hasWords: boolean,      // takes part in metric W; words/<id>.json exists
  hasConcepts: boolean,   // takes part in metric C; present in concepts.json
  wordCount: number,      // words in words/<id>.json, 0 without
  conceptCount: number }  // concepts (of 207) with at least one word, 0 without
```

58 languages have words, 92 have concepts, 33 have neither. The last group is included on
purpose: countries reference them, so the map can say "Amharic — no data".

#### `countries.json`

Object keyed by country code (257 territories):

```ts
{ name: string,             // English name
  numeric: string | null,   // ISO 3166-1 numeric, zero-padded to 3 characters
  languages: string[] }     // language ids, most widely spoken first; may be empty
```

- `numeric` equals the feature `id` of the `world-atlas` TopoJSON (`countries-110m.json`,
  `countries-50m.json`). It is `null` for seven CLDR territories without an ISO number
  (`AC`, `CP`, `CQ`, `DG`, `EA`, `IC`, `TA`). Three world-atlas features have no `id` at
  all (Kosovo, N. Cyprus, Somaliland); match Kosovo to `XK` by name if wanted.
- Every id in `languages` exists in `languages.json`, with or without data.
- `languages` is empty for `AQ`, `CP` and `HM` (no population).

#### `scores.json`

```ts
{ languages: string[],     // ids with any data (93), in languages.json order
  words:    { translit: W, native: W },
  concepts: { translit: C, native: C } }

W = { exactRaw: Matrix, exact: Matrix, fuzzyRaw: Matrix, fuzzy: Matrix }
C = { raw: Matrix, calibrated: Matrix }
Matrix = (number | null)[][]   // [i][j] for languages[i], languages[j]
```

- All values are in [0, 1], rounded to 4 decimals. Every matrix is symmetric.
- **The map should use `exact`, `fuzzy` and `calibrated`.** These have the share expected
  by chance removed, so unrelated languages sit near 0. `exactRaw`, `fuzzyRaw` and `raw`
  are the uncorrected values, kept for explanation and debugging.
- `null` means "no score", for one of these reasons:
  - one of the languages has no data for the metric (the whole row and column are `null`,
    including the diagonal);
  - `native` mode and the two scripts are not comparable (see "Script groups" below);
  - metric C and the two languages have fewer than 100 concepts in common.
- The diagonal is 1 wherever the language has data for that metric and mode.
- For two Latin-script languages the `native` and `translit` values are identical.
- Use `pairScore(scores, metric, mode, a, b)` and `scoreMatrix(scores, metric, mode)`
  rather than indexing by hand.

#### `concepts.json`

```ts
{ glosses: string[207],                          // English, e.g. "water", "to eat"
  words:         { [languageId]: string[207][] },  // per concept: 0–3 cleaned spellings
  translitWords: { [languageId]: string[207][] } } // only "ja" and "lo"
```

- `words[id][c]` are the original spellings (lower-cased, except German and
  Luxembourgish) for concept `c`; an empty array means the language has no word for it.
- `translitWords` holds phonetic spellings that translit mode uses **instead of** `words`:
  Japanese kana (`みず` next to `水`), and a Latin transcription for Lao, which has no
  entry in `words` at all (so Lao has no native-mode concept score).
- `conceptList(concepts, language)` builds the object that `conceptScore` and
  `conceptExamples` take; it hides the two special cases.

#### `words/<id>.json`

One file per language with `hasWords`, to be loaded lazily (4–140 kB each, 55 kB on average):

```ts
{ id: string, script: ScriptCode,
  words: string }   // original spellings separated by single spaces, most frequent first
```

- `DataLoader.words(id)` / `wordListFromFile` turn it into `{ id, script, words: string[] }`.
- Keys are **not** stored. `keyListFor(list, mode)` recomputes them with the same code the
  build used and returns `{ keys, words }` (parallel arrays, at most 5000 entries). The
  stored words are exactly the union of what the two modes need; a test checks that this
  reproduces the build.

#### Functions for the UI

All exported from `src/core/index.ts`:

| Function | Use |
|---|---|
| `pairScore(scores, metric, mode, a, b)` | score of two languages, or `null` |
| `bestMatchForCountry(scores, country.languages, selectedId, metric, mode)` | `{ languageId, score }` of the country's best-scoring language, or `null` when none has a score. Ties go to the language listed first. |
| `sharedWordExamples(listA, listB, mode, limit, { fuzzy })` | the most frequent shared words (lowest combined rank), with both original spellings, keys and ranks. With `fuzzy: true` near matches come first (`exact: false`), then exact ones; every word appears once. `[]` when the scripts are not comparable. |
| `conceptExamples(conceptsA, conceptsB, mode, limit)` | closest concept pairs: gloss, both original words, keys, similarity. `Infinity` as limit returns all shared concepts. |
| `conceptScore(conceptsA, conceptsB, mode)` | recomputes metric C for a pair (`raw`, `baseline`, `calibrated`, `shared`) |
| `wordKey(word, script, mode)` | the comparison key of a word |
| `SIMPLIFY_LATIN_STEPS`, `LATIN_LETTER_FOLDS`, `SIMPLIFIED_ALPHABET_RULES`, `FOLD_NATIVE_NOTES`, `ARABIC_LETTER_FOLDS` … | the normalisation rules, for display |
| `SCRIPTS`, `sameScriptGroup(a, b)` | script names; whether two scripts are comparable natively |

### Method

#### Languages and countries

The language universe is every language with a frequency list, plus every country
language with a Swadesh list, plus the remaining country languages (named, never scored).

A country's languages are the ones Unicode CLDR marks `official` or `de_facto_official`
for it (`official_regional` does not count), ordered by share of the population; if there
is none, the single most widely spoken language. CLDR codes are mapped to our ids through
the language table (`no` and `nb` → `nb`; `zh` → `zh-Hans`; `zh_Hant` → `zh-Hant`;
`sr`, `sr_Latn` → `sr`; `az_Cyrl` → `az`; …) and duplicates are dropped.

#### Keys

Both metrics compare **keys**, not spellings.

- `romanize(word)`: [`any-ascii`](https://github.com/anyascii/anyascii), lower-cased.
- `simplifyLatin(word)`: lower-case → strip diacritics (NFD) → fold special letters
  (æ→ae, ø→o, œ→oe, ß→ss, đ/ð→d, þ→th, ł→l, ı→i, …) → drop everything but a–z → merge
  look-alike spellings (`ck`,`c`,`q`→`k`; `ph`→`f`; `w`→`v`; `y`→`i`; `z`→`s`; `x`→`ks`)
  → collapse doubled letters.
- `foldNative(word, script)`: the word stays in its script; only spelling noise goes.
  Cyrillic: stress accents, ё→е. Greek: accents, ς→σ. Arabic script: short-vowel marks
  and tatweel, plus the letter variants that Arabic, Persian and Urdu encode differently
  (ی/ي, ک/ك, hamza carriers, ة→ه). Hebrew: niqqud. Abugidas, Hangul, Han: nothing (vowel
  signs are spelling). **Latin: the same as the translit key**, so both modes agree.
- translit key = `simplifyLatin(romanize(word))`; native key = `foldNative(word, script)`.

**Script groups.** Native mode compares two languages only when their scripts are in the
same group. Each script is its own group, except that `Hans`, `Hant` and `Jpan` share one:
Simplified Chinese, Traditional Chinese and Japanese have thousands of characters in
common. No conversion between Simplified and Traditional is applied in native mode, which
is why Simplified–Traditional is about 0.46 natively and 0.81 romanised.

#### Metric W: shared words

Per language (`tools/build-data.ts`, `tools/frequency.ts`, `src/core/words.ts`):

1. Read the subtitle frequency list (most frequent word first, with counts).
2. Chinese only: keep words written entirely in the everyday character set of the list
   (GB 2312 for Simplified, Big5 level 1 for Traditional). This removes words in the other
   character set and text decoded with the wrong encoding (3 % and 5 % of the tokens).
3. Latin-script lists except English: **remove untranslated English.** If a share ε of a
   corpus is English text, every English word shows up at about ε times its English
   frequency. ε is estimated as the median of that ratio over the 100 most common English
   words (between 0 and 1.1 % depending on the language); words that also occur in the English
   list and are no more frequent than 30·ε times their English frequency are dropped.
   Words the language really uses are far above that line.
4. Drop tokens with digits or punctuation (clitic fragments such as `'s`, `l'`) and tokens
   not written in the language's script (Latin words inside the Russian list, Thai
   mojibake).
5. **Keep the common words only:** stop where the words so far account for 95 % of the
   running words. This matters for Vietnamese, whose words are single syllables: about 800
   syllables cover 95 % of the text and the next 4000 "words" are almost all film
   character names. It also trims the lists from very small corpora.
6. **Remove international noise:** keys that are among the top keys of at least a quarter
   of all languages (753 keys: `john`, `maria`, `okay`, `amerika`, `taksi`, and short
   strings that exist everywhere by coincidence). No language family is that large (the
   biggest, Slavic, has 11 of 58 lists), so such a key says nothing about who is close to
   whom.
7. Compute keys; drop keys that are too short; keep the first occurrence of each key; keep
   the first 5000 keys. Minimum length: 3 letters in translit mode and for native
   alphabets and abjads (the number of possible keys must comfortably exceed the list
   size, otherwise matches are coincidences between particles); 3 code points for
   abugidas; 2 syllable blocks for Hangul; 1 character for Han (a character is a morpheme,
   not a sound), but 2 for kana-only tokens, which also discards the single-kana
   fragments of the poorly tokenised Japanese list.
8. A list with fewer than 500 keys is not used (Sinhala: the upstream list has lost every
   word with a vowel sign).

Lists shorter than 5000 keys: Vietnamese 572, Urdu 2011, Breton 2718, Kazakh 3758,
Hindi 3932, Japanese 4121, Filipino 4466, Afrikaans 4605 (translit).

Scores for lists KA, KB:

- **`exactRaw`** = |KA ∩ KB| / min(|KA|, |KB|).
- **`fuzzyRaw`**: a key also counts as shared when the other list has a key within a small
  Levenshtein distance: 0 for keys shorter than 5 letters, 1 for 5–8 letters, 2 from 9
  letters; the shorter key of a pair decides. With mA = keys of A that have a match in B
  and mB the reverse, `fuzzyRaw` = min(1, (mA + mB) / (2·min(|KA|, |KB|))): the exact
  formula with the intersection replaced by the mean of the two directed counts. Matching
  uses a deletion-neighbourhood index (the SymSpell idea, stored as sorted hashes), and
  every candidate is verified with a real edit distance.
- **Chance baseline.** Short words coincide by chance, and with near matches much more so.
  For each language a *pseudo-lexicon* is generated: as many made-up words as the list
  has, drawn letter by letter from the list's own statistics (each letter given the two
  before it). It sounds like the language but means nothing. The baseline b of a pair is
  the same score computed against pseudo-lexicons (A vs pseudo-B and pseudo-A vs B, four
  seeded replicas each), and **`exact`** / **`fuzzy`** = max(0, (raw − b) / (1 − b)).
  Reversing the keys, the obvious alternative, was tried first; it underestimates chance
  because reversed words lose the sound structure (unrelated pairs stayed at 0.02–0.07
  fuzzy, against 0.00–0.03 now).
  No baseline is applied to Han characters compared natively: characters are units of
  meaning, and a generator trained on one- and two-character words just reproduces them.

#### Metric C: same-meaning words

Source: the PanLex Swadesh-207 lists. They are a union of many dictionaries and need
cleaning (`src/core/panlex.ts`): entries with digits, symbols or internal capitals
(phonetic codes like `yEi`, `d3`, `%boku`), grammatical notes (`1 sg.`), bracketed
glosses, affix hyphens, leaked HTML and words in the wrong script are removed or
stripped; Latin look-alike letters inside Cyrillic words are repaired; `to eat` style
infinitive particles are dropped; spellings that differ only in case or optional marks
count once. Single words are preferred, phrases of up to three words are the fallback
(Vietnamese, Persian compound verbs). At most three synonyms are kept per concept: where
the language has a frequency list, the most frequent ones, and synonyms the frequency
list has never seen are dropped (that removes most stray entries); otherwise the first
three in PanLex order.

Special cases: the Mandarin list mixes both character sets and is converted into one
Simplified and one Traditional list (OpenCC); the Serbian list is Cyrillic and is
transliterated to Serbian Latin; Japanese and Lao use phonetic lists in translit mode
(see `concepts.json`).

For two languages, over the concepts both have a word for (at least 100, else `null`):

- similarity of a concept = max over the synonym pairs of
  1 − levenshtein(a, b) / max(|a|, |b|), on keys;
- **`raw`** = mean over the shared concepts;
- baseline b = the same mean between words of *different* concepts (concept i against
  concept i ± k for k ∈ {17, 37, 59, 83, 101}), i.e. how alike two random words of these
  languages are;
- **`calibrated`** = max(0, (raw − b) / (1 − b)).

### Known limitations

- **Subtitles are not a balanced corpus.** The word lists come from film and TV
  subtitles, mostly translated from English. Names that survive the noise filter (those
  used in fewer than a quarter of the lists), transliterated names in non-Latin lists and
  English loanwords raise the scores of unrelated pairs a little: expect a floor of about
  0.00–0.02 (`exact`) and 0.00–0.03 (`fuzzy`) rather than exactly 0.
- **Names in non-Latin lists.** A name written in Arabic or Devanagari letters romanises
  differently from its Latin spelling, so it escapes the noise filter and matches only
  other lists in the same script. Hebrew–Persian (0.04 exact, 0.09 fuzzy) and
  Hindi–Telugu (0.07, 0.12) are inflated by this.
- **Filipino–English** (0.09 exact) is real code-switching plus leaked sound descriptions.
- **Romanisation is crude.** any-ascii gives Han characters toneless Mandarin readings,
  also in Japanese and Cantonese; Arabic and Hebrew stay without vowels; Indic scripts
  lose the inherent vowel (नहीं → `nhim`). Consequences: Hindi–Urdu, the same spoken
  language, scores only 0.05 exact; Japanese–Chinese shared *words* score 0.26 exact
  romanised because words written with the same kanji get the same (Chinese) reading,
  while Japanese–Chinese same-meaning words, read from kana, score 0.03; Cantonese–
  Mandarin same-meaning words score 0.71 because both are read as Mandarin.
- **The simplified alphabet is blunt** (`c` is always `k`, diacritics always go):
  Norwegian *ikke* and English *ice* get the same key, and Romanian *văd* matches Swedish
  *vad*. The chance baseline absorbs most of this, not all.
- **Tokenisation.** Thai subtitles are split at spaces, so many "words" are phrases;
  Japanese is split into stems and single characters; Vietnamese into syllables. Their
  word scores are less reliable than the others.
- **Small corpora.** Kazakh, Armenian, Breton, Filipino, Telugu and Tamil lists come from
  under 150 000 running words, so their tails are noisy.
- **PanLex is noisy too.** Phonetic respellings (`yeg` next to `jeg`) and wrong senses
  (`the` listed under *one*) survive cleaning. They enter the baseline as well, so the
  effect on scores is small, but they can show up as odd examples.
- **Persian** has only 121 of 207 concepts in its own script (the rest of the list is
  romanised), Lao has only a transcription.
- **One language per id.** Serbian is treated as Latin-script only; Norwegian `no` is
  Bokmål; Chinese `zh` is Mandarin in Simplified characters.
- **Not covered.** No data at all for 33 country languages (Amharic, Nepali, Somali,
  Pashto, Sinhala, Swiss German, most Bantu languages …). Countries where no listed
  language has concept data: Bhutan, Ethiopia, Greenland, Maldives, Nepal. Additionally
  without word data: Azerbaijan, Cambodia, Faroe Islands, Laos, Mongolia, Myanmar,
  Tajikistan, Turkmenistan, Uzbekistan.
- **Stemming was evaluated and not used.** Snowball stemmers exist for 22 of the 58
  languages. Applied to those, related pairs with stemmers move closer (Norwegian–Swedish
  0.22 → 0.38, Spanish–Italian 0.10 → 0.26), but pairs with a stemmer on one side only
  collapse (Russian–Ukrainian 0.48 → 0.09, Czech–Slovak 0.43 → 0.14), rankings change for
  that reason alone (Galician, which has no stemmer, drops from 1st place to below 10th for
  Spanish), and short stems collide
  (Finnish–Turkish 0.00 → 0.05).

## Credits and licences

- **Life expectancy:** United Nations, Department of Economic and Social Affairs,
  Population Division (2024). *World Population Prospects 2024, Online Edition.*
  [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). Retrieved via the
  UN Population Division's R data package [wpp2024](https://github.com/PPgp/wpp2024),
  version 1.1-3, at commit `2da7768`.
- **CO₂ emissions:** Global Carbon Project, *Global Carbon Budget 2026*, national fossil CO₂
  emissions dataset 2026v11: Andrew, R. M., & Peters, G. P. (2026), *The Global Carbon
  Project's fossil CO2 emissions dataset (2026v11)*, Zenodo,
  [doi:10.5281/zenodo.23667912](https://doi.org/10.5281/zenodo.23667912); described in
  Friedlingstein et al., *Global Carbon Budget 2025*, Earth Syst. Sci. Data 18, 3211–3288
  (2026). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Per person: divided by
  UN *World Population Prospects 2024* population (CC BY 3.0 IGO). Retrieved via
  [Our World in Data's co2-data](https://github.com/owid/co2-data) at commit `22d9a01`;
  the staged tables and their notes are in `sources/co2-emissions/`.
- **Electricity generation:** Ember, *Yearly Electricity Data* (December 2026 update),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retrieved via DataHub's
  [electricity-mix](https://github.com/datasets/electricity-mix) (an unchanged copy of Ember's
  file) at commit `e19aa8c`. Per person: UN *World Population Prospects 2024* population
  (CC BY 3.0 IGO) via the wpp2024 R package at `2da7768`. Staged in `sources/electricity-generation/`.
- **Median age:** United Nations, Department of Economic and Social Affairs, Population
  Division (2024). *World Population Prospects 2024, Online Edition*, with the January 2026
  interim update for Togo. [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/).
  The UN's own files, retrieved via DataHub's
  [world-population-prospects](https://github.com/datasets/world-population-prospects)
  archive (byte-identical copies) at commit `1e906c9`. Staged in `sources/median-age/`.
- **House price changes:** Bank for International Settlements, *Selected residential
  property prices*, compiled from national sources (central banks and statistics offices),
  used under the [BIS Terms of Permitted Use of Statistics](https://www.bis.org/terms_statistics.htm)
  (free use with the BIS cited as the source). Retrieved via DataHub's
  [house-prices-global](https://github.com/datasets/house-prices-global) at commit
  `030955e`. Staged in `sources/house-prices/`.
- **Road traffic deaths:** World Health Organization, *Global Health Estimates 2019*, road
  traffic mortality rate per 100,000 population (SDG indicator 3.6.1),
  [data.who.int](https://data.who.int/indicators/i/B9D9E6A),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retrieved via the World Bank's
  World Development Indicators (SH.STA.TRAF.P5), from
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/traffic-deaths/`.
- **Internet access:** International Telecommunication Union (ITU), *World
  Telecommunication/ICT Indicators Database*, individuals using the Internet (SDG indicator
  17.8.1), as republished in the World Bank's World Development Indicators (IT.NET.USER.ZS,
  updated 11 November 2026), which the World Bank labels
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and asks to be cited to the ITU.
  The ITU's own website terms are narrower (personal, educational or non-commercial use);
  see "Licence: read this" in `sources/internet-access/SOURCE.md`. Retrieved via DataHub's
  [internet-users-by-country](https://github.com/datasets/internet-users-by-country) archive
  (the World Bank's API response) at commit `1511852`. Staged in `sources/internet-access/`.
- **Income per person:** World Bank, *World Development Indicators*, series NY.GNP.PCAP.PP.CD,
  NY.GDP.PCAP.PP.CD and NY.GNP.PCAP.CD (bulk file of October 2026),
  [data.worldbank.org](https://data.worldbank.org/indicator/NY.GNP.PCAP.PP.CD),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Purchasing power parities from
  the International Comparison Program 2021. Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/income/`.
- **Access to electricity:** World Bank, *Global Electrification Database* (SDG indicator
  7.1.1), as published in the World Development Indicators, series EG.ELC.ACCS.ZS,
  EG.ELC.ACCS.UR.ZS and EG.ELC.ACCS.RU.ZS (bulk file of October 2026),
  [data.worldbank.org](https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/electricity-access/`.
- **Poverty:** World Bank, *Poverty and Inequality Platform*
  ([pip.worldbank.org](https://pip.worldbank.org/)), poverty headcount ratios at $3.00, $4.20
  and $8.30 a day (2021 PPP), as republished in the World Development Indicators (SI.POV.DDAY,
  SI.POV.LMIC, SI.POV.UMIC, bulk file of October 2026),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Built from household surveys of
  national statistics offices and, for most high-income countries, the Luxembourg Income Study.
  Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/extreme-poverty/`.
- **Income inequality:** World Bank, *Poverty and Inequality Platform*, Gini index, as
  published in the World Development Indicators (SI.POV.GINI, bulk file of October 2026),
  [pip.worldbank.org](https://pip.worldbank.org/),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); high-income countries computed by
  the World Bank from the Luxembourg Income Study database. Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/income-inequality/`.
- **Child mortality:** United Nations Inter-agency Group for Child Mortality Estimation (UN
  IGME: UNICEF, WHO, World Bank Group, UN DESA Population Division), child mortality
  estimates for 2024, under-five and infant mortality rates,
  [childmortality.org](https://childmortality.org/), as republished in the World Bank's World
  Development Indicators (SH.DYN.MORT, SP.DYN.IMRT.IN), which labels them
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/child-mortality/`.
- **Fertility rate:** United Nations, Department of Economic and Social Affairs, Population
  Division, *World Population Prospects 2024* (CC BY 3.0 IGO), indicator TFR (total fertility
  rate), estimates for 2023, with the January 2026 interim update for Togo. Retrieved via
  DataHub's [world-population-prospects](https://github.com/datasets/world-population-prospects)
  archive (byte-identical UN files) at commit `1e906c9`. Staged in `sources/fertility-rate/`.
  The reference figures are national and Eurostat rates for 2023 as compiled in the World
  Bank's World Development Indicators (SP.DYN.TFRT.IN, CC BY 4.0).
- **Immigrants:** United Nations, Department of Economic and Social Affairs, Population
  Division, *International Migrant Stock 2024*, as republished in the World Bank's World
  Development Indicators (SM.POP.TOTL.ZS, SM.POP.TOTL), which labels it
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/immigrants/`.
- **Women in parliament:** Inter-Parliamentary Union (IPU), *Monthly ranking of women in
  national parliaments*, IPU Parline (SDG indicator 5.5.1a),
  [data.ipu.org](https://data.ipu.org/women-ranking/), as republished in the World Bank's World
  Development Indicators (SG.GEN.PARL.ZS), which labels it
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The IPU's own data
  site carries CC BY-NC-SA 4.0, the stricter licence, which the page names and under which
  this map's figures are shared; see "Licence: read this" in
  `sources/women-in-parliament/SOURCE.md`. Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/women-in-parliament/`.
- **Tobacco use:** World Health Organization, *WHO global report on trends in prevalence of
  tobacco use 2000–2024 and projections 2025–2030* (2025) and Global Health Observatory (SDG
  indicator 3.a.1), as republished in the World Bank's World Development Indicators
  (SH.PRV.SMOK, SH.PRV.SMOK.FE, SH.PRV.SMOK.MA), which labels them
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the WHO's reports
  themselves are CC BY-NC-SA 3.0 IGO. Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/tobacco/`.
- **Forest:** Food and Agriculture Organization of the United Nations (FAO), *Global Forest
  Resources Assessment 2025* data ([FAOSTAT](https://www.fao.org/faostat/en/#data/RL), Land Use),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), as republished in the
  World Bank's World Development Indicators (AG.LND.FRST.ZS, AG.LND.FRST.K2). Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/forest-area/`.
- **University degrees:** UNESCO Institute for Statistics (UIS), educational attainment
  ([databrowser.uis.unesco.org](https://databrowser.uis.unesco.org/)), as republished in the World
  Bank's World Development Indicators (SE.TER.CUAT.BA.ZS, .FE.ZS, .MA.ZS), which labels it
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The UIS's own terms are
  CC BY-SA 4.0, the stricter licence, which the page names and under which this map's
  figures are shared; see "Licence: read this" in `sources/university-degrees/SOURCE.md`. Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/university-degrees/`.
- **Population:** United Nations, Department of Economic and Social Affairs, Population
  Division (2024). *World Population Prospects 2024, Online Edition*, with the January 2026
  interim update for Togo. [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/).
  The UN's own files, retrieved via DataHub's
  [world-population-prospects](https://github.com/datasets/world-population-prospects)
  archive at commit `1e906c9`. Staged in `sources/population/`.
- **Unemployment:** International Labour Organization, *ILO modelled estimates (ILOEST)*,
  ILOSTAT, as republished in the World Bank's World Development Indicators (SL.UEM.TOTL.ZS,
  .FE.ZS, .MA.ZS). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (the ILO's
  licence for its datasets and the World Bank's label agree). Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/unemployment/`.
- **Maternal deaths:** WHO, UNICEF, UNFPA, World Bank Group and UNDESA/Population Division
  (2025), *Trends in maternal mortality estimates 2000 to 2023*, as republished in the World
  Bank's World Development Indicators (SH.STA.MMRT). The estimates are
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) on WHO's data portal and in the
  World Bank's copy; the report is CC BY-NC-SA 3.0 IGO. Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/maternal-mortality/`.
- **Health spending:** World Health Organization, *Global Health Expenditure Database*
  (December 2025), as republished in the World Bank's World Development Indicators
  (SH.XPD.CHEX.PP.CD, SH.XPD.CHEX.GD.ZS), which labels it
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the GHED portal states no licence
  of its own (see `sources/health-spending/SOURCE.md`). Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/health-spending/`.
- **Remittances:** World Bank, *World Development Indicators*, personal remittances received
  (BX.TRF.PWKR.DT.GD.ZS, BX.TRF.PWKR.CD.DT), staff estimates based on IMF balance of payments
  data, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retrieved via
  [open-numbers' copy](https://github.com/open-numbers/ddf--world_bank--world_development_indicators)
  at commit `4252d91`. Staged in `sources/remittances/`.
- **Reading the R data files (build time):** [bz2](https://github.com/sheetjs/bz2) (MIT).
- **Word frequencies:** [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by
  Hermit Dave, content licensed
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), generated from the
  [OpenSubtitles 2018](https://opus.nlpl.eu/OpenSubtitles2018.php) corpus (P. Lison and
  J. Tiedemann, 2016, *OpenSubtitles2016: Extracting Large Parallel Corpora from Movie
  and TV Subtitles*, LREC). `public/data/language-similarity/words/` and the word-score matrices are derived
  from it and are shared under the same licence.
- **Swadesh lists:** PanLex Swadesh Corpus, January 2017, edited by Jonathan Pool,
  published by PanLex, a project of The Long Now Foundation;
  [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/); obtained from
  [nltk_data](https://github.com/nltk/nltk_data). Suggested citation: David Kamholz,
  Jonathan Pool and Susan M. Colowick (2014). *PanLex: Building a Resource for Panlingual
  Lexical Translation.* Proceedings of the Ninth International Conference on Language
  Resources and Evaluation (LREC), pp. 3145–50.
- **Countries, official languages, territory names and codes:**
  [Unicode CLDR](https://cldr.unicode.org/) 49 via
  [cldr-json](https://github.com/unicode-org/cldr-json). Copyright © Unicode, Inc.; used
  under the [Unicode License v3](https://www.unicode.org/license.txt).
- **Map geometry (for the UI):** [Natural Earth](https://www.naturalearthdata.com/)
  (public domain) via [world-atlas](https://github.com/topojson/world-atlas) (ISC).
- **Typefaces:** [Gentium Book Plus](https://software.sil.org/gentium/) by SIL
  International and [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk)
  by Schibsted, both SIL Open Font License 1.1, via [Fontsource](https://fontsource.org/).
- **Colours:** magma, by Stéfan van der Walt and Nathaniel Smith for matplotlib (CC0),
  as published in [d3-scale-chromatic](https://github.com/d3/d3-scale-chromatic) (ISC).
- **Time zones:** [countries-and-timezones](https://github.com/manuelmhtr/countries-and-timezones)
  (MIT), built from the IANA time zone database (public domain); used at build time to
  write `src/ui/timezones.generated.ts`.
- **Libraries:** [any-ascii](https://github.com/anyascii/anyascii) (ISC) for
  romanisation; [d3-geo](https://github.com/d3/d3-geo),
  [topojson-client](https://github.com/topojson/topojson-client) and
  [topojson-simplify](https://github.com/topojson/topojson-simplify) (ISC) for the map;
  at build time [OpenCC](https://github.com/nk2028/opencc-js)
  (MIT / Apache-2.0) for Simplified ↔ Traditional conversion and
  [fflate](https://github.com/101arrowz/fflate) (MIT) to read the PanLex zip.
