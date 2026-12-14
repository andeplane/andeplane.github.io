# Energy production → electricity generation by source — source notes

**What it is:** how much electricity each country generated in a year, and from which sources (coal, gas, other fossil, nuclear, hydro, wind, solar, bioenergy, other renewables). Shown as TWh, as kWh per person, and as each source's share of the mix.

## Why "energy production" = electricity generation
Three candidate meanings exist:
1. **Electricity generation by source.** Intuitive ("how much of a country's power is solar/coal/nuclear"). It covers about 210 countries, and an open primary source exists (Ember, CC BY 4.0).
2. **Primary energy production/consumption by fuel.** It needs conversion conventions (substitution vs physical-energy method; OWID just changed method, see its README). That confuses a general audience. The open compilations come from the Energy Institute (licence problem, see below) or the EIA (public domain, but eia.gov is not reachable from here).
3. **Fossil-fuel extraction (coal/oil/gas production).** Interesting, but the only reachable country series (OWID energy-data `coal_production`/`oil_production`/`gas_production`) comes from the **Energy Institute Statistical Review**. Its terms say: *"Publishers are welcome to quote from the Review provided [it is attributed] to Energy Institute Statistical Review of World Energy 2026. … For extensive reproduction of data, permission must be obtained from statisticalreview@energyinst.org"* (Statistical Review 2026 summary PDF; OWID records the licence as "© Energy Institute 2025"). A full country map is extensive reproduction, so **not staged**. It would also cover only 34–50 producing countries. If the owner wants this filter: get written permission from the EI, **or** use the U.S. EIA International Energy Statistics (US-government work, public domain). Download the bulk file by hand from https://www.eia.gov/opendata/bulkfiles.php (INTL.zip) and drop it in `_downloads/eia/`.

**Recommendation:** map (1) and call the statistic "Electricity generation" (subtitle "energy production"), with a source filter and a measure filter.

## Source (primary)
- **Producer:** Ember (Ember Energy Research CIC), **Yearly Electricity Data**, global CSV `release_generation_yearly_global.csv`, file Last-Modified **2026-12-01 19:21:39 GMT** (Ember's December 2026 update, after its "Last Updated: 17 Nov 2026" release).
- Pages: https://ember-energy.org/data/yearly-electricity-data/. Original file URL: https://files.ember-energy.org/public-downloads/generation/outputs/release_generation_yearly_global.csv. Methodology: https://files.ember-energy.org/public-downloads/ember_electricity_data_methodology.pdf
- Ember compiles from EIA, Eurostat, the Energy Institute, UN and national statistics (e.g. China NBS). The country figures checked below match the national agencies almost exactly.
- **Licence:** CC BY 4.0. Ember: *"Ember content is released under a Creative Commons Attribution Licence (CC-BY-4.0) This means you're free to share and adapt our work – as long as you credit us."* (https://ember-energy.org/creative-commons/, page archived in the DataHub repo).
- **Attribution text:** *"Ember – Yearly Electricity Data (December 2026 update), CC BY 4.0. Per-person values use UN DESA Population Division, World Population Prospects 2024."*

## Retrieved via
- DataHub's repo **github.com/datasets/electricity-mix**, commit `e19aa8c291da6d107dbf5977b97024ac6300e620`. It keeps a **byte-identical archive copy of Ember's CSV** (`archive/release_generation_yearly_global.csv`, sha256 `130295933e12e7918c64a998b71aef07e7c139d470b1c0f520a937a1767b3f81`, which matches the sha256 and Ember Last-Modified in its `archive/sources.json`; its PROVENANCE.md still describes the 2026-11-28 retrieval and is stale). I parse **Ember's own file**, not DataHub's derived tables, so DataHub made no transformations to these figures. Retrieved 2026-12-07.
- Raw URL: https://raw.githubusercontent.com/datasets/electricity-mix/e19aa8c291da6d107dbf5977b97024ac6300e620/archive/release_generation_yearly_global.csv
- ember-energy.org is not reachable from this machine. The match to Ember's original is attested only by the hash recorded in DataHub's repo.

## What I did
- Kept `Area type == "Country or economy"` (209 areas). All 15 aggregates (World, EU, OECD, G7, G20, ASEAN, AU, continents, MENA, Middle East, Latin America and Caribbean) are excluded from the rows, and World is in `aggregates.csv`.
- **TWh** and **share %** are Ember's own columns (`Generation (TWh)`, `Share of generation (%)`), copied verbatim.
- **kWh per person is computed by me:** Ember TWh × 10⁹ ÷ UN WPP 2024 population at 1 July of the same year. The population comes from the `wpp2024` R package (github.com/PPgp/wpp2024, commit `2da7768ae64fc74105d3f9e98f9a74d37b62f99a`, CC BY 3.0 IGO, cloned at /home/claude/dl/wpp2024/repo), `popAge1dt`/`popprojAge1dt`, as the mean of the package's 31-Dec values for year−1 and year (the package labels 1 Jan populations as 31 Dec of the previous year). This reproduces OWID's WPP-based population to within a few persons (see co2-emissions/CHECKS.md). The full float is kept, so round it for display.
- **Year:** 2024 for 193 countries. Countries with no 2024 data use their latest year ≥ 2022 (14 use 2023: Central African Republic, Comoros, Dominica, Falkland Islands, Faroe Islands, Guadeloupe, French Guiana, Martinique, Réunion, Saint Pierre and Miquelon, São Tomé and Príncipe, British and U.S. Virgin Islands, Vanuatu; Ukraine uses 2022). The `year` column shows which year each row uses. A country's whole mix comes from one year.
- **Excluded: Lesotho.** Ember reports hydro = 0.0 TWh in 2023–2024 (0.48 TWh in 2022), so its mix shows "99.7% solar". This is a source data gap, not reality. See CHECKS.md.

## Reference year and coverage
| year | countries with total generation |
|---|---|
| 2022 | ~209 |
| 2023 | 208 |
| **2024** | **194** (chosen) |
| 2025 | 95 (Ember estimates from monthly data, too sparse to map) |

## Series staged (`data/`), 41 files
`elec-total-{twh,kwh-per-person}` and, for each source S in {coal, gas, other-fossil, nuclear, hydro, wind, solar, bioenergy, other-renewables} and Ember's groups {fossil, renewables, clean (= renewables + nuclear), wind-and-solar}: `elec-S-twh`, `elec-S-share-pct`, `elec-S-kwh-per-person`. `source_code` = Ember's `ISO 3 code` (XKX for Kosovo, TWN for Taiwan).

**Proposed filters:** Source {All (total), Coal, Gas, Oil & other fossil, Nuclear, Hydro, Wind, Solar, Bioenergy, Other renewables, groups: Fossil, Renewables, Low-carbon, Wind+solar} × Measure {Share of electricity (%) [default for single sources], Per person (kWh), Total (TWh)}. Share is not defined for "All".

## Caveats
- Ember aims to report **gross** generation, while national agencies often publish net. Distributed solar is included only where it is reported or modelled.
- "Other fossil" is mostly oil, but also includes other fossil fuels. "Other renewables" means geothermal, tide and wave.
- 0.0 is common for sources a country does not use. A blank means Ember has no row (e.g. other renewables for 26 countries).
- Ember's shares are rounded at the source and can sum to 100.005% (Albania "clean" = 100.005).
- The World aggregate for 2024 includes Ember's estimates for countries that do not report.
- Small islands and territories rely on estimated data.

## Alternatives considered
- OWID `energy-data` (legacy, frozen at 2026-04-27): it mixes Ember with EI Statistical Review figures, and its per-capita and share columns are derived. Ember direct is closer to the primary source and newer.
- The Energy Institute Statistical Review is not openly licensed for full reproduction (see above).
- IEA World Energy Balances: proprietary.
- UN Energy Statistics Database: data.un.org is not reachable.
