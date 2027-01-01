# Child mortality — checks actually run (2026-12-21)

Commands: `python3 -I fetch.py --download-dir <scratch>/dl-wdi`; an independent recomputation (below); the WPP comparison (below); `npm run build-stat -- child-mortality`.

## Coverage and distribution (2024)
| table | n | min | median | max | World (UN IGME, as in WDI) |
|---|---|---|---|---|---|
| under-five-mortality | 196 | San Marino 1.3 | 14.95 | Nigeria 115.6 | 37.4 |
| infant-mortality | 196 | San Marino 1.2 | 12.4 | South Sudan 71.9 | 27.7 |

Highest under five: Nigeria 115.6, Niger 110.7, Somalia 101.1, Chad 97.3, South Sudan 96.7. Lowest: San Marino 1.3, Estonia 2.0, Luxembourg 2.2, Belarus 2.3, Slovenia 2.3.

Rows (under five / first year): Norway 2.5 / 2.0 · Japan 2.4 / 1.8 · Germany 3.7 / 3.1 · United Kingdom 4.7 / 4.1 · United States 6.5 / 5.5 · China 5.7 / 4.1 · Brazil 14.2 / 12.3 · India 26.6 / 23.3 · Somalia 101.1 / 65.4 · Nigeria 115.6 / 69.8.

UN member states without a figure: Liechtenstein. Non-members with one: Palestine (West Bank and Gaza), Kosovo, British Virgin Islands, Turks and Caicos Islands.

## Traceability: independent recomputation
A separate script (pandas, `-I`, outside the repository; not `fetch.py`'s csv code) read the three raw mirror files, kept the economy entities minus the Channel Islands and historical economies, took 2024, and compared value and year with the staged tables by ISO3: **under-five 196 rows, 0 differences; infant 196 rows, 0 differences**. World 2024: 37.4 and 27.7, as in `aggregates.csv`.

## Cross-check: UN Population Division, World Population Prospects 2024
Source: `WPP2024_Demographic_Indicators_Medium.csv.gz` (the UN's own file, byte-identical in `datasets/world-population-prospects` at `1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514`, sha256 `286ac36bb1415e2e1ade03acfef0a29f0e4c087e2f78e38c48f50c5df89082bc`), columns `Q5` (under-five mortality rate) and `IMR` (infant mortality rate), `LocTypeName == "Country/Area"`, read 2026-12-21.

This is the same definition from a second UN body with a model of its own. It is not fully independent: the UN Population Division is one of the four UN IGME agencies, and both draw on the same surveys and registers. For 2024 WPP's figures are the first year of its projection; for 2023 they are its last estimates. Compared over the 196 economies that both have (WDI's 2023 values are UN IGME's current estimates for that year):

| series | year | median absolute difference | within 10% | within 25% |
|---|---|---|---|---|
| under five | 2023 | 5.2% | 133 | 178 |
| under five | 2024 | 8.8% | 105 | 164 |
| first year | 2023 | 9.0% | 107 | 176 |
| first year | 2024 | 11.5% | 84 | 162 |

Largest differences, under five, 2023 (WPP / UN IGME): Luxembourg 6.8 / 2.2, Nauru 25.8 / 8.7, Bolivia 41.4 / 16.4, Andorra 6.1 / 2.6, Monaco 4.6 / 2.7, North Macedonia 5.7 / 3.4; Iceland 1.6 / 2.9, Palestine 26.1 / 41.9, Cuba 5.7 / 8.2, Zimbabwe 45.7 / 64.2, Chile 5.0 / 6.9. In 2024 also China 8.0 / 5.7 (WPP's projection rises from 7.2 in 2023).

References used by `build-stat` (2024; tolerance about 6%):

| series | where | built (UN IGME) | WPP 2024 | difference | tolerance |
|---|---|---|---|---|---|
| under five | World | 37.4 | 36.0331 | +3.8% | ±2.2 |
| under five | Japan | 2.4 | 2.3236 | +3.3% | ±0.15 |
| under five | Brazil | 14.2 | 13.7296 | +3.4% | ±0.85 |
| under five | Somalia | 101.1 | 102.1037 | −1.0% | ±6 |
| under five | Pakistan | 56.0 | 58.1006 | −3.6% | ±3.5 |
| first year | World | 27.7 | 26.8967 | +3.0% | ±1.6 |
| first year | Nigeria | 69.8 | 68.4611 | +2.0% | ±4 |
| first year | India | 23.3 | 22.6273 | +3.0% | ±1.4 |

**Read this honestly.** These eight are countries where the two UN bodies agree; they were chosen as registration-based (Japan, Brazil) and large survey-based (Somalia, Pakistan, Nigeria, India) cases plus the world, not at random. With a median difference of 9–12% between the two models, they can catch a fault of the route, the unit or the year, not a fault in UN IGME's numbers.

## Not checked
- National statistics offices (Statistics Norway, US NCHS, ONS, Japan's MHLW): their pages are not reachable from this machine and no web reader was available in this run, so no like-for-like registered rate was read. Suggested checks: US infant mortality 2024 (NCHS), England and Wales infant mortality 2024 (ONS), Norway 2024 (SSB table 05378), Japan 2024 (MHLW vital statistics).
- UN IGME's own files and report tables (childmortality.org, data.unicef.org): not reachable; the mirror was not diffed against them.
- That Kosovo, the British Virgin Islands and the Turks and Caicos Islands are UN IGME estimates rather than figures the World Bank adds: WDI lists only UN IGME as the source of both series.

## Checks read on 2026-12-21 (after staging)

Registered infant mortality from national statistics offices, against the built `infant` series (UN IGME, 2024):

| Where | Built | National figure | Source | Note |
|---|---|---|---|---|
| United States | 5.5 | **5.52** ("The U.S. infant mortality rate was 5.52 infant deaths per 1,000 live births") | NCHS, NVSR 75-3, https://www.cdc.gov/nchs/data/nvsr/nvsr75/nvsr75-03.pdf; also NCHS Data Brief 548 (552.5 per 100,000), https://www.cdc.gov/nchs/products/databriefs/db548.htm | like for like; in the build tool (±0.3) |
| United Kingdom | 4.1 | **3.9** for England and Wales ("2,318 infant deaths in England and Wales in 2024, equal to 3.9 deaths per 1,000 live births") | ONS, https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/bulletins/childhoodinfantandperinatalmortalityinenglandandwales/2024 | England and Wales only, not the whole UK; in the build tool (±0.4) |

Neither office publishes an under-five rate in these releases, so the `under-five` series still has only the WPP comparisons above. Statistics Norway and Japan's MHLW were not read.
