# Child mortality — source notes

**What it is:** the probability that a newborn dies before reaching age five (the under-five mortality rate, SDG indicator 3.2.1) or age one (the infant mortality rate), at the death rates of the year, expressed per 1,000 live births.

## Source (primary)
- **Producer:** United Nations Inter-agency Group for Child Mortality Estimation (**UN IGME**): UNICEF, the World Health Organization, the World Bank Group and the United Nations Department of Economic and Social Affairs, Population Division. UN IGME is the custodian of SDG 3.2.1 and publishes its estimates at https://childmortality.org and in its report *Levels and trends in child mortality*. The round used here has estimates up to **2024** (the 2025 report).
- **Series used:** under-five mortality rate (WDI `SH.DYN.MORT`, "Mortality rate, under-5 (per 1,000 live births)") and infant mortality rate (WDI `SP.DYN.IMRT.IN`, "Mortality rate, infant (per 1,000 live births)"). The WDI metadata of both (field `source`) names "UN Inter-agency Group for Child Mortality Estimation, UN Children's Fund (UNICEF), uri: www.childmortality.org, publisher: UNICEF, WHO, World Bank, United Nations Population Division".
- **Licence:** CC BY 4.0 as labelled by the World Bank: the WDI metadata field `license_type` is "CC BY-4.0" for both series. The World Bank is one of the four UN IGME agencies and co-publishes the estimates. childmortality.org's own terms could not be read from here (the site is not reachable from the shell).
- **Citation:** *United Nations Inter-agency Group for Child Mortality Estimation (UNICEF, WHO, World Bank Group, UN DESA Population Division), child mortality estimates (2025 round), via World Bank, World Development Indicators (SH.DYN.MORT, SP.DYN.IMRT.IN), CC BY 4.0.*

## Retrieved via
- **open-numbers/ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5` ("auto generated dataset" of 2026-10-14), the same pinned commit as `sources/income/` and `sources/traffic-deaths/`. Its script downloads the World Bank's bulk file (https://databank.worldbank.org/data/download/WDI_CSV.zip) and converts it mechanically to one CSV per series.
- Transformations by the mirror: lower-case codes, long format, numbers printed with 10 decimals. `fetch.py` strips only trailing zeros (`37.4000000000` → `37.4`, `53.0000000000` → `53`). Nothing is filled or recomputed.
- Files (relative to `https://raw.githubusercontent.com/open-numbers/ddf--world_bank--world_development_indicators/4252d91d988efc0f116d4fa48e92357b778729e5/`), retrieved 2026-12-21, with sha256:
  - `datapoints/ddf--datapoints--sh_dyn_mort--by--economy--year.csv` `cf5b3d78f231b6eb3e8165da00913b8a32831c62c1371cfe138394b968c78c5d`
  - `datapoints/ddf--datapoints--sp_dyn_imrt_in--by--economy--year.csv` `b356ed8f2dab16503dc98126f07687549a4dd8294d8d60aa0ee5aa861af54933`
  - `ddf--entities--economy--country.csv` `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
  - (read for the metadata only, not by `fetch.py`) `ddf--concepts--continuous.csv` `4d2fafe7196db67d9a47f7f86968576f18cadb709a75cbdd5c4339532b559906`
- api.worldbank.org, childmortality.org and data.unicef.org are not reachable from here, so the mirror was not diffed against the World Bank's or UN IGME's own files.

## Rows
`fetch.py` keeps the economies of the entity file (aggregates such as World, regions and income groups are not in it), leaves out the Channel Islands and historical economies, and takes the year 2024. Codes: alpha-2 from the entity file's `2_alpha_code` (Kosovo `XKX` → `XK`); `source_code` is the World Bank code. Taiwan has no alpha-2 code in the entity file and no figure. World (`wld`) goes to `aggregates.csv`: the WDI metadata says aggregates are as "released by the UN Inter-agency Group for Child Mortality Estimation".

## Reference year
**2024**, the latest year of UN IGME's estimates (196 economies in every year 2020–2024; no 2025 values). These are estimates, not projections.

## Coverage
196 countries and areas: all UN member states but Liechtenstein, plus West Bank and Gaza (Palestine), Kosovo, the British Virgin Islands and the Turks and Caicos Islands. No figure for Taiwan, Hong Kong, Macao, Puerto Rico, Greenland, Bermuda, the Cayman Islands and the other territories.

## Series
| table | filter `age` | WDI code | unit | World 2024 |
|---|---|---|---|---|
| under-five-mortality | `under-five` (default) | SH.DYN.MORT | deaths before age 5 per 1,000 live births | 37.4 |
| infant-mortality | `infant` | SP.DYN.IMRT.IN | deaths before age 1 per 1,000 live births | 27.7 |

## Why UN IGME and not World Population Prospects 2024
WPP 2024 (`WPP2024_Demographic_Indicators_Medium.csv.gz`, columns `Q5` and `IMR`, via `datasets/world-population-prospects` at `1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514`, sha256 `286ac36b…9082bc`) was the first candidate: CC BY 3.0 IGO, 237 countries and areas, the same route as median age. It was set aside because:
- its estimates end in 2023; its 2024 figures are the first year of a projection (China's under-five rate jumps from 7.2 in 2023 to 8.0 in 2024);
- its model departs widely from UN IGME, which follows registered deaths where they are complete, for some countries: 2023 under-five, WPP against UN IGME, Luxembourg 6.8 / 2.2, Andorra 6.1 / 2.6, Bolivia 41.4 / 16.4, Nauru 25.8 / 8.7, Zimbabwe 45.7 / 64.2, Iceland 1.6 / 2.9;
- UN IGME is the official SDG 3.2.1 series and has estimates for 2024.
WPP is kept as the reference that the build checks against (CHECKS.md). The page says in a caveat that the two differ.

## Recommended caveats
- Estimates, not counts; survey- and model-based where death registration is incomplete, with wide uncertainty there (UN IGME publishes 90% intervals, not carried in WDI).
- A period probability per 1,000 live births, not a count of deaths.
- WPP and UN IGME differ; this uses UN IGME, the SDG series.
- Low rates in small populations move with a handful of deaths; registration practice for very premature births affects low rates.
- One decimal: many ties.
