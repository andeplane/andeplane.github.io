/**
 * Immigrants: the staged folder sources/immigrants/ (see its SOURCE.md and CHECKS.md).
 * UN Population Division, International Migrant Stock 2024, in the World Bank's World
 * Development Indicators (SM.POP.TOTL.ZS, SM.POP.TOTL), retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import type { StatBuilder } from '../lib/builder.ts';
import { stagedStatistic } from '../lib/staged.ts';

const UN = 'United Nations, Global Issues: Migration, citing the UN Population Division: 3.7 per cent of the world population in 2024 (the producer’s own summary; checks the route and the year)';
const ABS = 'Australian Bureau of Statistics, Australia’s population by country of birth, 30 June 2024';
const CENSUS = 'U.S. Census Bureau, foreign-born population in 2024 (story of July 2026)';
const SCB = 'Statistics Sweden, Sweden’s population in summary, foreign-born on 31 December 2024';
const DESTATIS = 'Statistisches Bundesamt, press release 181 of May 2025: immigrated since 1950, private households, 2024';

const staged = stagedStatistic({
  series: { share: 'immigrants-share', total: 'immigrants-total' },
  // From CHECKS.md, all read on 2026-12-23. The national offices differ from the UN by up to
  // 1.1 points and 6%, for the reasons given there as far as they are known; the tolerances
  // are just wide enough for those differences and say how far apart the two are.
  references: [
    { series: 'share', where: 'world', expected: 3.7, tolerance: 0.05, from: UN },
    { series: 'share', where: 'AU', expected: 31.5, tolerance: 1.2, from: ABS },
    { series: 'share', where: 'US', expected: 14.8, tolerance: 0.5, from: CENSUS },
    { series: 'share', where: 'SE', expected: 20.8, tolerance: 0.7, from: SCB },
    { series: 'share', where: 'DE', expected: 19.4, tolerance: 0.5, from: DESTATIS },
    { series: 'total', where: 'AU', expected: 8600000, tolerance: 500000, from: ABS },
    { series: 'total', where: 'US', expected: 50200000, tolerance: 2200000, from: CENSUS },
    { series: 'total', where: 'SE', expected: 2200238, tolerance: 75000, from: SCB },
    { series: 'total', where: 'DE', expected: 16100000, tolerance: 700000, from: DESTATIS },
  ],
  drop: { MF: 'the share is 0 in every year since 1990 and there is no number of people: a gap in the source, not a measurement' },
});

/**
 * The share keeps the World Bank's world figure. For the number of people it is the world's
 * total, which the page would call an average and set beside each country; it gets none.
 */
const build: StatBuilder = async (context) => {
  const result = await staged(context);
  const { aggregates: _world, ...total } = result.series['total']!;
  return {
    ...result,
    series: { ...result.series, total },
    notes: [...(result.notes ?? []), 'the total carries no world figure: it is a world total, which the page would call an average'],
  };
};

export default build;
