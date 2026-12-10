# Median age — checks actually run (2026-12-07)

Commands: `_scripts/venv/bin/python -I fetch.py --download-dir ../_downloads/un-wpp2024` (the sha256 of all three UN files is asserted), `_scripts/stats.py .`, `derive_check.py --un-dir ../_downloads/un-wpp2024`.

## Coverage and distribution (2024)
- 237 countries/areas (all UN "Country/Area" locations). Coverage is 237 in each of 2022, 2023, 2024 and 2025.
- Min: Central African Republic 14.38 · median 32.52 · max: Holy See 58.71 (Monaco 54.03 is the highest "normal" country).
- World (UN aggregate): **30.6211**. The world aggregate is not revised for Togo. The difference is negligible because the Togo correction is about 1 million people out of 8.2 billion.
- Togo: the interim update gives 18.211, versus 18.9368 in the original July 2024 file. The update replaces the original.

## Independent reference values (national/regional statistical offices)
| country | UN `MedianAgePop` | reference | diff | note |
|---|---|---|---|---|
| Italy | 47.85 (1 Jul 2024); 47.46 (1 Jul 2023) | Eurostat: 48.7 on 1 Jan 2024 (https://ec.europa.eu/eurostat/web/products-eurostat-news/w/ddn-20250221-2) | −0.9 to −1.2 | definition offset, see below |
| Ireland | 38.74 / 38.42 | Eurostat: 39.4 on 1 Jan 2024 (same release) | −0.7 to −1.0 | same |
| EU-27 | 44.04 / 43.74 | Eurostat: 44.7 on 1 Jan 2024 (same release) | −0.7 to −1.0 | same |
| United States | 38.29 (1 Jul 2024) | U.S. Census Bureau Vintage 2024: 39.1 in July 2024 (https://census.gov/library/stories/2025/06/metro-areas-median-age.html) | −0.8 | same |
| Japan / Niger / Norway | 49.38 / 15.40 / 39.67 | no official national median found within time; plausible ordering (Japan among the oldest, Niger among the youngest) | – | – |

## Derivation cross-check (`derive_check.py`)
Textbook median from the WPP single-age population (`wpp2024` R package, commit `2da7768`), 1 July 2024 computed as the mean of 1 Jan 2024 and 1 Jan 2025, minus the UN `MedianAgePop`, over 237 countries: **mean +1.0005, sd 0.0040, min +0.954, max +1.013**. The same textbook calculation at 1 Jan 2024 gives Italy 48.65 (Eurostat 48.7) and Ireland 39.62 (Eurostat 39.4), and 1 July 2024 gives the US 39.29 (Census 39.1). So the about-1-year gap against national offices comes from the UN's median-age convention, not from different population data. The UN figure is still staged as the official value. See SOURCE.md for the recommended footnote.

## Plausibility
The youngest countries are in Sahel/Central Africa and the oldest are microstates, Japan and Southern Europe, as expected. There are no missing values and no zeros.
