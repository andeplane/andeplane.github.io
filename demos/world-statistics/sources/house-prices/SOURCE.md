# House prices — source notes (PARTIAL: price *changes*, not price levels)

**What the owner asked for:** mean house price, both as a level and adjusted for income/GDP.
**What can honestly be mapped with open data:** how much residential property prices have changed (inflation-adjusted or nominal) since 2010 and over the last year, for 57 countries. **No open, cross-country comparable dataset of house-price levels exists.** Details below.

## Why levels and price-to-income levels are blocked
| candidate | what it has | why not usable |
|---|---|---|
| Numbeo (price per m², price-to-income) | levels, about 100 countries | crowd-sourced. Numbeo sells data licences and its terms restrict reuse. I did not find a permission that would cover republishing the data on a map, so treat it as proprietary |
| Global Property Guide (price per m²) | levels, about 70 countries | commercial site, no open licence found |
| UBS Global Real Estate Bubble Index | about 25 cities | proprietary, cities only |
| OECD Analytical House Price database (real prices, price-to-income, price-to-rent) | **indices** (2015 = 100), about 45 countries | CC BY 4.0, but an index measures change within a country and cannot compare levels between countries. oecd.org is not reachable from here |
| Eurostat HPI (prc_hpi_q) and national statistics offices | indices | same problem. ec.europa.eu is not reachable |
| BIS residential property prices (staged) | indices and year-on-year changes, about 60 countries | the best open, reachable source of *changes* |

If the owner still wants "adjusted for income": the OECD price-to-income *index* (2015 = 100) shows whether housing became more or less affordable relative to incomes *within* each country. To use it, download it by hand from OECD Data Explorer, dataset "Analytical house prices indicators" (DSD_AN_HOUSE_PRICES), as CSV under CC BY 4.0, into `_downloads/oecd-house/`. It still cannot rank countries by absolute affordability.

**Recommendation:** rename the statistic **"House prices: change since 2010 (inflation-adjusted)"**, with a filter for {Real (default), Nominal} × {Since 2010, Last 12 months}, and a coverage note ("57 countries with official residential property price indices").

## Source (primary)
- **Producer:** Bank for International Settlements (BIS), **Selected residential property prices** (dataflow `BIS:WS_SPP(1.0)`), compiled by the BIS from national sources (central banks and statistical offices). The BIS chooses one representative series per country, following the Handbook on Residential Property Prices. Real series are nominal series deflated by the CPI.
- Quarter used: **2025-Q4** for all 57 countries (latest quarters in this copy: 2026-Q1 has 60 areas, 2026-Q2 has 59, and 2025-Q4 has all 61 areas including 4 aggregates).
- **Licence:** BIS *Terms of Permitted Use of Statistics* (https://www.bis.org/terms_statistics.htm): use is "unrestricted, provided that … if the statistics are reproduced, the BIS must be cited … as the source". Use must not imply BIS endorsement, and the statistics must not be used to charge users extra. This is not a CC licence, but it permits republishing on a free website with attribution.
- **Citation:** *Bank for International Settlements, Selected residential property prices (WS_SPP), retrieved 2026-12-07; national sources as documented by the BIS.*

## Retrieved via
- DataHub repo **github.com/datasets/house-prices-global**, commit `030955e53e364376294865108132d0226f169cca`, files `data/{real,nominal}_{index,year}.csv`. Its `scripts/process.py` downloads `https://stats.bis.org/api/v2/data/dataflow/BIS/WS_SPP/1.0?format=csv&labels=both`, splits it into four files, converts "2025-Q4" to "2025-12-31", and copies `OBS_VALUE` verbatim. There are no other transformations. (The repo's `archive/WS_SPP_csv_col.csv` is an older snapshot ending in 2023-Q3 and is not used.)
- stats.bis.org is not reachable from here, so the copy could not be compared with the API directly.

## Series staged (`data/`)
| series-id | unit | BIS key |
|---|---|---|
| house-prices-real-index-2010 | index, 2010 = 100, CPI-deflated (so 158 = prices 58% above 2010 in real terms) | Q:cc:R:628 |
| house-prices-real-yoy-pct | % change on a year earlier, CPI-deflated | Q:cc:R:771 |
| house-prices-nominal-index-2010 | index, 2010 = 100 | Q:cc:N:628 |
| house-prices-nominal-yoy-pct | % change on a year earlier | Q:cc:N:771 |

`year` = 2025. `source_code` = BIS series key plus "@2025-Q4". BIS aggregates (World, Advanced economies, Emerging market economies, Euro area) are in `aggregates.csv` only.

## Caveats
- An index is **not a price level**. Türkiye's nominal index of 4,311 reflects inflation, not expensive houses. Default to the real series.
- The underlying national series differ in coverage (whole country vs cities, all dwellings vs flats, new vs existing). The BIS selected the most representative series, but comparability across countries is limited. The US series in BIS is not FHFA's purchase-only headline index (see CHECKS.md).
- Coverage: 57 countries, mostly OECD and large emerging economies. In Africa only South Africa and Morocco, and in the Middle East only Israel (BIS listed the UAE in the 2023 snapshot, but it has no 2025-Q4 value). There is nothing for most of Africa, Latin America outside Brazil/Chile/Colombia/Mexico/Peru, or Central Asia.
