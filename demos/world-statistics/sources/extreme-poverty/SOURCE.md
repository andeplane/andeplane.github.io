# Extreme poverty — source notes

**What it is:** the share of a country's people who live in a household whose income or consumption per person is below a poverty line, with every currency converted at 2021 purchasing power parities (PPP), so that the line buys about the same everywhere.

## Source (primary)
- **Producer:** World Bank, **Poverty and Inequality Platform (PIP)**, https://pip.worldbank.org. PIP computes the headcount ratios from household surveys of national statistics offices and World Bank country departments; for most high-income economies the microdata are those of the Luxembourg Income Study (LIS). WDI metadata, field `source`: "World Bank, Poverty and Inequality Platform. Data are based on primary household survey data obtained from government statistical agencies and World Bank country departments. Data for high-income economies are mostly from the Luxembourg Income Study database."
- **Published by:** World Bank **World Development Indicators (WDI)**, which republishes PIP's country figures for survey years and PIP's regional and world estimates:

| table | WDI code | WDI name (verbatim) |
|---|---|---|
| `poverty-3-00` | `SI.POV.DDAY` | Poverty headcount ratio at $3.00 a day (2021 PPP) (% of population) |
| `poverty-4-20` | `SI.POV.LMIC` | Poverty headcount ratio at $4.20 a day (2021 PPP) (% of population) |
| `poverty-8-30` | `SI.POV.UMIC` | Poverty headcount ratio at $8.30 a day (2021 PPP) (% of population) |

- **The lines (from the WDI metadata of this release):** $3.00 a day at 2021 PPP is the international poverty line ("Poverty headcount ratio at $3.00 a day is the percentage of the population living on less than $3.00 a day at 2021 purchasing power adjusted prices"). "The $4.20 poverty line is derived from typical national poverty lines in countries classified as Lower Middle Income. The $8.30 poverty line is derived from typical national poverty lines in countries classified as Upper Middle Income." The World Bank adopted the 2021 PPPs and the $3.00 line in its June 2025 update (https://www.worldbank.org/en/news/factsheet/2025/06/05/june-2025-update-to-global-poverty-lines), replacing $2.15 at 2017 PPP. **Note:** the WDI methodology text in this release says "The last change was in September 2022, when we adopted $3.00 as the international poverty line using the 2021 PPP"; September 2022 was the change to $2.15 (2017 PPP). The series names, definitions and values are those of the 2021-PPP lines; the date in that sentence is a leftover in the World Bank's text.
- **Welfare measure:** WDI metadata: "the latest estimates reported here use consumption data for about two-thirds of countries." The WDI copy does not say per country whether a figure is income- or consumption-based.
- **Licence:** CC BY 4.0. WDI metadata field `license_type` = "CC BY-4.0" for all three series. World Bank data catalogue terms: https://datacatalog.worldbank.org/public-licenses.
- **Citation:** *World Bank (2026), Poverty and Inequality Platform, https://pip.worldbank.org, via World Development Indicators (SI.POV.DDAY, SI.POV.LMIC, SI.POV.UMIC), CC BY 4.0. Accessed via the WDI bulk file of October 2026.*

## Retrieved via
- **open-numbers/ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official `WDI_CSV.zip`, 2026-10-14; see `../income/SOURCE.md` for what the mirror does). It pads values to 10 decimals; `fetch.py` strips trailing zeros only. Retrieved 2026-12-21.
- Files and sha256:
  - `datapoints/ddf--datapoints--si_pov_dday--by--economy--year.csv` `a595a2d54bf80fc5d6c2195afac8c2c3c70c0f9ab85c9a5063d196e071ad1387`
  - `datapoints/ddf--datapoints--si_pov_lmic--by--economy--year.csv` `88b34245c620b2945f284b93e8df9f1314d2323da391c2890bf2c0291bbc3942`
  - `datapoints/ddf--datapoints--si_pov_umic--by--economy--year.csv` `c39a18a65657e95b810461a26e187008f81f069d0af6c3363fcc968c41b0938c`
  - `ddf--entities--economy--country.csv` `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5` (the same file as income and traffic deaths)
  - metadata read from `ddf--concepts--continuous.csv` `4d2fafe7196db67d9a47f7f86968576f18cadb709a75cbdd5c4339532b559906` (not needed to build)
- Base URL: `https://raw.githubusercontent.com/open-numbers/ddf--world_bank--world_development_indicators/4252d91d988efc0f116d4fa48e92357b778729e5/`
- pip.worldbank.org, api.worldbank.org and data.worldbank.org are not reachable from the machine this was staged on, so the mirror was not diffed against PIP itself.

## Rows
- Country rows only: regions, income groups and the World are not in the economy entity file; the World is in `aggregates.csv`. Excluded as in the other WDI folders: Channel Islands and historical economies (none has a poverty figure). `source_code` = World Bank economy code (ISO3; Kosovo XKX). Palestine is the World Bank's "West Bank and Gaza" (PS).
- The WDI country series hold **survey years only** (no interpolation), so years differ by country.

## Reference year: latest survey, 2015–2025
- Each country takes its **latest year from 2015 to 2025** (no figure older than ten years). Coverage: **151 economies** (149 of 193 UN member states, plus Kosovo and Palestine), the same countries and years in all three tables. Survey years: 2015: 4, 2016: 5, 2017: 8, 2018: 8, 2019: 10, 2020: 8, 2021: 23, 2022: 20, 2023: 39, 2024: 22, 2025: 4.
- Left out because the latest survey is older than 2015 (20): Trinidad and Tobago 1992, Turkmenistan 1998, Guyana 1998, Azerbaijan 2005, Venezuela 2006, Papua New Guinea 2009, Jordan 2010, Tuvalu 2010, Congo (Rep.) 2011, Algeria 2011, Nauru 2012, Haiti 2012, Solomon Islands 2012, Samoa 2013, Micronesia 2013, Morocco 2013, Sudan 2014, Timor-Leste 2014, Nicaragua 2014, Yemen 2014. A wider window would add them, with figures from before wars and crises (Yemen, Sudan, Venezuela, Haiti); ten years is the cut-off chosen.
- UN member states with no figure at all in WDI: Afghanistan, Andorra, Antigua and Barbuda, Bahamas, Bahrain, Brunei, Cambodia, Cuba, Dominica, Eritrea, Kuwait, Libya, Liechtenstein, Monaco, New Zealand, North Korea, Oman, Palau, Saudi Arabia, San Marino, Singapore, Somalia, St Kitts and Nevis, St Vincent and the Grenadines.
- **World:** the WDI `WLD` row for **2024** (10.1 / 18.2 / 46.2). This is PIP's global estimate, which lines every country's surveys up to the reference year with national accounts growth; 2024 is its latest year in this release (there is no 2025 world value). It is not comparable with the survey-year figures on the map.

## Series and filters
| series key (`?line=`) | table | line |
|---|---|---|
| `3-00` (default) | `poverty-3-00` | $3.00 a day, 2021 PPP (international poverty line) |
| `4-20` | `poverty-4-20` | $4.20 a day, 2021 PPP |
| `8-30` | `poverty-8-30` | $8.30 a day, 2021 PPP |

## Caveats (recommended for the page)
- Survey years differ (2015–2025); the oldest figures may be far from today's (Ukraine 0.0% in 2020, before the full-scale war).
- The international line is a minimum anchored in the poorest countries' national lines, not a country's own poverty line; many richer countries show 0.0–1%.
- Consumption- and income-based figures are mixed (about two thirds consumption).
- PPP conversion is uncertain where prices are unreliable or inflation is high; the 2025 change of line and PPPs changed every figure.
- 14 countries show 0.0 at $3.00 (among them China 2022, Thailand, Malaysia, Kazakhstan, Belarus, Ukraine 2020, Czechia, Slovenia, Cyprus, UAE and Qatar).

## Alternatives considered
- National poverty rates (WDI `SI.POV.NAHC`): each country's own line, so not comparable between countries.
- Multidimensional poverty (UNDP/OPHI global MPI): a different concept, licence and route not checked; not staged.
- Our World in Data's poverty explorer: the same PIP numbers through an aggregator.
