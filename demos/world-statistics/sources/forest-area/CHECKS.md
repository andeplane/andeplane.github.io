# Forest — checks

All run on 2026-12-23. The reference pages were read by the coordinating session the same day through a search and page-reading tool that returns excerpts, not full pages; the figures below are those excerpts. This worker had no web access and did not open the pages again.

**How independent are they?** Not fully. Countries report their forest to the FAO, so a national inventory and the FAO's figure can rest on the same fieldwork. The national figures check that the numbers arrived here unharmed and mean what the page says; they are not a second measurement.

## 1. Route: the staged tables are what the mirror holds
- `fetch.py` run twice into separate download folders: downloads and tables byte-identical (sha256 in SOURCE.md).
- Independent recompute with a separate standard-library script (Python `-I`, exact fractions, outside the repo) from the raw files, change included:

| Table | Rows | Differences |
|---|---|---|
| `forest-area-share` | 213 | 0 |
| `forest-area-2000` | 206 | 0 |
| `forest-area-2025` | 209 | 0 |
| `forest-area-change` | 187 | 0 (to the four decimals kept) |

## 2. National inventories
| Where | Here (FAO via World Bank) | National figure | Difference | Source read |
|---|---|---|---|---|
| Germany, share | 32.84% (2024) | 32.3% of 35,754,330 ha (2022) | +0.5 points | Fourth National Forest Inventory (BWI 2022), https://www.bundeswaldinventur.de/fileadmin/Projekte/2024/bundeswaldinventur/Vortr%C3%A4ge_BWI_Webcast/1_Waldland_Deutschland.pdf |
| Germany, area | 114,670 km² (2022) | 11,538,455 ± 134,362 ha (2022) | −0.6%, inside the inventory's error | the same slides |
| Finland, share | 74.15% (2024) | 22.6 of 30.4 million ha of land = 74.3% (2019–2023, FAO definition) | −0.2 points | Natural Resources Institute Finland (Luke), NFI13, https://jukuri.luke.fi/server/api/core/bitstreams/eb3d5f26-f9f3-4aae-9288-0d3e67683b4f/content |
| Finland, area | 225,430 km² (2020–2025) | 22.6 million ha | −0.3% | the same report |
| Sweden, area | 279,340 km² (2020–2025) | 27.9 million ha (FAO definition) | +0.1% | SLU, Swedish National Forest Inventory, https://www.slu.se/en/about-slu/organisation/departments/forest-resource-management/miljoanalys/nfi/our-data/the-latest-statistics/all-land/ |
| Japan, share | 68.34% (2024) | "about two-thirds" of the national land area | +1.7 points against 66.7 | Forestry Agency, Annual Report FY2025 summary, https://www.maff.go.jp/e/data/publish/attach/pdf/index-229.pdf |
| Japan, area | 249,080 km² (2025) | about 25 million ha | −0.4% | the same summary |
| Japan, change since 2000 | +0.13% | the extent maintained for over 70 years | about none | the same summary |

- **Germany:** the national share is of the whole area, inland water included; the World Bank's is of land without it, so it is higher. The areas agree. The tolerance in the build tool (0.6) is for that difference in definition, not for an unexplained gap.
- **Japan's change** is the only reference in the build tool for the change series. It is a statement about the extent, not a published percentage, and it tests a country where little happened.

## 3. The producer's own report
FAO, FRA 2025, "Forest extent and change", https://openknowledge.fao.org/server/api/core/bitstreams/2dee6e93-1988-4659-aa89-30dd20b43b15/content/FRA-2025/forest-extent-and-change.html. This checks the route and the edition, not the FAO.

| What | FRA 2025 | From the area series here |
|---|---|---|
| Brazil, net change per year 2015–2025 | −2.94 million ha | −2.94 (5,155,089 to 4,860,866 km²) |
| China, the same | +1.69 million ha | +1.69 |
| Russia, the same | +942,000 ha | +942,376 |
| World, net loss per year 2015–2025 | 4.12 million ha | 4.10 (209 places) |
| World, net loss per year 2000–2015 | 3.68 million ha | 3.55 (207 places, the Channel Islands included) |
| World forest, 2025 | 4.14 billion ha | 4.127 (209 places) |
| Share of the world's forest in Russia, Brazil, Canada, the United States and China | 54% | 53.7% of 4.14 billion ha |
| Share in the ten largest | 66% | 66.0% |

- The per-year changes check the 2015 and 2025 figures behind the change series for its largest movers. No independent figure for a change since **2000** was read for any country with a large change.
- The report counts seven places without forest, 49 more under 10%, and seven of the top ten at 90% or more. Here three have none (Gibraltar, Monaco, Nauru), 43 more are under 10%, and four are at 90% or more (Micronesia, Suriname, Gabon, Palau). The FAO lists more territories than the World Bank, French Guiana among them; the report's own list was not compared place by place.

## 4. Disagrees, or not comparable
- **World Bank's world row:** 31.10% and 40.35 million km² for 2023, against the FAO's 32% and the 41.40 million km² its own country rows add up to. Its fall from 2015 to 2023 (5.0 million ha a year) does not fit the FAO's 4.12 either. Not used (SOURCE.md).
- **India:** 24.4% here. The India State of Forest Report 2021 gives forest **and tree cover** together as 24.62% of the geographical area (https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=1989495). Another definition, so the closeness proves nothing; not in the build tool.

## 5. Plausibility
- Share, highest: Micronesia 92.1, Suriname 91.5, Gabon 91.4, Palau 90.8, Solomon Islands 89.8. Lowest: Gibraltar, Monaco and Nauru 0, then Greenland, Egypt and Oman under 0.05.
- Change, lowest: Burkina Faso −49.2, Benin −44.8, Chad −43.2, Gambia −41.5, Cambodia −41.3. Highest: Iceland +90.8 (322 to 615 km²), Rwanda +55.1, Uruguay +51.5, Burundi +44.2, Cabo Verde +34.7.
- 84 countries lost forest, 91 gained, 12 are exactly unchanged.
- One break stands out: Nicaragua, −36% between 2022 and 2023 (SOURCE.md).

## Not verified
- The large changes themselves (Burkina Faso, Benin, Chad, Gambia, Cambodia; Iceland, Rwanda, Uruguay): no national figure was read.
- The FAO's own licence terms for FAOSTAT.
- Why Nicaragua's figure breaks in 2023 and ends there.
