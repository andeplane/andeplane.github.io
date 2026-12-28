# Immigrants — checks

All run on 2026-12-23. Web pages were read through a page-reading tool that returns the figures it finds, not the page itself.

## 1. Route: the staged tables are what the mirror holds
- `fetch.py` run twice into separate download folders: the files and the tables are byte-identical (sha256 in SOURCE.md).
- Independent recompute with a separate standard-library script (Python `-I`, decimal arithmetic, outside the repo) from the raw DDF files: share 215 rows, total 214 rows; **0 differences** in country, value or year.
- The World rows are the World Bank's `WLD` rows for 2024: 3.729711162% and 303,397,238.

## 2. Against other publishers
| Where | UN via World Bank (mid-2024) | Other publisher | Difference | Source read |
|---|---|---|---|---|
| World, share | 3.73% | 3.7% | 0.0 | United Nations, Global Issues: Migration, citing the UN Population Division, https://www.un.org/en/global-issues/migration |
| World, number | 303.4 million | 304 million | −0.2% | the same page |
| Australia, share | 30.4% | 31.5% (30 June 2024) | −1.1 points | Australian Bureau of Statistics, *Australia's population by country of birth, June 2024*, https://www.abs.gov.au/statistics/people/population/australias-population-country-birth/jun-2024 |
| Australia, number | 8,111,404 | 8.6 million | −6% | the same page |
| United States, share | 15.2% | 14.8% (2024) | +0.4 points | U.S. Census Bureau, 250 years of the foreign-born population, July 2026, https://www.census.gov/library/stories/2026/07/foreign-born-population-250-year-history.html |
| United States, number | 52,375,047 | 50.2 million | +4% | the same page |
| Sweden, share | 21.4% | 20.8% (31 December 2024) | +0.6 points | Statistics Sweden, *Sweden's population in summary 1960–2024*, https://www.scb.se/en/finding-statistics/statistics-by-subject-area/population-and-living-conditions/population-composition-and-development/population-statistics/pong/tables-and-graphs/swedens-population-in-summary-1960-2024/ |
| Sweden, number | 2,272,158 | 2,200,238 | +3% | the same page |
| Germany, share | 19.8% | 19.4% (2024) | +0.4 points | Statistisches Bundesamt, press release 181 of May 2025, https://www.destatis.de/DE/Presse/Pressemitteilungen/2025/05/PD25_181_125.html |
| Germany, number | 16,750,084 | 16.1 million | +4% | the same page |

The first two rows are the producer's own summary: they check the route and the year, not the UN. The four countries are national statistics offices.

Reading the differences:
- **Australia** is the largest gap. The reason was not found. The UN's report on this edition is dated January 2025, so the figure may rest on older Australian figures: the ABS gives 30.7% for 2023.
- **United States:** the Census page does not name the survey behind its 2024 figure. The reason for the UN's higher number was not checked.
- **Germany:** the national figure covers people who immigrated since 1950 and live in private households; shared housing such as refugee shelters is left out, so it should be lower than the UN's.
- **Sweden:** half a year apart, and the UN is still higher. The reason was not checked.

## 3. Read, but not comparable enough for the build tool
- **Norway:** the UN has 1,012,404 people, 18.2%, in mid-2024. Statistics Norway counts 987,120 immigrants, 17.5%, on **1 January 2026** (https://www.ssb.no/en/befolkning/innvandrere/statistikk/innvandrere-og-norskfodte-med-innvandrerforeldre). Its definition is narrower: born abroad of two foreign-born parents and four foreign-born grandparents. It lists another 41,845 foreign-born people with one Norwegian-born parent separately. No figure for 2024 could be read on that page.
- **Hong Kong:** the UN has 41.3%, 3,063,318 people, in 2024. The 2021 census counts 2,213,862 people born in the mainland, Macao or Taiwan (29.9%) and 624,374 born elsewhere (8.4%): 38.3% together (https://www.census2021.gov.hk/doc/pub/21c-summary-results.pdf, table 2.3). The UN's figure can only be reached by counting people born in the mainland, so moves between areas of one state count.

## 4. Plausibility
- Highest shares: Qatar 76.7, United Arab Emirates 74.0, Monaco 70.2, Sint Maarten 69.5, Liechtenstein 69.4. In the Gulf, migrants were 76% of the workforce in Saudi Arabia and 95% in Qatar in 2020 (International Labour Organization, *Social protection for migrant workers in countries of the Cooperation Council*, citing the Gulf Labour Markets, Migration and Population programme, https://www.ilo.org/media/358976/download).
- Lowest: Cuba 0.0 (2,144 people), then China, Madagascar, Myanmar and the Philippines at 0.1.
- St. Martin (French part) is 0.0 in every year with no number of people: an artefact, dropped (SOURCE.md).
- Large changes between edition years: Colombia 145,504 (2015) to 3,063,518 (2024), Poland 738,099 (2020) to 1,739,901 (2024).

## Not verified
- The UN's own workbook and its report *International Migrant Stock 2024: Key facts and figures*: the PDF could not be opened. Which countries are counted by citizenship, and which are imputed, is therefore not known here.
- No country in Africa, Latin America or the Gulf was compared with its national statistics office.
