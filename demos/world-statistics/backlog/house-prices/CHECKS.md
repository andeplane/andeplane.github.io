# House prices (BIS indices) — checks actually run (2026-12-07)

Commands: `_scripts/venv/bin/python -I fetch.py --download-dir ../_downloads/bis-spp`, `_scripts/stats.py .`

## Coverage and distribution (2025-Q4, 57 countries)
| series | min | median | max |
|---|---|---|---|
| real index (2010 = 100) | Romania 71.63 | 135.50 | Türkiye 220.78 |
| real y/y % | China −6.27 | 2.12 | North Macedonia 19.97 |
| nominal index (2010 = 100) | Italy 99.93 | 199.05 | Türkiye 4,310.70 |
| nominal y/y % | China −5.74 | 5.22 | Türkiye 30.62 |

BIS aggregates (2025-Q4): World real index 119.78 and real y/y −0.56%. Advanced economies 132.40 and +0.38%. Emerging market economies 109.33 and −1.35%. Euro area 112.01 and +2.95%.

Reference rows, real index / real y/y: US 158.21 / −1.64 · Norway 131.29 / +2.79 · Germany 128.77 / +0.39 · Sweden 130.98 / +0.69 · UK 109.86 / −1.45 · Japan 121.47 / +2.43 · New Zealand 157.65 / −4.17 · China 86.79 / −6.27.

## Cross-checks: nominal y/y, Q4 2025, against national publishers
| country | BIS (staged) | national publisher | diff | comment |
|---|---|---|---|---|
| Germany | 2.56% | Destatis Häuserpreisindex, "2025 IV" change on the previous year: 2.6 (https://www.destatis.de/DE/Themen/Wirtschaft/Preise/Baupreise-Immobilienpreisindex/Tabellen/Haeuserpreise-Bauland.html) | ≈0 | same underlying series |
| United States | 1.01% | FHFA: "U.S. house prices rose 1.8 percent between the fourth quarter of 2024 and the fourth quarter of 2025" (purchase-only HPI, seasonally adjusted; https://www.fhfa.gov/news/news-release/u.s.-house-prices-rise-1.8-percent-year-over-year-up-0.8-percent-quarter-over-quarter) | −0.8 pt | BIS uses a different US series (not FHFA's purchase-only headline), so the gap is a series choice, not an error |
| Austria | 2.12% | Statistik Austria Häuserpreisindex Q4 2025: Gesamtindex +3.7% (https://www.statistik.at/fileadmin/announcement/2026/03/20260326HaeuserpreisindexQ42025.pdf) | −1.6 pt | BIS's Austrian series is presumably the central bank's (OeNB) residential price index, not Statistik Austria's HPI. Not verified |

Norway (SSB) and the UK could not be checked for Q4 2025: the SSB page now shows only Q3 2026, and the UK was not attempted. **Only three external checks were run, one of which matches exactly.** The sources agree in direction and order of magnitude, but they show that the choice of national series matters by up to about 1.5 points.

## Plausibility
- Türkiye's nominal index (4,311) reflects about 40-fold price growth since 2010 during high inflation. Its real index (221) is still the highest. Plausible.
- China's −6% real decline matches the property slump. Eleven countries have real indices below 100 (real prices lower than in 2010): Romania 71.6, Italy 75.8, Russia 76.4, Finland 78.3, Morocco 80.3, China 86.8, Cyprus 87.7, South Africa 89.5, Brazil 92.4, Indonesia 94.4 and Greece 97.1. This is plausible given post-2010 crises and inflation.
