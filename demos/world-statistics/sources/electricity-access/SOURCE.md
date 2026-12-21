# Access to electricity — source notes

**What it is:** the share of a country's people who have access to electricity at home (SDG indicator 7.1.1), for the whole population, for urban areas and for rural areas.

## Source (primary)
- **Producer:** World Bank, **Global Electrification Database** (GED), the custodian data for SDG indicator 7.1.1, published with *Tracking SDG7: The Energy Progress Report* (a joint report of the IEA, IRENA, UN DESA, the World Bank and WHO; the World Bank leads the electrification chapter) and in the **World Development Indicators**.
- **Series:** `EG.ELC.ACCS.ZS` "Access to electricity (% of population)", `EG.ELC.ACCS.UR.ZS` "Access to electricity, urban (% of urban population)", `EG.ELC.ACCS.RU.ZS` "Access to electricity, rural (% of rural population)".
- **WDI metadata, as carried by the mirror** (`ddf--concepts--continuous.csv`): source "SDG 7.1.1 Electrification Dataset, World Bank (WB), uri: https://trackingsdg7.esmap.org/downloads … publisher: World Bank (WB)"; methodology "The World Bank's Global Electrification Database (GED) compiles nationally representative household survey data, and occasionally census data, from sources going back as far as 1990 … SEDLAC, MNAPOV, ECAPOV"; aggregation "Population-weighted average" (total) and "Weighted average" (urban, rural); `license_type: CC BY-4.0`.
  - The metadata's "date accessed 2024-05-16, date published 2023" is stale text: the bulk file of October 2026 carries values up to **2024** for 215 economies, i.e. the data of the Tracking SDG7 2026 report.
- **Licence:** CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), as the World Bank labels the series; the producer is the World Bank itself, so there is no third-party licence question.
- **Citation:** *World Bank, Global Electrification Database (SDG 7.1.1), World Development Indicators, series EG.ELC.ACCS.ZS, EG.ELC.ACCS.UR.ZS and EG.ELC.ACCS.RU.ZS, CC BY 4.0. Accessed via the bulk file of October 2026.*

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official WDI bulk CSV, 2026-10-14; see `sources/income/SOURCE.md` for the mirror). Retrieved 2026-12-21. api.worldbank.org and data.worldbank.org are not reachable from this machine.
- Files and sha256 (downloaded twice, byte-identical):
  - `datapoints/ddf--datapoints--eg_elc_accs_zs--by--economy--year.csv` — `108d10fdbb74b529c9f5de50cd3608126d4d9357531505c5dd1f3b6f606a6ece`
  - `datapoints/ddf--datapoints--eg_elc_accs_ur_zs--by--economy--year.csv` — `ed94c4245d05b1dafdfbd2976b135b4b9c8914ffb9acb2df029b4dae3cffc289`
  - `datapoints/ddf--datapoints--eg_elc_accs_ru_zs--by--economy--year.csv` — `16ce6c22f2c8fe0dc83751fd0a9472afb53e54a1549846869de1845b31eeb232`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- What `fetch.py` does: keeps the rows of country entities (regions, income groups and World excluded; the Channel Islands and dissolved states skipped, as in `backlog/_scripts/common.py`), takes year **2024**, strips the mirror's trailing zeros and writes the value text unchanged. World row: the World Bank's `WLD` aggregate for 2024. Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**2024** for every country in all three series; no fallback to older years is needed. Every economy that has a 2024 figure in the total series has one for every year 2020–2024. The rural series lacks 2024 for Kiribati, Libya and Mauritania (Mauritania's latest rural figure is from 2012) and Grenada and North Korea, which have no urban or rural figure at all; these are left out rather than mixed in from older years.

## Series / filters
| Table | Series | Countries | World 2024 |
|---|---|---|---|
| `electricity-access-total` | EG.ELC.ACCS.ZS | 214 (all 193 UN members) | 91.93 |
| `electricity-access-urban` | EG.ELC.ACCS.UR.ZS | 212 (191 UN members) | 97.76 |
| `electricity-access-rural` | EG.ELC.ACCS.RU.ZS | 209 (188 UN members) | 84.89 |

Missing in every series: Kosovo, Taiwan, American Samoa, Mayotte. Urban and rural also miss North Korea and Grenada; rural also misses Kiribati, Libya and Mauritania.

## Caveats (recommended for the page)
- "Access" is a household having electricity: grid, mini-grid or an off-grid solar system above a minimum size. It says nothing about reliability, hours of supply or affordability.
- Most figures in low-income countries are **modelled** between and after household surveys, which come every few years; a new survey can shift a country by several points, and figures are revised between reports. Example in this release: Cambodia rises from 95.0% (2023) to 99.2% (2024).
- High-income countries without surveys are set at 100% by the World Bank's convention (121 countries are exactly 100.0 in the total series).
- Urban and rural follow national definitions. Modelled splits can look odd: Bangladesh rural 99.6% against urban 99.5%; Angola urban 78.0%, rural 1.3%. They are shown as published.
- Countries with no rural population in the statistics (e.g. Singapore, Monaco) still carry a rural figure of 100.

## Alternatives considered
- IEA's own access estimates (SDG7 database): a separate estimate, but not openly licensed for redistribution and not reachable from here.
- National surveys and censuses (DHS, MICS, LSMS, national statistics offices): the inputs of the GED; used for cross-checks in CHECKS.md.
- OWID's chart: the same World Bank data via an aggregator.
