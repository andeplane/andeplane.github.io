/**
 * Access to electricity: the staged folder sources/electricity-access/ (see its SOURCE.md and
 * CHECKS.md). World Bank, Global Electrification Database (SDG 7.1.1), in the World
 * Development Indicators (EG.ELC.ACCS.ZS, .UR.ZS, .RU.ZS), retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: {
    total: 'electricity-access-total',
    urban: 'electricity-access-urban',
    rural: 'electricity-access-rural',
  },
  // From CHECKS.md. These are the only figures for the built year (2024) that could be read
  // from this machine; they check little, because both countries are at or near 100%. Only
  // the United States is a second body's own measurement. The like-for-like checks of the
  // World Bank against national surveys (Ghana 2013 and 2017, Cambodia 2013–2019) are for
  // years before 2024 and are in CHECKS.md, not here.
  references: [
    {
      where: 'world',
      expected: 92,
      tolerance: 0.5,
      from: 'World Bank press release on Tracking SDG7 2026 (June 2026): “In 2024, the global access rate stagnated at 92 per cent”, read 2026-12-21 (the producer’s own summary; checks the route and the year)',
    },
    {
      where: 'US',
      expected: 99.94,
      tolerance: 0.1,
      from: 'U.S. Department of Housing and Urban Development and Census Bureau, American Housing Survey 2021 (households with electricity), as the U.S. SDG national reporting platform publishes it (GSA/sdg-data-usa)',
    },
    {
      where: 'GB',
      expected: 100,
      tolerance: 0,
      from: 'Office for National Statistics, UK SDG data (ONSdigital/sdg-data, indicator 7.1.1): republishes the World Bank figure, so this checks the route only',
    },
    {
      series: 'urban',
      where: 'GB',
      expected: 100,
      tolerance: 0,
      from: 'Office for National Statistics, UK SDG data, 7.1.1 metadata: “100% of people in rural areas and 100% of people in urban areas also have access” (route check only)',
    },
    {
      series: 'rural',
      where: 'GB',
      expected: 100,
      tolerance: 0,
      from: 'Office for National Statistics, UK SDG data, 7.1.1 metadata (as above; route check only)',
    },
  ],
});
