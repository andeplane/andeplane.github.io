/**
 * Income inequality: the staged folder sources/income-inequality/ (see its SOURCE.md and
 * CHECKS.md). World Bank, Poverty and Inequality Platform, Gini index, as published in the
 * World Development Indicators (SI.POV.GINI), retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

// A second route to the same World Bank figures: the World Bank's own API download of
// SI.POV.GINI, archived by DataHub (datasets/gini-index at commit
// cb53dfa9d91635a35564c920e06cae2faf7f1c2f, data/gini-index.csv). It agrees with the bulk
// file for all 151 countries (CHECKS.md). These references check the route, NOT the World
// Bank's numbers: no figure from a second publisher could be read from this machine
// (CHECKS.md lists the like-for-like national figures that should be added here).
const ROUTE = 'World Bank API download of SI.POV.GINI, archived by DataHub (datasets/gini-index at cb53dfa); a check of the route, not an independent publisher';

export default stagedStatistic({
  series: { '': 'gini-index' },
  references: [
    { where: 'US', series: '', expected: 41.8, tolerance: 0.05, from: ROUTE },
    { where: 'NO', series: '', expected: 26.5, tolerance: 0.05, from: ROUTE },
    { where: 'BR', series: '', expected: 50.3, tolerance: 0.05, from: ROUTE },
    { where: 'ZA', series: '', expected: 54.1, tolerance: 0.05, from: ROUTE },
    { where: 'IN', series: '', expected: 23.0, tolerance: 0.05, from: ROUTE },
    { where: 'CO', series: '', expected: 54.4, tolerance: 0.05, from: ROUTE },
  ],
  noWorld: 'the World Bank publishes no world or regional Gini in the World Development Indicators',
});
