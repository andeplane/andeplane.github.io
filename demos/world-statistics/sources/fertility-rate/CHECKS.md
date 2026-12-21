# Fertility rate — checks actually run (2026-12-21)

Commands: `python3 -I sources/fertility-rate/fetch.py --download-dir <scratch>/un-wpp2024` (the sha256 of all three UN files is asserted); an independent recomputation with the Python standard library only (`csv`, `gzip`, `zipfile`, no pandas, no shared helpers), run with `-I` from outside the repository.

## Traceability
- Recomputed from the UN files: **237 rows, 0 differences** from `data/fertility-rate.csv` in value, year or name; world 2.2505 in both.
- Togo: the interim update gives 4.192401 for 2023 (the original file 4.1924), so the correction barely touches fertility.

## Coverage and distribution (2023)
- 237 countries and areas, all UN "Country/Area" locations, every one with a value.
- Lowest: Macao 0.66, Hong Kong 0.72, South Korea 0.72, Saint Barthélemy 0.80, Taiwan 0.87. Highest: Somalia 6.13, Chad 6.12, Niger 6.06, DR Congo 6.05, Central African Republic 6.01. Median 1.95.
- World (UN aggregate): **2.2505**. (The World Bank's own world aggregate for 2023 is 2.196; it is not used.)
- With breaks 1.3 / 1.6 / 2.1 / 3 / 4.5 the six classes hold 27, 59, 44, 48, 44 and 15 countries.

## Independent reference values
The figures below are the countries' own registered-birth totals for 2023: the same definition (sum of age-specific rates, live births per woman) and the same year as the map. They were taken from the World Bank's World Development Indicators, series `SP.DYN.TFRT.IN` (open-numbers `ddf--world_bank--world_development_indicators` at `4252d91d988efc0f116d4fa48e92357b778729e5`, `datapoints/ddf--datapoints--sp_dyn_tfrt_in--by--economy--year.csv`, sha256 `d58293a3e465befd1c9a8631a6c7b6ade02d49035dac3d6922d01500e2535618`), whose source field reads "World Population Prospects, United Nations (UN); Statistical databases and publications from national statistical offices, National Statistical Offices (NSOs); Demographic Statistics, Eurostat (ESTAT)". For the countries below the WDI value differs from the UN's (to three decimals, the WDI's precision), so it is not the UN figure passed through; for most other countries it is.

| Country | UN `TFR` 2023 | National / Eurostat 2023 (via WDI) | Difference | Publisher of the national figure | Release found |
|---|---|---|---|---|---|
| South Korea | 0.72 | 0.721 | −0.001 | Statistics Korea | https://kostat.go.kr/board.es?act=view&bid=11773&list_no=433208&mid=a20108100000 (Birth Statistics in 2023) |
| Japan | 1.2079 | 1.20 | +0.008 | Ministry of Health, Labour and Welfare | https://www.mhlw.go.jp/toukei/saikin/hw/jinkou/kakutei23/dl/02_kek.pdf (2023 final vital statistics) |
| United States | 1.6236 | 1.6165 | +0.007 | National Center for Health Statistics | https://www.cdc.gov/nchs/data/nvsr/nvsr74/nvsr74-1.pdf (Births: Final Data for 2023) |
| Norway | 1.4048 | 1.40 | +0.005 | Statistics Norway / Eurostat | https://ec.europa.eu/eurostat/web/products-eurostat-news/w/ddn-20250307-1 |
| Italy | 1.1977 | 1.21 | −0.012 | Eurostat | same Eurostat release |
| France | 1.6389 | 1.66 | −0.021 | Eurostat | same Eurostat release |
| Sweden | 1.4301 | 1.45 | −0.020 | Eurostat | same Eurostat release |

All seven are in `tools/stats/fertility-rate.ts` with a tolerance of 0.03 and pass.

**Read this honestly.** These are like for like in definition and year, and they come from bodies other than the UN Population Division. But they were read from the World Bank's compilation, not from the national releases themselves: kostat.go.kr, mhlw.go.jp, cdc.gov, ssb.no and ec.europa.eu are not reachable from this machine, and the page-reading tool was not available to this session. The release links above were found by search and **not opened**. Before relying on a single figure, open the release.

Where the UN and the national figures disagree (not used as references; shown on the page as a caveat):

| Country | UN 2023 | National / Eurostat 2023 (via WDI) |
|---|---|---|
| Spain | 1.2131 | 1.12 |
| Germany | 1.4414 | 1.39 |
| Romania | 1.7133 | 1.54 |
| Australia | 1.638 | 1.499 |
| Poland | 1.2994 | 1.20 |

Over the 216 countries in both, the UN's 2023 figure is 0.1 or more away from the WDI's for 14 (for 2024, the UN's projection year, for 25). This is why the map shows 2023 (SOURCE.md).

## Plausibility
The lowest rates are in East Asia (Macao, Hong Kong, South Korea, Taiwan), the highest in the Sahel and Central Africa, as expected. No zeros, no missing values.

## Checks read on 2026-12-21 (after staging)

Opened later the same day, from the national releases themselves:

| Country | Built (UN, 2023) | Read | Source |
|---|---|---|---|
| Japan | 1.208 | **1.20** ("合計特殊出生率は 1.20 で前年の 1.26 より低下し、過去最低となった。") | MHLW, Vital Statistics 2023 final, https://www.mhlw.go.jp/toukei/saikin/hw/jinkou/kakutei23/dl/02_kek.pdf |
| United States | 1.624 | **1.621** ("The total fertility rate (TFR) for the United States in 2023 was 1,621.0 births per 1,000 women") | NCHS, NVSR 74-1, https://www.cdc.gov/nchs/data/nvsr/nvsr74/nvsr74-1.pdf |
| France | 1.639 | **1.66** | Eurostat news, 7 March 2025, https://ec.europa.eu/eurostat/web/products-eurostat-news/w/ddn-20250307-1 |
| Spain | 1.213 | **1.12** | same Eurostat release; a known difference, named in a caveat on the page; not in the build tool |

Japan, the United States and France are now cited to these releases in the build tool. The Eurostat release does not give Italy, Sweden or Germany; Statistics Norway's StatBank table rendered nothing and its Births page shows 2024 (1.44) but not 2023; the KOSTAT release redirects to a host the page reader was not allowed to open. Korea, Norway, Italy and Sweden therefore remain as read from the World Bank's compilation of the national figures.
