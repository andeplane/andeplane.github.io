# Electricity generation — checks actually run (2026-12-07)

Command: `_scripts/venv/bin/python -I fetch.py --download-dir ../_downloads/ember`. The sha256 is asserted against the pinned value. Then `_scripts/stats.py .`

## Coverage and distribution (year 2024 unless the row says otherwise; Lesotho excluded)
| series | n | min | median | max |
|---|---|---|---|---|
| elec-total-twh | 208 | Falkland Islands 0.01 | 11.9 | China 10025.008 |
| elec-total-kwh-per-person | 208 | Chad 21.4 | 2,737 | Iceland 48,425 |
| elec-coal-share-pct | 205 | 0 (121 countries at 0) | 0 | Botswana 96.636 |
| elec-gas-share-pct | 202 | 0 | 2.886 | Turkmenistan 99.926 |
| elec-nuclear-share-pct | 194 | 0 (162 at 0) | 0 | France 67.397 |
| elec-hydro-share-pct | 206 | 0 | 9.96 | Bhutan 99.943 |
| elec-wind-share-pct | 206 | 0 | 0.175 | Denmark 58.341 |
| elec-solar-share-pct | 208 | Falkland Islands 0.0 | 5.49 | Djibouti 56.455 |
| elec-renewables-share-pct | 208 | Falkland Islands 0.0 | 30.7 | Albania 100.005 |
| elec-fossil-share-pct | 208 | Albania 0.0 | 63.0 | Saint Pierre and Miquelon 99.966 |

World 2024 (Ember aggregate): total 31,120.8 TWh. Coal 34.2% · gas 22.2% · other fossil 2.9% · nuclear 8.9% · hydro 14.3% · wind 8.1% · solar 7.1% · bioenergy 2.0% · other renewables 0.3%. Renewables 31.8% and clean 40.7%. Sum of the 208 countries: 31,129.6 TWh (it includes a few 2023 values), consistent with World.

Internal check (from DataHub's build, re-checked here by reading): for each area-year, the nine sources sum to Ember's Total generation to within rounding.

## External reference values (national statistical agencies)
| check | Ember (staged) | reference | diff |
|---|---|---|---|
| United States 2024 total | 4,391.02 TWh | U.S. EIA Electric Power Annual 2024, table 1.1: net generation, all sectors, 4,308,634 GWh + estimated small-scale solar PV 83,918 GWh = 4,392.6 TWh (https://www.eia.gov/electricity/annual/html/epa_01_01.html) | −0.04% |
| United States 2024 solar | 303.75 TWh | EIA: utility-scale 219,834 + small-scale 83,918 GWh = 303.75 TWh | 0 |
| United States 2024 nuclear / coal / gas / wind | 781.86 / 652.16 / 1,869.9 / 451.9 TWh | EIA: 781,865 / 652,156 / 1,869,902 / 451,904 GWh | 0 |
| China 2024 total | 10,025.0 TWh | National Bureau of Statistics, 2024 Statistical Communiqué, table 4: electricity 100,868.8 × 100 million kWh = 10,086.9 TWh (https://www.stats.gov.cn/english/PressRelease/202502/t20250228_1958822.html) | −0.6% |
| China 2024 solar / wind / nuclear | 839.04 / 997.04 / 450.85 TWh | NBS: 839.04 / 997.04 / 450.85 TWh | 0 |
| China 2024 hydro | 1,363.81 TWh | NBS hydropower 1,425.68 TWh | −4.3% (unexplained here. A likely cause is a boundary difference, e.g. pumped storage, but I did not verify it) |
| Norway 2024 total | 157.167 TWh | Statistics Norway: "Den samlede strømproduksjonen for 2024 endte på 157,2 TWh" (https://www.ssb.no/energi-og-industri/energi/statistikk/elektrisitet/artikler/rekordhoy-stromproduksjon-i-2024) | 0 |
| Norway 2024 hydro / wind | 139.55 / 14.593 TWh | SSB: 140 TWh hydro, 14.5 TWh wind | ≈0 |
| Germany 2024 renewables | 286.689 TWh | Umweltbundesamt press release 50/2024 (first estimate, Dec 2024): gross renewable generation "voraussichtlich etwa 285 Terawattstunden" (https://www.umweltbundesamt.de/presse/pressemitteilungen/mehr-strom-aus-erneuerbaren-energien) | +0.6% |

Ember largely republishes the national figures, so these checks mainly confirm faithful transcription and the choice of year. They are not an independent re-estimate.

Not externally verified: per-person values beyond the population check (they are Ember TWh ÷ WPP population), and small territories.

## Anomaly scan (run on 2022 → 2024 changes, all sources)
Flagged where 2024 was below 0.4× or above 2.5× the 2022 value (with 2022 > 0.2 TWh):
- **Lesotho**: total generation 0.481 → 0.029 → 0.056 TWh, and hydro 0.48 → 0.0 → 0.0. Implausible (the Muela hydro station operates), so it is a source gap. **Excluded.**
- Unverified small cases: Falkland Islands shows 0% renewables (2023) and Djibouti 56% solar (2024). Djibouti has small total generation, so a single solar plant gives a high share. Neither could be checked against a national source.
- South Africa hydro 3.1 → 1.1, Germany nuclear 34.7 → 0 (shutdown April 2023), Italy/UK/Spain coal declines, Bangladesh coal rise, Belarus nuclear rise (Astravets): all real developments.
