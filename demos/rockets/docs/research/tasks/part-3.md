# Task: dossier for Part III, chapters 9 and 10 (`solid-boosters`, `space-engines`)

Output file: `demos/rockets/docs/research/part-3-other-engines.md`

Today is 7 December 2026.

## Chapter 9, solid boosters
Sources: NASA Shuttle SRB documentation (fact sheets, press kits, the Space Shuttle News
Reference on NTRS); NASA SP-8076 (grain design and internal ballistics), SP-8039, SP-8064;
NASA SLS booster fact sheets; Northrop Grumman's Propulsion Products Catalog; ESA /
ArianeGroup for P120C; the Rogers Commission report; NASA Glenn's pages on solid rockets.
- What solid propellant is (ammonium perchlorate, aluminium, polymer binder; the Shuttle
  SRB mass percentages from NASA).
- Burning only at the exposed surface, regressing perpendicular to it; burn-rate law
  r = a * Pc^n with sourced values for an AP/Al composite (Shuttle SRB burn rate from
  NASA).
- Chamber pressure from the balance of gas made at the surface and gas leaving the
  throat: Pc = (a * rho_p * c* * Ab/At)^(1/(1-n)); why n must be below 1.
- Grain shapes and their thrust profiles: end burner, cylindrical bore (progressive),
  star, finocyl, segmented motors; the Shuttle SRB's 11-point star and the thrust
  reduction around maximum dynamic pressure. Shuttle SRB thrust, burn time, propellant
  mass, Isp; SLS five-segment booster figures (all NASA).
- Why solids and why not; thrust vector control with a flexible-bearing nozzle; the
  Challenger joint, briefly and accurately; hybrids in one paragraph.
- Simulation: 2-D grain burnback. The reader picks the port shape (circle, star with
  adjustable points, slot, end burner side-on); the surface regresses at r = a * Pc^n; the
  page computes perimeter times length, chamber pressure from the balance, thrust =
  Cf * Pc * At, and draws thrust against time. Give the full model with sourced parameter
  values (propellant density, c*, a, n, throat area, Cf), how to treat web burnout and
  slivers, and numeric test cases computed with a Python script you run (cylindrical bore
  of stated size: initial and final pressure and thrust, burn time).

## Chapter 10, engines for space
Sources: Aerojet Rocketdyne / L3Harris data sheets (RL10, AJ10, MR-series monopropellant
thrusters); NASA Apollo Experience Reports (Service Propulsion System, LM descent and
ascent engines); SpaceX on Draco and Merlin Vacuum; NASA Glenn and JPL on ion propulsion
(NSTAR on Deep Space 1 and Dawn; NEXT-C on DART; Dawn's total delta-v and xenon load);
Hall thrusters (NASA's AEPS for Gateway; SpaceX's own figures for Starlink krypton and
argon thrusters; Psyche); nuclear thermal (NERVA results; the NASA/DARPA DRACO programme
and what became of it); solar sails (IKAROS, ACS3) in one paragraph.
- Why vacuum nozzles are huge (sourced expansion ratios).
- Why upper-stage and spacecraft engines favour reliability and restart: hypergolic,
  pressure-fed, and what that costs. Settling propellant before a restart; boil-off.
- Monopropellant and cold-gas thrusters for attitude control.
- Electric propulsion physics: v = sqrt(2 q V / m); jet power P = 0.5 * F * ve, so at fixed
  electrical power F = 2 * eta * P / ve. More exhaust speed means less thrust.
- Simulation: "the same trip with a chemical engine and an ion engine: propellant against
  time". Define the trip concretely (for example low Earth orbit to geostationary):
  impulsive delta-v (Hohmann) against low-thrust spiral delta-v (difference of circular
  speeds; Edelbaum's formula for plane change, with a primary citation), and time from
  thrust and mass. Parameter ranges (power 1 to 30 kW, Isp 1000 to 5000 s, efficiency 0.5
  to 0.7; chemical Isp 220 to 465 s) and numeric test cases computed with a Python script
  you run.
