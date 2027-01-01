# Building a chapter: the brief

You are building one chapter of "To Orbit" in `demos/rockets/`. You are the designer,
teacher and programmer of that chapter. The research and a draft of the prose already
exist; your job is to turn them into a page that teaches, with experiments the reader
drives.

Read, in this order:

1. `docs/learning-path.md`: what the series is, and your chapter's row in it.
2. `docs/authoring.md`: how a chapter is put together, the rules, and how to check it.
3. Chapter 1, the reference: `thrust/index.html`, `src/chapters/thrust/main.ts`,
   `model.ts`, `engines.ts`, `tests/thrust.test.ts`. Skim `src/ui/*.ts` and the
   `src/physics/*.ts` headers so you use what is there.
4. Your chapter's section of the research dossier (named in your task), all of it: prose,
   equation, derivation, simulation model and test cases, what the model leaves out,
   prediction, questions, fact table, open questions, and the sources list at the end of
   the file.
5. Your chapter's notes below.
6. `docs/research/verified-addendum.md`: figures checked against primary sources after
   the dossiers were written. Where it covers a figure, it wins over the dossier, and its
   entries count as `verified`.

If you build more than one chapter, read the shared material once, build the chapters one
after the other, and check each before starting the next.

## What "done" means

- `<slug>/index.html`, `src/chapters/<slug>/*.ts`, `tests/<slug>.test.ts` exist and only
  those (plus `tools/<slug>-drive.mjs` if you write a driver script).
- The model is in `model.ts` as pure functions and is tested against the dossier's numeric
  test cases. If your code disagrees with a dossier number, find out which is wrong; do
  not loosen the test until you know.
- The page follows the chapter order in `authoring.md` and reads well from top to bottom
  on a phone. About 900 to 1,400 words of prose outside plates, captions and questions.
- Two or three experiments. Each one has a task in its caption and something to notice.
  The first is usable within seconds of arriving at it.
- You have looked at the pictures at all four sizes and in dark mode, driven every control
  to its extremes, and fixed what you found. Say in your report which states and sizes you
  looked at, and anything you did not check.

## Facts and their status (important)

The dossiers mark every real-world figure `verified`, `derived`, `recalled, not re-read`
or `unverified`. Research was cut short, so many figures are only `recalled`.

- Print as fact only what is `verified`, or `derived` from verified inputs or from the
  page's own model.
- Keep every real-world figure in one typed data file in your chapter, each with a
  `status` field and its source, including the `recalled` ones. The page must show only
  entries whose status is `'verified'` or `'derived'`: filter in code, so that flipping a
  status later is all it takes to show a figure. Design the page so it still teaches with
  the recalled entries hidden (for example a comparison with three engines instead of
  seven). A figure that the prose needs but that is only `recalled` is left out of the
  prose; write around it.
- Never fill a gap from your own memory. If the page needs a number that the dossier does
  not verify, say so in your report under "needs checking" with the document to check.
- Textbook physics (equations, derivations, constants) is fine to state; cite the
  dossier's source for it where it has one.
- Sources list: cite only documents the dossier lists as read, and only for what they
  were used for. Use the dossier's titles and URLs exactly.

## Reporting

End with a short report: what the chapter contains (experiments, one line each), what you
checked and at which sizes, "needs checking" (figures left out or uncertain), and anything
in the shared code you had to work around. Do not paste code.

---

# Chapter notes

These are starting points from the series designer, not a specification. Keep what makes
the idea clearer; change what does not work once you see it running. The misconception
each chapter must break is in `learning-path.md`.

## 2 · `rocket-equation` (dossier: part-1-first-principles.md, chapter 2)

The reader arrives having seen, in experiment 1.1, that later throws add more speed.
Build on that: a rocket is the cart with ten thousand balls.

- **Fill a rocket.** A rocket drawn as stacked blocks of mass: payload, structure,
  propellant, to scale by mass. Sliders for propellant and exhaust speed. Burn it: the
  propellant block drains and the speed climbs, with a strip showing how much speed each
  tenth of the tank added (the last tenth adds far more than the first). Readouts: Δv,
  mass ratio, propellant fraction.
- **What a little more speed costs.** Ask for a Δv; see the propellant needed per tonne of
  everything else, as a curve that runs away. Two or three exhaust speeds to compare
  (kerosene-class, hydrogen-class). Mark the speed that orbit asks for. This is where
  "twice the fuel is not twice the speed" lands; the prediction should be about that.
- **One stage to orbit?** With a structure fraction slider and an exhaust speed, what
  payload fraction is left after the Δv to orbit. It goes to zero and below. Use the
  Saturn V stages (verified in the dossier) as the real example of mass ratios. This sets
  up chapter 11 without explaining staging.

Use `physics/rocket.ts`.

## 3 · `combustion` (dossier: part-1-first-principles.md, chapter 3)

- **A box of gas.** Molecules bouncing in a box, speeds drawn from the Maxwell-Boltzmann
  distribution for the chosen temperature and molecule mass. A histogram of speeds with
  the root-mean-square speed marked. The reader heats the gas and swaps heavy molecules
  for light ones and sees that both make it faster: hot and light is the whole recipe.
  State the time scale honestly (the animation is slowed by a stated factor).
- **Three propellants, burned with oxygen.** Kerosene, methane, hydrogen: flame
  temperature, mass of the average exhaust molecule, and the ideal exhaust speed that
  follows from the chapter's equation, side by side, with tanks drawn to scale by volume
  for the same propellant mass (density). The reader should leave knowing why hydrogen
  wins on exhaust speed and loses on tank size, and why engines run fuel-rich.
  The dossier's table of theoretical performance is `recalled`; keep it in the data file
  with that status. For this one table only, you may show the values while their status is
  `recalled`, labelled on the plate as "textbook theoretical values, rounded" (the series
  designer will verify or replace them before publication). Compute the ideal exhaust
  speed on the page from temperature, molar mass and γ with `physics/nozzle.ts`
  (`expansionSpeed`), so the link from T/M to speed is the page's own calculation.
- The prediction: "a bigger, hotter fire means a better engine" is the misconception.

## 4 · `nozzle` (dossier: part-1-first-principles.md, chapter 4)

The centrepiece of Part I. Use `physics/nozzle.ts` (`nozzleState`, `areaRatio`,
`machFromAreaRatio`, pressure and temperature ratios); it is tested against NACA 1135.

- **Squeeze, then widen.** A nozzle in cross-section with gas flowing through it, coloured
  by temperature (`heat()`), with Mach number, pressure and temperature plotted along its
  length directly underneath, aligned with the picture. The reader changes how wide the
  exit is and sees Mach rise and pressure fall; the throat always sits at Mach 1. A marker
  the reader drags along the nozzle reads off local values.
- **From sea level to vacuum.** One nozzle, outside pressure from 1 atm down to nothing.
  Show the plume: pinched with shock diamonds when over-expanded, straight when matched,
  billowing when under-expanded, and torn off the wall when the exit pressure is far
  below ambient. Thrust and specific impulse as readouts. The reader should find that a
  big nozzle is better only once the air is thin.
- **Small bell against big bell.** Thrust against altitude for two area ratios on one
  graph, with the crossover. This is why first-stage and upper-stage engines look
  different (Merlin Vacuum's 165:1 is verified in the dossier).
- Prediction: after the throat, should the passage get narrower or wider to speed the gas
  up further?

## 5 · `pumps` (dossier: part-2-engine-engineering.md, chapter 5)

- **Why not just pressurise the tank?** Chamber pressure slider. On the left a
  pressure-fed tank whose wall thickens and whose mass climbs with pressure (thin-wall
  formula from the dossier); on the right the same engine fed by a pump from a thin tank.
  Also show the engine shrinking for the same thrust as chamber pressure rises.
- **How much power is that?** Pump power from flow, pressure rise, density and efficiency.
  Show it in megawatts and as a count of ordinary car engines (state the round figure
  used for one car). Presets from the verified cases in the dossier (J-2 hydrogen pump,
  RS-25 pumps). The reader should notice that hydrogen, being so light, costs far more
  pump power per kilogram.
- If there is room, a small third experiment on cavitation: inlet pressure against vapour
  pressure, and why tanks are still pressurised a little. Only if it earns its place.

## 6 · `cycles` (dossier: part-2-engine-engineering.md, chapter 6)

This chapter is one big experiment: **a plumbing diagram that runs**.

- Build it as SVG from the dossier's node-and-edge descriptions. Tanks at the top, pumps,
  turbine, gas generator or preburners, main chamber, nozzle. Pipes coloured by what is in
  them: fuel, oxidizer, fuel-rich hot gas (amber with a fuel-coloured edge), oxidizer-rich
  hot gas (amber with an oxidizer-coloured edge), combustion gas. Flow shown by moving
  dashes (`stroke-dashoffset`), paused under reduced motion.
- A cycle switcher. Keep the components in the same places from cycle to cycle so the
  reader sees what changes: what drives the turbine, and where its exhaust goes. Start
  with pressure-fed (no pumps), then gas generator, then staged combustion, then full
  flow, then expander and electric. Six or seven is enough; tap-off can be a sentence.
- Tapping a component says what it is and, where the dossier has verified figures (RS-25,
  J-2), the pressure there. A readout for "thrown away without going through the main
  chamber".
- On a phone the diagram must be tall, not wide: lay it out vertically (tanks on top,
  nozzle at the bottom) so it reads at 320 px. Tap targets on components at least 44 px.
- A second, small experiment if it helps: chamber pressure against required pump outlet
  pressure for open and closed cycles.

## 7 · `cooling` (dossier: part-2-engine-engineering.md, chapter 7)

- **A slice of the wall.** Hot gas on one side, coolant on the other, a wall between. The
  temperature profile drawn across it as a line that drops through the gas film, the wall
  and the coolant film (the series-resistance model in the dossier; reproduce SP-125's
  worked example in a test). Sliders: gas-side heat transfer (or chamber pressure), wall
  thickness, wall material (conductivity and limit; only verified materials), coolant
  flow, film cooling. The wall glows by `heat()` and fails visibly when its hot side
  passes the material's limit. The surprise to aim for: a thinner wall runs cooler.
- **Where it is worst.** Heat flux along an engine outline, peaking at the throat, using
  the scaling the dossier verifies.
- Injectors, ignition and combustion instability are prose with at most one simple
  diagram; they are part of the story (the F-1 instability history is verified) but not
  experiments.

## 8 · `spacex-engines` (dossier: part-2-spacex-engines.md)

The payoff of Parts I and II. Much of the popular data is unverified, which is itself
worth one honest paragraph: SpaceX publishes little, and what it says changes.

- **Engines on the same axes.** Bars or dots for thrust, chamber pressure, and thrust per
  engine, for the engines whose figures are verified, each with its date and who says so
  (the builder's own claim is labelled as such). Raptor's progression (1, 2, 3) as a small
  timeline of dated statements. Show the 280 tf rating of Raptor 3 only with the October
  2026 caveat the dossier records.
- **Why the choices follow.** A decision map the reader walks: propellant (kerosene or
  methane), cycle (gas generator or full flow), chamber pressure, and what each choice
  buys and costs, tied back to chapters 3 to 7 with links. This can be an interactive
  comparison of two cards, Merlin and Raptor, where tapping a row explains the choice.
- **Sea level to vacuum.** The dossier's fitted nozzle model: throttle and altitude for
  Merlin 1D and Raptor, labelled as a model fitted to published thrust, with its outputs
  marked as model outputs, not SpaceX figures.
- Many engines under one booster: 33 Raptors under Super Heavy, verified counts, and why
  many medium engines (engine-out, landing throttle).

## 9 · `solid-boosters` (dossier: part-3-other-engines.md, chapter 9)

- **Burn a grain.** The cross-section of a motor: case, propellant, and a port whose
  shape the reader picks (round bore, star with a slider for points, slot, end burner
  shown side-on). Light it: the surface eats outward at the burn rate, and thrust against
  time draws itself next to it, with chamber pressure. Compute the burnback on a grid
  (distance field) as the dossier describes, in `model.ts`, tested against the round-bore
  case. Let the reader overlay the previous curve to compare shapes. The lesson: the
  shape is the throttle program, set at the factory.
- **Why it cannot be too eager.** The pressure balance with the exponent n: a small
  experiment showing the chamber pressure settling for n below 1 and running away as n
  approaches 1.
- Real numbers from the verified RSRM (Shuttle booster) figures. The Challenger joint,
  briefly, only what the dossier verifies.

## 10 · `space-engines` (dossier: part-3-other-engines.md, chapter 10)

Most real-hardware figures here are `recalled`. The chapter must stand on the physics and
the model, with real examples added as they are verified.

- **The same trip, two engines.** Low Earth orbit to geostationary with a chemical engine
  and with an electric one (the dossier's model and test cases). Sliders for power, exhaust
  speed (specific impulse) and efficiency of the electric engine, and specific impulse of
  the chemical one. Draw both transfers around a to-scale Earth (the two-burn ellipse and
  the slow spiral), and plot propellant against time. The reader should find the trade:
  the ion engine takes months and uses a third of the propellant.
- **More exhaust speed, less thrust.** At fixed electrical power, slide exhaust speed and
  watch thrust fall and propellant use fall faster: F = 2ηP/v_e. Show thrust as the weight
  of everyday things (a sheet of paper is a fair comparison only if the number supports
  it; compute it).
- Vacuum nozzles (link back to chapter 4), pressure-fed hypergolic engines and why
  reliability beats performance there, thrusters for pointing: prose with one diagram at
  most.
- Prediction: the misconception is "ion engines are weak, so they are worse".

## 11 · `staging` and 12 · `to-orbit` (dossier: part-4-to-orbit.md)

Built together by one person, because they share the ascent integrator
(`src/chapters/to-orbit/ascent.ts`, imported by both; tested against the dossier's
Python results).

- **11: Two stages against one.** Same total mass, same engines: one stage or two. Then
  the full builder: stage masses, engines, payload, and a Δv budget drawn as a waterfall:
  ideal Δv, minus gravity loss, minus drag loss, minus steering loss (all from actually
  flying the ascent), against what orbit needs. Thrust-to-weight at liftoff as a readout
  with the reason it cannot be 1.01.
- **12: Launch.** The finale. A to-scale Earth with a thin atmosphere, the rocket's path
  drawn as it flies, and the orbit it would be on at each moment drawn ahead of it
  (ellipse from the state vector, `physics/orbit.ts`). The reader chooses when to pitch
  over and how hard. Outcomes are named: orbit, fell back, burned up low, out of
  propellant, each with a sentence on why. Altitude and speed against time; the events
  (max-Q, engine cut-off, separation, second cut-off) marked on the time line. Before it,
  a small Newton's cannonball experiment: throw sideways from a mountain, faster and
  faster, until it never lands.
- The misconception for 12: orbit is about speed sideways, not height, and gravity up
  there is nearly as strong as down here.
- Chapter 12 is the last page: its hand-over looks back over the whole path and points to
  the "later" list in `learning-path.md`.
