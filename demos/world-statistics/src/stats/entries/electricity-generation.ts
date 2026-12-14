import type { SeriesOverride, StatSource, ValueFormat, ValueStatistic } from '../types.ts';

/**
 * Built by `tools/stats/electricity-generation.ts` from the staged folder
 * `sources/electricity-generation/` (see its SOURCE.md and CHECKS.md).
 *
 * Two filters: the measure (share of the mix, per person, total) and the source of the
 * electricity. Every combination is a series of its own. Shares, figures per person and
 * totals have different units, and the sources spread very differently (coal is zero in
 * 120 countries, gas reaches 99.9% in Turkmenistan), so each series has its own scale.
 *
 * The tables of all sources together (`elec-total-twh`, `elec-total-kwh-per-person`) are
 * kept in the folder but not shown: every combination of the filters must be a series,
 * and "all sources" has no share of the mix (it would be 100% everywhere).
 *
 * Ember's "other renewables" (geothermal, tide and wave; `elec-other-renewables-*`) are
 * kept in the folder but not shown either. Ember has no such row for 34 UN member states,
 * among them Mexico, Japan and China, where its renewables are exactly hydro, wind, solar
 * and bioenergy; whether their geothermal power is counted elsewhere or missing could not
 * be checked, so a map of it would mislead.
 *
 * The figures per person are staged in kWh. They are shown in megawatt-hours (the build
 * tool divides by 1,000) so that the legend's class boundaries stay short: in kWh they
 * would run into thousands ("1,000", "5,000"), which do not fit side by side.
 */

const EMBER: StatSource = {
  publisher: 'Ember',
  shortName: 'Ember Yearly Electricity Data',
  dataset:
    'Yearly Electricity Data, global release (release_generation_yearly_global.csv), December 2026 update: electricity generation by source in terawatt-hours and as a share of generation, by country and year',
  url: 'https://ember-energy.org/data/yearly-electricity-data/',
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  retrievedVia: {
    name: 'DataHub, electricity-mix data package (datasets/electricity-mix on GitHub, archive/release_generation_yearly_global.csv at commit e19aa8c)',
    url: 'https://github.com/datasets/electricity-mix/tree/e19aa8c291da6d107dbf5977b97024ac6300e620/archive',
    what:
      'It keeps an unchanged copy of Ember’s own file (its sha256 matches the one DataHub recorded for Ember’s download of 1 December 2026). Ember’s file was read; DataHub’s derived tables were not used.',
  },
  retrieved: '2026-12-07',
  citation: 'Ember (2026). Yearly Electricity Data, December 2026 update. https://ember-energy.org/data/yearly-electricity-data/. Licensed under CC BY 4.0.',
  processing:
    'Nothing is recalculated. Ember’s generation in terawatt-hours and its share of generation are shown as published, for each country’s latest year from 2022 to 2024 (2024 for most), and a country’s whole mix comes from one year. Ember’s regions and the world are left out of the countries. Lesotho is left out, because Ember shows no hydropower there for 2023 and 2024 (see the caveats). A country Ember gives no row for a source is left without a figure, not set to zero.',
};

const UN_POPULATION: StatSource = {
  publisher: 'United Nations, Department of Economic and Social Affairs, Population Division',
  shortName: 'UN World Population Prospects 2024',
  dataset:
    'World Population Prospects 2024: total population on 1 July of each country’s year (estimates for 2022 and 2023, medium-variant projection for 2024), the number the generation is divided by',
  url: 'https://population.un.org/wpp/',
  licence: { name: 'CC BY 3.0 IGO', url: 'https://creativecommons.org/licenses/by/3.0/igo/' },
  retrievedVia: {
    name: 'wpp2024, the UN Population Division’s R data package (PPgp/wpp2024 on GitHub, at commit 2da7768)',
    url: 'https://github.com/PPgp/wpp2024/tree/2da7768ae64fc74105d3f9e98f9a74d37b62f99a',
    what: 'It holds the UN’s published tables unchanged, as R data files. The population by single year of age was summed to the total.',
  },
  retrieved: '2026-12-07',
  citation:
    'United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition.',
  processing:
    'The figures per person were worked out for this map: Ember’s generation divided by the UN’s population on 1 July of the same year (the mean of the UN’s populations at the start and the end of that year), and shown in megawatt-hours per person (1 MWh is 1,000 kWh).',
};

const PER_PERSON_SOURCES = [EMBER, UN_POPULATION] as const;

const SHARE_FORMAT: ValueFormat = {
  decimals: 1,
  suffix: '%',
  unit: null,
  legendUnit: 'percent of the electricity generated',
};
const PER_PERSON_FORMAT: ValueFormat = {
  decimals: 2,
  unit: { one: 'MWh', other: 'MWh' },
  legendUnit: 'megawatt-hours (MWh) per person',
};
const TOTAL_FORMAT: ValueFormat = {
  decimals: 2,
  unit: { one: 'TWh', other: 'TWh' },
  legendUnit: 'terawatt-hours (TWh)',
};

const SHARE_CAVEAT =
  'The shares are Ember’s own, rounded to three decimals, and can add up to a little more than 100%: Albania’s renewable share is 100.005%, shown as 100.0%.';
const PER_PERSON_CAVEAT =
  'Ember does not publish figures per person: they are its generation divided by the UN’s population estimate, worked out for this map. A country that exports much of its electricity has a high figure per person that is not used at home.';
const NUCLEAR_NOTE =
  'Ember gives no nuclear figure for 15 of the countries and territories it covers, among them Australia, Egypt, Indonesia, Saudi Arabia and Thailand. In its data their low-carbon electricity is all renewable, so it counts no nuclear power there; they are shown without a figure, not as zero. The other UN member states without a figure have no figures in Ember’s data at all.';
const ZERO_CAVEAT =
  'A figure of zero means that Ember reports no generation from this source in the country. A country without a figure has no row for this source in Ember’s data.';

/** What a source is called in the menu, in a question, in a sentence, and its own notes. */
interface SourceText {
  /** In "comes from …" and "generated from …". */
  readonly noun: string;
  /** The definition, added to the measure in brackets, when the label needs one. */
  readonly definition?: string;
  /** Caveats of every series of this source. */
  readonly caveats?: readonly string[];
}

const SOURCES = {
  renewables: { noun: 'renewables', definition: 'hydro, wind, solar, bioenergy, geothermal, tide and wave' },
  'low-carbon': { noun: 'low-carbon sources', definition: 'renewables and nuclear power; Ember calls them “clean”' },
  fossil: { noun: 'fossil fuels', definition: 'coal, gas, oil and other fossil fuels' },
  'wind-and-solar': { noun: 'wind and solar power' },
  coal: { noun: 'coal', caveats: [ZERO_CAVEAT] },
  gas: { noun: 'gas', caveats: [ZERO_CAVEAT] },
  'other-fossil': {
    noun: 'oil and other fossil fuels',
    definition: 'Ember’s “other fossil”: mostly oil, and other fossil fuels that are neither coal nor gas',
    caveats: [ZERO_CAVEAT],
  },
  nuclear: { noun: 'nuclear power', caveats: [ZERO_CAVEAT] },
  hydro: {
    noun: 'hydropower',
    caveats: [
      ZERO_CAVEAT,
      'National statistics can count hydropower a little differently: for 2024 China’s National Bureau of Statistics reports 1,426 TWh, 62 TWh more than Ember’s 1,364 TWh. The cause was not checked; it may be a difference in what is counted, such as pumped storage.',
    ],
  },
  wind: { noun: 'wind power', caveats: [ZERO_CAVEAT] },
  solar: { noun: 'solar power', caveats: [ZERO_CAVEAT] },
  bioenergy: { noun: 'bioenergy', caveats: [ZERO_CAVEAT] },
} as const satisfies Record<string, SourceText>;
type Source = keyof typeof SOURCES;

const what = (source: Source): string => {
  const text: SourceText = SOURCES[source];
  return text.definition ? `${text.noun} (${text.definition})` : text.noun;
};

/** Ukraine's figures are for 2022, fourteen countries' and territories' for 2023, all others' for 2024. */
const YEARS = 'in the latest year Ember has, 2024 for most countries';

const share = (source: Source, breaks: readonly number[], extra: Partial<SeriesOverride> = {}): SeriesOverride => ({
  question: `How much of each country’s electricity comes from ${SOURCES[source].noun}?`,
  measure: `Share of the electricity generated in the country that comes from ${what(source)}, ${YEARS}, in percent`,
  inSentence: `{value} of the electricity generated came from ${SOURCES[source].noun}`,
  format: SHARE_FORMAT,
  // 100.01, not 100: Ember's rounded shares can add up to 100.005% (see SHARE_CAVEAT).
  scale: { kind: 'sequential', type: 'linear', domain: [0, 100.01], breaks },
  ...extra,
  caveats: [SHARE_CAVEAT, ...(SOURCES[source] as SourceText).caveats ?? [], ...(extra.caveats ?? [])],
});

const perPerson = (source: Source, breaks: readonly number[], high: number, extra: Partial<SeriesOverride> = {}): SeriesOverride => ({
  question: `How much electricity from ${SOURCES[source].noun} is generated per person?`,
  measure: `Electricity generated in the country from ${what(source)}, ${YEARS}, in megawatt-hours per person`,
  inSentence: `electricity generated from ${SOURCES[source].noun} came to {value} per person`,
  format: PER_PERSON_FORMAT,
  scale: { kind: 'sequential', type: 'linear', domain: [0, high], breaks },
  sources: PER_PERSON_SOURCES,
  ...extra,
  caveats: [PER_PERSON_CAVEAT, ...(SOURCES[source] as SourceText).caveats ?? [], ...(extra.caveats ?? [])],
});

const total = (source: Source, breaks: readonly number[], high: number, extra: Partial<SeriesOverride> = {}): SeriesOverride => ({
  question: `How much electricity does each country generate from ${SOURCES[source].noun}?`,
  measure: `Electricity generated in the country from ${what(source)}, ${YEARS}, in terawatt-hours`,
  inSentence: `electricity generated from ${SOURCES[source].noun} came to {value}`,
  format: TOTAL_FORMAT,
  scale: { kind: 'sequential', type: 'linear', domain: [0, high], breaks },
  sources: [EMBER],
  ...extra,
  caveats: [...(SOURCES[source] as SourceText).caveats ?? [], ...(extra.caveats ?? [])],
});

// The three groups share one scale per measure, so their maps can be compared by eye.
const GROUP_SHARE = [10, 25, 50, 75, 90];
const FUEL_SHARE = [1, 10, 25, 50, 75];
const VARIABLE_SHARE = [1, 5, 10, 20, 40];
const GROUP_PER_PERSON = [0.1, 0.5, 1, 2, 5];
const GROUP_TOTAL = [0.1, 1, 10, 50, 200];

const DEFAULT = share('renewables', GROUP_SHARE);

export const electricityGeneration: ValueStatistic = {
  id: 'electricity-generation',
  kind: 'value',
  title: 'Electricity generation',
  question: DEFAULT.question!,
  hook: 'Where each country’s electricity comes from: coal, gas, nuclear, hydro, wind, solar and more.',
  category: 'environment-energy',
  tags: [
    'electricity', 'power', 'energy', 'energy production', 'generation', 'electricity mix', 'renewables', 'low-carbon',
    'clean energy', 'fossil fuels', 'coal', 'gas', 'oil', 'nuclear', 'hydropower', 'wind', 'solar', 'bioenergy',
    'ember',
  ],
  measure: DEFAULT.measure!,
  period: 'Latest available, 2022–2024: 2024 for most countries',
  added: '2026-12-07',
  format: DEFAULT.format!,
  inSentence: DEFAULT.inSentence!,
  // A high share of any source is neither praised nor blamed here; the page never says
  // "best" or "worst" anyway.
  direction: 'neutral',
  scale: DEFAULT.scale!,
  sources: [EMBER],
  dimensions: [
    {
      id: 'measure',
      label: 'Measure',
      options: [
        { id: 'share', label: 'Share' },
        { id: 'per-person', label: 'Per person' },
        { id: 'total', label: 'Total' },
      ],
      default: 'share',
    },
    {
      id: 'source',
      label: 'Source',
      options: [
        { id: 'renewables', label: 'Renewables' },
        { id: 'low-carbon', label: 'Low-carbon' },
        { id: 'fossil', label: 'Fossil fuels' },
        { id: 'wind-and-solar', label: 'Wind and solar' },
        { id: 'coal', label: 'Coal' },
        { id: 'gas', label: 'Gas' },
        { id: 'other-fossil', label: 'Oil and other fossil' },
        { id: 'nuclear', label: 'Nuclear' },
        { id: 'hydro', label: 'Hydro' },
        { id: 'wind', label: 'Wind' },
        { id: 'solar', label: 'Solar' },
        { id: 'bioenergy', label: 'Bioenergy' },
      ],
      default: 'renewables',
    },
  ],
  series: {
    'share.renewables': DEFAULT,
    'share.low-carbon': share('low-carbon', GROUP_SHARE),
    'share.fossil': share('fossil', GROUP_SHARE),
    'share.wind-and-solar': share('wind-and-solar', VARIABLE_SHARE),
    'share.coal': share('coal', FUEL_SHARE),
    'share.gas': share('gas', FUEL_SHARE),
    'share.other-fossil': share('other-fossil', FUEL_SHARE),
    'share.nuclear': share('nuclear', [1, 10, 20, 30, 50], { lowCoverageNote: NUCLEAR_NOTE }),
    'share.hydro': share('hydro', FUEL_SHARE),
    'share.wind': share('wind', VARIABLE_SHARE),
    'share.solar': share('solar', VARIABLE_SHARE),
    'share.bioenergy': share('bioenergy', [1, 2, 5, 10, 20]),

    'per-person.renewables': perPerson('renewables', GROUP_PER_PERSON, 60),
    'per-person.low-carbon': perPerson('low-carbon', GROUP_PER_PERSON, 60),
    'per-person.fossil': perPerson('fossil', GROUP_PER_PERSON, 30),
    'per-person.wind-and-solar': perPerson('wind-and-solar', [0.02, 0.1, 0.2, 0.5, 1], 6),
    'per-person.coal': perPerson('coal', [0.01, 0.1, 0.5, 1, 2], 8),
    'per-person.gas': perPerson('gas', GROUP_PER_PERSON, 30),
    'per-person.other-fossil': perPerson('other-fossil', [0.02, 0.1, 0.5, 1, 2], 15),
    'per-person.nuclear': perPerson('nuclear', [0.1, 0.5, 1, 2, 4], 8, { lowCoverageNote: NUCLEAR_NOTE }),
    'per-person.hydro': perPerson('hydro', [0.01, 0.1, 0.5, 1, 2], 40),
    'per-person.wind': perPerson('wind', [0.01, 0.1, 0.2, 0.5, 1], 5),
    'per-person.solar': perPerson('solar', [0.01, 0.05, 0.1, 0.2, 0.5], 3),
    'per-person.bioenergy': perPerson('bioenergy', [0.01, 0.05, 0.1, 0.2, 0.5], 3),

    'total.renewables': total('renewables', GROUP_TOTAL, 5000),
    'total.low-carbon': total('low-carbon', GROUP_TOTAL, 5000),
    'total.fossil': total('fossil', GROUP_TOTAL, 8000),
    'total.wind-and-solar': total('wind-and-solar', [0.1, 1, 5, 20, 100], 2500),
    'total.coal': total('coal', GROUP_TOTAL, 8000),
    'total.gas': total('gas', GROUP_TOTAL, 2500),
    'total.other-fossil': total('other-fossil', [0.1, 0.5, 2, 5, 20], 250),
    'total.nuclear': total('nuclear', [1, 10, 20, 50, 100], 1000, { lowCoverageNote: NUCLEAR_NOTE }),
    'total.hydro': total('hydro', GROUP_TOTAL, 2000),
    'total.wind': total('wind', [0.1, 1, 10, 50, 100], 1500),
    'total.solar': total('solar', [0.1, 1, 5, 20, 100], 1200),
    'total.bioenergy': total('bioenergy', [0.1, 0.5, 2, 5, 20], 200),
  },
  coverage:
    'Every country and territory Ember reports on its own, among them Taiwan, Kosovo, Puerto Rico, Guadeloupe and Réunion: 208 in all, fewer for single sources. Ember has no figures for Andorra, Liechtenstein, Monaco, San Marino, Timor-Leste, the Marshall Islands, Micronesia, Palau and Tuvalu, and Lesotho is left out (see the caveats). The world figure of the shares is Ember’s own, for 2024; the figures per person and the totals have none. The world generated 31,121 TWh of electricity in 2024.',
  caveats: [
    'This is electricity generated in each country, not used there: power that is imported counts where it is made, and power that is exported counts where it is made too.',
    'Ember aims to report gross generation, which includes what power stations use themselves; national statistics often publish net generation, which leaves that out. Rooftop and other small solar panels are included only where they are reported or estimated.',
    'The figures are for 2024 for most countries. Fourteen countries and territories, most of them small (among them the Central African Republic, Vanuatu, Guadeloupe, Martinique and Réunion), have figures for 2023 at the latest, and Ukraine for 2022. A country’s detail says which year its figure is from.',
    'Figures for small islands and territories rest largely on Ember’s estimates. Two could not be checked against national statistics: no renewable power at all in the Falkland Islands (2023) and 56% solar in Djibouti (2024), where one solar plant is a large part of a small total.',
    'Lesotho is left out. Ember shows no hydropower there for 2023 and 2024 (0.48 TWh in 2022), although the Muela hydropower station runs, so its mix would read as almost all solar. This is a gap in the source.',
    'The world figure includes Ember’s estimates for countries that do not report.',
    'Names and borders follow the map. Northern Cyprus and Somaliland, which the map draws separately, take the figures of Cyprus and Somalia.',
  ],
};
