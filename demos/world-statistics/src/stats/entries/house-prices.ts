import type { ScaleConfig, SeriesOverride, StatSource, ValueFormat, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/house-prices.ts` from the staged folder `sources/house-prices/`
 * (see its SOURCE.md and CHECKS.md).
 *
 * Changes only, never levels: the BIS indices measure how prices moved within each
 * country, and no open dataset compares house price levels across countries (SOURCE.md
 * lists what was looked at). The page says so in its title, question and coverage note.
 *
 * Two filters: the span (since 2010, or over one year) and whether the prices are
 * adjusted for inflation. The changes over one year are the BIS's own figures; the change
 * since 2010 is its index (2010 = 100) minus 100, worked out by the build tool.
 *
 * Changes can be negative, and only sequential scales exist: every scale has 0 as one of
 * its class boundaries, so "fell" and "rose" are never in one class. The two series over
 * one year share a scale so they can be compared by eye; since 2010 the nominal changes
 * (up to 4,200% in Türkiye) need a scale of their own.
 */

const BIS: StatSource = {
  publisher: 'Bank for International Settlements (BIS), compiled from national sources (central banks and statistics offices)',
  shortName: 'BIS residential property prices',
  dataset:
    'Selected residential property prices (dataflow WS_SPP, version 1.0): one representative series per country, nominal and real (deflated by consumer prices), as an index (2010 = 100) and as the change on a year earlier, fourth quarter of 2025',
  url: 'https://www.bis.org/statistics/dataportal/pp.htm',
  licence: {
    name: 'BIS Terms of Permitted Use of Statistics (free use, citing the BIS as the source)',
    url: 'https://www.bis.org/terms_statistics.htm',
  },
  retrievedVia: {
    name: 'DataHub, house-prices-global (datasets/house-prices-global on GitHub, at commit 030955e)',
    url: 'https://github.com/datasets/house-prices-global/tree/030955e53e364376294865108132d0226f169cca',
    what:
      'Its script downloads the BIS selected series from the BIS statistics API and splits them into four tables (nominal and real, index and change on a year earlier), writing each quarter as its last day. The values are copied unchanged.',
  },
  retrieved: '2026-12-07',
  citation:
    'Bank for International Settlements, Selected residential property prices (WS_SPP), retrieved 2026-12-07; national sources as documented by the BIS.',
  processing:
    'The fourth quarter of 2025 is used for all 57 countries. The changes over one year are the BIS’s own figures, shown as published. The change since 2010 is the BIS index (2010 = 100) minus 100: an index of 158.2 is shown as 58.2%. The nominal indices average exactly 100 over the four quarters of 2010 in every country; the inflation-adjusted ones within 0.12, so that figure is the change since 2010 to about a tenth of a point. The BIS’s aggregates (World, advanced and emerging economies, euro area) are not shown.',
};

const FORMAT: ValueFormat = { decimals: 1, suffix: '%', unit: null, legendUnit: 'percent change' };

// 0 is a boundary of every scale, so a fall and a rise are never in one class.
const SINCE_2010_REAL: ScaleConfig = { kind: 'sequential', type: 'linear', domain: [-50, 200], breaks: [-20, 0, 25, 50, 100] };
const SINCE_2010_NOMINAL: ScaleConfig = { kind: 'sequential', type: 'linear', domain: [-50, 5000], breaks: [0, 50, 100, 200, 300] };
const ONE_YEAR: ScaleConfig = { kind: 'sequential', type: 'linear', domain: [-25, 50], breaks: [-2, 0, 2, 5, 10] };

const NOMINAL_CAVEAT =
  'Nominal changes include general inflation. Türkiye’s nominal rise of over 4,000% since 2010 reflects years of very high inflation, not expensive houses; after inflation it is 120.8%.';

const SINCE_2010_PERIOD = 'Fourth quarter of 2025, compared with 2010 (the average of its four quarters)';
const ONE_YEAR_PERIOD = 'Fourth quarter of 2025, compared with the fourth quarter of 2024';

const series = (
  span: 'since-2010' | 'one-year',
  prices: 'real' | 'nominal',
  scale: ScaleConfig,
  extra: Partial<SeriesOverride> = {},
): SeriesOverride => {
  const adjusted = prices === 'real' ? ', after inflation' : ', before adjusting for inflation';
  const deflated =
    prices === 'real' ? 'adjusted for inflation (deflated by consumer prices)' : 'nominal (not adjusted for inflation)';
  return {
    question:
      span === 'since-2010'
        ? `How much have house prices changed since 2010${adjusted}?`
        : `How much did house prices change over the last year${adjusted}?`,
    measure:
      span === 'since-2010'
        ? `Change in residential property prices from 2010 to the fourth quarter of 2025, ${deflated}, in percent`
        : `Change in residential property prices from the fourth quarter of 2024 to the fourth quarter of 2025, ${deflated}, in percent`,
    period: span === 'since-2010' ? SINCE_2010_PERIOD : ONE_YEAR_PERIOD,
    inSentence:
      span === 'since-2010'
        ? `house prices changed by {value} between 2010 and the end of 2025${adjusted}`
        : `house prices changed by {value} in the year to the end of 2025${adjusted}`,
    format: FORMAT,
    scale,
    ...extra,
  };
};

const DEFAULT = series('since-2010', 'real', SINCE_2010_REAL);

export const housePrices: ValueStatistic = {
  id: 'house-prices',
  kind: 'value',
  title: 'House price changes',
  question: DEFAULT.question!,
  hook: 'How much house prices have risen or fallen since 2010, after inflation, in 57 countries.',
  category: 'economy',
  tags: [
    'house prices',
    'housing',
    'homes',
    'property',
    'real estate',
    'residential property',
    'inflation',
    'bis',
    'bank for international settlements',
  ],
  measure: DEFAULT.measure!,
  period: SINCE_2010_PERIOD,
  added: '2026-12-07',
  format: FORMAT,
  inSentence: DEFAULT.inSentence!,
  // A rise is good news for owners and bad news for buyers: neither end is better.
  direction: 'neutral',
  scale: SINCE_2010_REAL,
  sources: [BIS],
  dimensions: [
    {
      id: 'change',
      label: 'Change',
      options: [
        { id: 'since-2010', label: 'Since 2010' },
        { id: 'one-year', label: 'Over one year' },
      ],
      default: 'since-2010',
    },
    {
      id: 'prices',
      label: 'Prices',
      options: [
        { id: 'real', label: 'After inflation' },
        { id: 'nominal', label: 'Nominal' },
      ],
      default: 'real',
    },
  ],
  series: {
    'since-2010.real': DEFAULT,
    'since-2010.nominal': series('since-2010', 'nominal', SINCE_2010_NOMINAL, { caveats: [NOMINAL_CAVEAT] }),
    'one-year.real': series('one-year', 'real', ONE_YEAR),
    'one-year.nominal': series('one-year', 'nominal', ONE_YEAR),
  },
  coverage:
    'The 57 countries and territories for which the BIS publishes a selected residential property price series, Hong Kong among them: mostly European and other OECD countries and large emerging economies. In Africa only South Africa and Morocco are covered, in the Middle East only Israel and Türkiye, and in Latin America only Brazil, Chile, Colombia, Mexico and Peru; there is nothing for Central Asia. The figures are for the fourth quarter of 2025, the latest quarter every one of the 57 has; most have figures for later quarters, which are not shown.',
  lowCoverageNote:
    'Only 57 countries have a figure: the BIS covers the economies whose central banks or statistics offices publish an established house price index. These indices measure how prices changed within one country, not what a home costs, and there is no open, comparable measure of house price levels across countries. That is why the map shows changes, not prices.',
  caveats: [
    'This is a change, not a price. A large rise does not mean that homes are expensive, and a fall does not mean that they are cheap: each country is compared only with itself in 2010 or a year earlier.',
    'Each country’s figure comes from its own national index, and these differ in what they cover: the whole country or the main cities, all dwellings or only flats, new or existing homes. The BIS picks the most representative series for each country, following the Handbook on Residential Property Prices, but comparisons between countries are rough. National headline figures can differ: for the nominal change over 2025 the US Federal Housing Finance Agency reports 1.8% where the BIS series gives 1.0%, and Statistik Austria 3.7% where it gives 2.1%.',
    '“After inflation” means the BIS’s real series: the price index deflated by the consumer price index. It shows whether homes became dearer or cheaper compared with other goods.',
    'The colours run along one scale, from the largest fall to the largest rise; a fall has no colour of its own. 0% is one of the class boundaries, so countries where prices fell are never in the same class as those where they rose.',
    'There is no world figure. The BIS publishes an aggregate it labels “World” (prices 19.8% above 2010 after inflation), but it is built only from the economies the BIS covers, so the page does not show it as a world average.',
  ],
};
