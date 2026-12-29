# Population — source notes

**What it is:** the total population of each country or area on 1 July 2025, and population density (people per square kilometre) on the same date. UN medium-variant projection.

## Source (primary)
- **Producer:** United Nations, Department of Economic and Social Affairs, Population Division. **World Population Prospects 2024**, file `WPP2024_Demographic_Indicators_Medium.csv.gz`, indicators **`TPopulation1July`** ("Total Population, as of 1 July (thousands)") and **`PopDensity`** ("Population Density, as of 1 July (persons per square km)"), with the January 2026 interim update for Togo (`WPP2024_CSV_files_update.zip`).
- **Licence:** CC BY 3.0 IGO (https://creativecommons.org/licenses/by/3.0/igo/), as for median age and fertility (see `sources/median-age/SOURCE.md`).
- **Required citation:** *United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition.* With the January 2026 interim update for Togo.
- WPP 2024 is still the current revision; the next "has been postponed for public release until 11 July 2027" (release note rev. 1, 19 January 2026, https://population.un.org/wpp/assets/Files/WPP2024_Release-Note-rev1.pdf). The interim update changed Togo only: "aggregates are not updated in this interim update".

## Retrieved via
- DataHub repo **github.com/datasets/world-population-prospects**, commit `1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514`, folder `archive/`: byte-identical copies of the UN files. `fetch.py` checks their sha256 before reading:
  - `WPP2024_Demographic_Indicators_Medium.csv.gz` — `286ac36bb1415e2e1ade03acfef0a29f0e4c087e2f78e38c48f50c5df89082bc`
  - `WPP2024_CSV_files_update.zip` — `eb7846bf5d937ee15060198e1130e770b885e58c24035b314966681ed929ca9f`
- What `fetch.py` does: keeps `LocTypeName == "Country/Area"` (237 rows), replaces Togo's row with the interim-update row, takes **2025**, and copies the two indicators' text. `TPopulation1July` is in thousands with three decimals; it is written in people by moving the decimal point three places (`shift()`), which is exact: 5623.071 becomes 5623071. Retrieved 2026-12-29. Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**2025** for all 237. WPP 2024 estimates end in 2023, so 2025 is a **medium-variant projection** (the page says so).

## Series / filters
| Table | Indicator | Countries | World 2025 (UN) |
|---|---|---|---|
| `population-total` | TPopulation1July (in people) | 237: all 193 UN members and 44 others | 8,231,613,070 |
| `population-density` | PopDensity | 237 | 63.1242 |

The world figures are the UN's own aggregates (not revised for Togo's update). The UN's headline: "8.2 billion people in 2024", peaking "around 10.3 billion in the mid-2080s" (UN DESA, https://www.un.org/en/UN-projects-world-population-to-peak-within-this-century).
