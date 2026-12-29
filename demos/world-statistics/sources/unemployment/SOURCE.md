# Unemployment — source notes

**What it is:** the unemployment rate: people aged 15 and over who have no job, are available to work and have looked for work, as a share of the labour force (people who work or are looking for work). SDG indicator 8.5.2.

## Source (primary)
- **Producer:** International Labour Organization (ILO), **ILO modelled estimates (ILOEST)**, ILOSTAT (https://ilostat.ilo.org/methods/concepts-and-definitions/ilo-modelled-estimates/).
- **WDI metadata, as carried by the mirror** (`ddf--concepts--continuous.csv`, sha256 `4d2fafe7196db67d9a47f7f86968576f18cadb709a75cbdd5c4339532b559906`), read in full for SL.UEM.TOTL.ZS:
  - source "ILO Modelled Estimates database (ILOEST), International Labour Organization (ILO), uri: https://ilostat.ilo.org/data/bulk/, publisher: ILOSTAT, type: external database, date accessed: January 17, 2026"; `license_type: CC BY-4.0`.
  - The series includes "nationally reported observations and imputed data for countries with missing data". "Imputed observations are not based on national data". Models are also used "to impute missing observations and make projections".
  - Limitation: the rate "should not be interpreted as a measure of economic hardship or of well-being".
  - "Caution should be used when comparing ILO estimates with national estimates."
- **Citation:** *International Labour Organization, ILO modelled estimates (ILOEST), ILOSTAT. Via World Bank, World Development Indicators (SL.UEM.TOTL.ZS, SL.UEM.TOTL.FE.ZS, SL.UEM.TOTL.MA.ZS), CC BY 4.0.*

### Licence
- World Bank: the three series are labelled **CC BY 4.0** in the WDI metadata.
- ILO: its Rights and permissions page (https://www.ilo.org/rights-and-permissions, read 2026-12-29 through a page-reading tool) puts ILO databases and datasets published from 3 May 2023 under **CC BY 4.0**. The edition the World Bank accessed in January 2026 is later than that. The two agree.

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official WDI bulk CSV, 2026-10-14; see `sources/income/SOURCE.md` for the mirror). Retrieved 2026-12-29.
- Files and sha256:
  - `datapoints/ddf--datapoints--sl_uem_totl_zs--by--economy--year.csv` — `aac662316b2a85482293b1b8a032f9a362a3fcf2415ddbd180d9ecb3a5f93330`
  - `datapoints/ddf--datapoints--sl_uem_totl_fe_zs--by--economy--year.csv` — `e6db7533820e0d75ff71bb992028b006841a2a477483e745411bde06c3acd5f1`
  - `datapoints/ddf--datapoints--sl_uem_totl_ma_zs--by--economy--year.csv` — `806d041461519a4559b1d1b2e61a28ef4a80afc2b68c904c98e14192769d6eb4`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- What `fetch.py` does: keeps the rows of country entities (regions, income groups and World excluded; Channel Islands and dissolved states skipped, as in `backlog/_scripts/common.py`), takes **2024** only, strips the mirror's trailing zeros and writes the value text unchanged. Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**2024** for every country. The WDI also has 2025 for 230 economies, but in an edition accessed in January 2026 the ILO's 2025 figures are projections, so 2024, the latest estimate, is used. No fallback to earlier years: Ukraine (last 2021), Sudan (2022), Lebanon and South Sudan (2023) have no 2024 figure and are left out rather than mixed in.

## Series / filters
| Table | Series | Countries | World 2024 (World Bank) |
|---|---|---|---|
| `unemployment-total` | SL.UEM.TOTL.ZS | 181 (174 UN members) | 4.81 |
| `unemployment-women` | SL.UEM.TOTL.FE.ZS | 181 | 4.98 |
| `unemployment-men` | SL.UEM.TOTL.MA.ZS | 181 | 4.69 |

The world figure is the World Bank's weighted average. The ILO's own world rate for 2024 is **4.9%** (*World Employment and Social Outlook: Trends 2025 in figures*, https://www.ilo.org/resource/other/world-employment-and-social-outlook-trends-2025-figures: "unemployment has remained stable at 4.9% in 2024"); the page states both. No ILO world rate for women and men was found.

## Missing UN member states (19)
Andorra, Antigua and Barbuda, Dominica, Grenada, Kiribati, Lebanon, Liechtenstein, Marshall Islands, Micronesia, Monaco, Nauru, Palau, Saint Kitts and Nevis, San Marino, Seychelles, South Sudan, Sudan, Tuvalu, Ukraine. 174 of 193 is 90.2%, just over the atlas's 90% bar.
