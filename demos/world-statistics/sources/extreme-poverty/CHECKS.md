# Extreme poverty — checks actually run (2026-12-21)

Commands: `python3 -I fetch.py --download-dir <scratch>/wdi` (pandas 3.0.5, pycountry 26.2.16), then `python3 -I fetch.py --download-dir <scratch>/wdi --no-download` again (byte-identical tables), and an independent recomputation (below).

## Downloads
- The four mirror files were downloaded twice, into two folders, from the pinned commit; the sha256 sums matched each other and are recorded in SOURCE.md.

## Independent recomputation
A separate script (standard library only, `-I`, kept outside the repository) read the raw mirror files, kept country rows of the entity file, took each economy's latest year from 2015 to 2025, and compared with the staged tables and `aggregates.csv`:

| table | economies | differences in value or year | World 2024 |
|---|---|---|---|
| poverty-3-00 | 151 | 0 | 10.1 = 10.1 |
| poverty-4-20 | 151 | 0 | 18.2 = 18.2 |
| poverty-8-30 | 151 | 0 | 46.2 = 46.2 |

The three tables hold the same 151 economies with the same year for each.

## Coverage and distribution ($3.00)
- 151 economies; 149 of the 193 UN member states (77%), plus Kosovo and Palestine. Below 90%: the entry has a `lowCoverageNote`.
- min 0.0 (14 economies), median 2.1, max 85.3 (Congo, Dem. Rep., 2020). Highest: DR Congo 85.3 (2020), Mozambique 81.4 (2022), South Sudan 76.5 (2016), Malawi 75.4 (2019), Burundi 74.2 (2020), Zambia 71.7 (2022), Central African Republic 71.6 (2021), Madagascar 69.2 (2021).
- Spot values ($3.00, survey year): Norway 0.2 (2023), United States 1.1 (2024), Germany 0.7 (2022), United Kingdom 0.4 (2021), Japan 1.2 (2020), China 0.0 (2022), India 2.6 (2023), Indonesia 3.7 (2025), Brazil 3.0 (2024), Mexico 1.6 (2024), Pakistan 23.0 (2024), Bangladesh 5.9 (2022), Nigeria 41.8 (2022), Ethiopia 38.6 (2021), Kenya 45.5 (2022), South Africa 17.4 (2022).
- Colour classes with breaks 1 / 3 / 10 / 25 / 50, countries per class: $3.00: 62, 24, 19, 16, 19, 11; $4.20: 44, 22, 23, 18, 16, 28; $8.30: 19, 15, 16, 27, 15, 59. All six classes are used in every series.

## Plausibility
- Each country's three figures rise with the line ($3.00 ≤ $4.20 ≤ $8.30) for all 151 (checked with a one-line script over the staged tables: 0 violations).
- The poorest are in sub-Saharan Africa, the zeros in high- and upper-middle-income economies and in China, the expected pattern.
- A few rich countries are above 1% at $3.00 (United States 1.1, Japan 1.2). Their figures come from income surveys (mostly via LIS, per the WDI metadata); they are shown as published and were not checked further.

## Reference figures from a second source: NOT YET READ
The recipe needs at least three figures from an independent primary source. For this statistic:
- **No independent publisher computes these numbers.** The World Bank is the only producer of poverty rates at the international lines (it is the custodian of SDG 1.1.1; the UN SDG Global Database republishes the World Bank's figures). National poverty rates use national lines and do not compare.
- **What can be checked is the route:** that the mirror's numbers equal what the World Bank itself shows on PIP (country profiles, e.g. https://pip.worldbank.org/country-profiles/IDN, `/PAK`, `/BDI`, `/TUR`, `/ECU`, `/TGO`), and that the world figure matches the World Bank's own statements (June 2025 update factsheet, https://www.worldbank.org/en/news/factsheet/2025/06/05/june-2025-update-to-global-poverty-lines). These check the mirror, not the World Bank.
- At staging none of these pages could be read (the network proxy refuses the World Bank sites and no page reader was available), so the data files were first written with a local, uncommitted list of the staged values. The real references were read later the same day; see "Checks read on 2026-12-21 (after staging)" below. With them in the build tool, `build-stat -- extreme-poverty --check` reproduces the committed files.

## Checks read on 2026-12-21 (after staging)

The World Bank's own Poverty & Equity Briefs of October 2026 (2021 PPP), poverty table, against the built files. These are the producer's own summary reports: they check the mirror, the series and the year, not the World Bank's numbers, which no other body computes at these lines.

| Country | Line | Brief (rate, year) | Built | URL |
|---|---|---|---|---|
| India | $3.00 / $4.20 / $8.30 | 2.6 / 16.1 / 80.0, 2023 | 2.6 / 16.1 / 80, 2023 | https://documents1.worldbank.org/curated/en/099722104222534584/pdf/IDU-25f34333-d3a3-44ae-8268-86830e3bc5a5.pdf |
| Iran | $3.00 / $4.20 / $8.30 | 2.5 / 7.5 / 36.0, 2023 | 2.5 / 7.5 / 36, 2023 | https://documents1.worldbank.org/curated/en/099640404212584734/pdf/IDU-707990f6-e879-41c1-9d99-c93c15967845.pdf |
| Egypt | $3.00 / $4.20 / $8.30 | 1.4 / 7.1 / 58.5, 2021 | 1.4 / 7.1 / 58.5, 2021 | https://documents1.worldbank.org/curated/en/099558104212527926/pdf/IDU-353e3c35-372f-4190-b161-88f749c99df0.pdf |
| Angola | $3.00 / $4.20 / $8.30 | 39.3 / 53.7 / 80.0, 2018 | 39.3 / 53.7 / 80, 2018 | https://documents1.worldbank.org/curated/en/099327004212589139/pdf/IDU-ef70207a-acc6-421a-81be-c92ebba3c605.pdf |
| Lesotho | $3.00 / $4.20 / $8.30 | 41.9 / 56.8 / 83.8, 2017 | 41.9 / 56.8 / 83.8, 2017 | https://documents1.worldbank.org/curated/en/099657404212519734/pdf/IDU-f8c00d0e-cc66-4aca-b210-3da03d492cb1.pdf |
| Kazakhstan | $3.00 / $4.20 / $8.30 | 0.0 / 0.3 / 15.2, 2021 | 0 / 0.3 / 15.2, 2021 | https://documents1.worldbank.org/curated/en/099644504212516788/pdf/IDU-66abcca0-b9e4-416a-a15e-c700cac255d6.pdf |

All 18 agree exactly. Also: the World Bank's Indonesia factsheet of June 2025 gives 5.4% / 19.9% / 68.3% for 2024 (https://www.worldbank.org/en/news/factsheet/2025/06/13/updated-global-poverty-lines-indonesia); the mirror has 5.4 / 19.8 / 68.1 for Indonesia 2024 (the map shows Indonesia's 2025 survey). The global factsheet (https://www.worldbank.org/en/news/factsheet/2025/06/05/june-2025-update-to-global-poverty-lines) confirms the three lines at 2021 PPP. The PIP country profiles render nothing without JavaScript and were not read. The briefs were read through a page reader's text extraction, not as raw PDFs.
