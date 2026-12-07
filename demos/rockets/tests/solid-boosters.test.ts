import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PROPELLANT,
  P_SEA,
  burnGrain,
  burnRate,
  chamberPressure,
  makeGrain,
  march,
  perimeterAt,
  pressureAfterChange,
  pressureSensitivity,
  rateCoefficient,
  roundBoreBurnTime,
  settledPressure,
  starPerimeter,
  thrust,
  throatFor,
} from '../src/chapters/solid-boosters/model.ts';
import { FACTS, shown } from '../src/chapters/solid-boosters/facts.ts';

const near = (actual: number, expected: number, tolerance: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} (expected ${expected} ± ${tolerance})`);
const within = (actual: number, expected: number, fraction: number, what: string) =>
  near(actual, expected, Math.abs(expected) * fraction, what);

// Dossier, chapter 9, section 4: common parameters.
const L = 2.0;
const R = 0.3;

test('the burn-rate coefficient follows from 0.368 in/s at 625 psia', () => {
  within(rateCoefficient(), 5.18783e-5, 1e-4, 'a');
  within(burnRate(625 * 6894.757), 0.368 * 0.0254, 1e-9, 'burn rate at the reference pressure');
  // Cross-check in the dossier: the PBAN batch law 0.04222 P^0.3401 (in/s, psi) gives 0.377 in/s at 625 psia.
  within(0.04222 * Math.pow(625, 0.3401), 0.377, 0.002, 'batch law');
});

test('C_F and c* reproduce the Shuttle booster vacuum specific impulse', () => {
  within((PROPELLANT.cfVac * PROPELLANT.cstar) / 9.80665, 268.5, 0.001, 'Isp');
});

test('test A, round bore: pressures, thrusts and flows at the start and at web burnout', () => {
  const At = (Math.PI * 0.12 ** 2) / 4;
  near(At, 0.01131, 1e-5, 'throat area');
  const start = 2 * Math.PI * 0.15 * L;
  const end = 2 * Math.PI * 0.3 * L;
  within(start, 1.885, 1e-3, 'A_b start');
  within(end, 3.7699, 1e-4, 'A_b end');
  const p0 = chamberPressure(start, At);
  const p1 = chamberPressure(end, At);
  within(p0, 4.219e6, 1e-3, 'Pc start');
  within(p1, 12.061e6, 1e-3, 'Pc end');
  within(burnRate(p0), 9.281e-3, 1e-3, 'rate start');
  within(burnRate(p1), 13.263e-3, 1e-3, 'rate end');
  within(thrust(p0, At), 81.6e3, 1e-3, 'vacuum thrust start');
  within(thrust(p1, At), 233.2e3, 1e-3, 'vacuum thrust end');
  within(thrust(p0, At, P_SEA), 73.2e3, 2e-3, 'sea-level thrust start');
  within(thrust(p1, At, P_SEA), 224.9e3, 1e-3, 'sea-level thrust end');
  within((p0 * At) / PROPELLANT.cstar, 30.99, 1e-3, 'flow start');
  within((p1 * At) / PROPELLANT.cstar, 88.57, 1e-3, 'flow end');
});

test('test A: the analytic burn time and the march agree, 13.32 s, 751 kg, 1.978 MN·s', () => {
  const At = (Math.PI * 0.12 ** 2) / 4;
  const tb = roundBoreBurnTime(0.15, R, L, At);
  near(tb, 13.32, 0.01, 'analytic burn time');
  const burn = march({ area: (w) => 2 * Math.PI * (0.15 + w) * L, throat: At, webEnd: R - 0.15, dt: 0.001 });
  near(burn.time, tb, 0.002, 'march burn time');
  within(burn.propellant, 751.3, 2e-3, 'propellant');
  within(burn.impulseVac, 1.978e6, 2e-3, 'vacuum impulse');
  within(burn.impulseVac / (burn.propellant * 9.80665), 268.5, 1e-3, 'vacuum Isp');
  within(burn.impulseSea / (burn.propellant * 9.80665), 253.4, 2e-3, 'sea-level Isp');
});

test('test B, end burner: throat for 4 MPa, 9.114 mm/s, 219.5 s, 12.02 kN', () => {
  const face = Math.PI * R * R;
  const At = throatFor(face, 4.0e6);
  within(At, 0.001757, 2e-3, 'throat');
  near(chamberPressure(face, At), 4.0e6, 1, 'pressure');
  within(burnRate(4.0e6), 9.114e-3, 1e-3, 'rate');
  within(L / burnRate(4.0e6), 219.5, 1e-3, 'burn time');
  within(thrust(4.0e6, At), 12.02e3, 1e-3, 'thrust');
  const burn = march({ area: () => face, throat: At, webEnd: L, dt: 0.01 });
  near(burn.time, 219.5, 0.1, 'marched burn time');
});

test('the distance field: a round port grows as a circle (grid within 2.5 % of 2πr)', () => {
  const grain = makeGrain({ kind: 'round', radius: 0.15 }, R, 0.001);
  within(perimeterAt(grain, 0.05), 2 * Math.PI * 0.2, 0.025, 'perimeter at w = 0.05');
  near(grain.web, 0.15, 0.002, 'web');
  within(grain.propellantArea, Math.PI * (R * R - 0.15 * 0.15), 0.01, 'propellant area');
  // Burning the gridded round bore gives the analytic burn time.
  const At = (Math.PI * 0.12 ** 2) / 4;
  const burn = burnGrain(grain, L, At, { dt: 0.002 });
  near(burn.time, 13.32, 0.15, 'gridded burn time');
});

test('test C, eight-point star: perimeter, nearly neutral pressure, slivers, impulse', () => {
  const grain = makeGrain({ kind: 'star', points: 8, valley: 0.08, tip: 0.2 }, R, 0.001);
  within(starPerimeter(8, 0.08, 0.2), 2.076, 1e-3, 'analytic perimeter');
  // The dossier's grid (distance between cell centres) read 1.934 m in its first 4 mm bin,
  // about 7 % low. Here each cell's distance to the port is exact, and the first bin
  // agrees with the polygon to within 1 %.
  within(grain.perimeter[0], 2.076, 0.01, 'first-bin perimeter');
  near(grain.web, 0.1, 0.002, 'web');
  const At = (Math.PI * 0.16 ** 2) / 4;
  const burn = burnGrain(grain, L, At, { dt: 0.002 });
  // Starting pressure: the dossier's 5.24 MPa came from its low first bin; with the true
  // perimeter it is the steady pressure for 2.076 m × 2 m of burning surface.
  within(burn.samples[0].pc, chamberPressure(2.076 * L, At), 0.015, 'starting pressure');
  const toWeb = burn.samples.filter((s) => s.w <= grain.web && s.area > 0);
  const pcs = toWeb.map((s) => s.pc);
  assert.ok(Math.min(...pcs) > 4.9e6 && Math.max(...pcs) < 6.2e6, `pressure up to web burnout ${Math.min(...pcs)}..${Math.max(...pcs)}`);
  const atWeb = burn.samples.find((s) => s.w >= grain.web)!;
  near(atWeb.t, 9.75, 0.25, 'time of web burnout');
  const total = grain.propellantArea * L * PROPELLANT.density;
  within(total, 828, 0.01, 'propellant');
  within(burn.impulseVac, 2.18e6, 0.02, 'vacuum impulse');
  within(burn.impulseVac / (burn.propellant * 9.80665), 268.4, 0.002, 'Isp');
  // Slivers: propellant still unburned at web burnout is about 13 % of the load.
  let unburned = 0;
  for (const d of grain.distance) if (d > grain.web) unburned++;
  within((unburned * grain.cell ** 2 * L * PROPELLANT.density) / total, 0.129, 0.12, 'sliver fraction');
  assert.ok(burn.time > 15 && burn.time < 19, `slivers burn out by about 17 s, got ${burn.time}`);
});

test('the pressure balance: sensitivity 1/(1−n), 16 % for n = 0.34 and 160 % for n = 0.9', () => {
  near(pressureSensitivity(0.34), 1.515, 0.001, 'amplification at 0.34');
  near(pressureSensitivity(0.9), 10, 1e-9, 'amplification at 0.9');
  within(settledPressure(5e6, 1.1, 0.34)! / 5e6 - 1, 0.155, 0.02, 'pressure rise at n = 0.34');
  within(settledPressure(5e6, 1.1, 0.9)! / 5e6 - 1, 1.594, 0.01, 'pressure rise at n = 0.9');
  assert.equal(settledPressure(5e6, 1.1, 1.1), null);
});

test('the chamber settles with time constant τ0/(1−n) for n < 1 and runs away for n > 1', () => {
  const tau0 = 0.05;
  const trace = pressureAfterChange(5e6, 1.1, 0.34, tau0, 1.0);
  const end = trace[trace.length - 1][1];
  within(end, settledPressure(5e6, 1.1, 0.34)!, 1e-4, 'settled');
  // After one time constant the pressure has gone 63 % of the way (small change, nearly linear).
  const small = pressureAfterChange(5e6, 1.001, 0.34, tau0, 0.5, 5000);
  const target = settledPressure(5e6, 1.001, 0.34)!;
  const tau = tau0 / (1 - 0.34);
  const at = small.find(([t]) => t >= tau)!;
  within((at[1] - 5e6) / (target - 5e6), 1 - Math.exp(-1), 0.01, 'one time constant');
  const runaway = pressureAfterChange(5e6, 1.05, 1.1, tau0, 2.0);
  assert.ok(runaway[runaway.length - 1][1] > 50e6, 'n = 1.1 runs away');
  const out = pressureAfterChange(5e6, 0.95, 1.1, tau0, 2.0);
  assert.ok(out[out.length - 1][1] < 0.5e6, 'n = 1.1 with less area goes out');
});

test('a throat twice as large: pressure 0.35, thrust 0.70, burn 1.43 times as long', () => {
  const ratioP = Math.pow(0.5, 1 / (1 - 0.34));
  near(ratioP, 0.35, 0.005, 'pressure');
  near(ratioP * 2, 0.70, 0.005, 'thrust');
  near(1 / Math.pow(ratioP, 0.34), 1.43, 0.005, 'burn time');
});

test('every fact has a known status and a source; only verified and derived are shown', () => {
  for (const [id, fact] of Object.entries(FACTS)) {
    assert.ok(['verified', 'derived', 'recalled', 'unverified'].includes(fact.status), id);
    assert.ok(fact.source.length > 0, `${id} has a source`);
    assert.equal(shown(fact), fact.status === 'verified' || fact.status === 'derived', id);
  }
  assert.equal(shown(FACTS.challenger), false);
});
