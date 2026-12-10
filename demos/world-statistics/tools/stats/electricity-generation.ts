/**
 * Electricity generation: the staged folder sources/electricity-generation/ (see its
 * SOURCE.md and CHECKS.md). Ember, Yearly Electricity Data (December 2026 update), read
 * from the unchanged copy of Ember's file in DataHub's datasets/electricity-mix at commit
 * e19aa8c291da6d107dbf5977b97024ac6300e620; per person with UN World Population
 * Prospects 2024 population.
 *
 * The tables of all sources together (elec-total-*) and of Ember's "other renewables"
 * (elec-other-renewables-*) are kept in the folder but not used: see the comment in
 * src/stats/entries/electricity-generation.ts.
 */
import type { StatBuilder } from '../lib/builder.ts';
import { stagedStatistic } from '../lib/staged.ts';

/** Option id of the source filter → the source's name in the staged table names. */
const SOURCES = {
  renewables: 'renewables',
  'low-carbon': 'clean',
  fossil: 'fossil',
  'wind-and-solar': 'wind-and-solar',
  coal: 'coal',
  gas: 'gas',
  'other-fossil': 'other-fossil',
  nuclear: 'nuclear',
  hydro: 'hydro',
  wind: 'wind',
  solar: 'solar',
  bioenergy: 'bioenergy',
} as const;

/** Option id of the measure filter → the suffix of the staged table names. */
const MEASURES = { share: 'share-pct', 'per-person': 'kwh-per-person', total: 'twh' } as const;

const series = Object.fromEntries(
  Object.entries(MEASURES).flatMap(([measure, suffix]) =>
    Object.entries(SOURCES).map(([source, table]) => [`${measure}.${source}`, `elec-${table}-${suffix}`]),
  ),
);

const staged = stagedStatistic({
  series,
  // From CHECKS.md: national statistics agencies, in TWh. Ember compiles from these
  // agencies, so the checks confirm the transcription and the choice of year rather than
  // re-estimate anything. Left out as not like for like: the totals of all sources (not a
  // series here) and China's hydropower (NBS 1,425.68 TWh against Ember's 1,363.81, a
  // difference of 4.3% that CHECKS.md could not explain).
  references: [
    // EIA Electric Power Annual 2024: utility-scale 219,834 GWh + estimated small-scale 83,918 GWh.
    { series: 'total.solar', where: 'US', expected: 303.752, tolerance: 0.01, from: 'U.S. EIA, Electric Power Annual 2024, table 1.1' },
    { series: 'total.nuclear', where: 'US', expected: 781.865, tolerance: 0.01, from: 'U.S. EIA, Electric Power Annual 2024, table 1.1' },
    { series: 'total.coal', where: 'US', expected: 652.156, tolerance: 0.01, from: 'U.S. EIA, Electric Power Annual 2024, table 1.1' },
    { series: 'total.gas', where: 'US', expected: 1869.902, tolerance: 0.01, from: 'U.S. EIA, Electric Power Annual 2024, table 1.1' },
    { series: 'total.wind', where: 'US', expected: 451.904, tolerance: 0.01, from: 'U.S. EIA, Electric Power Annual 2024, table 1.1' },
    { series: 'total.solar', where: 'CN', expected: 839.04, tolerance: 0.01, from: 'National Bureau of Statistics of China, 2024 Statistical Communiqué, table 4' },
    { series: 'total.wind', where: 'CN', expected: 997.04, tolerance: 0.01, from: 'National Bureau of Statistics of China, 2024 Statistical Communiqué, table 4' },
    { series: 'total.nuclear', where: 'CN', expected: 450.85, tolerance: 0.01, from: 'National Bureau of Statistics of China, 2024 Statistical Communiqué, table 4' },
    // Statistics Norway gives whole TWh for hydro and one decimal for wind; Ember has 14.593 TWh of wind.
    { series: 'total.hydro', where: 'NO', expected: 140, tolerance: 0.5, from: 'Statistics Norway (SSB), record electricity production in 2024' },
    { series: 'total.wind', where: 'NO', expected: 14.5, tolerance: 0.15, from: 'Statistics Norway (SSB), record electricity production in 2024' },
    // Umweltbundesamt's first estimate ("about 285 TWh"), gross like Ember's.
    { series: 'total.renewables', where: 'DE', expected: 285, tolerance: 3, from: 'Umweltbundesamt, press release 50/2024, first estimate for 2024' },
  ],
});

/** A number divided by 1,000 by moving its decimal point, so that no binary rounding is added (3.754 → 0.003754). */
function perThousand(value: number): number {
  const [mantissa, exponent] = value.toExponential().split('e') as [string, string];
  return Number(`${mantissa}e${Number(exponent) - 3}`);
}

/**
 * Two changes to what the staged tables give:
 *
 * - The totals carry no world figure: it is the world's total, which the page would call
 *   an average and set beside each country. The shares keep Ember's world share, a world
 *   figure of the same kind. (The figures per person have none in aggregates.csv: Ember
 *   publishes no population.)
 * - The figures per person are staged in kWh and shown in MWh, so the legend's class
 *   boundaries stay short.
 */
const build: StatBuilder = async (context) => {
  const result = await staged(context);
  const out = Object.fromEntries(
    Object.entries(result.series).map(([key, numbers]) => {
      if (key.startsWith('total.')) {
        const { aggregates: _world, ...rest } = numbers;
        return [key, rest];
      }
      if (key.startsWith('per-person.')) {
        if (numbers.aggregates) throw new Error(`${key}: a world figure per person was not expected`);
        const values = Object.fromEntries(Object.entries(numbers.values).map(([code, value]) => [code, perThousand(value)]));
        return [key, { ...numbers, values }];
      }
      return [key, numbers];
    }),
  );
  return {
    ...result,
    series: out,
    notes: [
      ...(result.notes ?? []),
      'the totals carry no world figure: it is a world total, which the page would call an average',
      'the figures per person are divided by 1,000: kWh in the tables, MWh on the page',
    ],
  };
};

export default build;
