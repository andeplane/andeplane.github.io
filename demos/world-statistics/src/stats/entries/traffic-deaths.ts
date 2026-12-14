import type { ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/traffic-deaths.ts` from the staged folder `sources/traffic-deaths/`
 * (see its SOURCE.md and CHECKS.md).
 *
 * WHO's estimates for 2019, the latest year the World Bank's World Development Indicators
 * carry. WHO has newer estimates for 2021 (Global status report on road safety 2023), but
 * they could not be fetched from a pinned route; SOURCE.md says how to switch to them.
 */
export const trafficDeaths: ValueStatistic = {
  id: 'traffic-deaths',
  kind: 'value',
  title: 'Road traffic deaths',
  question: 'How many people die on the roads?',
  hook: 'Deaths in road crashes per 100,000 people, as estimated by the WHO for 2019.',
  category: 'health',
  tags: ['road traffic', 'traffic deaths', 'road deaths', 'road safety', 'car crashes', 'accidents', 'injuries', 'mortality', 'sdg 3.6.1', 'who'],
  measure: 'Estimated deaths from road traffic injuries in 2019, per 100,000 people (SDG indicator 3.6.1)',
  period: '2019, WHO estimates',
  added: '2026-12-07',
  format: { decimals: 1, unit: { one: 'death per 100,000', other: 'deaths per 100,000' }, legendUnit: 'deaths per 100,000 people' },
  inSentence: 'road crashes caused an estimated {value} people in 2019',
  // More deaths on the roads is worse by any reading; it only makes the wording "Nth highest".
  direction: 'higher-worse',
  scale: { kind: 'sequential', type: 'linear', domain: [0, 70], breaks: [5, 10, 15, 20, 30] },
  sources: [
    {
      publisher: 'World Health Organization',
      shortName: 'WHO Global Health Estimates 2019',
      dataset:
        'Global Health Estimates 2019: road traffic mortality rate, deaths per 100,000 population (SDG indicator 3.6.1), for 2019, as published in the Global Health Observatory',
      url: 'https://data.who.int/indicators/i/B9D9E6A',
      licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
      retrievedVia: {
        name: 'World Bank, World Development Indicators, series SH.STA.TRAF.P5 (bulk file of October 2026), via open-numbers/ddf--world_bank--world_development_indicators on GitHub at commit 4252d91',
        url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
        what:
          'The World Bank republishes the WHO’s rates for each country unchanged, with one decimal, and adds a world figure it computes as a weighted average of the countries. open-numbers converts the World Bank’s bulk file mechanically into one CSV per series, padding numbers to ten decimals. Neither fills gaps.',
      },
      retrieved: '2026-12-07',
      citation:
        'World Health Organization, Global Health Estimates 2019: road traffic mortality rate (SDG 3.6.1), via World Bank, World Development Indicators (SH.STA.TRAF.P5), CC BY 4.0.',
      processing:
        'Nothing is recalculated. The WHO’s rates for 2019 are shown as the World Bank publishes them, with one decimal. Antigua and Barbuda is left out: the source gives it 0.0, which is not a plausible rate and is most likely an artefact of very few deaths in a small population. The world figure is the World Bank’s weighted average of the countries.',
    },
  ],
  coverage:
    'The 182 countries for which the World Bank publishes the WHO’s estimate for 2019. Ten small UN member states have no estimate: Andorra, Liechtenstein, Monaco, San Marino, Dominica, Saint Kitts and Nevis, the Marshall Islands, Nauru, Palau and Tuvalu. Neither do most territories, such as Greenland, Puerto Rico or Hong Kong. Antigua and Barbuda is left out (see the processing note). The world figure, 16.7 deaths per 100,000 people, is the World Bank’s weighted average of the countries.',
  caveats: [
    'The figures are for 2019, before the pandemic, and are the latest the World Bank publishes. The WHO has since estimated 2021, but those figures are not used here.',
    'These are WHO model estimates, not counts of registered deaths. The WHO corrects for deaths that go unreported, and for countries without good death registration it models them. In many low- and middle-income countries the estimates are much higher than the deaths the police record.',
    'In rich countries the estimates are also somewhat higher than the official road deaths, which count only deaths within 30 days of a crash: the United States 12.7 against 11.1 reported, the United Kingdom 3.2 against 2.7, Sweden 3.1 against 2.2. The order of countries is the same.',
    'In countries with small populations a handful of deaths more or less moves the rate a lot, and very low figures such as Micronesia’s 0.2 rest on few recorded deaths. Read them with caution.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
