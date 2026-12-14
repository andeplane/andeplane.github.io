# Traffic accidents → road traffic deaths per 100,000 people — source notes

**What it is:** the estimated number of people killed in road traffic crashes in a year per 100,000 inhabitants (SDG indicator 3.6.1).

## Source (primary)
- **Producer:** World Health Organization, **Global Health Estimates (GHE) 2019** cause-of-death estimates, published in the Global Health Observatory as SDG 3.6.1 "Road traffic mortality rate (per 100 000 population)".
- **Published by:** World Bank **World Development Indicators**, series **SH.STA.TRAF.P5** "Mortality caused by road traffic injury (per 100,000 population)". Its WDI source field: "World Health Organization, Global Health Observatory Data Repository". `License Type: CC BY-4.0`.
- **WHO licence:** data.who.int states that its datasets "are provided to you under a Creative Commons Attribution 4.0 International License (CC BY 4.0)". The terms also prohibit implying WHO endorsement or misrepresenting the data (https://data.who.int/indicators/i/B9D9E6A). WHO's own page for this indicator lists the latest update as 5 Feb 2024.
- **Citation:** *World Health Organization, Global Health Estimates 2019 — road traffic mortality rate (SDG 3.6.1), via World Bank World Development Indicators (SH.STA.TRAF.P5), CC BY 4.0.*

## Retrieved via
- open-numbers/ddf--world_bank--world_development_indicators, commit `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official WDI_CSV.zip, 2026-10-14). File `datapoints/ddf--datapoints--sh_sta_traf_p5--by--economy--year.csv`. The conversion only pads values to 10 decimals; I strip trailing zeros. See income/SOURCE.md for the mirror details. Retrieved 2026-12-07.

## Reference year
**2019** (183 countries). This is the series' latest year in WDI: 183 countries in each of 2014, 2015, 2017, 2018 and 2019, and 186 in 2016. All rows are 2019 and nothing is mixed.

## Newer data that exists but is not staged
- WHO's **Global status report on road safety 2023** estimates deaths for **2021** (GHO indicator "Estimated road traffic death rate (per 100 000 population)", https://www.who.int/data/gho/data/indicators/indicator-details/GHO/estimated-road-traffic-death-rate-(per-100-000-population)). The WHO GHO API and who.int are not reachable from this machine, and I found no GitHub mirror. **If the owner wants 2021:** export that GHO indicator as CSV by hand (the GHO indicator page offers a CSV export; the GHO OData API at ghoapi.azureedge.net serves the same indicator, but I could not confirm its code from here) into `_downloads/who-gho/`. The fetch script can then be switched to it. The licence is the same (WHO data, CC BY 4.0). Note that the 2021 values are pandemic-affected.

## Series / filters
- `road-deaths-per-100k` (deaths per 100,000 population). No filters. A possible extension from the same WHO report is deaths by road-user type (pedestrians, motorcyclists…), but it is not in WDI.

## Caveats
- **Estimates, not police counts.** WHO adjusts for under-reporting, and for countries without good death registration it models deaths. Estimates are therefore much higher than nationally reported figures in many low- and middle-income countries. They are also somewhat higher than national 30-day counts in high-income countries: US 12.7 against 11.1 reported, UK 3.2 against 2.7, Sweden 3.1 against 2.2 (see CHECKS.md). Label the map "WHO estimate".
- 2019 is pre-pandemic, which suits comparisons.
- Antigua and Barbuda shows 0.0, probably because of its small population and few recorded deaths. Treat it with caution.
- Missing: territories that WHO does not cover (e.g. most small dependencies), and a few UN members.

## Alternatives considered
- National police statistics and IRTAD/ITF: official reported deaths, but OECD-centric (about 40 countries) and not reachable (oecd.org blocked).
- IHME Global Burden of Disease: a model-based alternative with its own non-commercial licence terms, so not used.
- OWID: the same WHO/IHME data via an aggregator.
