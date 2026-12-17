# Task: dossier for Part I, chapters 1 to 4 (`thrust`, `rocket-equation`, `combustion`, `nozzle`)

Output file: `demos/rockets/docs/research/part-1-first-principles.md`

Good starting sources: NASA Glenn's rocket and compressible-flow pages, NACA Report 1135,
NASA SP-125 (Huzel and Huang) on NTRS, NASA CEA documentation and reports that tabulate CEA
results, NIST Chemistry WebBook, the SpaceX Falcon User's Guide, the Saturn V Flight Manual
on NTRS.

## Chapter 1, thrust
- Momentum derivation of thrust; the full thrust equation F = mdot*ve + (pe - pa)*Ae.
- Specific impulse and effective exhaust velocity (Isp = F/(mdot*g0), c = Isp*g0;
  g0 = 9.80665 m/s^2 by definition: cite BIPM or NIST).
- One real example with sourced numbers (Merlin 1D or F-1: thrust and Isp, hence mass
  flow), so the reader sees real magnitudes: "about X kg per second leaves at Y km/s".
- The misconception that rockets push on air; why thrust is higher in vacuum.

## Chapter 2, rocket equation
- Tsiolkovsky's equation, derivation, mass ratio, propellant mass fraction.
- Real stage masses from a primary source. If SpaceX does not officially publish stage
  dry masses, say so and use a NASA-documented vehicle (Saturn V S-IC, S-II, S-IVB from
  the Saturn V Flight Manual or NASA press kits).
- Delta-v to low Earth orbit including losses (about 9.3 to 9.5 km/s; find a NASA or
  peer-reviewed breakdown), to show why one kerosene stage barely works.
- The exponential: mass ratio needed for several delta-v values at several exhaust speeds.

## Chapter 3, combustion
- Chemical energy to thermal motion; kinetic theory: v_rms = sqrt(3RT/M), the
  Maxwell-Boltzmann speed distribution.
- Ideal exhaust velocity
  ve = sqrt( (2*gamma/(gamma-1)) * (R*Tc/M) * (1 - (pe/pc)^((gamma-1)/gamma)) )
  and why Tc/M is the figure of merit.
- Flame temperature, exhaust mean molar mass, gamma, theoretical vacuum and sea-level Isp
  for LOX/RP-1, LOX/methane, LOX/hydrogen (and NTO/MMH) at stated chamber pressure,
  mixture ratio and expansion ratio, from NASA CEA results in NASA reports or SP-125.
  State the exact conditions.
- Why engines run fuel-rich. Densities and boiling points (NIST for LOX, LH2, methane; a
  NIST or NASA report for RP-1); why density matters for tank size; why hydrogen gives the
  best Isp and the biggest tanks.

## Chapter 4, nozzle
- The converging-diverging nozzle; choking at Mach 1 at the throat; area-Mach relation;
  isentropic p/p0, T/T0, rho/rho0; choked mass flow; c* and thrust coefficient Cf.
- Exit pressure against ambient: under-expanded, matched, over-expanded, flow separation
  (find a NASA source for a separation criterion such as Summerfield's pe/pa of roughly
  0.25 to 0.4, or Schmucker's); shock diamonds.
- Why sea-level engines have small expansion ratios and vacuum engines huge ones, with
  sourced real ratios (Merlin 1D, Merlin Vacuum 165:1, RS-25, RL10 variants, Raptor if
  SpaceX has published it).
- Simulation model: quasi-1D isentropic flow for given chamber pressure, chamber
  temperature, gamma, molar mass, throat area and area ratio, ambient pressure from sea
  level to vacuum; outputs thrust and Isp. Give at least three numeric test cases computed
  with a Python script you run (for example gamma = 1.2, area ratio 16: exit Mach, pe/pc,
  Cf in vacuum and at sea level for pc = 100 bar), to 4 significant figures.
