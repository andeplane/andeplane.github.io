# Health spending — source notes

**What it is:** current health expenditure: spending on health goods and services consumed in the year, from all sources (government, compulsory and voluntary insurance, households, donors), under the System of Health Accounts 2011 (SHA 2011). Capital spending (buildings, machinery, IT, stocks of vaccines for emergencies) is not included. Per person in current international dollars (PPP), and in percent of GDP.

## Source (primary)
- **Producer:** **World Health Organization**, **Global Health Expenditure Database (GHED)**, https://apps.who.int/nha/database ("Last update: December 2025"; "In this year's GHED update, health spending in 2023 is made available").
- **WDI metadata, as carried by the mirror** (`ddf--concepts--continuous.csv`, sha256 `4d2fafe7196db67d9a47f7f86968576f18cadb709a75cbdd5c4339532b559906`) for SH.XPD.CHEX.PP.CD and SH.XPD.CHEX.GD.ZS: source "Global Health Expenditure Database, updated December 12th, 2025, World Health Organization (WHO)"; "This indicator does not include capital health expenditures"; for PPP: "WHO converted the expenditure data using PPP time series extracted from WDI (based on ICP 2017) and OECD data. Where WDI/OECD data were not available, IMF or WHO estimates were utilized"; `license_type: CC BY-4.0`.
- **Citation:** *World Health Organization, Global Health Expenditure Database (December 2025), apps.who.int/nha/database. Via World Bank, World Development Indicators (SH.XPD.CHEX.PP.CD, SH.XPD.CHEX.GD.ZS), CC BY 4.0.*

### Licence
- World Bank: both series are labelled **CC BY 4.0**.
- WHO: the GHED portal states **no licence** (footer "© WHO 2014"). data.who.int's terms put its datasets under CC BY 4.0; WHO's older data policy for www.who.int (https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions) is its own licence for public-health use without commercial promotion. Neither names GHED.
- The page relies on the World Bank's CC BY 4.0 label and credits the WHO as producer, as the atlas does for its other WHO and ITU series (owner's decision of 2026-12-21 for the ITU, see `backlog/README.md`). The site is non-commercial, so WHO's older terms would be met too. Not legal advice; flagged.

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5`. Retrieved 2026-12-29.
- Files and sha256:
  - `datapoints/ddf--datapoints--sh_xpd_chex_pp_cd--by--economy--year.csv` — `d3056c2bc1b562a71693e4dc82fb10953907608a9c6bf9055a5594e23ef10d66`
  - `datapoints/ddf--datapoints--sh_xpd_chex_gd_zs--by--economy--year.csv` — `2fb94a0b32ce6740645cd2b4af7699d5dc620b7e583ed5417e3821ff63840903`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- What `fetch.py` does: keeps country entities, takes each country's latest figure from **2021 to 2023**, writes the value text unchanged. Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**2023** for 192 countries; Ukraine **2021** (the WDI has 24 economies with 2024 figures, too few to use).

## Series / filters
| Table | Series | Countries | World 2023 (World Bank) |
|---|---|---|---|
| `health-spending-per-person` | SH.XPD.CHEX.PP.CD | 193 (192 UN members and Palestine) | $1,891 (weighted average) |
| `health-spending-gdp` | SH.XPD.CHEX.GD.ZS | 193 | 10.06% |

Missing UN member: North Korea. The WHO's own world figure: "Aggregate global spending on health reached US$ 10.6 trillion in 2023 … It was 10% of aggregate global GDP" (WHO Health Accounts Team, GHED 2025 launch webinar, 26 November 2025, slides hosted by P4H: https://p4h.world/app/uploads/2025/12/2025-GHED-Launch-Webinar-Presentaton.x73677.pdf).
