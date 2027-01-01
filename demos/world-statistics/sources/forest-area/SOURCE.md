# Forest — source notes

**What it is:** the share of each country's land area that is forest, and how much its forest area has changed since 2000, in percent.

## Source (primary)
- **Producer:** Food and Agriculture Organization of the United Nations (**FAO**), *Global Forest Resources Assessment 2025* (FRA 2025) data, published through **FAOSTAT**, Land Use (https://www.fao.org/faostat/en/#data/RL). Countries report to the FAO; where a country does not, the FAO prepares the report itself from existing information.
- **Republished by:** World Bank, **World Development Indicators**, series `AG.LND.FRST.ZS` "Forest area (% of land area)" and `AG.LND.FRST.K2` "Forest area (sq. km)".
- **WDI metadata, as carried by the mirror** (`ddf--concepts--continuous.csv`), read in full:
  - source "FAOSTAT, Food and Agriculture Organization of the United Nations (FAO), uri: https://www.fao.org/faostat/en/#data/RL"; `license_type: CC BY-4.0`.
  - Definition: more than 0.5 hectares, trees able to reach 5 metres, canopy cover over 10 percent, not mainly farm or urban land. Planted stands count (rubber plantations and cork oak are named). Fruit plantations, agroforestry systems and trees in city parks do not. Land temporarily without trees that is expected to regrow counts as forest.
  - The share is of **land area without inland water** (major rivers and lakes).
  - The series does not separate natural from planted forest, so it "may underestimate the rate at which natural forest is disappearing in some countries".
  - "Variations from year to year may be due to updated or revised data rather than to change in area"; how often and how recently countries measured varies.
- **Which edition:** the metadata does not name it. The bulk file runs to 2025, and its changes from 2015 to 2025 equal those in the FRA 2025 report for Brazil, China and Russia (CHECKS.md), so it is the FRA 2025 data.
- **Citation:** *Food and Agriculture Organization of the United Nations (FAO), Global Forest Resources Assessment 2025 data, FAOSTAT Land Use. Via World Bank, World Development Indicators (AG.LND.FRST.ZS, AG.LND.FRST.K2), CC BY 4.0.* This wording is ours; no citation text of the FAO's was read.

### Licence
- The FAO's own terms are the same: its [Statistical Database Terms of Use](https://www.fao.org/contact-us/terms/db-terms-of-use/en/) put FAOSTAT datasets under CC BY 4.0, with credit to the FAO (excerpt read 2026-12-23).
- World Bank: both series are labelled **CC BY 4.0**. This is the label relied on, with the FAO credited as producer.

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official WDI bulk CSV, 2026-10-14; see `sources/income/SOURCE.md` for the mirror). Retrieved 2026-12-23. FAOSTAT was not reachable from this machine.
- Files and sha256 (downloaded twice, byte-identical):
  - `datapoints/ddf--datapoints--ag_lnd_frst_zs--by--economy--year.csv` — `2efe51036cd4d0c91844b6b90fa72a67fd808c515a6e3a36eb99d0d16349557a`
  - `datapoints/ddf--datapoints--ag_lnd_frst_k2--by--economy--year.csv` — `7759dd4bafde382c6b1628f0354b56015a07694843af5c64ab6cfc67a25d6985`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- What `fetch.py` does: keeps the rows of country entities (regions, income groups, World and the Channel Islands, which have no country code, excluded), strips the mirror's trailing zeros and writes the shares and areas unchanged. A few areas carry the source file's binary rounding noise (Brazil 5607203.7000000002). Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference years
- **Share: 2024**, the last year of the World Bank's share series, for 209 places; **2023** for Gibraltar, Monaco, Nauru and Nicaragua, whose series end there.
- **Change: 2000 to 2025.** The area series has 2025, the year of the FAO's assessment.
- **Years between assessments are filled in.** In all 187 countries of the change series the area moves in a straight line (to the rounding of the figures) from 2000 to 2010, 2010 to 2015, 2015 to 2020 and 2020 to 2025. So the share for 2024 lies on the line between the reports for 2020 and 2025; it is not a separate measurement.

## Series / filters
| Table | From | Rows | On the page |
|---|---|---|---|
| `forest-area-share` | AG.LND.FRST.ZS, 2024 or 2023 | 213 (all 193 UN members) | yes, default |
| `forest-area-change` | computed: 100 × (area 2025 ÷ area 2000 − 1), four decimals | 187 (176 UN members) | yes |
| `forest-area-2000` | AG.LND.FRST.K2, 2000 | 206 | no; what the change is computed from |
| `forest-area-2025` | AG.LND.FRST.K2, 2025 | 209 | no; what the change is computed from |

### Left out of the change: under 50 km² of forest in 2000
A few square kilometres are tens of percent of a very small forest: Bahrain +219% (13.7 to 43.7 km²), Malta +34% (3.5 to 4.7 km²), Kuwait +26% (49.9 to 63.0 km²). `fetch.py` leaves out every place under **50 km²** in 2000, whatever its change: Aruba, Bahrain, Bermuda, Egypt, the Faroe Islands, Greenland, the Isle of Man, Kiribati, Kuwait, Malta, the Maldives, Oman, Qatar, San Marino and Tuvalu (15). The smallest left in are Liechtenstein (53.8 km²) and Djibouti (56.0 km²). A limit of 100 km² would also remove Antigua and Barbuda, Barbados, the British Virgin Islands, Djibouti, Liechtenstein, the Marshall Islands, Palestine and Tonga, none of which has an extreme figure.

### No change figure
- No area for 2000: Curaçao, Sint Maarten, St. Martin (first year 2011), Montenegro and Serbia (2006), Sudan and South Sudan (2012). No other start year is mixed in.
- No area for 2025: Gibraltar, Monaco, Nauru (none has any forest) and Nicaragua.

### Missing from both
Taiwan, Hong Kong, Macao, Kosovo and Mayotte, and territories that are not World Bank economies (among them French Guiana, Guadeloupe, Martinique, Réunion and Western Sahara).

### World figure: none on the page
- The World Bank's world row stops at 2023: 31.10% of land, 40.35 million km².
- It does not match its own countries, which add up to 41.40 million km² for 2023.
- The FAO's figure is 4.14 billion hectares, 32% of the land, in 2025; the 209 places with a 2025 figure add up to 4.127 billion hectares (4.130 with 2023 for the four that end there).
- So the build tool takes no world figure, and the coverage note gives the FAO's in words. `aggregates.csv` keeps the World Bank's row as a record.

## Caveats (recommended for the page)
- Planted forest counts, orchards do not; a net change can hide natural forest replaced by plantations.
- Years between reports are filled in; an unchanged figure can mean nothing new was measured. 12 countries have the same area in every year from 2000 to 2025 (Afghanistan, the Bahamas, Barbados, Grenada, Iran, Jordan, Lesotho, St. Kitts and Nevis, Tonga, Turkmenistan, the Turks and Caicos Islands, Yemen), 35 in every year from 2020 to 2025.
- **Nicaragua:** its area falls from 48,471 km² (2022) to 31,075 km² (2023), −36% in one year, and its share from 40.3% to 25.8%. No other country with over 50 km² moves by more than 9% in a year. That looks like a revision, not a year's loss; the reason was not found.
- National figures use other denominators: Germany's 32.3% is of its whole area, water included.

## Alternatives considered
- Satellite tree cover (for example Global Forest Watch): measures tree cover, plantations and orchards included, and loss apart from gain; another question, and not looked into further.
- FAOSTAT or the FRA platform directly: the first choice, not reachable from a pinned route.
