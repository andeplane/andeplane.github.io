# Women in parliament — source notes

**What it is:** the share of the seats in a country's national parliament held by women, in the only chamber or, where there are two, the lower one (SDG indicator 5.5.1a), in 2025.

## Source (primary)
- **Producer:** **Inter-Parliamentary Union (IPU)**, *Monthly ranking of women in national parliaments* (IPU Parline, https://data.ipu.org/women-ranking/), compiled from information provided by the national parliaments.
- **Republished by:** World Bank, **World Development Indicators**, series `SG.GEN.PARL.ZS` "Proportion of seats held by women in national parliaments (%)".
- **WDI metadata, as carried by the mirror** (`ddf--concepts--continuous.csv`), read in full:
  - source "Monthly ranking of women in national parliaments, Inter-Parliamentary Union (IPU), uri: https://data.ipu.org/women-ranking/", accessed by the World Bank on 2026-03-29; `license_type: CC BY-4.0`.
  - Seats held by women as a percentage of all **occupied** seats in the single or lower chamber. Upper chambers are not included. Seats can be filled by general election, but also by nomination, appointment, indirect election, rotation or by-election.
  - Parliaments that have been dissolved, or suspended for an indefinite period, are not included, so the number of countries varies. Replacements and by-elections between general elections are hard to keep track of.
  - The indicator "may not be sufficient" to measure women's contribution to political decisions, because some women face obstacles in carrying out their mandate.
  - Aggregation: weighted average.
- **Citation:** *Inter-Parliamentary Union (IPU), Monthly ranking of women in national parliaments, IPU Parline (SDG 5.5.1a). Via World Bank, World Development Indicators (SG.GEN.PARL.ZS), CC BY 4.0.*

### Licence: read this
- World Bank: the series is labelled **CC BY 4.0**. This is the label relied on, with the IPU credited as the producer.
- IPU: the footer of its data site (seen on https://data.ipu.org/women-averages/) carries a **CC BY-NC-SA 4.0** badge: non-commercial use only, and adaptations under the same licence. That is **stricter** than the World Bank's label.
- The two statements conflict, as for the ITU data in `sources/internet-access/SOURCE.md`. The World Bank's label is relied on here in the same way. For zero ambiguity, ask the IPU or keep the site non-commercial. Not legal advice; flagged.

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official WDI bulk CSV, 2026-10-14; see `sources/income/SOURCE.md` for the mirror). Retrieved 2026-12-23. The IPU's own files were not reachable from this machine.
- Files and sha256 (downloaded twice, byte-identical):
  - `datapoints/ddf--datapoints--sg_gen_parl_zs--by--economy--year.csv` — `3aa5dce5f658d70dcdcbe98a0606e7793623cc749a5364d990952bc4ffd9f68f`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- What `fetch.py` does: keeps the rows of country entities (regions, income groups and World excluded, as in `backlog/_scripts/common.py`), takes **2025** only, strips the mirror's trailing zeros and writes the value text unchanged. Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**2025** for every country. The source does not say which month. Two figures suggest late in the year, after that year's elections:
- Norway goes from 44.379 (75 of 169) in 2024 to 40.237 (68 of 169) in 2025, close to the 69 women the Storting counts as elected for 2025–2029.
- Bolivia goes from 46.154 (60 of 130) to 50.769 (66 of 130).

This is an inference, so the page says "2025" and that the month is not given. (Counts such as "68 of 169" are worked out from the percentages; the source gives percentages only.)

## Series
| Table | Series | Rows | World 2025 |
|---|---|---|---|
| `women-in-parliament` | SG.GEN.PARL.ZS | 184, all UN member states | 27.25 |

### Left out: nine member states without a 2025 figure
Latest year in the source: Sudan 2018, Eritrea 2019, Haiti 2019, Afghanistan 2021, Myanmar 2021, Bangladesh 2023, Kuwait 2023, Guinea-Bissau 2024, Nepal 2024. Old figures are not shown in their place. The source gives no reason per country, and none is claimed on the page.

Never in the series: Kosovo, Taiwan, Palestine, and territories such as Greenland, Hong Kong and Puerto Rico.

### Chambers the IPU marks as suspended
On 2 November 2026 the IPU's country list marked as "Suspended": Afghanistan, Burkina Faso, Guinea-Bissau, Kuwait, Libya, Mali, Myanmar, Niger, South Sudan, Sudan and Syria.
- **Have a 2025 figure and are shown:** Burkina Faso 18.3, Libya 16.5, Mali 30.1, Niger 19.6, South Sudan 32.4, Syria 4.9. Libya's figure has not changed since 2022 and South Sudan's since 2021.
- **Have none and are left out:** Afghanistan, Guinea-Bissau, Kuwait, Myanmar, Sudan.
- The list is of November 2026. It does not say what the status was when the 2025 figure was taken.

### The world figure
The World Bank's weighted average, 27.25%. The weights are the seats: for North America the published 29.5484% is exactly (125 + 104) of (432 + 343) seats in the United States and Canada. So a large chamber counts for more than a small one. Which chambers are in the world figure is not stated.

## Caveats (recommended for the page)
- One chamber only; the share of seats says nothing about the power of the parliament or of its members.
- It changes at every election, and in a small chamber one seat is several points.
- Quotas or reserved seats for women are used in many countries. This is general background from the coordinator of this work, not taken from a page listed in CHECKS.md; no country is named for it.
- Cuba and Norway differ from other counts (CHECKS.md).

## Alternatives considered
- The IPU's own monthly ranking: newer and with the number of seats and both chambers, but not reachable from a pinned route, and under the stricter licence.
