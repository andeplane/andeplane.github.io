# Tobacco use — checks

All run on 2026-12-23. The web pages were read through a search and reading tool that returns excerpts, not full pages.

## 1. Route: the staged tables are what the mirror holds
- `fetch.py` run twice into separate download folders: files and tables are byte-identical (sha256 in SOURCE.md).
- Independent recompute with a separate standard-library script (Python `-I`, decimal arithmetic, outside the repo) from the raw files: 166 rows in each of the three tables, the same 166 countries, **0 differences** in country, value or year.
- **The World Bank's world averages** were recomputed from the 166 countries with the WDI's population aged 15+ (`SP.POP.TOTL.MA.IN`, `.FE.IN` less `SP.POP.0014.MA.IN`, `.FE.IN`, same commit): 20.275478, 7.402113, 33.278182, against the WDI's 20.275478, 7.402113, 33.278182.
- **Number of users:** the same calculation gives 1.20 billion people in the 166 countries. The WHO's news release of 6 October 2025 says 1.2 billion.

## 2. Reference figures (in `tools/stats/tobacco.ts`)
No survey measures exactly this (age-standardised, 15+, all tobacco, no e-cigarettes, 2024), so each tolerance follows from a stated difference in definition.

| Where | Built (2024) | Reference | From | Why this tolerance |
|---|---|---|---|---|
| United States, both | 15.8 | between 14.2 and 18.7 | CDC, MMWR 72(18), 2023, https://www.cdc.gov/mmwr/volumes/72/wr/mm7218a1.htm : in 2021 18.7% of adults 18+ used any tobacco product, e-cigarettes included; e-cigarettes 4.5% | without e-cigarettes the share is at most 18.7 and at least 18.7 − 4.5 = 14.2, depending on how many use both |
| Sweden, both | 20.3 | 21.4 ± 1.5 | Public Health Agency of Sweden, https://www.folkhalsomyndigheten.se/the-public-health-agency-of-sweden/living-conditions-and-lifestyle/andtg/tobacco/use-of-tobacco-and-nicotine-products/ : 2024, ages 16–84, 5.4% smoke daily; daily snus 22% of men, 10% of women | 5.4 + the mean of 22 and 10. Users of both are counted twice (too high), occasional users are left out (too low). A ballpark that shows snus is in the WHO's figure: smoking alone would be far lower |
| Finland, men | 25.3 | 23 ± 2.5 | Finnish Institute for Health and Welfare (THL), https://thl.fi/en/data-and-statistics/tobacco-and-nicotine-products : 2024, ages 20–64, 23% of men used at least one tobacco or nicotine product daily | includes e-cigarettes and pouches (too high), leaves out occasional users (too low) |
| Indonesia, women | 2.7 | 3.3 ± 0.7 | Global Adult Tobacco Survey 2021 (Ministry of Health with WHO), https://cdn.who.int/media/docs/default-source/ncds/ncd-surveillance/data-reporting/indonesia/indonesia-national-2021-factsheet.pdf | same ages and products, not age-standardised, three years earlier; the WHO's series for women falls from 3.3 (2020) to 3.0 (2022) and 2.7 (2024) |

**Read this honestly:** these are ballpark checks. They would catch the wrong series, sex or unit, or a definition without smokeless tobacco. They do not confirm any figure to the point.

## 3. Read, and not in the build tool
| Where | Built | Other publisher | Remark |
|---|---|---|---|
| Indonesia, men | 59.3 | 65.5 (GATS 2021) | **disagrees by 6 points.** Not the year: the WHO's figure is 59.5 for 2020 and 59.4 for 2022. The survey is not age-standardised and the WHO's model uses more than one survey; whether that explains it was not checked |
| Indonesia, both | 31.0 | 34.5 (GATS 2021) | 3.5 points, follows from the men |
| **Norway, both** | 12.9 (2024) | daily snus 15%, occasional snus 5%, ages 16–79, 2024 ([Statistics Norway](https://www.ssb.no/helse/helseforhold-og-levevaner/statistikk/royk-alkohol-og-andre-rusmidler/artikler/e-sigaretter-mest-populaert-blant-unge-kvinner); [SSB definition](https://www.ssb.no/baerekraftsmaalene/god-helse-og-livskvalitet)) | Not directly comparable: SSB includes tobacco-free nicotine pouches; WHO includes tobacco-containing snus and models age-standardised tobacco use at ages 15+. Different products, ages and methods prevent inferring missing snus users from these rates. Smoking and snus users may overlap. |
| Norway | 12.9 | daily smoking 7% in 2025 (Statistics Norway, https://www.ssb.no/en/helse/helseforhold-og-levevaner/statistikk/royk-alkohol-og-andre-rusmidler) | smoking only |
| United States, men / women | 20.0 / 11.6 | 24.1 / 13.6 in 2021, e-cigarettes included (CDC, MMWR 72(18)) | lower, as it should be; no e-cigarette share by sex was read, so no bounds |
| United States | 15.8 | cigarettes 11.5%, smokeless 2.1% in 2021 (the same); cigarettes 9.9% in 2024 (CDC NCHS, Health E-Stat 115, https://www.cdc.gov/nchs/data/hestat/hestat115.htm) | parts of the whole: a floor |
| Finland | 21.4 | daily smoking in 2024: men 11%, women 9% (THL) | smoking only: a floor |
| World | 19.5 / 6.6 / 32.5 | WDI 20.28 / 7.40 / 33.28 | the WHO's own figures are used (SOURCE.md). They are typed in from the WHO's pages, so testing them in the build tool would test nothing |

## 4. Plausibility
- Both sexes, lowest: Nigeria 3.1, Ghana 3.3, Panama 4.8, Ethiopia 5.2, Liberia 5.2. Highest: Timor-Leste 48.8, Lebanon 46.9, Myanmar 43.4, Serbia 39.7, North Macedonia 39.6.
- Women, lowest: North Korea 0.0, Azerbaijan 0.1, Libya 0.2, Egypt, Nigeria and Oman 0.4. Highest: Nauru 40.9, Serbia 40.2, Lebanon 39.7, Bulgaria 36.7, Andorra 36.4.
- Men, lowest: Nigeria 5.8, Ghana 6.0, Panama 7.8, Liberia 8.7, Ethiopia 8.8. Highest: Timor-Leste 76.2, Myanmar 70.1, Palestine 60.3, Indonesia 59.3, Georgia 57.5.
- Women use more than men in three countries: Nauru (40.9 against 28.7), Andorra (36.4, 34.6) and Serbia (40.2, 39.2).
- Both sexes is the plain mean of women and men in all 166 countries, within 0.05 (SOURCE.md).
- Since 2010 the figure for both sexes has risen in 19 of the 166 countries; the largest rise is Lebanon, +8.0 points.

## Not verified
- The WHO's uncertainty ranges, and which surveys lie behind each country, were not read.
- None of the highest or lowest countries was compared with a national survey.
- How the WHO computes its world figures was not read.
