import type { SeriesOverride, StatSource, ValueFormat, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/co2-emissions.ts` from the staged folder `sources/co2-emissions/`
 * (see its SOURCE.md and CHECKS.md).
 *
 * Two filters: the measure (per person or total) and the fuel or process. Every
 * combination is a series of its own. Totals and figures per person have different units,
 * and the fuels spread very differently (coal reaches 8,800 million tonnes, gas flaring
 * 74), so each series has its own scale; series of one unit are not comparable by colour
 * across fuels, only within one.
 *
 * The consumption-based tables in the folder are kept as part of the record but are not
 * shown: they exist for all sources only, for 2024 and for 120 countries, and a filter
 * of its own would leave most combinations without data.
 */

const GCP: StatSource = {
  publisher: 'Global Carbon Project',
  shortName: 'Global Carbon Budget 2026',
  dataset:
    'Global Carbon Budget 2026: the national fossil CO₂ emissions dataset, version 2026v11 (published 10 November 2026), territorial emissions by fuel and process for 2025',
  url: 'https://globalcarbonbudget.org/carbonbudget/',
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  retrievedVia: {
    name: 'Our World in Data, CO₂ and Greenhouse Gas Emissions dataset (owid/co2-data on GitHub, owid-co2-data.csv at commit 22d9a01)',
    url: 'https://github.com/owid/co2-data/tree/22d9a01321ddec951b36f2bfc66e05dc6ad50ad8',
    what:
      'It republishes the Global Carbon Project’s national figures with harmonised country names, in million tonnes, rounded to three decimals. It fills no gaps.',
  },
  retrieved: '2026-12-07',
  citation:
    'Andrew, R. M., & Peters, G. P. (2026). The Global Carbon Project’s fossil CO2 emissions dataset (2026v11) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.23667912. Described in Friedlingstein, P., et al.: Global Carbon Budget 2025, Earth Syst. Sci. Data, 18, 3211–3288, https://doi.org/10.5194/essd-18-3211-2026, 2026.',
  processing:
    'Nothing is recalculated. The figures for 2025 are shown as published, in million tonnes of CO₂. Regions, international aviation and shipping, and Antarctica are left out. Kosovo, which has no code in the release, is matched by name. A country the Global Carbon Project gives no figure for a fuel is left without one, not set to zero.',
};

const UN_POPULATION: StatSource = {
  publisher: 'United Nations, Department of Economic and Social Affairs, Population Division',
  shortName: 'UN World Population Prospects 2024',
  dataset:
    'World Population Prospects 2024: total population on 1 July 2025, medium-variant projection (the number the emissions are divided by)',
  url: 'https://population.un.org/wpp/',
  licence: { name: 'CC BY 3.0 IGO', url: 'https://creativecommons.org/licenses/by/3.0/igo/' },
  retrievedVia: {
    name: 'Our World in Data, CO₂ and Greenhouse Gas Emissions dataset (owid/co2-data on GitHub, owid-co2-data.csv at commit 22d9a01)',
    url: 'https://github.com/owid/co2-data/tree/22d9a01321ddec951b36f2bfc66e05dc6ad50ad8',
    what:
      'Its population series is the UN’s World Population Prospects 2024 for these years. Our World in Data divided the Global Carbon Project’s emissions by it to give the figures per person.',
  },
  retrieved: '2026-12-07',
  citation:
    'United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition.',
  processing:
    'The figures per person are emissions divided by population, as Our World in Data published them, shown in tonnes of CO₂ per person. For every country the emissions divided by the population reproduce them to within rounding, and for six countries the population was checked against the UN’s own figures for 2025.',
};

const PER_PERSON_SOURCES = [GCP, UN_POPULATION] as const;

const TOTAL_FORMAT: ValueFormat = {
  decimals: 2,
  unit: { one: 'million tonnes', other: 'million tonnes' },
  legendUnit: 'million tonnes of CO₂',
};
const perPersonFormat = (decimals: number): ValueFormat => ({
  decimals,
  unit: { one: 'tonne', other: 'tonnes' },
  legendUnit: 'tonnes of CO₂ per person',
});

const PER_PERSON_CAVEATS = [
  'The figures per person are the Global Carbon Project’s emissions divided by the UN’s population estimate, worked out by Our World in Data; the Global Carbon Project does not publish them itself.',
  'Small islands and territories with an oil refinery, or with ships and aircraft refuelling there, can have very high figures per person.',
];

const COAL_NOTE =
  'The Global Carbon Project gives coal figures for 140 countries and territories. For the others it gives none, which in practice means that no coal use was reported; they are shown without a figure, not as zero.';
const GAS_NOTE =
  'The Global Carbon Project gives gas figures for 130 countries and territories. For the others it gives none, which in practice means that no gas use was reported; they are shown without a figure, not as zero.';
const ZEROS =
  'Many small countries and territories have a figure of exactly zero here: they make no cement or flare no gas. Figures are rounded to a thousandth of a million tonnes.';

/** What a fuel or process is called in a sentence and in the measure. */
const FUELS = {
  all: { measure: 'fossil fuels, cement, gas flaring and other industrial processes', sentence: 'fossil CO₂ emissions' },
  coal: { measure: 'coal', sentence: 'CO₂ emissions from coal' },
  oil: { measure: 'oil', sentence: 'CO₂ emissions from oil' },
  gas: { measure: 'natural gas', sentence: 'CO₂ emissions from gas' },
  cement: { measure: 'cement production', sentence: 'CO₂ emissions from making cement' },
  flaring: { measure: 'gas flaring', sentence: 'CO₂ emissions from gas flaring' },
} as const;
type Fuel = keyof typeof FUELS;

const totalSeries = (fuel: Fuel, breaks: readonly number[], high: number, extra: Partial<SeriesOverride> = {}): SeriesOverride => ({
  question: fuel === 'all' ? 'How much CO₂ does each country emit?' : `How much CO₂ comes from ${FUELS[fuel].measure}?`,
  measure: `CO₂ emitted within the country from ${FUELS[fuel].measure}, in 2025, in million tonnes`,
  inSentence: `${FUELS[fuel].sentence} were {value} in 2025`,
  format: TOTAL_FORMAT,
  scale: { kind: 'sequential', type: 'linear', domain: [0, high], breaks },
  ...extra,
});

const perPersonSeries = (fuel: Fuel, breaks: readonly number[], high: number, decimals: number, extra: Partial<SeriesOverride> = {}): SeriesOverride => ({
  question: fuel === 'all' ? 'How much CO₂ is emitted per person?' : `How much CO₂ per person comes from ${FUELS[fuel].measure}?`,
  measure: `CO₂ emitted within the country from ${FUELS[fuel].measure}, in 2025, in tonnes per person`,
  inSentence: `${FUELS[fuel].sentence} were {value} per person in 2025`,
  format: perPersonFormat(decimals),
  scale: { kind: 'sequential', type: 'linear', domain: [0, high], breaks },
  sources: PER_PERSON_SOURCES,
  ...extra,
  caveats: [...PER_PERSON_CAVEATS, ...(extra.caveats ?? [])],
});

const DEFAULT = perPersonSeries('all', [1, 2, 5, 10, 20], 40, 2);

export const co2Emissions: ValueStatistic = {
  id: 'co2-emissions',
  kind: 'value',
  title: 'CO₂ emissions',
  question: DEFAULT.question!,
  hook: 'Fossil carbon dioxide from every country, per person or in total, and by fuel.',
  category: 'environment-energy',
  tags: ['co2', 'carbon dioxide', 'emissions', 'climate', 'fossil fuels', 'coal', 'oil', 'gas', 'cement', 'flaring', 'global carbon project'],
  measure: DEFAULT.measure!,
  period: '2025, the Global Carbon Project’s first estimate',
  added: '2026-12-07',
  format: DEFAULT.format!,
  inSentence: DEFAULT.inSentence!,
  // A high figure is neither praised nor blamed: much of it follows from size and wealth,
  // and the page never says "best" or "worst" anyway.
  direction: 'neutral',
  scale: DEFAULT.scale!,
  sources: PER_PERSON_SOURCES,
  dimensions: [
    {
      id: 'measure',
      label: 'Measure',
      options: [
        { id: 'per-person', label: 'Per person' },
        { id: 'total', label: 'Total' },
      ],
      default: 'per-person',
    },
    {
      id: 'fuel',
      label: 'Fuel or process',
      options: [
        { id: 'all', label: 'All sources' },
        { id: 'coal', label: 'Coal' },
        { id: 'oil', label: 'Oil' },
        { id: 'gas', label: 'Gas' },
        { id: 'cement', label: 'Cement' },
        { id: 'flaring', label: 'Gas flaring' },
      ],
      default: 'all',
    },
  ],
  series: {
    'per-person.all': DEFAULT,
    'per-person.coal': perPersonSeries('coal', [0.01, 0.1, 0.5, 1, 3], 15, 2, { lowCoverageNote: COAL_NOTE }),
    'per-person.oil': perPersonSeries('oil', [0.5, 1, 2, 4, 8], 25, 2),
    'per-person.gas': perPersonSeries('gas', [0.1, 0.5, 1, 2, 5], 40, 2, { lowCoverageNote: GAS_NOTE }),
    'per-person.cement': perPersonSeries('cement', [0.02, 0.05, 0.1, 0.2, 0.4], 1.5, 2, { caveats: [ZEROS] }),
    'per-person.flaring': perPersonSeries('flaring', [0.01, 0.02, 0.05, 0.2, 0.5], 5, 2, { caveats: [ZEROS] }),
    'total.all': totalSeries('all', [1, 10, 50, 200, 1000], 50000, { sources: [GCP] }),
    'total.coal': totalSeries('coal', [0.1, 1, 10, 100, 1000], 20000, { sources: [GCP], lowCoverageNote: COAL_NOTE }),
    'total.oil': totalSeries('oil', [1, 5, 20, 100, 500], 15000, { sources: [GCP] }),
    'total.gas': totalSeries('gas', [1, 5, 20, 100, 500], 10000, { sources: [GCP], lowCoverageNote: GAS_NOTE }),
    'total.cement': totalSeries('cement', [0.1, 0.5, 2, 5, 20], 2000, { sources: [GCP], caveats: [ZEROS] }),
    'total.flaring': totalSeries('flaring', [0.01, 0.1, 1, 5, 20], 600, { sources: [GCP], caveats: [ZEROS] }),
  },
  coverage:
    'Every country and territory the Global Carbon Project reports on its own: 220 for all sources together, fewer for single fuels. Monaco and San Marino have no figures of their own. International aviation and shipping, about 1,240 million tonnes in 2025, belong to no country: they are counted in the world figure per person but in no country. The world’s total in 2025 was 38,995 million tonnes. Antarctica is left out. Christmas Island has no figure per person.',
  caveats: [
    'These are emissions within each country’s borders. Goods made in one country and used in another count where they are made. Deforestation and other changes in land use are not included.',
    'The figures for 2025 are the Global Carbon Project’s first estimate, built on preliminary energy statistics. Expect small revisions in the next edition.',
    'The world figure per person includes international aviation and shipping, which no country is given. The totals are shown without a world figure: the world’s total is in the coverage note.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
