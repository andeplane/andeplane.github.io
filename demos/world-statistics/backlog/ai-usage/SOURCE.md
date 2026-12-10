# AI usage — source survey — BLOCKED (no global, open, official dataset reachable; recommendation below)

The owner asked for "AI access (or usage really?)". Access is close to universal wherever there is internet (see internet-access), so **usage** is the meaningful statistic. What exists at country level as of December 2026:

| source | what it actually measures | coverage | method | licence | reachable from here |
|---|---|---|---|---|---|
| **Eurostat `isoc_ai_iaiu`**: individuals who used generative AI tools in the last 3 months (EU ICT household survey 2025) | share of people aged 16–74 who used generative AI tools in the previous 3 months (any purpose; also split into private, work and education) | EU-27 plus EFTA and candidate countries (exact list not checked), 2025 | official household survey (statistical offices, harmonised questionnaire) | **CC BY 4.0** (Eurostat copyright notice) | no (ec.europa.eu blocked) |
| **Microsoft AI Economy Institute, "AI Diffusion" reports** (2025 H2 report, Jan 2026; 2026 Q1 and Q2 updates) | estimated share of the working-age population (15–64) that used *any* generative-AI product in the period | many countries (exact count not confirmed), quarterly or half-yearly | **modelled** from Microsoft telemetry (mainly Windows devices), scaled for device and OS share, internet penetration and population. Countries with thin data get regional averages, and coverage is weak in Russia, Iran and parts of China (OWID metadata: "These are modeled estimates, not survey data") | **Microsoft Terms of Use**, not an open licence. OWID republishes it, but I found no explicit permission to redistribute | no (microsoft.com blocked; no GitHub copy found) |
| **Anthropic Economic Index: Anthropic AI Usage Index (AUI)** (geographic release 2025-09-15, updated January 2026) | a country's share of **Claude** conversations divided by its share of the working-age population (1.0 = proportional; e.g. Denmark 2.1 in Jan 2026) | countries with enough usage (count not confirmed) | observed usage of one product (privacy-preserving aggregates) | dataset README: **"Data released under CC-BY, code released under MIT License."** | no (huggingface.co blocked; no GitHub mirror found) |
| Stanford HAI AI Index | compiles others' data. No own country usage measure | – | – | not checked | – |
| Ipsos, Pew, Reuters Institute and similar surveys | self-reported use in 20–30 countries | small samples, different questions | proprietary or report-only | – | – |

## Assessment
- **Not fit for a global map as "AI usage":** Anthropic's AUI. It is open, but it measures one company's product and is relative to population, not a share of people. Its map would show "where Claude is popular". I am an Anthropic model, so I am flagging this explicitly: it should not be presented as general AI adoption.
- **Closest to the concept globally:** Microsoft's AI Diffusion share. However, it is a model built on proprietary telemetry and its licence does not clearly permit redistribution. Do not stage it unless Microsoft's terms are confirmed. Microsoft has published "data" links (aka.ms/AIDiffusionReport2026Q2); check those for a licence.
- **Most defensible (official, open, survey-based):** Eurostat `isoc_ai_iaiu`, **Europe only**. Eurostat news (10 Feb 2026, https://ec.europa.eu/eurostat/web/products-eurostat-news/w/edn-20260210-1): 32.7% of people aged 16–74 in the EU used generative AI tools in 2025.

## Recommendation
Run "AI usage" as a **Europe-only** statistic from Eurostat `isoc_ai_iaiu` (2025): "Share of people (16–74) who used generative AI in the last 3 months", with filters {any purpose, private, work, education} × {all ages 16–74, 16–24}. Revisit a global version if Microsoft publishes its country data under an open licence, or if the ITU adds an AI-use indicator.

**Owner action:** download the SDMX-CSV from https://ec.europa.eu/eurostat/api/dissemination/sdmx/2.1/data/isoc_ai_iaiu/?format=SDMX-CSV&compressed=false into `/home/claude/data-staging/_downloads/eurostat/isoc_ai_iaiu.csv`. I could not inspect its dimension codes from here, so I have not specified filters beyond the indicator and age group.

No data staged.
