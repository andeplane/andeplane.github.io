# Internet access — source notes

**What it is:** the share of a country's population that used the Internet (from any location, on any device) in the last three months.

## Source (primary)
- **Producer:** International Telecommunication Union (ITU), *World Telecommunication/ICT Indicators Database*, indicator "Individuals using the Internet" (SDG 17.8.1). The values are national household-survey results reported to ITU, or ITU estimates where no survey exists.
- **Published under licence by:** World Bank, **World Development Indicators**, series **IT.NET.USER.ZS** "Individuals using the Internet (% of population)", WDI `lastupdated` **2026-11-11**. The WDI metadata gives `License Type: CC BY-4.0` and the note *"Please cite the International Telecommunication Union for third-party use of these data."*
- **Citation:** *International Telecommunication Union (ITU), World Telecommunication/ICT Indicators Database, via World Bank World Development Indicators (IT.NET.USER.ZS), CC BY 4.0.*

### Licence: read this
- World Bank: the series is labelled CC BY 4.0 in WDI metadata, and the World Bank Data Catalog says it "licenses datasets under the Creative Commons Attribution 4.0 International license (CC-BY 4.0)".
- ITU's own website terms (https://www.itu.int/en/about/Pages/terms-of-use.aspx) are **not open**: "ITU grants you permission to download, copy and use content for personal, educational, or non-commercial purposes provided that you acknowledge the source … You may not modify, reproduce, distribute … without obtaining prior written permission from ITU."
- The two statements conflict. Republishing the **World Bank's CC BY-labelled copy** with ITU credited, as the World Bank asks, is the common practice (OWID does the same) and is what I relied on. A non-commercial personal site is also within ITU's own terms. If the owner wants zero ambiguity, ask ITU (indicators@itu.int) or keep the site non-commercial. Not a lawyer; flagged.

## Retrieved via
- DataHub repo **github.com/datasets/internet-users-by-country**, commit `15118525f2d9f0d44dc63651efbb2f60a7b4c10f`, file `archive/wb-internet-users-pct.json`. This is the World Bank API response (`api.worldbank.org/v2/country/all/indicator/IT.NET.USER.ZS`) archived on 2026-12-04, with records reduced by DataHub to the fields iso3, id, country, year and value; the values are untouched. sha256 `070859984f2859a246dd771f98a14dca33c7bb4a34e00560dd811038390ea641`. Also used: `archive/wb-countries.json` (World Bank economy list, to identify aggregates). Retrieved 2026-12-07.
- This is newer than the October 2026 WDI bulk snapshot in open-numbers (182 countries for 2024 there, against 214 rows in the API).
- I also downloaded ITU's own SDG 17.8.1 workbook (`archive/itu-sdg-17.8.1-internet-users.xlsx`, 2025 release) for the estimate-versus-survey flags and the cross-check.

## What I did
- Dropped World Bank aggregates (economies whose region is "Aggregates", plus income-group rows with an empty iso3).
- Kept 188 economies. Year 2024 for 182 of them. Otherwise the latest year ≥ 2020 is used: Eritrea 2020, Myanmar 2020, Timor-Leste 2021, Puerto Rico 2022, West Bank and Gaza 2023, Suriname 2023.
- Values are verbatim (shortest float representation of the API number).

## Reference year
2024. The API has 214 economies (aggregates included) with values for 2024 and only 42 for 2025.

## Series / filters
- `internet-users-pct` (% of population). No filters. Possible later extensions with the same source: mobile-cellular subscriptions and fixed broadband per 100 people (IT.CEL.SETS.P2, IT.NET.BBND.P2, archived in the same DataHub repo).

## Caveats
- **Estimates vs surveys:** in ITU's 2025 workbook, 110 of 181 country values for 2023 are flagged "E" (ITU estimate) and only 71 "C" (country data). For many low-income countries the map shows modelled numbers.
- Survey age ranges differ (e.g. EU surveys cover ages 16–74; ITU adjusts to the total population where it can).
- Values are revised between releases: the median absolute change between ITU's 2025 workbook and the November 2026 WDI for 2023 is 0.6 points, and the maximum is 16.5.
- Missing: North Korea, Turkmenistan and others without data since 2020.

## Alternatives considered
ITU DataHub directly: blocked (DataHub reports HTTP 403 for scripted access, and it is not reachable from here) and under ITU's restrictive terms. Eurostat ICT survey: Europe only. OWID: the same ITU/WB data, one more hop.
