# CO₂ emissions — source notes

**What it is:** annual fossil CO₂ emitted within each country's borders (fossil fuels + cement + flaring + other industrial processes), total and per person. Land-use change is excluded.

## Source (primary)
- **Producer:** Global Carbon Project (GCP), *Global Carbon Budget 2026* — national fossil CO₂ emissions dataset **2026v11**, published 2026-11-10.
- **Citation (required):**
  - Andrew, R. M., & Peters, G. P. (2026). *The Global Carbon Project's fossil CO2 emissions dataset (2026v11)* [Data set]. Zenodo. https://doi.org/10.5281/zenodo.23667912
  - Friedlingstein, P., O'Sullivan, M., Jones, M. W., Andrew, R. M., et al.: *Global Carbon Budget 2025*, Earth Syst. Sci. Data, 18, 3211–3288, https://doi.org/10.5194/essd-18-3211-2026, 2026. (This is the paper that OWID's snapshot cites for the 2026 data. Check whether a GCB 2026 ESSD paper has been published since and cite that one instead.)
  - Data home: https://globalcarbonbudget.org/carbonbudget/
- **Licence:** CC BY 4.0 (ICOS data licence, https://www.icos-cp.eu/data-services/about-data-portal/data-license, as recorded in OWID's snapshot metadata for this release). Attribution text for the page: *"Global Carbon Budget 2026 (Global Carbon Project; Andrew & Peters 2026, Friedlingstein et al. 2026), retrieved via Our World in Data."*

## Retrieved via (aggregator, access route only)
- Our World in Data, `owid/co2-data` on GitHub, file `owid-co2-data.csv`, **commit `22d9a01321ddec951b36f2bfc66e05dc6ad50ad8`** (the README says this commit holds the GCB 2026 release; the repo is now frozen and new releases move to catalog.ourworldindata.org, which is not reachable from here). Retrieved 2026-12-07. sha256 of the CSV: `300fb68fe6b0d514ed7f5cf773df77d7e24a495438d84b76e2f39eba1584a0f7`.
- Raw URL: https://raw.githubusercontent.com/owid/co2-data/22d9a01321ddec951b36f2bfc66e05dc6ad50ad8/owid-co2-data.csv
- OWID licence for its own processing: CC BY 4.0 (README "License" section: third-party data stays under the original licence).
- The primary hosts (globalcarbonbudget.org, zenodo.org) are not reachable from this machine, so the values were not compared file-to-file with GCP's own release.

### What OWID did to the data (from its ETL code at commit `41e1c3d8` — `etl/steps/data/garden/gcp/2026-11-10/global_carbon_budget.py` and snapshot `snapshots/gcp/2026-11-10/global_carbon_budget.py`)
- **Production-based (territorial) columns** (`co2`, `coal_co2`, `oil_co2`, `gas_co2`, `cement_co2`, `flaring_co2`, `other_industry_co2`): taken from GCP's fossil CO₂ dataset (csv, already in tonnes CO₂), country names harmonised, converted to million tonnes, **rounded to 3 decimals** in the export. No gap filling for countries. Missing fuel entries are left empty (not set to 0).
- **Consumption-based columns**: taken from GCB's national emissions workbook (in MtC) and converted to CO₂ with ×3.664. The only change to the data is to the Africa aggregate, and no country row is touched.
- **Per-capita columns** (`*_per_capita`): **derived by OWID** as emissions ÷ OWID population series ("Population based on various sources (2024)", which for 1950 onwards is UN WPP 2024 estimates and medium-variant projections). They are not GCP's own figures. I staged them because the owner asked for per-person series and the method is simple and documented. If strictness is wanted, recompute them on the page from the `*-total` series and UN WPP 2024 population.
- **World**: GCP global total, which includes international aviation and shipping bunkers (oil). These are not allocated to any country. That is why the country rows sum to 37,755.6 Mt and World is 38,995.1 Mt in 2025.

## Definition and unit
- Territorial (production-based) fossil CO₂: fossil fuel combustion and oxidation, cement production, gas flaring, other industrial processes. Excludes land-use change and international bunkers. Unit: **million tonnes CO₂ (Mt)** for totals, **tonnes CO₂ per person** for per-capita.
- Consumption-based CO₂: territorial emissions minus emissions embodied in exports plus those embodied in imports (GCP, based on multi-regional input–output tables). Same units.

## Reference year
| series | year | countries with data (2018 … 2025) |
|---|---|---|
| territorial, all series | **2025** | `co2`: 220 every year 2018–2025 (ISO-coded rows), so the latest year has full coverage |
| consumption-based | **2024** | 120 in every year to 2024, 0 in 2025 |

GCP's 2025 national values are their first estimate for that year (based on preliminary energy statistics such as the Energy Institute Statistical Review 2026). Expect small revisions in the next release.

## Series staged (`data/`)
| series-id | filter: source × measure | source column |
|---|---|---|
| co2-total / co2-per-capita | all sources | `co2` / `co2_per_capita` |
| co2-coal-total / -per-capita | coal | `coal_co2` / `coal_co2_per_capita` |
| co2-oil-total / -per-capita | oil | `oil_co2` / `oil_co2_per_capita` |
| co2-gas-total / -per-capita | gas | `gas_co2` / `gas_co2_per_capita` |
| co2-cement-total / -per-capita | cement | `cement_co2` / `cement_co2_per_capita` |
| co2-flaring-total / -per-capita | flaring | `flaring_co2` / `flaring_co2_per_capita` |
| co2-consumption-total / -per-capita | basis = consumption (extra) | `consumption_co2` / `consumption_co2_per_capita` |

Proposed filters: **Source** {All, Coal, Oil, Gas, Cement, Flaring} × **Measure** {Total (Mt), Per person (t)} × optional **Basis** {Territorial (default), Consumption-based (all sources only, 2024, 120 countries)}. "Other industry" (`other_industry_co2`, 409 Mt worldwide) is not staged as its own filter because it has no per-capita column. It is the remainder of the total.

`source_code` = OWID `iso_code` (= ISO 3166-1 alpha-3). Kosovo has no code in this release and was mapped to XK/XKX by name.

## Caveats
- **Missing ≠ zero for fuel series:** coal has data for 140 countries and gas for 130. The others have empty cells in GCP, which in practice means no reported use (e.g. Ghana coal). Nothing was filled in. Show them as "none reported", not as 0.
- Many small territories have values of 0.000 for cement or flaring (real zeros in the source, rounded to 3 decimals).
- Excluded rows: every aggregate (World, continents, income groups, "(GCP)" regions, EU, International aviation/shipping, Kuwaiti Oil Fires, Ryukyu Islands) and **Antarctica** (ISO-coded but uninhabited; its value is 0). Christmas Island stays in with 0.000.
- Per-capita figures for very small territories (Sint Maarten, Curaçao…) are dominated by bunkering and refining and look extreme.
- Consumption-based data are model estimates with larger uncertainty and cover only 120 countries.

## Alternatives considered
- **EDGAR (EC JRC)**: official EU dataset, CC BY 4.0, but not reachable from here, and its "fossil CO₂" boundary differs (it includes more process and fugitive emissions; for 2023 its values run about 5–20% higher for China and Russia). GCB is the standard reference for national fossil CO₂ and is the dataset behind the annual Global Carbon Budget.
- **UNFCCC national inventories**: the most authoritative, but they cover only Annex I countries annually.
- **IEA CO₂ from fuel combustion**: proprietary licence and energy-only.
- **Energy Institute Statistical Review**: energy CO₂ only, about 80 countries listed separately.
