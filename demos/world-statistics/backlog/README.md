# Statistics backlog

Statistics that are researched and staged but not yet on the page. Each folder is a
staged folder in the format described in "How to add a statistic" in `../README.md`
(`SOURCE.md`, `CHECKS.md`, `fetch.py`, `aggregates.csv`, `data/<series>.csv`). The scripts
were written outside this repository; their absolute paths (`/home/claude/data-staging/…`)
refer to that working copy, and `_scripts/` holds their shared helpers. Nothing here is
built or served: a statistic goes live only when it is copied to `../sources/<id>/` and
added through the recipe.

One statistic is added per week, in the order below, by a pull request the owner
approves. When one is added, delete its folder here in the same pull request and tick it
off in this list.

## Queue

| # | Folder | Statistic | Primary source | Status |
|---|---|---|---|---|
| 1 | ~~`co2-emissions`~~ | CO₂ emissions, by fuel (all, coal, oil, gas, cement, flaring) and total or per person | Global Carbon Project, Global Carbon Budget 2026 | added 2026-12-07; now `../sources/co2-emissions/` |
| 2 | ~~`electricity-generation`~~ | Electricity generation, by source, as TWh, share of the mix or kWh per person | Ember, Yearly Electricity Data | added 2026-12-07; now `../sources/electricity-generation/` |
| 3 | ~~`median-age`~~ | Median age | UN Population Division, World Population Prospects 2024 | added 2026-12-07; now `../sources/median-age/` |
| 4 | ~~`income`~~ | Income per person (GNI per person, PPP, as the default) | World Bank, World Development Indicators | added 2026-12-14, with the GDP series restaged as `NY.GDP.PCAP.PP.CD` so that the IMF figures check it like for like; now `../sources/income/` |
| 5 | ~~`internet-access`~~ | Share of people using the internet | ITU, via World Development Indicators | added 2026-12-14; now `../sources/internet-access/`. The licence question (the World Bank labels its copy CC BY 4.0; ITU's own terms allow non-commercial use only) is set out in its `SOURCE.md`; on 2026-12-21 the owner chose to rely on the World Bank's CC BY 4.0 label and cite the ITU. |
| 6 | ~~`traffic-deaths`~~ | Road traffic deaths per 100,000 people | WHO estimates, via World Development Indicators | added 2026-12-07; now `../sources/traffic-deaths/` |
| 7 | ~~`house-prices`~~ | House prices, change since 2010, inflation-adjusted | Bank for International Settlements | added 2026-12-07; now `../sources/house-prices/` |
| 8–12 | — | Population; unemployment; maternal deaths; health spending; remittances | UN WPP 2024; ILO; UN MMEIG; WHO GHED; World Bank | researched and staged directly in `../sources/<id>/` on 2026-12-29 (the queue was empty but for the blocked three), added together at the owner's request |

Blocked until the owner provides a file (see each `SOURCE.md` for the exact download):
`electricity-prices` (Eurostat, Europe only), `gas-prices` (EU Weekly Oil Bulletin and
Eurostat, Europe only), `ai-usage` (Eurostat survey, Europe only). Skip these; never
substitute a weaker source.

## Rules

- The source of a statistic is the body that produced the numbers. A mirror is only
  "retrieved via". Never Wikipedia, Wikidata, news articles, listicles or infographics,
  neither for data nor for a cross-check.
- Read `SOURCE.md` and `CHECKS.md` in full before adding a statistic; carry their caveats
  and recommended footnotes into the entry.
- If a check in `CHECKS.md` looks wrong, or the build tool reports a problem that the
  recipe does not settle, stop and say so in the pull request rather than guessing.
