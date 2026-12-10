# Income — source notes

**What it is:** average income per person in a country, adjusted for local price levels so that a dollar buys about the same everywhere.

## Which measure ("income" for a layperson)
| measure | what it captures | for | against |
|---|---|---|---|
| **GNI per capita, PPP** (recommended default) | income earned by a country's residents (GDP + net income from abroad) per person, in international $ | It is "income", not output. Price-adjusted. World Bank headline measure. About 197 countries | It is an average: inequality is invisible, and it is not what households receive (it includes corporate and government income) |
| GDP per capita, PPP (constant 2021 int. $) | output per person | the most widely used, and comparable over time | Overstates income where profits flow abroad (Ireland, Luxembourg) |
| GNI per capita, Atlas (current US$) | same as GNI, converted at exchange rates | Used for the World Bank income groups | Not price-adjusted: poor countries look poorer than living standards suggest |
| Median household income/consumption (World Bank PIP, survey-based) | what a typical person lives on | Closest to what people mean by "income" | Survey years differ by country, many countries mix income and consumption, and the PIP API (api.worldbank.org/pip) is not reachable from here |

**Recommendation:** default to **GNI per capita, PPP**, with a Measure filter offering GDP per capita (PPP) and GNI per capita (US$, Atlas). A survey-based median would be the best "typical income" map. It needs the owner to download PIP country data by hand (https://pip.worldbank.org, "Data" → country-year CSV, CC BY 4.0), so it is not staged.

## Source (primary)
- **Producer:** World Bank, **World Development Indicators (WDI)**. Series `NY.GNP.PCAP.PP.CD` (GNI per capita, PPP, current international $), `NY.GDP.PCAP.PP.KD` (GDP per capita, PPP, constant 2021 international $), `NY.GNP.PCAP.CD` (GNI per capita, Atlas method, current US$). PPPs come from the International Comparison Program 2021 (World Bank ICP), extrapolated by the World Bank for later years.
- **Licence:** CC BY 4.0. The WDI series metadata field `License Type` = "CC BY-4.0" for all three series. World Bank data catalogue: "licenses datasets under the Creative Commons Attribution 4.0 International license (CC-BY 4.0)" (https://datacatalog.worldbank.org/public-licenses).
- **Citation:** *World Bank, World Development Indicators (series NY.GNP.PCAP.PP.CD / NY.GDP.PCAP.PP.KD / NY.GNP.PCAP.CD), https://data.worldbank.org, CC BY 4.0. Accessed via the WDI bulk file of October 2026.*

## Retrieved via
- **open-numbers/ddf--world_bank--world_development_indicators** (Gapminder's open-numbers project), commit `4252d91d988efc0f116d4fa48e92357b778729e5`, "auto generated dataset" of 2026-10-14. Its `etl/scripts/update_source.py` downloads the official bulk file https://databank.worldbank.org/data/download/WDI_CSV.zip and converts it mechanically to DDF CSVs: one file per series (`datapoints/ddf--datapoints--<code>--by--economy--year.csv`) and the economy list.
- Transformations by the mirror: lower-cased codes, long format, and **numbers printed with 10 decimals**. I strip only trailing zeros, so `24334.8174397265` is as printed. Values are otherwise unchanged. There is no gap filling (the year differs per country where data are missing).
- Files: `https://raw.githubusercontent.com/open-numbers/ddf--world_bank--world_development_indicators/4252d91d988efc0f116d4fa48e92357b778729e5/datapoints/ddf--datapoints--ny_gnp_pcap_pp_cd--by--economy--year.csv` (and `…ny_gdp_pcap_pp_kd…`, `…ny_gnp_pcap_cd…`, `ddf--entities--economy--country.csv`). Retrieved 2026-12-07.
- api.worldbank.org and databank.worldbank.org are not reachable from here, so the mirror could not be diffed against the official file. Spot checks against IMF figures are in CHECKS.md.

## Rows
Aggregates (World, regions, income groups, IDA/IBRD groups, etc.) are not in the economy entity file and are excluded. World is in `aggregates.csv`. Also excluded: Channel Islands (no ISO code) and historical economies (USSR, Yugoslavia, Czechoslovakia, Serbia and Montenegro, Netherlands Antilles), which have no recent data anyway. `source_code` = World Bank economy code (= ISO3 except Kosovo XKX).

## Reference year
2024. Coverage in the mirror: GNI PPP has 196 countries in 2022/2023, 194 in 2024 and 180 in 2025. 2025 values exist, but the World Bank's 2025 figures for many countries are early estimates. Countries without 2024 use their latest year ≥ 2020: Syria 2022, San Marino 2023, and a few others in the GDP series (the year column shows them). Missing from all three series: Cuba, North Korea, Eritrea, Yemen and several small territories. Venezuela appears only in the Atlas series.

## Series and filters
| series-id | filter "Measure" | WDI code | unit |
|---|---|---|---|
| income-gni-per-capita-ppp | Income per person, price-adjusted (default) | NY.GNP.PCAP.PP.CD | current international $ |
| income-gdp-per-capita-ppp | Economic output per person, price-adjusted | NY.GDP.PCAP.PP.KD | constant 2021 international $ |
| income-gni-per-capita-atlas | Income per person, US$ at exchange rates | NY.GNP.PCAP.CD | current US$ |

## Caveats
- PPP figures after 2021 are extrapolated from ICP 2021 and will be revised when the next ICP benchmark is incorporated.
- GDP per capita for Ireland, Luxembourg, Singapore, Macao and Bermuda is inflated by multinational profits and cross-border workers. GNI partly corrects this.
- Averages hide inequality, so label the map "average".

## Alternatives considered
- IMF World Economic Outlook: similar figures, but its terms of use are IMF-specific rather than a CC licence (I did not review them in detail), and imf.org is not reachable from the shell. It was used only for cross-checks.
- Maddison Project Database 2023 (CC BY 4.0): long-run GDP per capita, but it ends in 2022.
- Penn World Table 11 (CC BY 4.0): ends in 2023, and it is a research dataset rather than official statistics.
- World Bank PIP medians: best concept, not reachable (see above).
- `datasets/gdp` (DataHub): nominal GDP totals only.
