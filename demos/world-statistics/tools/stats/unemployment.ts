/**
 * Unemployment: the staged folder sources/unemployment/ (see its SOURCE.md and CHECKS.md).
 * International Labour Organization, modelled estimates (ILOEST) of the unemployment rate in
 * 2024, as republished in the World Development Indicators (SL.UEM.TOTL.ZS, .FE.ZS, .MA.ZS),
 * retrieved via open-numbers' ddf--world_bank--world_development_indicators at commit
 * 4252d91d988efc0f116d4fa48e92357b778729e5.
 */
import { stagedStatistic } from '../lib/staged.ts';

export default stagedStatistic({
  series: { both: 'unemployment-total', women: 'unemployment-women', men: 'unemployment-men' },
  // From CHECKS.md, read on 2026-12-29: the national labour force surveys the ILO's estimates
  // start from. Their ages differ a little (Norway 15–74, the US and Spain 16+, Japan 15+), so
  // a tolerance of 0.3 points, 0.5 for Spain's larger rates.
  references: [
    { series: 'both', where: 'NO', expected: 4.0, tolerance: 0.3, from: 'Statistics Norway, labour force survey, 2024 annual average, ages 15–74' },
    { series: 'women', where: 'NO', expected: 3.8, tolerance: 0.3, from: 'Statistics Norway, labour force survey, 2024 annual average, women aged 15–74' },
    { series: 'men', where: 'NO', expected: 4.2, tolerance: 0.3, from: 'Statistics Norway, labour force survey, 2024 annual average, men aged 15–74' },
    { series: 'both', where: 'US', expected: 4.0, tolerance: 0.3, from: 'US Bureau of Labor Statistics, Current Population Survey, 2024 annual average, ages 16+' },
    { series: 'women', where: 'US', expected: 3.9, tolerance: 0.3, from: 'US Bureau of Labor Statistics, Current Population Survey, 2024 annual average, women 16+' },
    { series: 'men', where: 'US', expected: 4.1, tolerance: 0.3, from: 'US Bureau of Labor Statistics, Current Population Survey, 2024 annual average, men 16+' },
    { series: 'both', where: 'JP', expected: 2.5, tolerance: 0.3, from: 'Statistics Bureau of Japan, Labour Force Survey, 2024 annual average' },
    { series: 'both', where: 'ES', expected: 11.3, tolerance: 0.5, from: 'INE, Encuesta de Población Activa, 2024 annual average (Ministry of Labour yearbook 2024)' },
    { series: 'women', where: 'ES', expected: 12.7, tolerance: 0.5, from: 'INE, Encuesta de Población Activa, 2024 annual average, women' },
    { series: 'men', where: 'ES', expected: 10.2, tolerance: 0.5, from: 'INE, Encuesta de Población Activa, 2024 annual average, men' },
  ],
});
