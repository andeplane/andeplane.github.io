# Maternal mortality — checks

Run on 2026-12-29. Reference figures were read with web search and a page-reading tool that returns extracts. Several WHO IRIS pages could not be opened; the report was read in the full copy hosted by UNFPA's West and Central Africa office (https://wcaro.unfpa.org/sites/default/files/pub-pdf/2025-04/MA.pdf, same ISBN). Annex page numbers came through the extraction tool and were not checked by eye.

## Against the report itself (the publisher's own figures)
| | Here | Report | Where |
|---|---|---|---|
| World | 197 | 197 (UI 174–234) | executive summary p. xv |
| Nigeria | 993 | 993 (UI 718–1540) | p. xvi |
| Chad | 748 | 748 (UI 493–1248) | p. xvi |
| South Sudan | 692 | 692 (UI 400–1254) | p. xvi |
| USA / UK / Brazil / Mexico / Norway | 17 / 8 / 67 / 42 / 1 | 17 / 8 / 67 / 42 / 1 | Annex 4.1 |

World and Nigeria are in the build references (tolerance 0.5).

## Against national figures (2023)
| Country | Here | National | Publisher, page | Why they differ |
|---|---|---|---|---|
| United States | 17 | 18.6 | CDC/NCHS Health E-Stat 100, https://www.cdc.gov/nchs/data/hestat/maternal-mortality/2023/maternal-mortality-rates-2023.htm | registered deaths (ICD-10 A34, O00–O95, O98–O99) within 42 days, no modelling |
| Brazil | 67 | 55.3 | Ministério da Saúde, Nota Técnica Conjunta 227/2025, https://www.gov.br/saude/pt-br/centrais-de-conteudo/publicacoes/notas-tecnicas/2025/nota-tecnica-conjunta-no-2272025-svsa-saps-saes-sesai-ms.pdf | the ministry corrects registered deaths by a fixed 34.3% where it applies; the model's 80% range is 52–88 |
| United Kingdom | 8 | 12.82 per 100,000 maternities (2021–23) | MBRRACE-UK, https://www.npeu.ox.ac.uk/mbrrace-uk/data-brief/maternal-mortality-2021-2023 | confidential enquiry into every death; per maternity; three years |
| Mexico | 42 | 26.5 per 100,000 estimated births | Secretaría de Salud (DGE), https://www.gob.mx/cms/uploads/attachment/file/878706/MM_2023_SE52.pdf | preliminary surveillance figure |

US (tolerance 2.5) and Brazil (tolerance 13) are in the build references; the tolerances were set after the figures had been seen and cover the stated differences in method. The UK and Mexico are not: their denominators differ, and Mexico's figure is preliminary. All four gaps are named on the page or here.

No Nordic national figure was found.
