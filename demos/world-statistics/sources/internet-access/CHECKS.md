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
