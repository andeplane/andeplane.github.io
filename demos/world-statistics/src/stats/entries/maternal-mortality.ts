import type { ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/maternal-mortality.ts` from the staged folder
 * `sources/maternal-mortality/` (see its SOURCE.md and CHECKS.md).
 *
 * The estimates of the UN Maternal Mortality Estimation Inter-Agency Group for 2023, from
 * "Trends in maternal mortality 2000 to 2023" (April 2025), read from the World Bank's copy in
 * the World Development Indicators. They are published as whole numbers. The report is
 * CC BY-NC-SA 3.0 IGO; the estimates themselves are CC BY 4.0 on WHO's data portal and in the
 * World Bank's copy (SOURCE.md, "Licence").
 *
 * The values run from 1 to 993, so the boundaries roughly triple, as on a log scale.
 */
export const maternalMortality: ValueStatistic = {
  id: 'maternal-mortality',
  kind: 'value',
  title: 'Maternal deaths',
  question: 'How many women die from pregnancy and childbirth?',
  hook: 'Women who die from pregnancy or childbirth, per 100,000 babies born alive.',
  category: 'health',
  tags: ['maternal mortality', 'maternal deaths', 'pregnancy', 'childbirth', 'mothers', 'women', 'health', 'sdg 3.1.1', 'who', 'unicef', 'unfpa'],
  measure:
    'Women who die from causes related to pregnancy or its management while pregnant or within 42 days of the end of the pregnancy, per 100,000 live births (maternal mortality ratio, SDG indicator 3.1.1), UN inter-agency estimates',
  period: '2023, UN inter-agency estimates',
  added: '2026-12-29',
  format: { decimals: 0, unit: null, legendUnit: 'deaths per 100,000 live births' },
  inSentence: '{value} women die from pregnancy or childbirth for every 100,000 live births',
  direction: 'higher-worse',
  extremes: { highest: 'Most maternal deaths', lowest: 'Fewest maternal deaths' },
  scale: { kind: 'sequential', type: 'log', domain: [1, 2000], breaks: [10, 30, 100, 300, 600] },
  sources: [
    {
      publisher:
        'UN Maternal Mortality Estimation Inter-Agency Group: WHO, UNICEF, UNFPA, the World Bank Group and the UN Population Division',
      shortName: 'UN MMEIG, Trends in maternal mortality 2000 to 2023',
      dataset:
        'Trends in maternal mortality estimates 2000 to 2023 (WHO, April 2025): maternal mortality ratio, maternal deaths per 100,000 live births, as republished in the World Bank’s World Development Indicators, series SH.STA.MMRT',
      url: 'https://www.who.int/publications/i/item/9789240108462',
      licence: {
        name: 'CC BY 4.0, as WHO’s data portal and the World Bank label the estimates (the report itself is CC BY-NC-SA 3.0 IGO)',
        url: 'https://creativecommons.org/licenses/by/4.0/',
      },
      retrievedVia: {
        name: 'World Bank, World Development Indicators, from the copy kept by open-numbers (ddf--world_bank--world_development_indicators on GitHub, the World Bank’s bulk file of October 2026, at commit 4252d91)',
        url: 'https://github.com/open-numbers/ddf--world_bank--world_development_indicators/tree/4252d91d988efc0f116d4fa48e92357b778729e5',
        what:
          'The World Bank republishes the inter-agency group’s estimate for each country and year, as whole numbers, and adds world averages it computes itself. The open-numbers script converts the World Bank’s bulk file mechanically into one table per series. The values are otherwise unchanged and no gaps are filled.',
      },
      retrieved: '2026-12-29',
      citation:
        'WHO, UNICEF, UNFPA, World Bank Group and UNDESA/Population Division (2025). Trends in maternal mortality estimates 2000 to 2023. Geneva: World Health Organization. Via World Bank, World Development Indicators (SH.STA.MMRT), CC BY 4.0.',
      processing:
        'Nothing is recalculated. Every figure is the estimate for 2023, the latest year in the source, shown as the whole number it is published as. Regions and income groups are left out.',
    },
  ],
  coverage:
    'Every UN member state but Liechtenstein has a figure, and so do Puerto Rico and Palestine. The world figure, 197 deaths per 100,000 live births, is the inter-agency group’s own and the World Bank’s alike: about 260,000 women died of a maternal cause in 2023.',
  caveats: [
    'These are estimates from a statistical model, with wide margins. For Nigeria, the highest at 993, the report’s 80% uncertainty range is 718 to 1,540. Where deaths are not all registered, the model fills the gap from other data, such as fertility, births attended by skilled staff and income.',
    'The countries at the bottom have so few maternal deaths that whole numbers hide large differences in chance: Norway’s 1 is one death in 2023. A change of one or two deaths moves a small country a long way.',
    'National figures differ, because they count from death certificates or enquiries rather than a model, and sometimes per maternity rather than per live birth. The US National Center for Health Statistics counted 18.6 for 2023, against 17 here; Brazil’s Ministry of Health 55.3, against 67. The UK’s confidential enquiry, MBRRACE-UK, which looks at every death, found 12.8 per 100,000 maternities for 2021–23, against 8 here.',
    'Deaths between 43 days and a year after the end of a pregnancy are not counted, nor are deaths from accidents or violence during pregnancy.',
    'About 70% of maternal deaths in 2023 were in sub-Saharan Africa; Nigeria alone had more than a quarter of the world’s.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, follow Cyprus and Somalia.',
  ],
};
