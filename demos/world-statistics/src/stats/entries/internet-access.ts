import type { ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/internet-access.ts` from the staged folder `sources/internet-access/`
 * (see its SOURCE.md and CHECKS.md).
 *
 * Licence: the numbers are ITU's, so ITU's terms are the licence named here. The World
 * Bank labels its copy of the series CC BY 4.0 and asks that ITU be cited; ITU's own
 * terms of use allow personal, educational and non-commercial use with acknowledgement
 * and ask for written permission for anything else. The two statements differ (see
 * "Licence: read this" in SOURCE.md); whether this site may republish the figures is the
 * owner's decision, and this entry must not go live before it is made.
 */
export const internetAccess: ValueStatistic = {
  id: 'internet-access',
  kind: 'value',
  title: 'Internet access',
  question: 'How many people use the internet?',
  hook: 'The share of each country’s people who went online in the last three months.',
  category: 'technology',
  tags: ['internet', 'online', 'internet users', 'connectivity', 'digital divide', 'broadband', 'mobile', 'itu', 'world bank'],
  measure: 'Individuals who used the internet from any location, on any device, in the last three months, in percent of the population',
  period: 'Latest available, 2020–2024 (2024 for 182 of 188 countries and territories)',
  added: '2026-12-07',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of the population' },
  inSentence: '{value} of people used the internet in the last three months',
  // A share near 100% is not "better" in a way the page should judge: the figures mix
  // surveys and estimates, and the page never says "best" or "worst" anyway.
  direction: 'neutral',
  extremes: { highest: 'Most online', lowest: 'Fewest online' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [20, 40, 60, 80, 90] },
  sources: [
    {
      publisher: 'International Telecommunication Union (ITU)',
      shortName: 'ITU ICT Indicators Database',
      dataset:
        'World Telecommunication/ICT Indicators Database: individuals using the Internet, percent of the population (SDG indicator 17.8.1), 2024 or the latest year since 2020',
      url: 'https://datahub.itu.int/',
      licence: { name: 'ITU Terms of Use', url: 'https://www.itu.int/en/about/Pages/terms-of-use.aspx' },
      retrievedVia: {
        name: 'World Bank, World Development Indicators, series IT.NET.USER.ZS (updated 11 November 2026), as archived by DataHub (datasets/internet-users-by-country on GitHub, archive/wb-internet-users-pct.json at commit 1511852)',
        url: 'https://github.com/datasets/internet-users-by-country/tree/15118525f2d9f0d44dc63651efbb2f60a7b4c10f',
        what:
          'The World Bank republishes ITU’s country figures unchanged and adds a world figure of its own; it labels the series CC BY 4.0 and asks that ITU be cited. DataHub saved the World Bank’s answer and kept only the country, code, year and value of each record; the values are untouched.',
      },
      retrieved: '2026-12-07',
      citation:
        'International Telecommunication Union (ITU), World Telecommunication/ICT Indicators Database, via World Bank, World Development Indicators (IT.NET.USER.ZS), updated 11 November 2026.',
      processing:
        'Nothing is recalculated. Each country’s figure for 2024 is shown as published; where there is none, the latest one from 2020 on. Regions and income groups are left out. The world figure, 71.2% in 2024, is the World Bank’s aggregate of ITU’s country figures.',
    },
  ],
  coverage:
    '188 countries and territories have a figure. For 182 it is from 2024; for the others it is the latest since 2020: West Bank and Gaza and Suriname 2023, Puerto Rico 2022, Timor-Leste 2021, Eritrea and Myanmar 2020. Places whose latest figure is older than 2020 are shown without one rather than with an old number: among the UN member states North Korea, South Sudan, Sudan, Syria, Turkmenistan, Yemen, Samoa, Tuvalu and Vanuatu, and also Kosovo and Greenland. The World Bank publishes no figure for Taiwan.',
  caveats: [
    'A person counts as an internet user after going online at least once in the last three months, from anywhere and on any device. It says nothing about how often, how fast or how well.',
    'Many figures are not measured. Where a country has run no recent household survey, ITU estimates the figure; in ITU’s previous release, 110 of 181 country figures for 2023 were its own estimates. In many low-income countries the map shows modelled numbers.',
    'Surveys cover different ages: European surveys ask people aged 16 to 74, and other countries use other age ranges. ITU adjusts them to the whole population where it can, so a figure here can differ from the national one.',
    'ITU revises past years with each release, sometimes by a lot: China’s figure for 2023 was 77.5% in ITU’s 2025 release and is 90.6% in this one. Half of all countries changed by less than one point.',
    'Some figures sit at or near 100% (the United Arab Emirates, Saudi Arabia, Bahrain). They come from surveys of residents and look saturated.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
