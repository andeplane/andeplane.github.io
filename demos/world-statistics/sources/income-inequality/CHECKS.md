# Income inequality — checks actually run (2026-12-21)

Commands: `python3 -I fetch.py --download-dir <scratch>/wdi`, then an independent
standard-library script (outside the repository) that recomputes the table from the raw files.

## Coverage and distribution
- 151 countries and areas (149 of the 193 UN member states, plus Kosovo and the West Bank and
  Gaza); survey years 2015–2025 as in SOURCE.md.
- Lowest: India 23.0 (2023), Slovak Republic 23.8, Belarus 24.4, Slovenia 24.7, Kiribati 24.7.
- Highest: Namibia 59.1 (2015), Botswana 54.9 (2015), Eswatini 54.6 (2016), Colombia 54.4
  (2024), South Africa 54.1 (2022), Zambia 51.5, Angola 51.3, Brazil 50.3.
- Reference rows: Norway 26.5 (2023) · Sweden 29.3 · France 31.8 · UK 32.4 (2021) · Japan 32.3
  (2020) · Germany 33.7 (2022) · Italy 34.3 · Indonesia 34.4 (2025) · China 36.0 (2022) ·
  United States 41.8 (2024) · Mexico 42.6 (2024).
- Countries per class with breaks 30 / 35 / 40 / 45 / 50: 30, 47, 37, 22, 6, 9.
- UN member states without a figure (44): Algeria, Congo (Republic), Eritrea, Libya, Morocco,
  Somalia, Sudan, Afghanistan, Azerbaijan, Bahrain, Brunei, Cambodia, Jordan, Kuwait, North
  Korea, Oman, Saudi Arabia, Singapore, Timor-Leste, Turkmenistan, Yemen, Andorra,
  Liechtenstein, Monaco, San Marino, Antigua and Barbuda, Bahamas, Cuba, Dominica, Guyana,
  Haiti, Nicaragua, St Kitts and Nevis, St Vincent and the Grenadines, Trinidad and Tobago,
  Venezuela, Micronesia, Nauru, New Zealand, Palau, Papua New Guinea, Samoa, Solomon Islands,
  Tuvalu.

## Traceability
- Independent recompute (standard library, `-I`) from the raw DDF files with the same rule
  (latest year 2015–2025, countries of the entity file): **151 rows, 0 differences** in value
  or year from `data/gini-index.csv`.
- **Second route, same publisher:** the World Bank's own API download of SI.POV.GINI, archived
  by DataHub, `datasets/gini-index` at commit `cb53dfa9d91635a35564c920e06cae2faf7f1c2f`,
  `data/gini-index.csv` (sha256
  `fdc06cda8fc29553276c1b4d97eb76c4fccb335fe5fe1f27d70eb92c9bdf76d7`). Same rule: 151 countries
  in common, **0 differences**, none only in one of them. This checks that the bulk-file mirror
  carries the World Bank's numbers; it does not check the numbers themselves. Six of these
  figures (US, Norway, Brazil, South Africa, India, Colombia) are the references in
  `tools/stats/income-inequality.ts`.

## Independent reference values: NOT YET READ
No page of a second publisher could be read from this machine on 2026-12-21 (the official
sites are blocked by the network allowlist and no page reader was available to this run).
The closest like-for-like figures are Latin American statistics offices, which publish the Gini
of household income **per person** from the same surveys the World Bank uses. They should be
read and added to the build tool before this statistic goes live:

| Country | World Bank (staged) | Publisher, figure to read | Where |
|---|---|---|---|
| Brazil | 50.3 (2024) | IBGE, PNAD Contínua "Rendimento de todas as fontes 2024": Gini of rendimento domiciliar per capita, 2024 | https://agenciadenoticias.ibge.gov.br/agencia-noticias/2012-agencia-de-noticias/noticias/43302-rendimento-per-capita-e-recorde-e-desigualdades-caem-ao-menor-nivel-desde-2012 and https://www.ibge.gov.br/biblioteca/visualizacao/livros/liv102174_informativo.pdf |
| Colombia | 54.4 (2024) | DANE, Pobreza monetaria 2024 bulletin: coeficiente de Gini, total nacional, 2024 | https://www.dane.gov.co/files/operaciones/PM/bol-PM-2024.pdf |
| Mexico | 42.6 (2024) | INEGI, ENIGH 2024: coeficiente de Gini of ingreso corriente per cápita | inegi.org.mx (ENIGH 2024 results) |

Expect small differences (the World Bank uses its own income aggregate and deflators), a point
or so; a larger gap should be explained, not hidden by the tolerance. Eurostat's Gini of
equivalised disposable income is **not** like for like (equivalised, not per person).

## Checks read on 2026-12-21 (after staging)

Read from the national statistics offices' own publications:

| Country | Built (World Bank) | National office | Concept | Result |
|---|---|---|---|---|
| Brazil | 50.3 (2024) | **50.6**: IBGE, "Índice de Gini do rendimento médio mensal real domiciliar per capita", Brasil 2024 = 0,506 (2019 0,544, 2023 0,518), https://www.ibge.gov.br/biblioteca/visualizacao/livros/liv102174_informativo.pdf | household income per capita, all sources including transfers, PNAD Contínua | like for like, 0.3 points apart; in the build tool (±1) |
| Colombia | 54.4 (2024) | **55.1**: DANE, "Para el 2024, el coeficiente de desigualdad de ingresos Gini registró un valor de 0,551 frente 0,553 en 2023 a nivel nacional", https://www.dane.gov.co/files/operaciones/PM/bol-PM-2024.pdf | per-capita current income of the spending unit (GEIH) | close to like for like, 0.7 points apart; in the build tool (±1) |
| Mexico | 42.6 (2024) | 39.1 with transfers (45.0 without): INEGI ENIGH 2024, https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2025/enigh/ENIGH2024_RR.pdf | **per household**, not per person | not like for like (INEGI ranks households, the World Bank people by income per person); recorded, not in the build tool |

The IBGE news page could not be fetched; its PDF was. The PDFs were read through a page reader's text extraction.
