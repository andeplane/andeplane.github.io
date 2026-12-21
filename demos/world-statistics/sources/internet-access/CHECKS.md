# Internet access — checks actually run (2026-12-07)

Commands: `_scripts/venv/bin/python -I fetch.py --download-dir ../_downloads/wb-internet` (sha256 asserted), `_scripts/stats.py .`, and a comparison script run inline against ITU's SDG 17.8.1 workbook.

## Coverage and distribution
- 188 economies (2024: 182; 2023: 2; 2022: 1; 2021: 1; 2020: 2).
- Min: Burundi 8.60 · median 82.1 · max: United Arab Emirates 100.0. Several Gulf states and Nordics are at 99–100.
- World (World Bank aggregate): 71.2% (2024), 73.6% (2025).
- Reference rows (2024): Norway 99 · South Korea 97.9 · UK 95.5 · US 94.7 · Germany 93.5 · China 92 · France 88.7 · Japan 85.5 · Brazil 84.5 · Indonesia 72.8 · India 64.9 · Nigeria 41.2.

## Cross-checks
| check | staged | reference | diff |
|---|---|---|---|
| Japan 2024 | 85.54 | Ministry of Internal Affairs and Communications, White Paper 2025, Communications Usage Trend Survey: "2024年のインターネット利用率（個人）は85.6％" (https://www.soumu.go.jp/johotsusintokei/whitepaper/ja/r07/html/nd21b120.html) | −0.06 pt |
| World trend | 71.2 (2024), 73.6 (2025) | ITU Facts and Figures 2026: "76 per cent of the world's population are using the Internet in 2026" (archived ITU page in the DataHub repo) | consistent with the trend (+2.4 pt per year) |
| EU | (WB publishes no EU aggregate for 2024) | Eurostat: "In 2024, 93% of people aged 16-74 in the EU reported that they had used the internet during the previous 3 months" (https://ec.europa.eu/eurostat/web/products-eurostat-news/w/ddn-20241217-1) | EU member values staged: Germany 93.5, France 88.7 (ITU rebases to the whole population, so values below the 16–74 figure are expected) |
| ITU's own workbook (2025 release) vs this WDI copy, 2023, 172 matched countries | – | ITU SDG 17.8.1 workbook | median abs. diff 0.6 pt, 75th percentile 2.7 pt, max 16.5 pt (revisions between releases) |

Not done: a second national-office check outside Japan. Most other national figures are the very numbers ITU republishes, so they would not be independent.

## Plausibility
- The lowest values are Burundi 8.6, Uganda 8.9, Chad 12.6, CAR 13.8, Eritrea 14.3 (2020), Niger 15.6 and Afghanistan 16.1. The highest are the Gulf states, Denmark, Norway, Monaco and Luxembourg (≥ 98.8). The pattern is as expected. Uganda at 8.9% is lower than many expect; it is the ITU/WB figure as published and was not verified against a Ugandan survey.
- 100.0 for the UAE (also Bahrain and Saudi Arabia 100, Kuwait 99.7, Qatar 98.1) are reported national figures. They look saturated because they come from surveys of residents.

## Added when the statistic was built (2026-12-14)

Run outside the repository with Python (`-I`, standard library only) on fresh downloads from the pinned commit `15118525f2d9f0d44dc63651efbb2f60a7b4c10f` of `datasets/internet-users-by-country`.

- **Traceability.** `archive/wb-internet-users-pct.json` and `archive/wb-countries.json` have the sha256 sums given in SOURCE.md and `fetch.py`. The table was recomputed without `fetch.py` or pandas (latest year from 2020 to 2024 per economy, aggregates dropped): 188 rows, **0 differences** from `data/internet-users-pct.csv` in value, year or name. The World row of the file is 71.2 for 2024.
- **ITU's own world figure.** `archive/itu-key-ict-indicator-aggregates.xlsx` (ITU, "Key ICT indicator aggregates", November 2026, for Facts and Figures 2026; sha256 `f9a4f919…e0c7`), sheet "Global and regional totals", "Individuals using the Internet", World: 70.2 (2023), **72.3 (2024)**, 74.1 (2025), 76.3 (2026). The World Bank's aggregate for 2024 is 71.2, 1.1 points lower: the two are computed separately.
- **ITU's own country figures for 2024.** `archive/itu-sdg-17.8.1-internet-users.xlsx` (2025 release; sha256 `1b3026d9…0d7f`) has nine country values for 2024, all flagged "C" (country data), each with the national office that reported it:

| country | ITU workbook, 2024 | staged (WDI), 2024 | diff | ITU's note |
|---|---|---|---|---|
| Austria | 94.9 | 94.92 | 0.0 | Statistik Austria, aged 16–74 |
| Denmark | 99.8 | 99.77 | 0.0 | Statistics Denmark, aged 15–74 |
| Ecuador | 77.2 | 77.17 | 0.0 | INEC, aged 5 and older, in the past 12 months |
| Germany | 93.5 | 93.50 | 0.0 | Federal Statistical Office, aged 16–74 |
| Hungary | 91.5 | 93.78 | **+2.3** | Hungarian Central Statistical Office, aged 16–74 (revised in the later release) |
| Luxembourg | 98.8 | 98.76 | 0.0 | STATEC, aged 16–74 |
| Oman | 95.3 | 95.25 | 0.0 | Ministry of Transport, Communications and Information Technology |
| Slovakia | 89.8 | 89.83 | 0.0 | Statistical Office of the Slovak Republic |
| Türkiye | 87.3 | 87.31 | 0.0 | Turkish Statistical Institute, aged 16–74 |

  So the age range is not always rebased to the whole population: Germany's 93.5 is the 16–74 figure.
- **The 2023 comparison above, reproduced.** 172 matched countries: median absolute difference 0.6 points, 75th percentile 2.7, maximum 16.5 (Zambia: 33.0 in the workbook, 16.45 in WDI). Next: Solomon Islands 42.5 → 28.7 and **China 77.5 (flagged country data) → 90.6**; Uganda 15.3 → 9.3. In the workbook 111 of 183 country rows for 2023 are flagged "E" and 72 "C" (SOURCE.md counts 110 of 181).
- **Not checked:** China's 92 for 2024 and Uganda's 8.9 against a national source. China's figure rose by 13 points between releases for the same year; the files do not say why.

References used by `tools/stats/internet-access.ts`: Japan (MIC, like for like), the ITU's world estimate (against the World Bank's aggregate, ± 1.5), and Germany, Luxembourg, Oman and Türkiye from the ITU workbook (± 0.1; these check the World Bank's copy against the ITU's own file, not the ITU's numbers themselves).
