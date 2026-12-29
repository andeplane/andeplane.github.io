# Maternal mortality — source notes

**What it is:** the maternal mortality ratio: deaths of women from causes related to or aggravated by pregnancy or its management, while pregnant or within 42 days of the end of the pregnancy, per 100,000 live births. SDG indicator 3.1.1.

## Source (primary)
- **Producer:** the UN **Maternal Mortality Estimation Inter-Agency Group (MMEIG)**: WHO, UNICEF, UNFPA, the World Bank Group and UN DESA Population Division. *Trends in maternal mortality estimates 2000 to 2023* (WHO, Geneva, 7 April 2025; ISBN 978-92-4-010846-2), https://www.who.int/publications/i/item/9789240108462.
- **WDI metadata, as carried by the mirror** (`ddf--concepts--continuous.csv`, sha256 `4d2fafe7196db67d9a47f7f86968576f18cadb709a75cbdd5c4339532b559906`) for SH.STA.MMRT: "Maternal mortality ratio (modeled estimate, per 100,000 live births)"; source "Trends in Maternal Mortality, World Health Organization (WHO) … UN Children's Fund (UNICEF) … UN Population Fund (UNFPA) … World Bank Group (WBG)"; "estimated with a regression model using information on the proportion of maternal deaths among non-AIDS deaths in women ages 15-49, fertility, birth attendants, and GDP"; limitation: "Maternal mortality ratios are generally of unknown reliability … The ratios cannot be assumed to provide an exact estimate of maternal mortality"; `license_type: CC BY-4.0`. (Its source link still points to the 2023 release; the values, which run to 2023 and match the 2025 report's annex, are the 2025 edition.)
- **Citation:** *WHO, UNICEF, UNFPA, World Bank Group and UNDESA/Population Division (2025). Trends in maternal mortality estimates 2000 to 2023. Geneva: World Health Organization. Via World Bank, World Development Indicators (SH.STA.MMRT), CC BY 4.0.*

### Licence
- World Bank: **CC BY 4.0** in the WDI metadata.
- WHO's data portal: the indicator page "Maternal mortality ratio (per 100 000 live births)" (https://data.who.int/indicators/i/C071DCB/, data compiler UN MMEIG, "official estimate updated 10 April 2025") states **CC BY 4.0**, as do data.who.int's terms for its datasets (https://data.who.int/redirect-pages/footer/learn-more/terms-and-conditions).
- The report itself is **CC BY-NC-SA 3.0 IGO**. Its text and figures are not reproduced; only the estimates are used, and two figures from its executive summary serve as checks. The page names both licences.

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5`. Retrieved 2026-12-29.
- Files and sha256:
  - `datapoints/ddf--datapoints--sh_sta_mmrt--by--economy--year.csv` — `ab100b51ad01a28cc7a3ed85ed615d3bebfb5b2507cf9f1718e883924acc3c97`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- What `fetch.py` does: keeps country entities, takes **2023**, writes the value text unchanged (whole numbers). Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**2023** for every country, the last year of the estimates.

## Series
| Table | Series | Countries | World 2023 |
|---|---|---|---|
| `maternal-mortality` | SH.STA.MMRT | 194 (192 UN members, Puerto Rico, Palestine) | 197 (World Bank; equal to the report's global MMR) |

Missing UN member: Liechtenstein.
