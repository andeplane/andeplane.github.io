# University degrees — checks

All run on 2026-12-23. Web pages were read through a tool that returns a summary of the page, not its full text.

## 1. Route: the staged tables are what the mirror holds
- `fetch.py` and a separate download: the four files are byte-identical (sha256 in SOURCE.md).
- Independent recompute with a separate standard-library script (Python `-I`, outside the repo) from the raw files: 184 rows in each of the three tables, **0 differences** in country, value or year.
- For the 181 countries whose three figures are of one year, the total lies between the figures for women and men in every case.

## 2. Reference figures (in `tools/stats/university-degrees.ts`)
| Where | Built | Reference | Difference | From |
|---|---|---|---|---|
| United States, women, 2024 | 40.45 | 40.1 | +0.35 | U.S. Census Bureau, *Educational Attainment in the United States: 2024*, Current Population Survey ASEC, bachelor's degree or higher, aged 25+: https://www.census.gov/newsroom/press-releases/2025/educational-attainment-data.html (3 September 2025) |
| United States, men, 2024 | 37.58 | 37.1 | +0.48 | the same page |
| Singapore, both sexes, 2022 | 36.19 | between 35 and 38 | inside | Singapore Department of Statistics, *Statistics Singapore Newsletter*, Issue 2, 2022, p. 16: residents aged 25+ with university qualifications rose "from 10-14 per cent to 35-38 per cent" among males and females, 2000 to 2021: https://www.singstat.gov.sg/files/0e5f2465-dc0a-4f72-b14f-394a107a6ce2.pdf |

- **Same ages, same level** in all three. The United States is about 0.4 points high for both sexes; the reason was not found. The tolerance is 0.6.
- **Singapore for the same year:** the UIS has 34.5 (women) and 37.7 (men) for 2021, which round to the page's 35 and 38. The page's text gives the range, not which sex has which end, and no total; the chart with the yearly values could not be read. The build tool can only compare the year that is built (2022), so it tests the total against the range.
- **Read this honestly:** these are two countries with good surveys and a clear bachelor's degree. The UIS receives its data from national offices, so the checks test the UIS's and the World Bank's handling, not an independent measurement. **No country with a low figure or a disputed classification was confirmed.**

## 3. Read, but not usable as a check
- **Zimbabwe, ZIMSTAT**, *Education and the Labour Market in Zimbabwe* (labour force survey, second quarter 2025), https://www.zimstat.co.zw/wp-content/uploads/Macro/Labor-force/2026/Thematic%20Report%20on%20Education_310726.pdf: 9.5% of people aged **16 and over** have higher education (men 10.1, women 9.0), a group that includes vocational certificates and short-cycle programmes. No figure for bachelor's degrees. The 2022 census report on education (https://www.zimstat.co.zw/wp-content/uploads/publications/Population/population/phc2022/2022_PHC_Education_Report.pdf) counts 663,320 people with a tertiary qualification; its split by level is in a chart that could not be read.
- **South Africa, Statistics South Africa**, General Household Survey 2024 (P0318): the PDF could not be opened.
- **Norway, Statistics Norway (SSB)**, *Befolkningens utdanningsnivå*, table by age and sex, 1 October 2025: https://www.ssb.no/utdanning/utdanningsniva/statistikk/befolkningens-utdanningsniva. Adding up its age groups from 25 (weighted by their population, computed here): university and college education 42.0% (men 36.4, women 47.6), and with vocational colleges (*fagskole*) 45.9% (men 41.2, women 50.5). SSB has no separate bachelor's line: its lower level is everything up to four years, shorter programmes included. So it can be set against the UIS's "at least short-cycle tertiary", 43.3% for 2023 (men 37.9, women 48.7), two years earlier: consistent. It does not test the 32.2% with at least a bachelor's.
- **Eurostat, OECD, Statistics Canada, ABS:** not read; the first two publish mainly ages 25–64.

## 4. Jumps and inconsistencies in the series
A stock of adults with degrees cannot fall or double within a year or two. Every country whose latest figure (2015 or later) differs from its previous one, at most five years older, by 4 points or more, or by a factor of 1.6 or more:

| Country | Previous | Latest | Remark |
|---|---|---|---|
| South Africa | 7.0 (2023) | 14.4 (2024) | also 13.0 in 2021 between 6.6 and 6.1; two ways of sorting diplomas |
| Nigeria | 3.8 (2023) | 10.6 (2024) | 11.0 in 2021, 3.5 in 2022 |
| Sri Lanka | 0.9 (2022) | 5.4 (2023) | 0.7–0.9 from 2013 to 2022, 14.1 in 2009; with short-cycle 5.5 |
| Ecuador | 12.4 (2021) | 8.0 (2024) | with short-cycle steady at 15 |
| Costa Rica | 21.6 (2020) | 16.8 (2024) | with short-cycle 20–22 |
| Slovenia | 26.1 (2022) | 22.0 (2023) | |
| Tonga | 5.5 (2021) | 11.4 (2023) | |
| Turkmenistan | 13.8 (2019) | 9.6 (2022) | |
| Ethiopia | 6.3 (2021) | 3.8 (2022) | |
| Tanzania | 1.4 (2018) | 2.3 (2022) | small numbers |
| Mauritania | 2.5 (2013) | 5.2 (2015) | |
| Suriname | 5.0 (2018) | 8.9 (2022) | |
| Fiji | 5.2 (2017) | 10.0 (2021) | |
| Maldives | 6.4 (2017) | 11.0 (2019) | 1.4 in 2014 |
| Samoa | 11.0 (2019) | 16.5 (2022) | |
| Dominican Republic | 14.4 (2019) | 19.2 (2024) | 18.1 in 2016 |
| Qatar | 19.0 (2017) | 30.4 (2022) | |
| Saudi Arabia | 30.9 (2023) | 36.0 (2024) | |
| Jordan | 18.7 (2022) | 23.2 (2023) | |
| Israel | 32.5 (2022) | 38.3 (2023) | 37.2 in 2021: 2022 is the odd one |
| Mongolia | 31.2 (2023) | 35.5 (2024) | |
| New Zealand | 28.1 (2016) | 32.3 (2020) | four years; plausible |

Over a longer gap: Timor-Leste 7.4 (2016) → 20.4 (2022), Comoros 5.7 (2014) → 14.1 (2022), Algeria 2.3 (2011) → 11.4 (2019), Russia 59.3 (2010) → 41.2 (2021; 64.1 with short-cycle).

The causes in the "Remark" column are readings of the series, not statements by the UIS.

**Zimbabwe** does not trip the rule (0.9 in 2022, 1.1 in 2023), but its history does: 7.0 (2015), 3.3 (2017), 5.7 (2019), then 1.0 (2021), 0.9, 1.1. At least short-cycle tertiary is 17.4 for 2023. The fall from 5.7 to 1.0 in two years cannot be real; most likely degrees are now counted a level lower. Its rank, third lowest, should not be trusted. It is therefore **left out of the map** (`drop` in the build tool) and named in the caveats, although no national bachelor's figure for ages 25+ was found to replace it. It stays in the staged tables. 183 countries and areas remain, 175 of them UN members (90.7%).

**Bachelor's or higher above "short-cycle or higher"** for the same country and year, which is impossible if both come from one source: Jordan 2023 (23.2 against 22.0), Pakistan 2021 (9.9 against 8.6), Mozambique 2022 (3.0 against 2.7). The two series mix surveys; the differences are small.

## 5. Plausibility
- Highest: United Arab Emirates 52.7, Ireland 41.9, Luxembourg 41.9, Switzerland 41.6, Lithuania 41.3. (Ireland and Luxembourg are 41.8524 and 41.8520: two figures, not a copy.)
- Lowest: Burundi 0.9 (2017), Niger 1.0, Zimbabwe 1.1, Malawi 1.3 (2020), Chad 1.8 (2019).
- Norway 32.2 (women 39.5, men 24.9), 2023; with short-cycle programmes 43.3.
- Women ahead in 97 of the 181 countries whose figures for women and men are of the same year as the total. Widest: Qatar +23.8, Norway +14.6, Iceland +14.5; Japan −18.0.
- That the gap between women and men in the Gulf states comes from men who migrated for work is the usual explanation and was not checked against a source; the page says "a likely reason".
