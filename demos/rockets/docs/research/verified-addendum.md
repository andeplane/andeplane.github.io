# Verified addendum

Figures that the dossiers carry as `recalled, not re-read`, checked afterwards by the
series designer against the text of the primary source (7 December 2026). Everything in
this file has status **verified** and may be printed with the source given. Where a figure
here differs from a dossier, this file wins.

## F-1 (Saturn V first stage)

Source: NASA Marshall Space Flight Center, "Waking a Giant: Bringing the Saturn F-1 Engine
Back to Life", 2014, NTRS 20140011656,
https://ntrs.nasa.gov/api/citations/20140011656/downloads/20140011656.pdf ("What is the
F-1 Engine?" slide).

| Fact | Value |
|---|---|
| Thrust, sea level | 1,522,000 lbf (6.770 MN) |
| Thrust, vacuum | 1,748,200 lbf (7.776 MN) |
| Specific impulse, sea level | 265.4 s |
| Specific impulse, vacuum | 304.1 s |
| Chamber pressure | 982 psia (6.77 MPa) |
| Engine mixture ratio | 2.27 |
| Engine propellant flow rate | 5,737 lb/s (2,602 kg/s) |
| Weight | 18,616 lb (8,444 kg) |
| Size | 18.4 ft tall, 12 ft wide |
| Cycle | gas generator, pump fed, fixed power level |

This settles the dossiers' open question: the F-1's 265 s is the sea-level figure.
Derived: vacuum minus sea-level thrust is 226,200 lbf = 1.006 MN; divided by 101,325 Pa
that is an exit area of 9.93 m², a circle 3.56 m (11.7 ft) across, consistent with the
engine being 12 ft wide. The chamber pressure here (982 psia) is the nozzle stagnation
pressure; Biggs's 1,100 psi and the 1,150 psi "at the injector" figure are measured
further upstream.

Also verified: bell-shaped thrust chamber with a 10:1 expansion ratio, plus a detachable
nozzle extension that takes it to 16:1; thrust chamber cooled regeneratively by fuel; gas
generator exhaust cools the nozzle extension (NASA Faculty Fellowship Program report, MSFC,
2002, NTRS 20030093580).

## RS-25 (Space Shuttle main engine, SLS core stage)

Source: L3Harris (Aerojet Rocketdyne), "RS-25 Propulsion System" specification sheet, July
2024, https://www.l3harris.com/sites/default/files/2024-07/l3harris-ar-rs-25-spec-sheet.pdf

| Fact | Value |
|---|---|
| Maximum thrust (109 % power level), sea level | 418,000 lb (1,859 kN) |
| Maximum thrust (109 % power level), vacuum | 512,300 lb (2,279 kN) |
| Throttle range | 67 % to 109 % |
| Chamber pressure | 2,994 psia (20.64 MPa) |
| Specific impulse, vacuum | 452.3 s |
| Area ratio, exit to throat | 69:1 |
| Mixture ratio | 6.03:1 |
| Dry weight | 7,774 lb (3,526 kg) |
| High-pressure turbopump power: hydrogen | 71,140 hp (53.0 MW) |
| High-pressure turbopump power: oxygen | 23,260 hp (17.3 MW) |

NASA's SLS Reference Guide (2022) gives the same thrusts (418,000 lbs at launch;
512,300 lbs, 2,279 kN, at 109 %) and SLS maximum thrust 8.8 million lbs (39,144 kN):
https://www.nasa.gov/wp-content/uploads/2022/03/sls-reference-guide-2022-v2-508-0.pdf

Combustion: NASA, "Space Shuttle Main Engine (SSME) Enhancements" fact sheet: the
propellants "burn at high pressures and at temperatures exceeding 6,000 degrees Fahrenheit
(3,315 degrees Celsius)"; the high-pressure turbopumps supply 970 lb (440 kg) of liquid
oxygen and 162 lb (73 kg) of liquid hydrogen per second.
https://www.nasa.gov/wp-content/uploads/2016/08/174534main_ssme.pdf

Throat heat flux: NASA Technical Paper 3431 (1994), "Structurally Compliant Rocket Engine
Combustion Chamber": chambers such as the SSME's "operate at extremely high heat flux
(100 Btu/in²-sec at the throat)", from combustion gases at 3,315 °C and 20 MPa. In SI:
100 Btu/in²·s = 163 MW/m².
https://ntrs.nasa.gov/api/citations/19940029886/downloads/19940029886.pdf

## RL10B-2

- Thrust 24,750 lbf (110 kN): NASA, "Space Launch System RL10 Engine",
  https://www.nasa.gov/reference/space-launch-system-rl10-engine/
- Specific impulse 465.5 s: United Launch Alliance, Delta IV page,
  https://www.ulalaunch.com/about/heritage-rockets/delta-iv (also length 86.5 in stowed,
  163.5 in deployed; nozzle extension diameter 84.5 in; weight 664 lb).
- The 285:1 expansion ratio was **not** found in a primary source. Do not print it. What
  can be said: the nozzle extension nearly doubles the engine's length when deployed.
- RL10's original specific impulse of 424 s "has increased to about 465 seconds today";
  the expander cycle described in plain words: NASA Spinoff 2018,
  https://spinoff.nasa.gov/Spinoff2018/t_3.html

## Nozzle flow separation

- NASA SP-8120, "Liquid Rocket Engine Nozzles" (1976): early practice assumed separation
  when the ratio of exit pressure to ambient pressure was 0.4.
  https://ntrs.nasa.gov/api/citations/19770009165/downloads/19770009165.pdf
- Schmucker, "Flow processes in overexpanded chemical rocket nozzles, part 1: flow
  separation", NASA TM-77396 (translation): separation occurs when the wall pressure at
  some point drops to 20 to 50 percent of the surrounding pressure; 40 percent is the
  "Summerfield criterion", today considered a conservative design value.
  https://ntrs.nasa.gov/api/citations/19840011402/downloads/19840011402.pdf
- Use 0.4 (Summerfield) in simulations, which is what `physics/nozzle.ts` defaults to, and
  say that real nozzles separate somewhere between 0.2 and 0.5.

## Propellant properties

- Normal boiling points: oxygen 90.19 K, hydrogen 20.37 K, methane 111.67 K. NIST Technical
  Note 2126, "Heats of Combustion and Related Properties of Pure Substances" (2020),
  https://nvlpubs.nist.gov/nistpubs/TechnicalNotes/NIST.TN.2126.pdf
- Liquid densities used in propulsion work: hydrogen 0.07 g/ml, methane 0.42 g/ml, RP-1
  0.81 g/ml, oxygen 1.14 g/ml. NASA Marshall, "Rocket Propulsion Fundamentals" / "Liquid
  Propulsion Systems" course material, NTRS 20140002716,
  https://ntrs.nasa.gov/api/citations/20140002716/downloads/20140002716.pdf
  (Use these rounded values: 70, 420, 810 and 1,140 kg/m³.)
- Flame temperature of hydrogen and oxygen in a real engine: above 3,315 °C (about
  3,590 K) in the RS-25 at mixture ratio 6 (see RS-25 above). Note this is higher than the
  "about 3,000 K" in the Part I dossier's recalled table, which is for a more fuel-rich
  mixture. A verified table of flame temperature and exhaust molar mass for kerosene and
  methane was **not** found; those stay `recalled`.

## Chamber wall materials

- GRCop-84 (Cu-8 at.% Cr-4 at.% Nb), developed at NASA Glenn for main combustion chamber
  liners: thermal conductivity 305 to 320 W/m·K (75 to 84 percent of pure copper) over a
  liner's operating range; usable for high-heat-flux applications up to about 700 °C;
  during operation of a typical hydrogen-fuelled engine the hot wall is at 400 to 600 °C
  while the cold wall stays near room temperature. Ellis, "GRCop-84: A High-Temperature
  Copper Alloy for High-Heat-Flux Applications", NASA/TM-2005-213566,
  https://ntrs.nasa.gov/api/citations/20050123582/downloads/20050123582.pdf
- Pure copper: 397 W/m·K at room temperature (Ellis and Keller, "Thermophysical Properties
  of GRCop-84", NASA/CR-2000-210055,
  https://ntrs.nasa.gov/api/citations/20000064095/downloads/20000064095.pdf).
- GRCop-42: 5 to 8 percent higher thermal conductivity than GRCop-84; sustained peak wall
  temperatures up to 1,340 °F (727 °C) demonstrated on additively manufactured liners.
  Gradl et al., "GRCop-42 Development and Hot-fire Testing Using Additive Manufacturing
  Powder Bed Fusion for Channel-Cooled Combustion Chambers", 2019,
  https://ntrs.nasa.gov/api/citations/20190030433/downloads/20190030433.pdf
- NARloy-Z is the copper-silver-zirconium alloy of the SSME main combustion chamber liner,
  a milled-channel design (NASA TP, "Conventionally Cast and Forged Copper Alloy for
  High-Heat-Flux Thrust Chambers", NTRS 19870007469).

## Ion and Hall thrusters

Dawn (NSTAR ion engines). Sources: NASA Science, "Dawn: Ion Propulsion",
https://science.nasa.gov/mission/dawn/technology/ion-propulsion/ ; JPL, "Dawn Launch"
press kit, September 2007, https://www.jpl.nasa.gov/news/press_kits/dawn-launch.pdf

| Fact | Value |
|---|---|
| Xenon carried at launch | 425 kg |
| Thrust of one engine | 19 to 91 mN |
| What 91 mN is like | "about the amount of force involved in holding a single piece of notebook paper in your hand" (NASA) |
| Acceleration | 0 to 60 mph in 4 days |
| Launch mass | 1,217.7 kg: 747.1 kg spacecraft, 425 kg xenon, 45.6 kg hydrazine |
| Ion exhaust speed | 7 to 10 times that of chemical engines (NASA's wording) |
| Total velocity change from the ion engines | more than 11 km/s (JPL DESCANSO, "Dawn Telecommunications", https://descanso.jpl.nasa.gov/DPSummary/090924dawn-FinalCorrex--update5G.pdf) |
| Solar array power | 10.3 kW at 1 au (NASA NSSDCA) |
| Thrusting time planned | about 2,000 days over the mission |

NSTAR and NEXT. Source: NASA Glenn, "NEXT: NASA's Evolutionary Xenon Thruster", NTRS
20080010688 and 20140010484; Herman, Soulas and Patterson, "Performance Evaluation of the
Prototype Model NEXT Ion Thruster", NASA/TM-2008-215029,
https://ntrs.nasa.gov/api/citations/20080012739/downloads/20080012739.pdf

| | NSTAR | NEXT |
|---|---|---|
| Thruster power | 0.5 to 2.3 kW | 0.5 to 6.9 kW |
| Maximum thrust | 91 to 92 mN | 236 mN |
| Maximum specific impulse | 3,120 s | 4,190 s |
| Efficiency at full power | | 0.71 |

NEXT-C was selected for the DART mission (NASA Glenn, NTRS 20190025256).

Starlink argon Hall thrusters. SpaceX, posts on X, 26 February 2023, as quoted in full by
SpaceNews and others: the V2 Mini satellites carry argon Hall thrusters "developed by
SpaceX engineers" with "2.4x the thrust and 1.5x the specific impulse of our first gen
thrusters", "the first time ever that argon Hall thrusters are operated in space"; the
figures given were 170 mN thrust, 2,500 s specific impulse, 4.2 kW. This is the builder's
own statement; label it so, with the date.

## Draco and SuperDraco

- Draco: nitrogen tetroxide and monomethylhydrazine (NTO/MMH), 90 lbf (400 N) each;
  the first Dragon had 18. SpaceX CRS-5 Mission Press Kit (NASA-hosted),
  https://www.nasa.gov/wp-content/uploads/2018/07/spacex_nasa_crs-5_presskit-105.pdf
- The current Dragon has 16 Draco thrusters, used for apogee and perigee manoeuvres, orbit
  adjustment and attitude control. SpaceX, Dragon page, https://www.spacex.com/vehicles/dragon
- Eight SuperDraco engines form the launch abort system. NASA, Commercial Crew Program
  Press Kit, https://www.nasa.gov/commercial-crew-program-press-kit/
- SuperDraco thrust and the printed Inconel chamber were **not** verified. Do not print.

## Low-thrust transfers

Edelbaum's result for a low-thrust transfer between circular orbits with a plane change θ:

    ΔV = sqrt(V0² + V² − 2·V·V0·cos(π/2 · θ))

where V0 and V are the circular speeds of the two orbits. Source for the formula as used
here: Gilland et al., "An Analytical Optimization of Electric Propulsion Orbit Transfer
Vehicles", NASA Contractor Report 191129 (1993), which cites Edelbaum (1961) and gives
5.86 km/s for its low-Earth-orbit to geostationary case,
https://ntrs.nasa.gov/api/citations/19930017871/downloads/19930017871.pdf . The
assumptions: the orbit stays nearly circular throughout and the thrust is small and
continuous. A low-thrust transfer from low Earth orbit to geostationary orbit "can take
from weeks to months" (NASA NIAC report, NTRS 20170002796).
