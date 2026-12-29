/**
 * Remittances: the staged folder sources/remittances/ (see its SOURCE.md and CHECKS.md). World
 * Bank, World Development Indicators, personal remittances received (BX.TRF.PWKR.DT.GD.ZS and
 * BX.TRF.PWKR.CD.DT, the latter staged in millions of US dollars), retrieved via open-numbers'
 * ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import type { StatBuilder } from '../lib/builder.ts';
import { stagedStatistic } from '../lib/staged.ts';

const staged = stagedStatistic({
  series: { share: 'remittances-gdp', total: 'remittances-usd' },
  // From CHECKS.md, read on 2026-12-29: central banks, which compile the balance of payments
  // the World Bank starts from. They usually count family remittances only, without the pay of
  // short-term workers abroad, so the World Bank's figure may be somewhat higher; Nepal's is
  // for its fiscal year to mid-July 2024.
  references: [
    { series: 'total', where: 'GT', expected: 21510.2, tolerance: 500, from: 'Banco de Guatemala, Guatemala en Cifras 2025: family remittances 2024, US$ 21,510.2 million' },
    { series: 'total', where: 'MX', expected: 64745, tolerance: 4000, from: 'Banco de México, remittances 2024: US$ 64,745 million (family remittances; compensation of employees not included)' },
    { series: 'total', where: 'HN', expected: 9824, tolerance: 500, from: 'Banco Central de Honduras, Informe de Estabilidad Financiera Dec 2024: family remittances 2024, US$ 9,824.0 million (preliminary)' },
    { series: 'share', where: 'HN', expected: 25.6, tolerance: 0.5, from: 'Banco Central de Honduras, Revisión Programa Monetario 2025–2026: remittances 25.6% of GDP in 2024' },
    { series: 'share', where: 'NP', expected: 25.3, tolerance: 1.2, from: 'Nepal Rastra Bank, Annual Report 2023/24: remittance inflows 25.3% of GDP in fiscal year 2023/24' },
  ],
});

/**
 * The share of GDP keeps the source's world figure. For the amount in dollars it is the world's total, which the page
 * would call an average and set beside each country; it gets none.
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
