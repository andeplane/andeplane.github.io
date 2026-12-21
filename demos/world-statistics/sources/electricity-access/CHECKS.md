# Access to electricity — checks

All run on 2026-12-21. The only network route from this machine is raw.githubusercontent.com: the World Bank, the IEA, ESMAP, DHS and national statistics websites could not be opened, and no tool for reading web pages was available to this worker. Every reference figure below was therefore read from a file on GitHub that a national statistics body publishes itself (its national SDG reporting platform), saved with its sha256.

## 1. Route: the staged tables are what the mirror holds
- `fetch.py` run twice into separate download folders: the three datapoint files are byte-identical (sha256 in SOURCE.md).
- Independent recompute with a separate standard-library script (Python `-I`, outside the repo) from the raw DDF files: total 214 rows, urban 212, rural 209; **0 differences** in country, value or year from the staged CSVs.
- World figures are the World Bank's `WLD` rows for 2024: 91.93 (total), 97.76 (urban), 84.89 (rural).

## 2. Like for like: the World Bank's figure against the national survey of the same year
The Global Electrification Database is built from national household surveys. These are the national statistics offices' own published figures for SDG 7.1.1, compared with the World Bank's figure for the **same country and year** in this release.

| Country, year | National figure (survey) | World Bank, this release | Difference |
|---|---|---|---|
| Ghana 2017, total | 81.1 (GLSS 7) | 79.0 | −2.1 |
| Ghana 2017, urban | 92.0 | 90.0 | −2.0 |
| Ghana 2017, rural | 67.2 | 65.3 | −1.9 |
| Ghana 2013, total | 70.6 (GLSS 6) | 70.7 | +0.1 |
| Ghana 2013, urban | 88.6 | 88.5 | −0.1 |
| Ghana 2013, rural | 48.3 | 50.8 | +2.5 |
| Ghana 2006, total | 49.2 (GLSS 5) | 55.1 | +5.9 |
| Cambodia 2019, total | 85.8 (CSES) | 84.0 | −1.8 |
| Cambodia 2019, rural | 79.1 | 80.0 | +0.9 |
| Cambodia 2017, total | 85.9 (CSES) | 89.1 | +3.2 |
| Cambodia 2013, total | 50.9 (CSES) | 50.9 | 0.0 |

Sources:
- Ghana Statistical Service, Ghana Living Standards Survey rounds 5–7, as published on Ghana's national SDG reporting platform: `https://raw.githubusercontent.com/sustainabledevelopment-ghana/sdg-data/develop/data/indicator_7-1-1.csv` (sha256 `be4b06ad45ade0072622f23c2e898825ff8c64d30bc60e598a3f7200d362c728`); metadata names "Ghana Statistical Service, Ghana Living Standards Survey, 2017".
- National Institute of Statistics (NIS), Ministry of Planning, Cambodia Socio-Economic Survey, as published on Cambodia's national SDG platform: `https://raw.githubusercontent.com/sdg-cambodia/data/gh-pages/en/data/7-1-1.csv` (sha256 `588cda179d1354c88b180cf84164635df8e2d2b00aa08976dc9ebc83d90479a4`), metadata `en/meta/7-1-1.json` (sha256 `64005a64945696ee24fa3f272f218a89d58c5283d0bb4dad0b36074be066652a`).

Reading: in survey years the World Bank's figures sit within about 2–3 points of the national surveys, which is what the modelling should give (it smooths between surveys and may use other surveys of the same year). Ghana 2006 differs by 6 points; the World Bank's series for Ghana draws on more surveys than the GLSS (e.g. DHS 2008), so a year between two surveys moves. These checks are for years before 2024; the build tool cannot compare them, because it compares the built year only.

## 3. Reference figures for 2024 (in `tools/stats/electricity-access.ts`)
| Where | Built | Expected | From | What it checks |
|---|---|---|---|---|
| United States, total | 100.0 | 99.94 ± 0.1 | HUD and Census Bureau, American Housing Survey 2021, households with electricity, on the U.S. SDG national reporting platform: `https://raw.githubusercontent.com/GSA/sdg-data-usa/develop/data/indicator_7-1-1.csv` (sha256 `1929b010769207b531b7df7c585f22c0a26e659e86dd218313f916a09b689f11`, metadata `meta/7-1-1.yml`) | a second body's own measurement; households, 2021 |
| United Kingdom, total | 100.0 | 100 ± 0 | ONS, UK SDG data: `https://raw.githubusercontent.com/ONSdigital/sdg-data/develop/data/indicator_7-1-1.csv` (sha256 `15428fdd5f1fa0d2c40e6bfee7b7ec1bf65363907296b2be249a59ef4e0d0a25`) | the route only: ONS republishes the World Bank figure (`source_organisation_1: World Bank (WB)`) |
| United Kingdom, urban and rural | 100.0, 100.0 | 100 ± 0 | ONS 7.1.1 metadata: "100% of people in rural areas and 100% of people in urban areas also have access" | the route only |

**Read this honestly:** none of these checks a country where access is incomplete in 2024. The meaningful checks (section 2) are for survey years 2006–2019. Before this goes live it should be compared with figures for 2023 or 2024 read from a primary page, for example:
- the World Bank / ESMAP *Tracking SDG7 2026* report or its press release (world access rate and people without electricity in 2024; https://www.worldbank.org/en/news/press-release/2026/06/16/accelerating-universal-energy-access, https://trackingsdg7.esmap.org/);
- the IEA's own, separately made access estimates (https://www.iea.org/reports/sdg7-data-and-projections/access-to-electricity, https://www.iea.org/commentaries/electricity-access-continues-to-improve-in-2024-after-first-global-setback-in-decades);
- a recent national survey of a low-access country (e.g. the Nigeria DHS 2023–24 key indicators, https://dhsprogram.com/publications/publication-PR157-Preliminary-Reports-Key-Indicators-Reports.cfm), noting that DHS reports households, not people.

## 4. Plausibility
- Lowest 2024: South Sudan 5.4, Chad 13.4, Malawi 15.6, Central African Republic 18.2, Burundi 20.1. Rural lowest: South Sudan 0.7, DR Congo 1.0, Angola 1.3.
- India 99.9, Bangladesh 99.5, Nigeria 62.5, Kenya 77.0, Ethiopia 56.6, South Africa 90.2, North Korea 61.4.
- World 91.9% for 2024, up from 91.6% (2023) and 91.3% (2022), the World Bank's own aggregates.

## Checks read on 2026-12-21 (after staging)

- **World, 2024:** the World Bank's press release for Tracking SDG7 2026, https://www.worldbank.org/en/news/press-release/2026/06/16/accelerating-universal-energy-access: "In 2024, the global access rate stagnated at 92 per cent", and "655 million people globally still lack access to electricity". Built: 91.93%. The producer's own summary, so it checks the route and the year, not the World Bank; in the build tool (±0.5).
- **IEA (a separate estimate):** https://www.iea.org/reports/sdg7-data-and-projections/access-to-electricity gives 750 million people without access in 2023 and developing Asia at 97% in 2023; https://www.iea.org/commentaries/electricity-access-continues-to-improve-in-2024-after-first-global-setback-in-decades gives no 2024 world share in its text. The IEA counts about 95 million more people without access than the World Bank for nearby years; no country rate could be read from its text (they are in charts), so nothing from the IEA is in the build tool.
- **Nigeria DHS 2023–24 key indicators** (https://dhsprogram.com/pubs/pdf/PR157/PR157.pdf, fieldwork 1 Dec 2023 to 7 May 2024): no household electricity share was found in the text read.
- Tracking SDG7 (trackingsdg7.esmap.org) could not be opened.

So the 2024 checks are: the world figure (the World Bank's own), the United States (American Housing Survey 2021, an older year) and the United Kingdom (a republication). The same-year national survey comparisons for Ghana and Cambodia above remain the only check of country figures against a second body.
