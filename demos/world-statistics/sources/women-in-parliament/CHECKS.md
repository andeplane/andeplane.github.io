# Women in parliament — checks

All run on 2026-12-23. The web pages were read by the coordinator of this work through a search and reading tool that returns excerpts, not full pages; the figures are quoted as passed on.

## 1. Route: the staged table is what the mirror holds
- `fetch.py` run twice into separate download folders: the files and the tables are byte-identical (sha256 in SOURCE.md).
- Independent recompute with a separate standard-library script (Python `-I`, decimal arithmetic, outside the repo) from the raw DDF files: 184 rows, **0 differences** in country, value or year.
- The World row is the World Bank's `WLD` row for 2025: 27.248555227%.

## 2. Against the IPU's own publications (the producer: checks the route and the year, not the IPU)
"Women in parliament in 2025: the year in review", https://www.ipu.org/file/23136/download, situation on 1 January 2026:

| Where | Built (2025) | IPU | Difference |
|---|---|---|---|
| World, lower and single chambers | 27.25 | 27.4 | −0.15 |
| Rwanda | 63.75 | 63.8 | 0.0 (rounding) |
| Nicaragua | 54.95 | 55.0 | 0.0 (rounding) |
| Bolivia | 50.77 | 50.8 | 0.0 (rounding) |
| Mexico | 50.20 | 50.4 | −0.2 |
| **Cuba** | **55.74** | **57.2** | **−1.5** |
| Andorra, United Arab Emirates | 50.0 | parity | 0.0 |

- **Cuba does not agree.** The IPU's 2026 map (https://www.ipu.org/file/23158/download) has 267 of 467 seats, 57.2%; the figure here is 262 of 470, unchanged since 2023. The IPU's count looks like an update made after the data used here. The page says so in a caveat; it is not in the build tool.
- **Mexico:** 0.2 points apart, which one seat in 500 would explain; the reason was not checked. Not in the build tool.
- **World:** the IPU's press release of March 2025 gives 27.2% in 2025 (https://www.ipu.org/news/press-releases/2025-03/ipu-report-parliamentary-gender-gap-narrowed-over-past-30-years-progress-stalled-in-2024; the excerpt does not say which chambers). Its averages page (https://data.ipu.org/women-averages/) gives 27.9% for lower and single chambers on 2 November 2026, and says that its figures correspond to filled seats. The figure here lies between the first two and below the later one.

## 3. Against the parliaments themselves
| Where | Built (2025) | Parliament | Difference | Source |
|---|---|---|---|---|
| United Kingdom | 40.46 (263 of 650) | 263 of 650 (40%) elected at the 2024 general election | 0.0 | House of Commons Library, SN06652, https://commonslibrary.parliament.uk/research-briefings/sn06652/ |
| United Kingdom | 40.46 | 265 women, 40.8%, on 9 March 2026 | −0.3 | House of Commons Library, SN01250, https://researchbriefings.files.parliament.uk/documents/SN01250/SN01250.pdf |
| **Norway** | **40.24 (68 of 169)** | **69 of 169, 40.8%, elected for 2025–2029** | **−0.6, one seat** | Stortinget, https://undervisning.stortinget.no/skolebesok/stortinget-rom-for-rom/ |

- **Norway is one seat apart.** Deputies who meet for members of the government are a possible reason; this was not confirmed. The build tool compares it with a tolerance of one seat and says so, and the page has a caveat.

## 4. Plausibility
- Highest: Rwanda 63.8, Cuba 55.7, Nicaragua 54.9, Bolivia 50.8, Mexico 50.2, then Andorra and the United Arab Emirates at exactly 50.
- Lowest: Oman, Tuvalu and Yemen 0, Vanuatu 1.9 (1 of 52), Papua New Guinea 2.7. The zeros are not gaps: all three countries have had figures above zero, Yemen 0.3 (2019–2020), Oman 2.3 (2019–2022) and Tuvalu 6.25 (2019–2023, 1 of 16).
- The United States' 28.935 is 125 of 432, not of 435, which fits a count of filled seats.
- 79 of the 181 countries with a figure for both years have the same one in 2024 and 2025. Largest changes: Kyrgyzstan +12.2, Saint Vincent and the Grenadines −8.4 points.

## Not verified
- The month in 2025 the figures are from.
- Only two countries were compared with their own parliament. No parliament in Africa, Asia, Latin America or the Pacific was.
- The "Suspended" marks are in the country list of the IPU's averages page, https://data.ipu.org/women-averages/ (as of 2 November 2026), read on 2026-12-23.
- Quotas: IPU, compare data, https://data.ipu.org/compare/?field=chamber%3A%3Afield_is_electoral_quota_women&structure=any__lower_chamber : electoral quota for women: yes 119 countries, no 69. IPU press release, March 2026, https://www.ipu.org/news/press-releases/2026-03/womens-representation-in-parliament-sees-sluggish-gains : in 2025 chambers with some form of legislated or voluntary quota elected or appointed 30.9% women on average, against 23.3% without. Both read as excerpts on 2026-12-23.
