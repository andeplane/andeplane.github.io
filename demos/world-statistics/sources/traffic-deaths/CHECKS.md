# Road traffic deaths — checks actually run (2026-12-07)

Commands: `_scripts/venv/bin/python -I fetch.py --download-dir ../_downloads/wdi`, `_scripts/stats.py .`

## Coverage and distribution (2019)
- 183 countries. Min: Antigua and Barbuda 0.0 (flagged) · median 15.3 · max: Dominican Republic 64.6.
- World (WDI weighted average): 16.75.
- Reference rows: Norway 2.1 · UK 3.2 · Sweden 3.1 · Japan 3.6 · Germany 3.8 · US 12.7 · India 15.6 · Brazil 16.0 · China 17.4 · Nigeria 20.7 · Saudi Arabia 35.9 · Zimbabwe 41.2 · Dominican Republic 64.6.

## Independent reference values: reported deaths (official national data compiled by IRTAD)
Source: Australian Government, Bureau of Infrastructure and Transport Research Economics (BITRE), *International road safety comparisons 2020*, table 1.2 "Fatality rate per 100,000 population – OECD countries …", 2019 column; its sources are "IRTAD 2022 and National Crash Database" (https://www.bitre.gov.au/sites/default/files/documents/international_comparisons_2020.pdf).

| country | WHO estimate (staged) | reported 2019 (IRTAD via BITRE) | ratio |
|---|---|---|---|
| Norway | 2.1 | 2.0 | 1.05 |
| Germany | 3.8 | 3.7 | 1.03 |
| France | 5.1 | 5.0 | 1.02 |
| United Kingdom | 3.2 | 2.7 | 1.19 |
| Sweden | 3.1 | 2.2 | 1.41 |
| Japan | 3.6 | 3.1 | 1.16 |
| United States | 12.7 | 11.1 | 1.14 |
| Korea | 8.6 | 6.5 | 1.32 |

Interpretation: in high-income countries WHO's estimate is 3–40% above the reported 30-day counts. This is expected, because WHO estimates come from cause-of-death registration (all deaths coded as road injury, with no 30-day cut-off, and redistribution of ill-defined causes). The ordering of countries is preserved. The differences are far larger in low- and middle-income countries (not checked here: there is no reachable official source for them).

## Plausibility flags
- Antigua and Barbuda 0.0: implausible as a true rate; it is probably a small-number artefact. Consider excluding it or showing "≈0".
- The Dominican Republic (64.6) and Zimbabwe (41.2) are WHO's highest estimates. They are the source's values. I did not verify them further.
