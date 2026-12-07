/**
 * CO₂ emissions: the staged folder sources/co2-emissions/ (see its SOURCE.md and CHECKS.md).
 * Global Carbon Budget 2026 (Global Carbon Project), retrieved via Our World in Data's
 * owid/co2-data at commit 22d9a01321ddec951b36f2bfc66e05dc6ad50ad8.
 *
 * The consumption-based tables (co2-consumption-*) are kept in the folder but not used:
 * see the comment in src/stats/entries/co2-emissions.ts.
 */
import type { StatBuilder } from '../lib/builder.ts';
import { stagedStatistic } from '../lib/staged.ts';

const staged = stagedStatistic({
  series: {
    'per-person.all': 'co2-per-capita',
    'per-person.coal': 'co2-coal-per-capita',
    'per-person.oil': 'co2-oil-per-capita',
    'per-person.gas': 'co2-gas-per-capita',
    'per-person.cement': 'co2-cement-per-capita',
    'per-person.flaring': 'co2-flaring-per-capita',
    'total.all': 'co2-total',
    'total.coal': 'co2-coal-total',
    'total.oil': 'co2-oil-total',
    'total.gas': 'co2-gas-total',
    'total.cement': 'co2-cement-total',
    'total.flaring': 'co2-flaring-total',
  },
  // From CHECKS.md: independent primary publishers. Each boundary differs a little from the
  // Global Carbon Project's, so the tolerances say how far apart the two may honestly be.
  // (CHECKS.md also compares the world total, 38,995 million tonnes, with the IEA's
  // energy-related 38.4 Gt; the totals carry no world figure on the page, see below.)
  references: [
    // Umweltbundesamt: 649 Mt of greenhouse gases in 2025, 88.4% of it CO₂.
    { series: 'total.all', where: 'DE', expected: 573.7, tolerance: 6, from: 'Umweltbundesamt, Treibhausgas-Emissionen in Deutschland, 2025' },
    // Statistics Norway, Emissions to air, table 2: CO₂ in 2025.
    { series: 'total.all', where: 'NO', expected: 36.2, tolerance: 1, from: 'Statistics Norway (SSB), Emissions to air, 2025' },
    // U.S. EIA counts energy-related CO₂ only; the GCP figure adds cement, flaring and other industry.
    { series: 'total.all', where: 'US', expected: 4904, tolerance: 200, from: 'U.S. Energy Information Administration, energy-related CO₂ in 2025' },
  ],
});

/**
 * The world figure is kept for the series per person, where it is the world's emissions
 * per person and reads correctly as "the world average". For the totals it is the world's
 * total, which the page would call an average and set beside each country; they get none.
 */
const build: StatBuilder = async (context) => {
  const result = await staged(context);
  const series = Object.fromEntries(
    Object.entries(result.series).map(([key, numbers]) => {
      if (!key.startsWith('total.')) return [key, numbers];
      const { aggregates: _world, ...rest } = numbers;
      return [key, rest];
    }),
  );
  return {
    ...result,
    series,
    notes: [...(result.notes ?? []), 'the totals carry no world figure: it is a world total, which the page would call an average'],
  };
};

export default build;
