# Tobacco use — source notes

**What it is:** the share of people aged 15 and over who currently use any tobacco product, smoked or smokeless, daily or now and then, in 2024 (SDG indicator 3.a.1), for everyone, for women and for men. Age-standardised. E-cigarettes are not counted.

## Source (primary)
- **Producer:** World Health Organization (WHO), estimates of the *WHO global report on trends in prevalence of tobacco use 2000–2024 and projections 2025–2030* (6 October 2025), https://www.who.int/publications/i/item/9789240116276, also published in the Global Health Observatory.
- **Republished by:** World Bank, World Development Indicators (WDI), series `SH.PRV.SMOK`, `SH.PRV.SMOK.FE`, `SH.PRV.SMOK.MA`, "Prevalence of current tobacco use" (% of adults / female adults / male adults).
- **WDI metadata, as carried by the mirror**, read in full for the three series:
  - source "Global Health Observatory Data Repository, World Health Organization (WHO)"; `license_type: CC BY-4.0`. It names the Observatory, not the report; that these are the report's estimates is inferred from the years (2000 to 2024), not stated there.
  - counted: cigarettes, pipes, cigars, cigarillos, waterpipes, bidis, kretek, heated tobacco products and all smokeless (oral and nasal) tobacco. Not counted: e-cigarettes and similar devices. Nicotine pouches are not mentioned.
  - method: a statistical model (Bayesian negative binomial meta-regression) fitted for each country, women and men separately. It fills gaps in a country's surveys with information from countries in the same UN subregion, and gives a figure for years without a survey. A country with fewer than two nationally representative surveys in different years gets no estimate.
  - rates are age-standardised to the WHO Standard Population.
  - limitation: large uncertainty where surveys are irregular or gaps are many. The WDI does not carry the uncertainty ranges.
- **Citation:** *World Health Organization (2025). WHO global report on trends in prevalence of tobacco use 2000–2024 and projections 2025–2030; Global Health Observatory (SDG 3.a.1). Via World Bank, World Development Indicators (SH.PRV.SMOK, SH.PRV.SMOK.FE, SH.PRV.SMOK.MA), CC BY 4.0.*

### Licence: read this
- World Bank: the three series are labelled **CC BY 4.0** in the WDI metadata. This is the label for the WDI series, with WHO credited as producer. The [World Bank data terms](https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets) warn that third-party data can have additional restrictions; the WDI label alone does not settle republication rights.
- WHO data: data.who.int puts its datasets under CC BY 4.0 (as recorded in `sources/traffic-deaths/SOURCE.md` for another indicator; not read again for this one).
- WHO reports: published under **CC BY-NC-SA 3.0 IGO**, which is **stricter** (non-commercial, share-alike). The country figures here come from the World Bank's copy, not from the report. Three world figures are transcribed separately from WHO pages and the report; their provenance and applicable terms are distinct from the WDI country series. Verify exact-data reuse and report-derived values before publishing this map. No licence clearance is asserted.

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official WDI bulk CSV, 2026-10-14; see `sources/income/SOURCE.md` for the mirror). Retrieved 2026-12-23.
- Files and sha256 (downloaded twice, byte-identical):
  - `datapoints/ddf--datapoints--sh_prv_smok--by--economy--year.csv` — `c1ee57641ed5a86530c5a426453dd3ba0bfc33ddb45c60b9673fe048c9b58860`
  - `datapoints/ddf--datapoints--sh_prv_smok_fe--by--economy--year.csv` — `0f7d27f1a4f796addaca940d4aa97957082778be16ecd7dcddc5f2ae4327cd0e`
  - `datapoints/ddf--datapoints--sh_prv_smok_ma--by--economy--year.csv` — `4df4878bf8e852fd7bf01a190ce9f142e5360dd71f4d4c738873af6bc8375d12`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- What `fetch.py` does: keeps the rows of country entities (regions, income groups and World excluded), takes **2024**, strips the mirror's trailing zeros and writes the value text unchanged (one decimal). Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**2024** for every country in all three series; no fallback. The series has 2000, 2005, 2007, 2010, 2015, 2020, 2022, 2023 and 2024. No economy has an older figure without one for 2024.

## Series / filters
| Table | Series | Countries | World, WHO (used) | World, World Bank (not used) |
|---|---|---|---|---|
| `tobacco-both` | SH.PRV.SMOK | 166 (165 UN members and Palestine) | 19.5 | 20.28 |
| `tobacco-women` | SH.PRV.SMOK.FE | 166 | 6.6 | 7.40 |
| `tobacco-men` | SH.PRV.SMOK.MA | 166 | 32.5 | 33.28 |

### Which world figure
The page shows the **WHO's own** figures for 2024, typed into `fetch.py`:
- 19.5%: WHO FCTC Knowledge Hub, https://extranet.who.int/fctcapps/fctcapps/fctc/kh/TIInterference/news/tobacco-use-falls-below-20-100-million-now-vape-who-warns
- women 6.6%: WHO news release, 6 October 2025, https://www.who.int/news/item/06-10-2025-who-tobacco-trends-report-1-in-5-adults-still-addicted-to-tobacco
- men 32.5%: the report, https://iris.who.int/server/api/core/bitstreams/2eca3aea-b772-4272-a2ae-6fa26f3f9cd5/content

The World Bank's are its own averages of the 166 economies, weighted by their population aged 15 and over (reproduced to six decimals, CHECKS.md), and come out 0.8 points higher in all three series. How the WHO computes its world figures was not read, so the reason for the gap is not known. The producer's figure is preferred.

### Both sexes is halfway between women and men
In all 166 countries the figure for both sexes is the plain mean of the figures for women and men, within rounding (0.05). It takes no account of how many women and men live there. It matters where most adults are men: weighted by the World Bank's 2024 population aged 15+, Qatar would be 17.0 instead of 12.5, Kuwait 23.9 instead of 19.4, the Maldives 30.1 instead of 25.5. Shown as published; named in the caveats.

Missing UN members (28): Angola, Central African Republic, Djibouti, Equatorial Guinea, Eritrea, Guinea, Namibia, Somalia, South Sudan, Sudan, Syria, Tajikistan, Yemen, Liechtenstein, Monaco, San Marino, Antigua and Barbuda, Barbados, Dominica, Dominican Republic, Grenada, Nicaragua, Saint Kitts and Nevis, Saint Vincent and the Grenadines, Suriname, Trinidad and Tobago, Venezuela, Micronesia. The stated rule is fewer than two national surveys; it was not checked country by country. Also missing: Kosovo, Taiwan, and every territory except Palestine.

## Caveats (recommended for the page)
- Model estimates, with ranges the WDI does not carry; age-standardised, so not the exact share of real people.
- Any use counts, whatever the amount.
- **Norway:** 12.9% for 2024 is modelled, age-standardised tobacco use (ages 15+). [Statistics Norway’s 2024 survey](https://www.ssb.no/helse/helseforhold-og-levevaner/statistikk/royk-alkohol-og-andre-rusmidler/artikler/e-sigaretter-mest-populaert-blant-unge-kvinner) reports 15% daily and 5% occasional snus use among ages 16–79; its [definition](https://www.ssb.no/baerekraftsmaalene/god-helse-og-livskvalitet) includes tobacco-free nicotine pouches. [WDI/WHO metadata](https://databank.worldbank.org/metadataglossary/world-development-indicators/series/SH.PRV.SMOK) includes tobacco-containing snus, not an equivalent nicotine-use measure. These rates cannot establish missing snus users.
- **Indonesia:** men 59.3%, against 65.5% in the national survey of 2021.
- Both sexes is a plain mean of women and men.

## Alternatives considered
- National surveys (GATS, STEPS, health interview surveys): the inputs; different ages, years and definitions. Used in CHECKS.md.
- Smoking only: hides snus and chewing tobacco, which matter in Scandinavia and South Asia.
- The WHO's own files (GHO, the report's annex): the original, not reachable from this machine.
