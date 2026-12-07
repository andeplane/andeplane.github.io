# Income — checks actually run (2026-12-07)

Commands: `_scripts/venv/bin/python -I fetch.py --download-dir ../_downloads/wdi`, `_scripts/stats.py .`

## Coverage and distribution
| series | n | year mix | min | median | max | World (WDI aggregate, 2024) |
|---|---|---|---|---|---|---|
| income-gni-per-capita-ppp | 197 | 2024: 195, 2023: 1 (San Marino), 2022: 1 (Syria) | Burundi 1,190 | 20,260 | Singapore 126,630 | 24,334.8 |
| income-gdp-per-capita-ppp | 199 | 2024: 195, 2023: 2, 2022: 2 | Burundi 1,048.1 | 18,470.7 | Singapore 134,548.8 | 21,393.2 |
| income-gni-per-capita-atlas | 201 | 2024: 198, 2023: 2, 2022: 1 | Burundi 250 | 7,610 | Bermuda 139,370 | 13,433.4 |

Reference rows (GNI PPP / GNI Atlas, 2024): Norway 108,950 / 100,030 · United States 85,270 / 82,910 · Germany 76,500 / 55,090 · China 26,950 / 13,660 · Brazil 21,620 / 9,930 · India 10,580 / 2,550 · Nigeria 8,900 / 1,710 · Burundi 1,190 / 250.

## Independent cross-check: IMF World Economic Outlook, GDP per capita PPP (current international $), 2024
Source: IMF DataMapper API, indicator PPPPC (https://www.imf.org/external/datamapper/api/v1/PPPPC), current WEO edition, read 2026-12-07. Compared with WDI `NY.GDP.PCAP.PP.CD` 2024 from the same mirror (the current-$ twin of the staged constant-$ series):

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

The agreement is within ±4% except Burundi. In Burundi the official exchange rate collapsed and the IMF and World Bank handle the PPP extrapolation differently, so values for very poor, high-inflation economies are uncertain by tens of percent. GNI series could not be cross-checked against a second publisher, because the IMF does not publish GNI.

## Plausibility
- The lowest values are in Burundi, CAR, Somalia, Malawi and DR Congo. The highest are Singapore, Macao, Luxembourg, Bermuda, Ireland, Norway and Switzerland. Both match the known pattern.
- There are no zeros or negatives.
