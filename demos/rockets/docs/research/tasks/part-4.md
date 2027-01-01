# Task: dossier for Part IV, chapters 11 and 12 (`staging`, `to-orbit`)

Output file: `demos/rockets/docs/research/part-4-to-orbit.md`

Today is 7 December 2026.

Sources: the SpaceX Falcon User's Guide (flight profile, timeline, payload, dimensions);
SpaceX press kits or webcast timelines for one specific Falcon 9 mission; the Saturn V
Flight Manual and Apollo flight evaluation reports on NTRS (stage masses, burn times,
staging velocities, a documented velocity-loss breakdown); Shuttle ascent documentation;
the U.S. Standard Atmosphere 1976 on NTRS; NASA Glenn pages (drag, orbital velocity); the
NASA NSSDC Earth Fact Sheet (GM, radius, rotation); Arianespace user's manuals for stage
masses; NASA for the ISS orbit.

## Chapter 11, staging
- Why staging helps: the two-stage rocket equation; a numeric demonstration that the same
  total mass and engines reach more delta-v in two stages than in one.
- Optimal split in brief. Structural mass fractions of real stages from primary sources
  (say clearly if SpaceX does not publish dry masses; then use Saturn V and Ariane).
- Thrust-to-weight at liftoff (Saturn V, Falcon 9 from sourced thrust and liftoff mass)
  and why barely above 1 wastes propellant; why upper stages can be below 1.
- Dynamic pressure q = 0.5 * rho * v^2, max-Q with a sourced value, throttling through it.
- Parallel against serial staging; hot staging (Starship, Soyuz) and why; separation
  mechanisms in brief; what reuse costs in payload (SpaceX's stated figures with dates).
- Simulation: "build a two-stage rocket and see the delta-v budget". Stage masses, Isp
  (sea level and vacuum for stage 1), payload; ideal delta-v per stage; losses that come
  from integrating a simple ascent (the same integrator as chapter 12), not a made-up
  constant. Defaults for a Falcon-9-class vehicle (sourced where SpaceX publishes,
  labelled estimates where not) and a Saturn V preset from NASA numbers.

## Chapter 12, to orbit
- Newton's cannonball; orbit as free fall; v = sqrt(GM/r) at 200 km and 400 km; the ISS.
- Energy to 200 km at rest against a 200 km circular orbit (compute carefully).
- Gravity at 400 km (compute) and the "no gravity in space" misconception.
- The ascent: vertical rise, pitch-over, gravity turn (find a NASA source describing the
  zero-lift gravity-turn trajectory), max-Q, main engine cut-off, stage separation,
  second-stage ignition, fairing jettison, second engine cut-off; direct insertion against
  coast and circularisation; why launches go east and how latitude sets the minimum
  inclination; a sourced Falcon 9 timeline with times and, where published, speeds and
  altitudes.
- Simulation: 2-D point-mass launch around a round Earth. Inverse-square gravity; thrust
  along a commanded direction; drag 0.5*rho*v^2*Cd*A with the 1976 standard atmosphere
  (give the layer table, and an exponential fit as a simpler option); mass flow from
  thrust and Isp (Isp interpolated with ambient pressure); two stages. Guidance: vertical
  until a pitch-over altitude or speed, a small kick, gravity turn, then an upper-stage
  law the reader can influence. End states: orbit (periapsis above about 150 km), crash,
  out of propellant. Outputs: altitude and speed against time, the path around a to-scale
  Earth, apogee and perigee from the state vector (give formulas), and accumulated
  gravity, drag and steering losses.
- Give a full default parameter set for a Falcon-9-class rocket that reaches orbit in this
  model, verified by a Python script (RK4) that you write and run; put the script and its
  printed results in an appendix. Add two more test cases (pitch-over far too late; a
  purely vertical launch with its peak altitude). Say which vehicle numbers are sourced
  and which are estimates.
