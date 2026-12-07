# Task: dossier for chapter 8 (`spacex-engines`)

Output file: `demos/rockets/docs/research/part-2-spacex-engines.md`

Today is 7 December 2026. The chapter must be accurate as of today: search for the latest
status of Raptor 3, the current Starship version and engine counts, and current Falcon 9
and Merlin figures.

Primary sources: spacex.com vehicle pages and update posts; the Falcon User's Guide
(latest revision); posts on X by SpaceX and dated statements by Elon Musk (primary for
"SpaceX says"); the New Space journal papers by Musk (2017 and 2018); FAA environmental
documents for Starship / Super Heavy (engine counts, thrust, propellant loads); NASA
Commercial Crew press kits and SpaceX's Dragon page for Draco and SuperDraco. Explainer
sites and interviews are `secondary` at best and not a source for numbers.

## Engines to cover, each with a fact table
Thrust (sea level and vacuum), Isp (sea level and vacuum), chamber pressure, mass and
thrust-to-weight, expansion ratio, propellants and mixture ratio, cycle, throttle range,
restart, ignition, cooling; version and date of each figure; source; status.
- Merlin 1D (current figures) and its history in brief (1A ablative, 1C regeneratively
  cooled, 1D); pintle injector; gas generator; TEA-TEB; where the gas-generator exhaust
  goes; the octaweb, nine engines, engine-out; deep throttling and the landing burn (one
  engine against a nearly empty booster; brief).
- Merlin Vacuum: expansion ratio, niobium radiatively cooled extension, restarts, burn
  time, thrust, Isp.
- Raptor 1, 2, 3 and Raptor Vacuum: full-flow staged combustion on methane and oxygen;
  chamber pressure, thrust and mass progression with the dated statements; Isp; ignition;
  what changed in Raptor 3 (what SpaceX actually said); production; test and flight
  history through December 2026. Engine counts on Super Heavy and Starship (current and
  planned), liftoff thrust, comparison with Saturn V and SLS (NASA figures).
- Draco and SuperDraco: pressure-fed NTO/MMH, thrust, uses, printed Inconel chamber.
- Starlink Hall thrusters: one pointer only (chapter 10 covers them).

## Design reasoning, tied to earlier chapters, sourced where it is SpaceX's claim
Why kerosene and a gas generator for Merlin. Why methane for Raptor (little coking, both
propellants at similar temperatures, Isp above kerosene, can be made on Mars by the
Sabatier reaction, autogenous pressurisation). Why full-flow and very high chamber
pressure (thrust per unit area under a 9 m booster; high sea-level Isp). Why many medium
engines. Compare on common axes Merlin 1D, Raptor 2, Raptor 3, RS-25, F-1, RD-180, BE-4
(each from its builder or NASA).

## Simulation
"Engines side by side on the same axes, throttled, from sea level to vacuum." For each
engine give the minimal parameter set that lets a quasi-1D ideal-nozzle model reproduce
the sourced sea-level and vacuum thrust and Isp: chamber pressure, expansion ratio, throat
area or exit diameter, gamma and c* (or chamber temperature and molar mass). Fit them with
a Python script you run: choose gamma and an efficiency factor so the model matches the
sourced sea-level and vacuum figures within a few percent, and report residuals. Say which
inputs are sourced and which are fitted, and where SpaceX has published nothing.

Draft prose may run to 1400 words. In your closing summary, list the commonly repeated
Merlin and Raptor numbers you could NOT verify from a primary source.
