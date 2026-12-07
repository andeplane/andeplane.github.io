# CO₂ emissions — checks actually run (2026-12-07)

Command: `_scripts/venv/bin/python -I fetch.py --download-dir ../_downloads/owid-co2 --no-download`, then `_scripts/stats.py .`

## Coverage and distribution (year 2025, consumption 2024)
| series | n | min | median | max | sum of countries | zeros |
|---|---|---|---|---|---|---|
| co2-total | 220 | Christmas Island 0.0 | 10.19 | China 12417.493 | 37755.6 | 1 |
| co2-per-capita | 219 | DR Congo 0.04 | 3.136 | Qatar 31.471 | – | 0 |
| co2-coal-total | 140 | Andorra 0.0 | 3.03 | China 8843.185 | 15720.9 | 10 |
| co2-coal-per-capita | 140 | Andorra 0.0 | 0.249 | Mongolia 9.676 | – | 12 |
| co2-oil-total | 219 | Niue 0.008 | 6.095 | United States 2257.421 | 11598.5 | 0 |
| co2-oil-per-capita | 219 | DR Congo 0.03 | 1.689 | Sint Maarten 18.031 | – | 0 |
| co2-gas-total | 130 | Bhutan 0.0 | 8.09 | United States 1803.304 | 8088.15 | 7 |
| co2-gas-per-capita | 130 | Bhutan 0.0 | 0.7395 | Qatar 29.653 | – | 7 |
| co2-cement-total | 215 | Aruba 0.0 | 0.474 | China 587.298 | 1476.74 | 72 |
| co2-cement-per-capita | 214 | Aruba 0.0 | 0.059 | Saudi Arabia 0.847 | – | 72 |
| co2-flaring-total | 215 | Aruba 0.0 | 0 | Russia 74.044 | 461.96 | 111 |
| co2-flaring-per-capita | 214 | Aruba 0.0 | 0 | Libya 2.448 | – | 120 |
| co2-consumption-total (2024) | 120 | Malawi 3.137 | 46.37 | China 10892.651 | 36241.1 | 0 |
| co2-consumption-per-capita (2024) | 120 | Malawi 0.145 | 4.347 | Singapore 32.303 | – | 0 |

World values (aggregates.csv): total 38,995.105 Mt and 4.737 t per person (2025). Coal 15,720.9 · oil 12,836.6 · gas 8,089.5 · cement 1,476.7 · flaring 462.0 · other industry 409.3 Mt.

## Internal consistency
- For each of the 220 countries, coal+oil+gas+cement+flaring+other_industry equals `co2` to within 0.002 Mt (rounding).
- Sum of countries (37,755.6) + international aviation (580.9) + international shipping (658.6) = 38,995.1 = World. ✔
- The coal and cement world totals equal the sums of the country rows. The oil world total equals the country sum plus bunkers. ✔

- Per-capita check: `co2 × 1e6 / population` reproduces `co2_per_capita` for all 219 countries. The largest difference is 0.09 t (Saint Helena, population 5,220), which comes from OWID rounding the total to 0.001 Mt. For DEU, NOR, USA, CHN, IND and QAT, OWID's 2025 `population` equals UN WPP 2024 medium-variant 1 July 2025 population to within 3 persons. I computed that population from the `wpp2024` R package (`popprojAge1dt`, mean of 31 Dec 2024 and 31 Dec 2025). So the per-capita denominators are UN WPP 2024. ✔

## External reference values (independent primary publishers)
| check | staged (GCB 2026) | reference | diff | comment |
|---|---|---|---|---|
| United States 2025 total | 5,035.6 Mt | U.S. EIA: "In 2025, total U.S. energy-related CO2 emissions were about 4,904 million metric tons" (https://www.eia.gov/tools/FAQs/faq.php?id=75&t=11) | +2.7% | EIA counts energy only. GCB also includes cement, flaring and other industry. Plausible. |
| Germany 2025 total | 573.5 Mt | Umweltbundesamt: 2025 total GHG 649 Mt, of which CO₂ is 88.4% → 573.7 Mt (my arithmetic from UBA figures; https://www.umweltbundesamt.de/daten/klima/treibhausgas-emissionen-in-deutschland) | −0.04% | excellent |
| Norway 2025 total | 36.46 Mt | Statistics Norway (SSB), "Emissions to air", table 2: CO₂ 36.2 Mt for 2025 (https://www.ssb.no/en/natur-og-miljo/forurensning-og-klima/statistikk/utslipp-til-luft) | +0.7% | good |
| United Kingdom 2025 total | 319.9 Mt | DESNZ provisional 2025: net territorial GHG 367 MtCO₂e, "Carbon dioxide made up around 78%" → about 286 Mt *net of LULUCF* (https://www.gov.uk/government/statistics/provisional-uk-greenhouse-gas-emissions-statistics-2025/2025-uk-greenhouse-gas-emissions-provisional-figures-statistical-release) | +12% | Not like-for-like: the DESNZ figure is net of land-use removals and the share is rounded. This is a weak check only. |
| World 2025 | 38,995 Mt | IEA Global Energy Review 2026: energy-related CO₂ "nearly 38.4 Gt" (https://www.iea.org/reports/global-energy-review-2026/co2-emissions); Energy Institute Statistical Review 2026: energy-sector CO₂ 35,806.2 Mt (summary PDF) | +1.6% / +8.9% | The boundaries differ: GCB includes cement, flaring and all industrial processes, and the EI figure covers energy only. Consistent. |

Not independently verified: the per-capita series (OWID-derived, so they inherit the totals and UN WPP 2024 population), the per-source splits (coal/oil/gas/cement/flaring) for individual countries and the consumption-based series. Only the internal consistency checks above were run on them. No official multi-country source for these could be reached.

## Plausibility flags
- Highest per-capita values (Qatar 31.5 t, Sint Maarten oil 18.0 t, Libya flaring 2.4 t) agree with the known patterns. Small islands look extreme because of bunkering and refineries.
- Mongolia has the highest coal emissions per person (9.7 t), as expected for a coal-dominated economy.
