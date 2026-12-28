import type { ValueStatistic } from '../types.ts';

/** Countries whose latest figure is older than 2025, with its year (sources/women-in-parliament/SOURCE.md). */
const OLDER: Readonly<Record<string, readonly [name: string, year: number]>> = {
  AF: ['Afghanistan', 2021],
  BD: ['Bangladesh', 2023],
  ER: ['Eritrea', 2019],
  GW: ['Guinea-Bissau', 2024],
  HT: ['Haiti', 2019],
  KW: ['Kuwait', 2023],
  MM: ['Myanmar', 2021],
  NP: ['Nepal', 2024],
  SD: ['Sudan', 2018],
};

/**
 * Built by `tools/stats/women-in-parliament.ts` from the staged folder
 * `sources/women-in-parliament/` (see its SOURCE.md and CHECKS.md).
 *
 * The Inter-Parliamentary Union's share of seats held by women in the single or lower
 * chamber (SDG 5.5.1a), read from the World Bank's copy in the World Development Indicators.
 * Every figure is for 2025; nine countries whose latest figure is older are left out rather
 * than shown with a parliament that may be long gone.
 *
 * The licence named below is the IPU's own (CC BY-NC-SA 4.0), the stricter of the two; the World
 * Bank labels its copy CC BY 4.0. SOURCE.md ("Licence: read this") sets out both.
 */
export const womenInParliament: ValueStatistic = {
  id: 'women-in-parliament',
  kind: 'value',
  title: 'Women in parliament',
  question: 'How many members of parliament are women?',
  hook: 'The share of seats held by women, from none at all to more than six in ten.',
  category: 'society',
  tags: ['women', 'parliament', 'politics', 'government', 'gender', 'gender equality', 'representation', 'members of parliament', 'mps', 'congress', 'sdg 5.5.1', 'ipu', 'inter-parliamentary union'],
  measure:
    'Seats held by women in the national parliament, as a share of all filled seats in its only or lower chamber, in percent (SDG indicator 5.5.1a)',
  period: '2025',
  added: '2026-12-23',
  format: { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent of seats' },
  inSentence: 'women hold {value} of the seats in parliament',
  // The page reports the share and leaves the judgement to the reader.
  direction: 'neutral',
  extremes: { highest: 'Highest share', lowest: 'Lowest share' },
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100], breaks: [10, 20, 30, 40, 50] },
  leftOut: Object.fromEntries(
    Object.entries(OLDER).map(([code, [name, year]]) => [
      code,
      `${name} is left out of this map: the source has no figure for 2025. Its latest is from ${year}, and that parliament may no longer sit.`,
    ]),
  ),
  sources: [
    {
      publisher: 'Inter-Parliamentary Union (IPU)',
      shortName: 'IPU, women in national parliaments',
      dataset:
        'Monthly ranking of women in national parliaments, IPU Parline (SDG indicator 5.5.1a), as republished in the World Bank’s World Development Indicators, series SG.GEN.PARL.ZS',
      url: 'https://data.ipu.org/women-ranking/',
      licence: {
        name: 'CC BY-NC-SA 4.0, the IPU’s licence for its data (the World Bank labels its copy CC BY 4.0); the figures on this map are shared under the same licence',
        url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
      },
      retrievedVia: {
        name: 'World Bank, World Development Indicators, from the copy kept by open-numbers (ddf--world_bank--world_development_indicators on GitHub, the World Bank’s bulk file of October 2026, at commit 4252d91)',
        url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
        what:
          'The World Bank republishes one figure per country and year from the IPU’s ranking and adds a world figure it computes itself. The open-numbers script converts the World Bank’s bulk file mechanically into one table per series. The values are otherwise unchanged and no gaps are filled.',
      },
      retrieved: '2026-12-23',
      citation:
        'Inter-Parliamentary Union (IPU), Monthly ranking of women in national parliaments, IPU Parline (SDG 5.5.1a). Via World Bank, World Development Indicators (SG.GEN.PARL.ZS), CC BY 4.0.',
      processing:
        'Nothing is recalculated. Every figure is for 2025, the latest year in the source, and is shown as published, with one decimal. Regions and income groups are left out, and so are countries whose latest figure is older than 2025.',
    },
  ],
  coverage:
    'Every country shown is a UN member state. Nine member states are left out because the source has no figure for 2025: Afghanistan, Bangladesh, Eritrea, Guinea-Bissau, Haiti, Kuwait, Myanmar, Nepal and Sudan. Their latest figures are from 2018 to 2024. Kosovo, Taiwan, Palestine and territories such as Greenland and Hong Kong are not in the source. The world figure, 27.2%, is the World Bank’s average, in which a large parliament counts for more than a small one.',
  caveats: [
    'This counts seats, not influence. It says nothing about how much power the parliament has, or how much its members have within it.',
    'Only one chamber is counted. Where a parliament has two, it is the lower one, so senates and other upper houses are not included.',
    'High shares come about in different ways. The IPU lists 119 countries with an electoral quota for women, a law or a party’s own rule, and some seats are filled by appointment rather than election. In the chambers renewed in 2025, women took 30.9% of the seats where there was a quota and 23.3% where there was none, according to the IPU.',
    'The figures change with every election, and in a small parliament one seat is several percentage points. Tuvalu went from 6.3% in 2023 to zero in 2024, a difference of one seat, and Vanuatu’s 1.9% is one member of 52.',
    'Zero means that the source counts no women in that chamber; it is not a gap in the data. In 2025 that was so in Oman, Tuvalu and Yemen.',
    'The source gives the year but not the month, and seats have changed hands since: the IPU’s own average had risen to 27.9% by November 2026. Other counts can differ a little: the Norwegian parliament counts 69 women among the 169 members elected for 2025–2029, one more than here, and the IPU’s own list for 1 January 2026 has Cuba at 57.2%, against 55.7% here.',
    'Six countries are shown although the IPU’s list of November 2026 marks their parliament as suspended: Burkina Faso, Libya, Mali, Niger, South Sudan and Syria. Their figures are the ones published for 2025.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
