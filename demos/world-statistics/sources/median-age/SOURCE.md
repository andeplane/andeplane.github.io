# Median age — source notes

**What it is:** the age that splits a country's population into two halves of equal size, at 1 July of the year.

## Source (primary)
- **Producer:** United Nations, Department of Economic and Social Affairs, Population Division. **World Population Prospects 2024**, file `WPP2024_Demographic_Indicators_Medium.csv.gz`, indicator **`MedianAgePop`** ("Median Age, as of 1 July (years)", per `WPP2024_Demographic_Indicators_notes.csv`). File Last-Modified 2024-12-13. The file also includes the **interim update of January 2026** for Togo (`WPP2024_CSV_files_update.zip` → `WPP2024_Demographic_Indicators_Medium_Update.csv`, which corrects a double census-undercount adjustment; release note rev. 1).
- Original URLs: https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz and …/WPP2024_CSV_files_update.zip
- **Licence:** CC BY 3.0 IGO (https://creativecommons.org/licenses/by/3.0/igo/). WPP downloads-page footer: *"Copyright © 2024 by United Nations, made available under a Creative Commons license CC BY 3.0 IGO"*.
- **Required citation:** *United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition.* Mention "with the January 2026 interim update for Togo".
- WPP 2024 is still the current revision. According to the UN release note rev. 1 (19 Jan 2026), the next revision "has been postponed for public release until 11 July 2027".

## Retrieved via
- DataHub repo **github.com/datasets/world-population-prospects**, commit `1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514`, folder `archive/`. It holds **byte-identical copies of the UN files**: sha256 `286ac36b…9082bc` for the indicators file and `eb7846bf…29ca9f` for the update zip, as recorded in the repo's `archive/sources.json` and PROVENANCE.md, and asserted by `fetch.py`. I parse the UN files themselves, not DataHub's derived tables. Retrieved 2026-12-07. population.un.org is not reachable from this machine.
- What I did: kept `LocTypeName == "Country/Area"` (237 rows; every region, income group, SDG group and ad-hoc group is excluded), replaced Togo's row with the interim-update row, and copied `MedianAgePop` verbatim (4 decimals as published). ISO codes are the UN's own `ISO3_code`/`ISO2_code` (Kosovo = XKX/XK). `source_code` = UN `LocID` (M49).

## Reference year
**2024** (237/237 countries in every year 2022–2025). Note: WPP 2024 *estimates* end in 2023, so the 2024 value is the first year of the **medium-variant projection**. If the page should show only estimates, rerun with `--year 2023`. Use the same year as the life-expectancy statistic for consistency.

## Series
- `median-age` (years, both sexes). No filters. The UN indicators file has no male/female median age. A sex split would need a derivation, which I advise against (see the next section).
- I did **not** stage the earlier version that I derived from the `wpp2024` R package. The UN's own table exists, so it is used.

## Important caveat: UN convention is ≈1 year lower than national statistical offices
- I recomputed medians from WPP single-year-of-age population with the textbook rule (age *a* covers exact ages [a, a+1), uniform within the year; `derive_check.py`). For all 237 countries the result is **1.000 ± 0.004 years higher** than the UN's published `MedianAgePop`. So the UN's published figure is systematically about one year below the textbook median of its own population data.
- The national offices agree with the textbook value. Examples: Eurostat 1 Jan 2024 gives Italy 48.7 and Ireland 39.4 (textbook median from WPP, 1 Jan 2024: 48.65 and 39.62; UN `MedianAgePop` 2024: 47.85 and 38.74). U.S. Census Bureau July 2024: 39.1 (textbook 39.29, UN 38.29).
- I could not find the UN's stated formula (the WPP 2024 methodology report does not describe it in the part I could read). The offset is uniform, so country *rankings* and map colours are unaffected. Absolute values will look about a year "young" next to national statistics. **Recommendation:** show the UN value (it is the official figure and the one cited internationally), and add a footnote: "UN WPP definition; national statistics offices typically report values about one year higher."

## Alternatives considered
- National statistics (Eurostat, U.S. Census Bureau, etc.): better for single countries, but not globally comparable or complete.
- CIA World Factbook: its own estimates with no documented method, so not used.
- OWID median-age chart: the same UN source, with an aggregator in between.
