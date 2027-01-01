# Income — checks actually run (2026-12-07; GDP series restaged and rechecked 2026-12-14)

Commands: `_scripts/venv/bin/python -I fetch.py --download-dir ../_downloads/wdi`, `_scripts/stats.py .`

## Coverage and distribution
| series | n | year mix | min | median | max | World (WDI aggregate, 2024) |
|---|---|---|---|---|---|---|
| income-gni-per-capita-ppp | 197 | 2024: 195, 2023: 1 (San Marino), 2022: 1 (Syria) | Burundi 1,190 | 20,260 | Singapore 126,630 | 24,334.8 |
| income-gdp-per-capita-ppp (current international $, restaged 2026-12-14) | 199 | 2024: 195, 2023: 2 (San Marino, Greenland), 2022: 2 (Syria, US Virgin Islands) | Burundi 1,193.0 | 21,025.8 | Luxembourg 156,079.4 | 24,544.5 |
| income-gni-per-capita-atlas | 201 | 2024: 198, 2023: 2 (San Marino, Isle of Man), 2022: 1 (Syria) | Burundi 250 | 7,610 | Bermuda 139,370 | 13,433.4 |

Reference rows (GDP PPP, 2024): Norway 105,657.0 · United States 86,169.7 · Germany 73,957.0 · China 27,139.5 · Brazil 22,370.9 · India 10,718.6 · Nigeria 9,099.9 · Burundi 1,193.0.

Reference rows (GNI PPP / GNI Atlas, 2024): Norway 108,950 / 100,030 · United States 85,270 / 82,910 · Germany 76,500 / 55,090 · China 26,950 / 13,660 · Brazil 21,620 / 9,930 · India 10,580 / 2,550 · Nigeria 8,900 / 1,710 · Burundi 1,190 / 250.

## Independent cross-check: IMF World Economic Outlook, GDP per capita PPP (current international $), 2024
Source: IMF DataMapper API, indicator PPPPC (https://www.imf.org/external/datamapper/api/v1/PPPPC), current WEO edition, read 2026-12-07. Compared with WDI `NY.GDP.PCAP.PP.CD` 2024 from the same mirror. Since the restaging of 2026-12-14 this is the staged series `income-gdp-per-capita-ppp` itself, so the comparison is like for like: the same concept (GDP per person at current PPP), the same year, two publishers. The "WDI" column equals the staged table for all ten countries (checked 2026-12-14, to the decimal shown).

| country | WDI | IMF WEO | diff |
|---|---|---|---|
| China | 27,139.5 | 27,189.0 | −0.2% |
| India | 10,718.6 | 10,806.9 | −0.8% |
| Brazil | 22,370.9 | 22,343.1 | +0.1% |
| Nigeria | 9,099.9 | 9,113.6 | −0.2% |
| Germany | 73,957.0 | 72,809.2 | +1.6% |
| Japan | 54,156.3 | 54,677.0 | −1.0% |
| France | 62,524.5 | 64,479.8 | −3.0% |
| Ireland | 140,779.2 | 135,280.0 | +4.1% |
| Luxembourg | 156,079.4 | 150,213.5 | +3.9% |
| Burundi | 1,193.0 | 959.2 | **+24.4%** |

The agreement is within ±4% except Burundi. In Burundi the official exchange rate collapsed and the IMF and World Bank handle the PPP extrapolation differently, so values for very poor, high-inflation economies are uncertain by tens of percent. **The two GNI series have no check against a second publisher**: the IMF does not publish GNI, and the other publishers of GNI per person (OECD, Eurostat, the UN) could not be reached from here. What stands in for it, and what it is worth:
- The GNI tables come through the same mirror, the same commit and the same script as the GDP table that the IMF figures confirm, so a fault in the route (a wrong file, a shifted column, a unit mix-up) would show in the GDP check too. A fault in the World Bank's own GNI figures would not.
- GNI and GDP per person at PPP are within 10% of each other for 172 of the 197 economies that have both, and differ the way the national accounts say they should: GNI is far below GDP in Ireland (105,770 against 140,779) and Luxembourg (102,080 against 156,079), where profits and wages flow abroad, and above it in Norway (108,950 against 105,657).

## Restaging check (2026-12-14)
Commands: `_scripts/venv/bin/python -I fetch.py --download-dir ../_downloads/wdi` before and after changing the GDP series code, `cmp` against the staged tables, `_scripts/stats.py .`
- With the script unchanged, all three tables and `aggregates.csv` came out byte for byte as staged on 2026-12-07 (pandas 3.1.2, pycountry 26.2.16).
- With `NY.GDP.PCAP.PP.KD` replaced by `NY.GDP.PCAP.PP.CD`: the two GNI tables are still byte for byte the same; the GDP table has the same 199 economies and years; its world row is 24,544.5.
- The IMF figures above were read on 2026-12-07 and were not read again on 2026-12-14 (imf.org is not reachable from the shell).

## Plausibility
- The lowest values are in Burundi, CAR, Somalia, Malawi and DR Congo. The highest are Singapore, Macao, Luxembourg, Bermuda, Ireland, Norway and Switzerland. Both match the known pattern.
- There are no zeros or negatives.
