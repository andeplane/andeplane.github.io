import type { ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/internet-access.ts` from the staged folder
 * `sources/internet-access/` (see its SOURCE.md and CHECKS.md).
 *
 * The numbers are the ITU's (national survey results reported to it, or its own
 * estimates). They are read from the World Bank's copy in the World Development
 * Indicators, because the ITU's own country files are not reachable from a pinned route.
 *
 * The licence named below is the one the World Bank states for its copy. The ITU's own
 * website terms are narrower (personal, educational or non-commercial use); SOURCE.md
 * ("Licence: read this") sets out both, and the entry says no more than the World Bank's
 * metadata does.
 *
 * The number counts people who used the internet, not people who could: the title is the
 * everyday name, the question and the measure say what is counted.
 */
export const internetAccess: ValueStatistic = {
  id: 'internet-access',
  kind: 'value',
  title: 'Internet access',
  question: 'How many people use the internet?',
  hook: 'The share of each country’s people who used the internet in the last three months.',
  category: 'technology',
  tags: ['internet', 'internet users', 'internet use', 'online', 'offline', 'digital divide', 'connectivity', 'broadband', 'sdg 17.8.1', 'itu'],
  measure:
    'People who used the internet in the last three months, from any place and on any device, as a share of the population, in percent (SDG indicator 17.8.1)',
  period: 'Latest available, 2020–2024 (2024 for 182 of 188)',
  added: '2026-12-14',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of the population' },
  inSentence: '{value} of people used the internet',
  // More people online is usually read as progress, but the page does not need to take a
  // side: "12th highest of 188" says it without a league table.
  direction: 'neutral',
  extremes: { highest: 'Most online', lowest: 'Fewest online' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [25, 50, 70, 85, 95] },
  sources: [
    {
      publisher: 'International Telecommunication Union (ITU)',
      shortName: 'ITU World Telecommunication/ICT Indicators',
      dataset:
        'World Telecommunication/ICT Indicators Database: individuals using the Internet, percent of the population (SDG indicator 17.8.1), as republished in the World Bank’s World Development Indicators, series IT.NET.USER.ZS, updated 11 November 2026',
      url: 'https://datahub.itu.int/',
      licence: {
        name: 'CC BY 4.0, as the World Bank labels its copy of the series',
        url: 'https://creativecommons.org/licenses/by/4.0/',
      },
      retrievedVia: {
        name: 'World Bank, World Development Indicators (IT.NET.USER.ZS), from the copy of the World Bank’s API response kept by DataHub (datasets/internet-users-by-country on GitHub, archive/ at commit 1511852)',
        url: 'https://github.com/datasets/internet-users-by-country/tree/15118525f2d9f0d44dc63651efbb2f60a7b4c10f/archive',
        what:
          'The World Bank republishes the ITU’s figure for each country and year, asks that the ITU be cited, and adds a world figure it computes itself. DataHub saved the World Bank’s API response on 4 December 2026 and kept five fields of each record (codes, country, year, value); the values are untouched.',
      },
      retrieved: '2026-12-07',
      citation:
        'International Telecommunication Union (ITU), World Telecommunication/ICT Indicators Database, via World Bank, World Development Indicators (IT.NET.USER.ZS), CC BY 4.0.',
      processing:
        'Nothing is recalculated. Each country has its figure for 2024, or its latest one from 2020 on where 2024 is missing; a country’s detail says which year. The World Bank’s regions and income groups are left out. Ten countries already have a figure for 2025; it is not used, so that nearly all countries are shown for the same year. The values are stored as the World Bank publishes them and shown with one decimal. The world figure is the World Bank’s own for 2024.',
    },
  ],
  coverage:
    'A country is included when the World Bank’s copy has a figure for it from 2020 or later. The four that are not UN member states are Hong Kong, Macao, Puerto Rico and Palestine. Nine member states have no figure that recent: North Korea, Turkmenistan, Syria, Yemen, Sudan, South Sudan, Samoa, Tuvalu and Vanuatu. Neither do Kosovo, Greenland and most other territories, and Taiwan is not in the World Bank’s data. The world figure, 71.2% for 2024, is the World Bank’s; the ITU’s own estimate for the same year is 72.3%.',
  caveats: [
    'This counts people who used the internet, not people who could. It says nothing about how often they use it, how fast or reliable the connection is, or what it costs.',
    'Many of the figures are estimates, not survey results. In the ITU’s 2025 release about 110 of some 180 country figures for 2023 were its own estimates: for many low-income countries, but that year also for the United States, the United Kingdom and Japan. The World Bank’s copy does not say which figures are estimates.',
    'The surveys are not all alike. Most ask about the last three months, some about the last twelve. Many count only part of the population: the surveys of EU countries cover ages 16 to 74, others start at age 5 or 6. The ITU adjusts to the whole population where it can, but not everywhere: Germany’s 93.5% is its statistics office’s figure for ages 16 to 74.',
    'The figures are revised from one release to the next. Between the ITU’s 2025 release and this one, half of the figures for 2023 moved by less than 0.6 percentage points, but some moved a lot: Zambia’s from 33.0% to 16.5%, China’s from 77.5% to 90.6%, Uganda’s from 15.3% to 9.3%. Uganda’s 8.9% for 2024 is lower than many would expect; it is shown as published and was not checked against a Ugandan survey.',
    'The figures of 100.0% for the United Arab Emirates, Bahrain and Saudi Arabia are reported national figures from surveys of residents. Read them as “nearly everyone”, not as a count.',
    'Six figures are older than 2024: Eritrea and Myanmar (2020), Timor-Leste (2021), Puerto Rico (2022), Suriname and Palestine (2023). Internet use has grown by about two percentage points a year worldwide, so an older figure is probably too low today.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
