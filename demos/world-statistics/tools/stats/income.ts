/**
 * Income per person: the staged folder sources/income/ (see its SOURCE.md and CHECKS.md).
 * World Bank, World Development Indicators, retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 *
 * BLOCKED: no reference figure yet. CHECKS.md compares the IMF's GDP per person at PPP
 * in *current* international dollars with the World Bank's current-dollar series
 * (NY.GDP.PCAP.PP.CD), which is not staged; the staged GDP series is in *constant 2021*
 * international dollars (NY.GDP.PCAP.PP.KD), about 12% lower, so those rows are not
 * like-for-like. The two GNI series have no independent check at all (the IMF publishes
 * no GNI). The build refuses to write until three like-for-like references exist.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: {
    'gni-ppp': 'income-gni-per-capita-ppp',
    'gdp-ppp': 'income-gdp-per-capita-ppp',
    'gni-usd': 'income-gni-per-capita-atlas',
  },
  references: [],
});
