# Immigrants — source notes

**What it is:** the people who live in a country (or area) other than the one they were born in: the international migrant stock at mid-2024, as a share of the population and as a number of people. Refugees are included.

## Source (primary)
- **Producer:** United Nations, Department of Economic and Social Affairs, **Population Division**, *International Migrant Stock 2024* (https://www.un.org/development/desa/pd/content/international-migrant-stock): "233 countries and areas", 1990 to 2024.
- **Republished by:** World Bank, **World Development Indicators**, series `SM.POP.TOTL.ZS` "International migrant stock (% of population)" and `SM.POP.TOTL` "International migrant stock, total".
- **WDI metadata, as carried by the mirror** (`ddf--concepts--continuous.csv`), read in full:
  - source "International Migrant Stock, United Nations (UN), publisher: UN Population Division"; `license_type: CC BY-4.0`.
  - The basic data are mostly population censuses, and some registers and surveys. Migrants are the foreign-born where a country records place of birth; where it does not, foreign citizens are counted instead. Where there is no information at all, the UN imputes the figure. The metadata does not say which countries are which.
  - When a country breaks up, people who had moved within it become international migrants without moving again.
  - World aggregates are computed by the World Bank and "may differ from those published by the United Nations Population Division".
  - The UN calculates the shares with its own population figures, so the number divided by the WDI's population need not give the share.
- **Citation:** *United Nations, Department of Economic and Social Affairs, Population Division (2024). International Migrant Stock 2024. Via World Bank, World Development Indicators (SM.POP.TOTL.ZS, SM.POP.TOTL), CC BY 4.0.* The UN page that was read gives no suggested citation; this one follows the form the Population Division uses for its other datasets.

### Licence
- World Bank: both series are labelled CC BY 4.0. This is the label relied on, with the UN credited as the producer.
- UN: the Population Division's page for the report *International Migrant Stock 2024: Key facts and figures* (https://www.un.org/development/desa/pd/content/international-migrant-stock-2024-key-facts-and-figures) is marked **Creative Commons Attribution 3.0 IGO**. That is the report on the same data; the dataset's own page, as read, shows no licence. Both licences allow redistribution with attribution, so there is no known conflict.

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official WDI bulk CSV, 2026-10-14; see `sources/income/SOURCE.md` for the mirror). Retrieved 2026-12-23. The UN's own workbook was not reachable from this machine.
- Files and sha256 (downloaded twice, byte-identical):
  - `datapoints/ddf--datapoints--sm_pop_totl_zs--by--economy--year.csv` — `44ad1b58a1a1c64f7496d331373b826cdcbf1a107278a696e9bcdea3180be695`
  - `datapoints/ddf--datapoints--sm_pop_totl--by--economy--year.csv` — `a688151a207398a495f766f5d4e9f462e1c8e82d10598256c9246538ea39f4a9`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- What `fetch.py` does: keeps the rows of country entities (regions, income groups and World excluded; the Channel Islands, which have no country code, and dissolved states skipped, as in `backlog/_scripts/common.py`), takes **2024**, strips the mirror's trailing zeros and writes the value text unchanged. Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**2024** (mid-year) for every country in both series. The series has the years 1990, 1995, 2000, 2005, 2010, 2015, 2020 and 2024 only.

## Series / filters
| Table | Series | Rows | On the page | World 2024 |
|---|---|---|---|---|
| `immigrants-share` | SM.POP.TOTL.ZS | 215 | 214 (St. Martin left out) | 3.73 |
| `immigrants-total` | SM.POP.TOTL | 214 | 214 | 303,397,238 (not on the map, see below) |

### St. Martin (French part): left out
The share is exactly 0.0 in all eight years from 1990 to 2024, and the World Bank has no number of migrants for it in any year. Every other economy with a share has a number too. The Dutch half of the same island has 69.5%. The zero is therefore read as a missing value written as 0, not as a measurement. The row stays in the staged table and the build tool drops it.

### Cuba: kept
Cuba's 0.0 is a rounded real figure: 2,144 people in 2024. The number has fallen in every edition year, from 34,555 in 1990.

### Which world figure
- The UN's own: **304 million, 3.7%** of the world's population in 2024 (UN, Global Issues: Migration, https://www.un.org/en/global-issues/migration, citing the Population Division).
- The World Bank's: **303,397,238, 3.73%**, computed for the economies of the WDI.
- The page shows the World Bank's 3.7% with the shares, because it comes with the data; at one decimal it is the same as the UN's. The total carries no world figure on the map, as for the other totals in the atlas (the page would call it an average); the coverage note gives both.
- The countries staged here add up to 302,175,274 (302,260,813 with the Channel Islands). The remaining 1.1 million of the World Bank's total was not traced.

Missing from both series: Taiwan, Kosovo and Mayotte, and territories that are not World Bank economies (among them Guadeloupe, Martinique, French Guiana, Réunion, Western Sahara and Vatican City).

## Caveats (recommended for the page)
- Foreign-born in most countries, foreign citizens in some; the source does not flag which.
- Refugees are included; borders that moved create migrants who never moved.
- Areas such as Hong Kong, Macao, Guam and Aruba are counted separately, so people from the mainland or the mother country count as born elsewhere. Checked for Hong Kong (CHECKS.md).
- National figures differ by about a point (CHECKS.md).
- This is a stock, not a flow: it does not say how many people moved in 2024.

## Alternatives considered
- The UN's own workbook (sex, age, origin and destination): would be the first choice, but was not reachable from a pinned route.
- OECD, Eurostat: foreign-born by citizenship and birth, but for Europe and OECD members only.
