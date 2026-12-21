# Income inequality → Gini index — source notes

**What it is:** the Gini index of income or consumption per person in each country, from the
latest national household survey: 0 if everyone had the same, 100 if one person had it all.

## Source (primary)
- **Producer:** World Bank, **Poverty and Inequality Platform (PIP)**, https://pip.worldbank.org/.
  The World Bank computes the index from household survey data "obtained from government
  statistical agencies and World Bank country departments. Data for high-income economies are
  mostly from the Luxembourg Income Study database" (WDI source note for SI.POV.GINI).
- **Published in:** World Bank **World Development Indicators**, series **SI.POV.GINI** "Gini
  index", topic "Poverty: Income distribution", unit %, bulk file of October 2026.
  Indicator page: https://data.worldbank.org/indicator/SI.POV.GINI.
- **Licence:** **CC BY 4.0** (`license_type: CC BY-4.0` in the WDI metadata for this series;
  the World Bank is the producer, so there is no third-party restriction).
- **Citation:** *World Bank, Poverty and Inequality Platform: Gini index, via World Bank, World
  Development Indicators (SI.POV.GINI), CC BY 4.0.*

## Retrieved via
- open-numbers/ddf--world_bank--world_development_indicators, commit
  `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official
  WDI_CSV.zip, 2026-10-14; the same commit as `../income/` and `../traffic-deaths/`).
  Retrieved 2026-12-21 from raw.githubusercontent.com:
  - `datapoints/ddf--datapoints--si_pov_gini--by--economy--year.csv`
    sha256 `4aea31dca6ffcfb72da22b2f60f004d6c964de8cfd90905d006c8cb11d529e0c`
  - `ddf--entities--economy--country.csv`
    sha256 `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
  - `ddf--concepts--continuous.csv` (the metadata quoted here)
    sha256 `4d2fafe7196db67d9a47f7f86968576f18cadb709a75cbdd5c4339532b559906`
- The conversion only pads values to 10 decimals; `fetch.py` strips trailing zeros
  (`_trim_ddf` in `../../backlog/_scripts/common.py`), so the values are the World Bank's one
  decimal.
- pip.worldbank.org and api.worldbank.org are not reachable from the staging machine.

## Reference year
**Latest survey year per country, 2015–2025.** The Gini index exists only for survey years, so
a single year is impossible. Countries per year: 2015: 4, 2016: 5, 2017: 8, 2018: 8, 2019: 10,
2020: 8, 2021: 23, 2022: 20, 2023: 39, 2024: 22, 2025: 4 (151 in all). The cut-off 2015 keeps
the figures to about the last ten years; 20 countries whose latest survey is older are left out
(Trinidad and Tobago 1992, Guyana 1998, Turkmenistan 1998, Azerbaijan 2005, Venezuela 2006,
Papua New Guinea 2009, Jordan 2010, Tuvalu 2010, Congo Rep. 2011, Algeria 2011, Solomon
Islands 2012, Haiti 2012, Nauru 2012, Samoa 2013, Micronesia 2013, Morocco 2013, Sudan 2014,
Timor-Leste 2014, Yemen 2014, Nicaragua 2014). With 2014 the count would be 155, with 2010
165.

## World figure
None. WDI carries **no aggregate** (world, region or income group) for SI.POV.GINI; `fetch.py`
asserts it. The metadata explains why: "country-level Gini coefficients cannot be aggregated
into regional or global Gini's". `aggregates.csv` therefore has only its header.

## Series / filters
- `gini-index` (index points, 0–100, one decimal). No filters.

## Caveats (from the WDI metadata, "Limitations and exceptions" and "Methodology")
- "The surveys can differ in many respects, including whether they use income or consumption
  expenditure as the living standard indicator. The distribution of income is typically more
  unequal than the distribution of consumption." "Wherever possible, consumption has been used
  rather than income." High-income economies are "calculated directly from the Luxembourg
  Income Study database". The mirror does not flag which welfare measure each survey uses.
- "The distribution data have been adjusted for household size, providing a more consistent
  measure of per capita income or consumption." National offices often publish other Ginis
  (Eurostat: equivalised disposable income), so national figures differ.
- "Data are not strictly comparable across countries or even across years within a country."
- "The year reflects the year in which the underlying household survey data were collected or,
  when the data collection period bridged two calendar years, the year data collection started."
- The World Bank counts economies with a Gini above 40 as having high inequality
  ("Development relevance").

## Recommended footnotes
- Name the survey year of each country (the page does in each detail).
- Say that income and consumption surveys are mixed and that consumption looks more equal.
- No world average.

## Alternatives considered
- Eurostat EU-SILC, OECD Income Distribution Database, LIS Key Figures: equivalised disposable
  income, regional only. Good references in principle, not the same concept, and not
  reachable from the staging machine.
- World Inequality Database: pre-tax national income from tax data, a different concept.
- Our World in Data's inequality pages: the same PIP figures via an aggregator.
