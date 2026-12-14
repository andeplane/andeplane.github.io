/**
 * House price changes: the staged folder sources/house-prices/ (see its SOURCE.md and
 * CHECKS.md). BIS selected residential property prices (WS_SPP), fourth quarter of 2025,
 * retrieved via DataHub's datasets/house-prices-global at commit
 * 030955e53e364376294865108132d0226f169cca.
 *
 * The changes over one year are the BIS's own tables, used as they are. For the change
 * since 2010 the BIS publishes an index (2010 = 100); the change in percent is that index
 * minus 100, worked out here and nothing else. The tables keep four decimals, so the
 * difference is rounded back to four to drop the binary rounding noise of the subtraction.
 */
import type { SeriesResult, StatBuilder } from '../lib/builder.ts';
import { stagedStatistic } from '../lib/staged.ts';

const staged = stagedStatistic({
  series: {
    'since-2010.real': 'house-prices-real-index-2010',
    'since-2010.nominal': 'house-prices-nominal-index-2010',
    'one-year.real': 'house-prices-real-yoy-pct',
    'one-year.nominal': 'house-prices-nominal-yoy-pct',
  },
  // From CHECKS.md: the nominal change over one year to the fourth quarter of 2025, from
  // the national publishers. Only Germany is the same index the BIS uses; for the United
  // States and Austria the BIS selects another national series, so the tolerances allow
  // the gap CHECKS.md found between the two indices. They still tell nominal from real
  // (US real −1.6%, Austria real −1.8%) and a year-on-year change from an index.
  // CHECKS.md has no independent figure for the change since 2010.
  references: [
    // Destatis Häuserpreisindex, "2025 IV", change on the previous year: 2.6 (rounded).
    { series: 'one-year.nominal', where: 'DE', expected: 2.6, tolerance: 0.05, from: 'Destatis, Häuserpreisindex, Q4 2025 on Q4 2024' },
    // FHFA purchase-only HPI, seasonally adjusted: +1.8% Q4 2024 → Q4 2025. Not the BIS's US series.
    { series: 'one-year.nominal', where: 'US', expected: 1.8, tolerance: 1, from: 'U.S. Federal Housing Finance Agency, purchase-only HPI, Q4 2025 on Q4 2024 (another index than the BIS series)' },
    // Statistik Austria Häuserpreisindex, Gesamtindex Q4 2025: +3.7%. The BIS series is presumably the OeNB's.
    { series: 'one-year.nominal', where: 'AT', expected: 3.7, tolerance: 2, from: 'Statistik Austria, Häuserpreisindex, Q4 2025 on Q4 2024 (another index than the BIS series)' },
  ],
  noWorld:
    'the BIS aggregate labelled "World" is built only from the economies the BIS covers (57 countries here), so the page would wrongly call it a world average',
});

/** Index (2010 = 100) → change since 2010 in percent. */
function changeSince2010(values: Readonly<Record<string, number>>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(values).map(([code, index]) => {
      const change = Number((index - 100).toFixed(4));
      if (Math.abs(change - (index - 100)) > 1e-9) throw new Error(`${code}: the index ${index} has more than four decimals`);
      return [code, change];
    }),
  );
}

const build: StatBuilder = async (context) => {
  const result = await staged(context);
  const series = Object.fromEntries(
    Object.entries(result.series).map(([key, numbers]): [string, SeriesResult] =>
      key.startsWith('since-2010.') ? [key, { ...numbers, values: changeSince2010(numbers.values) }] : [key, numbers],
    ),
  );
  return {
    ...result,
    series,
    notes: [...(result.notes ?? []), 'since 2010: the BIS index (2010 = 100) minus 100, in percent'],
  };
};

export default build;
