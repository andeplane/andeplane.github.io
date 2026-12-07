# Gas prices — source notes — BLOCKED (two separate statistics; owner downloads by hand)

The backlog item "gas prices" can mean two different things. They need different sources:

## A. Petrol (and diesel) at the pump
| source | coverage | licence | reachable | verdict |
|---|---|---|---|---|
| **European Commission, DG ENER, Weekly Oil Bulletin**: "Price developments 2005 onwards" (xlsx), consumer prices of Euro-super 95, diesel and heating gas oil, with and without taxes, weekly | EU-27 | **CC BY 4.0**. Commission legal notice: content owned by the EU "is licensed under the Creative Commons Attribution 4.0 International" (https://commission.europa.eu/legal-notice_en; Decision 2011/833/EU). The data.europa.eu entry only says "public" | **No** | **recommended for Europe** |
| World Bank WDI `EP.PMP.SGAS.CD` "Pump price for gasoline (US$ per liter)" (from GIZ International Fuel Prices) | about 160 countries | CC BY 4.0 | the series is **discontinued (last year 2016)** and no longer in current WDI (not in the October 2026 WDI mirror) | too old to map as "current" |
| GlobalPetrolPrices.com | about 170 countries, weekly | **proprietary** (paid data licence) | – | not stageable |
| U.S. EIA weekly retail gasoline | USA only | public domain | no | not needed |

**Owner action:** download https://energy.ec.europa.eu/document/download/906e60ca-8b6a-44e7-8589-652854d2fd3f_en?filename=Weekly_Oil_Bulletin_Prices_History_maticni_4web.xlsx into `/home/claude/data-staging/_downloads/eu-oil-bulletin/`. The series to stage: Euro-super 95 and diesel, € per 1000 L **with taxes**, as an annual 2025 average (or the latest week). The file uses national currency for non-euro countries in some sheets, so use the EUR sheets. Coverage: 27 EU countries.

## B. Household natural gas
| source | coverage | licence | reachable | verdict |
|---|---|---|---|---|
| **Eurostat `nrg_pc_202`**, "Gas prices for household consumers – bi-annual data (from 2007 onwards)" | EU + some EFTA/candidates (countries without a household gas grid report no price; exact list not checked) | CC BY 4.0 (same Eurostat notice as for electricity) | **No** | **recommended for Europe** |
| IEA Energy Prices | OECD | proprietary | no | not stageable |
| U.S. EIA residential natural gas price | USA | public domain | no | single country |

**Owner action:** download the SDMX-CSV of `nrg_pc_202` (https://ec.europa.eu/eurostat/api/dissemination/sdmx/2.1/data/nrg_pc_202/?format=SDMX-CSV&compressed=false) into `/home/claude/data-staging/_downloads/eurostat/nrg_pc_202.csv`. Filters: `nrg_cons = GJ20-199` (band D2, the standard household), `unit = KWH` (price per kWh) or `GJ`, `tax = I_TAX`, `currency ∈ {EUR, PPS}`, latest half-year.

## Recommendation
Split this into two weekly statistics: **"Petrol price at the pump (EU)"** and **"Household gas price (Europe)"**. Both are Europe-only with a coverage label. There is no open global source that is current.

No data staged.
