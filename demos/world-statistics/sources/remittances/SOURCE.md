# Remittances — source notes

**What it is:** personal remittances received: personal transfers (current transfers in cash or in kind between resident and non-resident households) plus compensation of employees (pay of border, seasonal and other short-term workers employed abroad), as defined in the IMF's Balance of Payments Manual, sixth edition. In percent of GDP, and in current US dollars.

## Source (primary)
- **Producer:** **World Bank**, World Development Indicators: World Bank staff estimates based on IMF balance of payments data.
- **WDI metadata, as carried by the mirror** (`ddf--concepts--continuous.csv`, sha256 `4d2fafe7196db67d9a47f7f86968576f18cadb709a75cbdd5c4339532b559906`) for BX.TRF.PWKR.DT.GD.ZS: source "Staff estimates, World Bank (WB); IMF balance of payments data, International Monetary Fund (IMF); World Bank GDP estimates, World Bank (WB); OECD GDP estimates"; methodology: the IMF's balance of payments is "the primary source", complemented by central banks and statistics offices; missing years are filled by "Last Observation Carried Forward (LOCF) and Next Observation Carried Backward (NOCB)", and "If disaggregated data is unavailable, estimates are created based on historical ratios and trends"; the share is of "GDP (current US$)" (NY.GDP.MKTP.CD); `license_type: CC BY-4.0`.
- **Citation:** *World Bank, World Development Indicators: Personal remittances, received (BX.TRF.PWKR.DT.GD.ZS, BX.TRF.PWKR.CD.DT). World Bank staff estimates based on IMF balance of payments data. CC BY 4.0.*

### Licence
- **CC BY 4.0**: the WDI metadata, and the World Bank's data terms (https://data.worldbank.org/summary-terms-of-use: "free to copy, distribute, adapt … under a Creative Commons Attribution 4.0 International License"). The World Bank is the producer of these estimates, so there is no third-party licence to reconcile.

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5`. Retrieved 2026-12-29.
- Files and sha256:
  - `datapoints/ddf--datapoints--bx_trf_pwkr_dt_gd_zs--by--economy--year.csv` — `37c25b3da3129d9f0168a1718a873aa8ea6783fbbb370a9ddcbe9a815772914a`
  - `datapoints/ddf--datapoints--bx_trf_pwkr_cd_dt--by--economy--year.csv` — `7c5da7c3433267be3a76b55e46c11fa3bde7e014ca8455df397dfdb0e70eaacc`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- What `fetch.py` does: keeps country entities, takes each country's latest figure from **2022 to 2024**, strips trailing zeros and writes the value text unchanged. The US-dollar series is written in **millions** by moving the decimal point six places in the text (`shift()`), which rounds nothing: 137674533895.686… becomes 137674.533895686…. Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**Latest available, 2022–2024.** Share: 2024 for 162, 2023 for 11, 2022 for 2 (175). Dollars: 2024 for 163, 2023 for 11, 2022 for 2 (176). The WDI also has 2025 for 167 economies; 2024 is used because it is complete for most and the 2025 figures are the newest estimates, most likely to be revised.

## Series / filters
| Table | Series | Countries | World 2024 (World Bank) |
|---|---|---|---|
| `remittances-gdp` | BX.TRF.PWKR.DT.GD.ZS | 175 (166 UN members) | 0.81% (weighted average) |
| `remittances-usd` | BX.TRF.PWKR.CD.DT | 176 (167 UN members; South Sudan has dollars but no GDP) | $870,346 million (sum) |

## Missing UN member states (27 in the share)
Afghanistan, Bahrain, Barbados, Brunei, Central African Republic, Chad, Congo (Republic), Cuba, Equatorial Guinea, Eritrea, Gabon, Iran, Liechtenstein, Libya, Micronesia, Monaco, Myanmar, North Korea, Singapore, Somalia, South Sudan, Syria, Togo, Turkmenistan, United Arab Emirates, Vietnam (last figure 2004), Yemen. Coverage is 86%, so the entry has a `lowCoverageNote`.

## Worth knowing
- **Sudan**: $797.9 million in 2023, $22.8 million in 2024, $11.9 million in 2025 in the WDI; share 2.0% → 0.05%. Shown as published, with a caveat; the source gives no reason.
- **France, Germany, Belgium, Luxembourg** receive billions because compensation of employees counts: residents working across the border.
- The World Bank's December 2024 estimate blog (https://blogs.worldbank.org/en/peoplemove/in-2024--remittance-flows-to-low--and-middle-income-countries-ar) gave earlier estimates for 2024 (India $129 billion, Tajikistan 45% of GDP); the WDI values used here are later (India $137.7 billion; a World Bank Open Data blog of August 2026 gives "$138 billion in 2024").
