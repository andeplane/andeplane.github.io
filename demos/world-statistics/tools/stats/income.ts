/**
 * Income per person: the staged folder sources/income/ (see its SOURCE.md and CHECKS.md).
 * World Bank, World Development Indicators (NY.GNP.PCAP.PP.CD, NY.GDP.PCAP.PP.CD,
 * NY.GNP.PCAP.CD), retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

const IMF = 'IMF, World Economic Outlook, GDP per capita at current PPP (PPPPC), 2024, read from the IMF DataMapper on 2026-12-07';

export default stagedStatistic({
  series: {
    income: 'income-gni-per-capita-ppp',
    output: 'income-gdp-per-capita-ppp',
    'income-usd': 'income-gni-per-capita-atlas',
  },
  // From CHECKS.md: the International Monetary Fund's own estimates of GDP per person at
  // current purchasing power parity for 2024, against the World Bank's (the `output`
  // series): the same concept in the same unit from a second publisher. The two differ by
  // up to 4% in these countries, because each extrapolates the 2021 price survey its own
  // way and uses its own population and GDP vintages; the tolerances are about 2% where
  // they agree to 1%, and 5% for France, Ireland and Luxembourg, where they differ by 3–4%.
  // Burundi is left out: there the two differ by 24% (1,193 against 959), which is a real
  // disagreement about a high-inflation economy, not a fault of the route, and a tolerance
  // that wide would check nothing. The page says so in a caveat.
  // The two GNI series have no reference: the IMF does not publish GNI, and no other
  // publisher of it could be reached (CHECKS.md says what stands in for one).
  references: [
    { series: 'output', where: 'CN', expected: 27189.0, tolerance: 550, from: IMF },
    { series: 'output', where: 'IN', expected: 10806.9, tolerance: 220, from: IMF },
    { series: 'output', where: 'BR', expected: 22343.1, tolerance: 450, from: IMF },
    { series: 'output', where: 'NG', expected: 9113.6, tolerance: 180, from: IMF },
    { series: 'output', where: 'DE', expected: 72809.2, tolerance: 1500, from: IMF },
    { series: 'output', where: 'JP', expected: 54677.0, tolerance: 1100, from: IMF },
    { series: 'output', where: 'FR', expected: 64479.8, tolerance: 3200, from: IMF },
    { series: 'output', where: 'IE', expected: 135280.0, tolerance: 6800, from: IMF },
    { series: 'output', where: 'LU', expected: 150213.5, tolerance: 7500, from: IMF },
  ],
});
