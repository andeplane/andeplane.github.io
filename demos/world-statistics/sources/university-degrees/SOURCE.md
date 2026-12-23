# University degrees — source notes

**What it is:** the share of people aged 25 and over who have completed at least a bachelor's or equivalent degree (ISCED 2011 level 6, 7 or 8), for everyone, for women and for men.

## Source (primary)
- **Producer:** UNESCO Institute for Statistics (UIS), educational attainment of the population aged 25 and over. The UIS collects it from national censuses, household surveys and labour force surveys and maps it to the International Standard Classification of Education (ISCED).
- **Republished by:** World Bank, World Development Indicators (WDI), series `SE.TER.CUAT.BA.ZS`, `SE.TER.CUAT.BA.FE.ZS`, `SE.TER.CUAT.BA.MA.ZS`, "Educational attainment, at least Bachelor's or equivalent, population 25+, total / female / male (%) (cumulative)".
- **WDI metadata, as carried by the mirror:** publisher "UNESCO Institute for Statistics (UIS)", bulk file, "date accessed: 2026-03-19, date published: 2026-02"; "The percentage of population ages 25 and over that attained or completed Bachelor's or equivalent"; `license_type: CC BY-4.0`. Its limitations field warns that countries do not always classify degrees at the same ISCED level, and that some programmes are hard to classify at all.
- **Citation:** *UNESCO Institute for Statistics (UIS), https://databrowser.uis.unesco.org, via World Bank, World Development Indicators (series SE.TER.CUAT.BA.ZS, SE.TER.CUAT.BA.FE.ZS, SE.TER.CUAT.BA.MA.ZS), CC BY 4.0. Accessed via the bulk file of October 2026.*

### Licence: read this
- World Bank: the three series are labelled **CC BY 4.0** in the WDI metadata.
- UIS: its terms (https://databrowser.uis.unesco.org/terms-and-conditions, read 2026-12-23) put its work under **CC BY-SA 4.0**. That allows redistribution, commercial use included, but is **stricter** than the World Bank's label: adaptations must carry the same licence. It asks for "Source:" (or "Adapted from"), the name UNESCO Institute for Statistics (UIS), the URL and the date of extraction, and no suggestion of endorsement.
- The page relies on the World Bank's label with the UIS cited as producer, as for the other WDI series of this atlas. Under either licence the UIS must be credited. If the share-alike terms are preferred, the data files of this statistic can be labelled CC BY-SA 4.0. Not legal advice; flagged.

## Retrieved via
- open-numbers **ddf--world_bank--world_development_indicators**, commit `4252d91d988efc0f116d4fa48e92357b778729e5` (an automated conversion of the official WDI bulk CSV, 2026-10-14; see `sources/income/SOURCE.md` for the mirror). Retrieved 2026-12-23.
- Files and sha256 (downloaded twice, byte-identical):
  - `datapoints/ddf--datapoints--se_ter_cuat_ba_zs--by--economy--year.csv` — `d67fcc1def4101bc288a95109a140c5b8aa5ea7f5ef29e0f4e3c493fab4fa34e`
  - `datapoints/ddf--datapoints--se_ter_cuat_ba_fe_zs--by--economy--year.csv` — `b798904e461839fc0c305d955cc9d5953e638b0322ffe125d17e7ce6ee473838`
  - `datapoints/ddf--datapoints--se_ter_cuat_ba_ma_zs--by--economy--year.csv` — `2a0b8542d8ebd8dddd7e895da3faf8adfbc4c1db3c0378c444483774358566cd`
  - `ddf--entities--economy--country.csv` — `4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5`
- Read for comparison only, not staged: `SE.TER.CUAT.ST.ZS`, at least short-cycle tertiary (ISCED 5+), `datapoints/ddf--datapoints--se_ter_cuat_st_zs--by--economy--year.csv` — `923b1d6aa27608631ab40bc384beedc044982e32bf753068f2ca54dc6515509f`. The comparisons "with shorter programmes included" in the caveats are from it, for the same country and year.
- What `fetch.py` does: keeps the rows of country entities (Channel Islands and dissolved states skipped), takes each country's latest figure from 2015 to 2024 **in each series separately**, strips the mirror's trailing zeros and writes the value text unchanged. Run: `python3 -I fetch.py --download-dir <scratch>/dl`.

## Reference year
**Latest available, 2015–2024.** Total series: 2015: 4, 2016: 1, 2017: 6, 2018: 4, 2019: 15, 2020: 8, 2021: 11, 2022: 33, 2023: 61, 2024: 41.
- Why 2015: the share of all adults with a degree moves slowly (since 2010 the median change from one year to the next is 0.8 points, classification breaks included), so a figure from the last ten years still describes a country. It is the cut-off that `extreme-poverty` uses. A cut-off of 2016 would lose Solomon Islands, the Republic of the Congo and Mauritania (and the Cayman Islands) and bring UN coverage to 173 of 193, just under 90%.
- Left out as older: Barbados (2000), South Sudan (2008), Micronesia (2014), Yemen (2014).

## Series / filters
| Table | Series | Countries | World |
|---|---|---|---|
| `university-degrees-both` | SE.TER.CUAT.BA.ZS | 184 (176 UN members) | none |
| `university-degrees-women` | SE.TER.CUAT.BA.FE.ZS | 184 (176) | none |
| `university-degrees-men` | SE.TER.CUAT.BA.MA.ZS | 184 (176) | none |

- **No world figure:** the series hold no `WLD` or other aggregate row; none is computed.
- **Different years within a country:** Canada (men 2023, women and total 2024), Croatia (men 2022, others 2023), Samoa (men 2019, others 2022), Lesotho (women 2019, others 2018).
- **Missing, no figure at all (UN members, 13):** Equatorial Guinea, Eritrea, Gabon, Libya, Liechtenstein, Monaco, Morocco, Nicaragua, North Korea, Peru, Saint Kitts and Nevis, Saint Vincent and the Grenadines, Syria. Also Kosovo, Hong Kong, Macao, Taiwan, Greenland and most other territories.

## Caveats (recommended for the page)
- ISCED 5 is **not** counted. The gap is large where vocational colleges are common; see the caveat on the page.
- Classification breaks: see CHECKS.md, section 4. Zimbabwe, Sri Lanka, South Africa, Nigeria and Timor-Leste are the clearest. Zimbabwe is **left out of the map** (5.7 in 2019, 1.0 in 2021, with 17.4 at short-cycle level or higher: the figure contradicts itself); the others are **kept as published**: the breaks show that a figure is unreliable, but no national figure at the same level and age was found that says which value is right.
- Aged 25 and over, so several generations at once.
- Residents, wherever they studied; large gaps between women and men in the Gulf states.

## Alternatives considered
- OECD Education at a Glance, Eurostat `edat_lfse`: ages 25–64, fewer countries.
- At least short-cycle tertiary (`SE.TER.CUAT.ST.ZS`): closer to "tertiary education" rankings, but it mixes degrees with short vocational programmes.
- UIS bulk download: the original, not reachable from this machine.
