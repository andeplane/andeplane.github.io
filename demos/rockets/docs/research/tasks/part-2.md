# Task: dossier for chapters 5, 6, 7 (`pumps`, `cycles`, `cooling`)

Output file: `demos/rockets/docs/research/part-2-engine-engineering.md`

Good starting sources: NASA SP-125 (Huzel and Huang); the NASA SP-8000 design-criteria
monographs (turbopump systems, turbines, centrifugal pumps, injectors, fluid-cooled
combustion chambers); NASA and Aerojet Rocketdyne / L3Harris documents on the RS-25 and its
turbopumps; the F-1 and J-2 documentation on NTRS and NASA history (SP-4206 Stages to
Saturn); RL10 data sheets and NASA RL10 papers; Rocket Lab on Rutherford; Blue Origin on
BE-3 and BE-4; NASA/AFRL on the Integrated Powerhead Demonstrator; NASA SP-194 on
combustion instability; NASA Glenn on GRCop alloys; Bartz (1957) or SP-125 for the
heat-transfer correlation.

## Chapter 5, pumps
- Why chamber pressure matters (smaller engine for the thrust, larger expansion ratio at
  sea level, better sea-level Isp).
- Pressure-fed systems; why tank mass scales with pressure (thin-wall sphere:
  t = p*r/(2*sigma); tank mass proportional to pressure times volume); a worked example
  with a sourced alloy strength.
- Turbopump basics: centrifugal pump, inducer, cavitation, net positive suction head, why
  tanks are still pressurised a few bar.
- Pump power P = mdot * delta_p / (rho * eta), with sourced real cases: F-1 turbopump
  (about 55,000 bhp: find NASA's figure), RS-25 high-pressure fuel turbopump (about
  71,000 hp) and oxidizer turbopump (about 23,000 to 25,000 hp) with shaft speeds; Merlin
  turbopump power only if a primary source exists.
- Simulation model and test cases: reproduce the F-1 or RS-25 pump power roughly from
  sourced flow rates and pressure rises, and report how close it comes.

## Chapter 6, cycles
For each cycle: exact flow path (what drives the turbine, at what mixture, where the
turbine exhaust goes), strengths, weaknesses, real engines with sourced chamber pressure
and Isp.
- Pressure-fed (AJ10, Draco, SuperDraco, Apollo LM engines)
- Gas generator (F-1, Merlin 1D, Vulcain, J-2)
- Fuel-rich staged combustion (RS-25, two preburners)
- Oxidizer-rich staged combustion (RD-180, BE-4)
- Full-flow staged combustion (Raptor; history: RD-270, Integrated Powerhead Demonstrator)
- Expander (RL10; why closed expanders are thrust-limited; bleed expander LE-5B; BE-3U)
- Combustion tap-off (J-2S, BE-3)
- Electric pump feed (Rutherford)
Explain the central trade: open cycles dump turbine gas and lose a few percent of Isp;
closed cycles burn everything in the main chamber but the pumps must reach far above
chamber pressure. Why full-flow gasifies both propellants (gas-gas injection, cooler
turbines for the same power, no interpropellant seal).
For the animated plumbing diagram give, per cycle, a node-and-edge description: components
(fuel tank, oxidizer tank, pumps, turbine(s), gas generator or preburner(s), main chamber,
cooling jacket, nozzle, overboard dump) and directed flows with fluid type (liquid fuel,
liquid oxidizer, fuel-rich hot gas, oxidizer-rich hot gas, combustion gas), plus
representative pressures at key points for one real engine per cycle where sourced (RS-25
is well documented; Raptor only as far as SpaceX has stated, marked as builder claims).

## Chapter 7, cooling
- Gas temperature against wall limits: melting points and useful temperature limits of
  copper alloys (NARloy-Z, GRCop-42, GRCop-84), Inconel, niobium C-103, with sources.
- Heat flux at the throat (sourced figures, for example SSME) and why the throat is worst
  (Bartz: heat-transfer coefficient scales roughly with mass flux to the 0.8).
- Regenerative cooling (milled channels in a copper liner; brazed tubes in F-1 and RL10;
  which propellant cools and why; RP-1 coking; methane and hydrogen as coolants).
- Film cooling and fuel-rich boundary layers (F-1 turbine exhaust into the nozzle
  extension; Merlin gas-generator exhaust); ablative cooling; radiative cooling (niobium
  nozzle extension on Merlin Vacuum; RL10B-2 carbon-carbon); transpiration, briefly.
- Simulation: steady 1-D wall heat balance. Gas side q = h_g (T_aw - T_wg); conduction
  q = k (T_wg - T_wc) / t; coolant side q = h_c (T_wc - T_co). Realistic ranges for h_g,
  h_c, k (copper alloy, steel, Inconel, with sources), t, T_aw; film cooling as a
  reduction of T_aw. Three numeric test cases with wall temperatures computed by a Python
  script you run.
- Briefly but correctly: injectors (impinging, pintle on the LM descent engine and Merlin,
  coaxial on RS-25, what SpaceX has said about Raptor), ignition (TEA-TEB on F-1 and
  Merlin; spark or torch igniters on RS-25 and Raptor; why it matters for reuse), and
  combustion instability (the F-1 story with baffles and bomb tests, from NASA history).
