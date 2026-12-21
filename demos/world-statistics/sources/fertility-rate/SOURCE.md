# Fertility rate — source notes

**What it is:** the total fertility rate, the number of children a woman would have over her life if she had children at each age at the rate women of that age had them in the year. It is a summary of one year's births, not a count of any real woman's children.

## Source (primary)
- **Producer:** United Nations, Department of Economic and Social Affairs, Population Division. **World Population Prospects 2024**, file `WPP2024_Demographic_Indicators_Medium.csv.gz`, indicator **`TFR`** ("Total Fertility Rate", unit "live births per woman", topic "Fertility", per `WPP2024_Demographic_Indicators_notes.csv`, row 16). File Last-Modified 2024-12-13. With the **interim update of January 2026** for Togo (`WPP2024_CSV_files_update.zip` → `WPP2024_Demographic_Indicators_Medium_Update.csv`, which corrects a double census-undercount adjustment; release note rev. 1).
- Original URLs: https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz and …/WPP2024_CSV_files_update.zip
- **Licence:** CC BY 3.0 IGO (https://creativecommons.org/licenses/by/3.0/igo/), as for median age and life expectancy.
- **Required citation:** *United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition.* With the January 2026 interim update for Togo.
- WPP 2024 is still the current revision (the next has been postponed to 11 July 2027, UN release note rev. 1).

## Retrieved via
- DataHub repo **github.com/datasets/world-population-prospects**, commit `1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514`, folder `archive/`: byte-identical copies of the UN files. Retrieved 2026-12-21. population.un.org is not reachable from this machine. `fetch.py` asserts the sha256 of each file:
  - `WPP2024_Demographic_Indicators_Medium.csv.gz` `286ac36bb1415e2e1ade03acfef0a29f0e4c087e2f78e38c48f50c5df89082bc`
  - `WPP2024_CSV_files_update.zip` `eb7846bf5d937ee15060198e1130e770b885e58c24035b314966681ed929ca9f`
  - `WPP2024_Demographic_Indicators_notes.csv` `c6063ba18b23e899c02bb7f9c78b6e410f25b30cb9d40b66eda032e1127bea49`
  These are the same three files, with the same sums, that `sources/median-age/` was built from.
- What I did: kept `LocTypeName == "Country/Area"` (237 rows; regions and groups excluded), replaced Togo's row with the interim-update row (4.192401; the original file has 4.1924), and copied `TFR` verbatim (up to four decimals as published). ISO codes are the UN's own `ISO3_code`/`ISO2_code` (Kosovo = XK). `source_code` = UN `LocID` (M49). The world row is the UN's own aggregate for 2023 (2.2505), not revised for Togo.

## Reference year: 2023 (estimate), not 2024 (projection)
WPP 2024's estimates end in **2023**; 2024 is the first year of the medium-variant projection. Median age (2024) and life expectancy (2025) use projection years. For fertility I chose **2023**, because births fell fast in many countries after the UN's data were closed, and national registration data for 2024 now show the projection running high:

| | WPP 2023 (estimate) | national 2023 | WPP 2024 (projection) | national 2024 |
|---|---|---|---|---|
| Japan | 1.21 | 1.20 | 1.22 | 1.15 |
| Germany | 1.44 | 1.39 | 1.45 | 1.36 |
| Spain | 1.21 | 1.12 | 1.22 | 1.10 |
| Romania | 1.71 | 1.54 | 1.71 | 1.39 |

(National figures as compiled in the World Bank's WDI `SP.DYN.TFRT.IN`; see CHECKS.md.) Over the 216 countries in both, the 2023 WPP figure is off the national/WDI figure by 0.1 or more for 14 countries, the 2024 figure for 25. A projection for a year whose births have been counted is the weaker figure to show, so the page shows the last estimate year and says so. Rerun with `--year 2024` to switch.

## Series
- `fertility-rate` (live births per woman). No filters: the UN publishes the total fertility rate for women only by definition, and the indicators file has no other split that makes a second map.

## Caveats to carry to the page
- It is a period measure: the births of one year spread over an imagined life, not the number of children women actually end up with.
- Replacement level is about 2.1 children per woman where few children die young, higher where many do. Below it a population shrinks in the long run unless people move in.
- For countries with full birth registration the UN figure is close to what national offices publish, but not identical: it is the UN's estimate, harmonised across countries and smoothed, and in some countries it differs by 0.1 or more (Spain 1.21 against 1.12, Romania 1.71 against 1.54 in 2023). Where a national office and Eurostat divide by different population figures, they can also differ from each other.
- In countries without complete registration (much of sub-Saharan Africa and parts of Asia) the figure rests on surveys and censuses, often several years old, carried forward by the UN's model.
- Very small populations have jumpy figures (Macao, Saint Barthélemy).
- Names and borders follow the map (Taiwan is listed by the UN as a province of China, with its own figures; Northern Cyprus and Somaliland take the figures of Cyprus and Somalia).

## Alternatives considered
- **World Bank WDI `SP.DYN.TFRT.IN`**: mixes the UN's estimates with national and Eurostat figures, country by country, without saying which is which in the data. Used as the cross-check (CHECKS.md), not as the map.
- **Eurostat / national offices**: better for single countries, not worldwide.
- **2024 projection**: rejected, see above.
