# Electricity prices (households) — source notes — BLOCKED (owner must download one file by hand)

**What it would be:** the average price a household pays for 1 kWh of electricity, including all taxes and levies.

## What exists
| source | coverage | licence | reachable from here | verdict |
|---|---|---|---|---|
| **Eurostat `nrg_pc_204`**, "Electricity prices for household consumers – bi-annual data (from 2007 onwards)" | EU-27, EFTA (NO, IS, LI), candidates (e.g. TR, RS, ME, MK, AL, BA, MD, UA, GE), about 40 countries, half-yearly; latest complete is 2025-S2 or 2026-S1 | **CC BY 4.0** (Eurostat copyright notice: content "is licensed under the Creative Commons Attribution 4.0 International licence"; reuse allowed "provided you acknowledge the source and indicate any changes"). Caution: Eurostat says data for countries *outside* EU/EFTA/candidates may be non-commercial only | **No** (ec.europa.eu blocked; no GitHub/PyPI mirror found; DBnomics mirrors it but is not on GitHub) | **recommended**: official, harmonised, Europe-only |
| U.S. EIA, *Electric Power Monthly* table 5.6 (residential average price) | USA (by state) | public domain | no | could be added as one extra country, but the definition differs (no fixed charges) |
| IEA *Energy Prices* (OECD households) | about 40 countries | **proprietary / paid** | no | not stageable |
| GlobalPetrolPrices.com electricity prices | about 150 countries | **proprietary** (site sells data; no open licence) | – | not stageable |
| Cable.co.uk / others | listicles built on the sources above | – | – | not a source |

There is no open, global, official dataset of household electricity prices.

## Recommendation
Map Europe only, with a coverage label: "Household electricity price incl. taxes, 2nd half 2025 (EUR per kWh; Europe only, Eurostat)". Also offer the **PPS per kWh** variant, which adjusts for purchasing power: Eurostat publishes `currency = PPS` in the same table. This is the closest to an "income-adjusted" price.

## What the owner needs to provide
1. Open https://ec.europa.eu/eurostat/databrowser/view/nrg_pc_204/default/table and download the **full dataset as SDMX-CSV**. Alternatively use the bulk URL https://ec.europa.eu/eurostat/api/dissemination/sdmx/2.1/data/nrg_pc_204/?format=SDMX-CSV&compressed=false
2. Save it as `/home/claude/data-staging/_downloads/eurostat/nrg_pc_204.csv`. Filters to stage: `nrg_cons = KWH2500-4999` (band DC, the standard reference household), `unit = KWH`, `tax = I_TAX` (all taxes and levies included), `currency ∈ {EUR, PPS}`, latest `TIME_PERIOD` with all countries (e.g. 2025-S2). Geo codes are ISO-2 except `EL` (Greece → GR) and `UK` (→ GB). Drop the aggregates `EU27_2020` and `EA` from the rows and put the EU value in aggregates.csv.
3. I can then write `fetch.py` (about 40 lines). The structure is known, so no further research is needed.

Reference value for the later check: Eurostat news 6 May 2025 (https://ec.europa.eu/eurostat/web/products-eurostat-news/w/ddn-20250506-2) gives the EU average for 2024-S2 as €28.72 per 100 kWh, highest Germany €39.43 and lowest Hungary €10.32.

## Proposed filters
Price basis {EUR/kWh (default), PPS/kWh} × Taxes {all taxes included (default), excl. VAT and recoverable taxes, excl. all taxes}.

No data staged.
