# To Orbit — the learning path

A series of twelve pages that takes a curious reader from "why does a rocket move at all?"
to a rocket in orbit, with SpaceX's engines as the running example. Lives at
`/demos/rockets/` and is listed under a new **Space** topic (it is also Physics).

Written before anything was built. The pages follow this document; when a page and this
document disagree, fix one of them on purpose.

## Who it is for

Someone who is interested in space, remembers roughly what force, energy and pressure are
from school, and wants to actually understand the machine. No calculus is needed to follow
the main line. Every chapter has a "derivation" layer for readers who want the maths, so a
physicist is not bored and a newcomer is not lost.

## How every chapter teaches

1. **One question.** The title is the question a curious person would ask ("Why is the
   nozzle shaped like a bell?"). One new idea per chapter.
2. **Predict first.** Before the first experiment the reader commits to a guess with one
   tap. The experiment then confirms or surprises. Surprise is where learning sticks.
3. **Change it, watch it, measure it.** Every idea has a simulation the reader drives. Every
   number on screen is computed by the model on the page or is a sourced figure for a real
   engine. Nothing is a decorative animation.
4. **Words, then picture, then one equation.** The equation arrives last, and each symbol is
   tied to a control the reader has already moved. The full derivation is one tap away.
5. **Say what the model leaves out.** Each simulation has a short note on what it ignores
   and when that matters.
6. **Check yourself.** Two or three questions that need the idea, not the wording.
7. **Hand over.** Each chapter ends with what the reader can now explain, and the question
   that the next chapter answers.
8. **Sources.** Real-engine figures cite primary sources: NASA reports, the builders' own
   documents, peer-reviewed papers. Never Wikipedia.

## The path

### Part I — Why a rocket moves (first principles)

| # | Page | The question | The idea | What you drive |
|---|------|--------------|----------|----------------|
| 1 | `thrust` | How do you push when there is nothing to push against? | Momentum: throw mass backward, go forward. Thrust = mass flow × exhaust speed. | A cart in empty space that throws mass. Choose how much per second and how fast; watch thrust, and the momentum ledger stay at zero. |
| 2 | `rocket-equation` | Why is a rocket almost all propellant? | The rocket equation. The propellant you burn late had to be lifted by the propellant you burned early, so the cost of speed is exponential. | Fill a rocket: payload, structure, propellant, exhaust speed. See Δv, and how fast the tank grows as you ask for a little more. |
| 3 | `combustion` | Where does the exhaust speed come from? | Burning turns chemical energy into fast, random molecular motion. Hot and light molecules are fast. That sets the ceiling on exhaust speed, and it is why propellant choice matters. | A box of gas: set temperature and molecule mass, watch speeds. Then compare kerosene, methane and hydrogen burned with oxygen. |
| 4 | `nozzle` | Why is the nozzle shaped like a bell? | A nozzle turns random motion into one direction. Squeeze to reach the speed of sound at the throat, then widen to go supersonic. The exit pressure should match the air outside. | Shape a nozzle and change the outside pressure from sea level to vacuum. See pressure, temperature and Mach number along it, the plume, and the thrust. |

### Part II — Building an engine (engineering)

| # | Page | The question | The idea | What you drive |
|---|------|--------------|----------|----------------|
| 5 | `pumps` | How do you force propellant into a chamber at hundreds of atmospheres? | Higher chamber pressure means a smaller, more efficient engine, but the tanks cannot hold that pressure. So: pumps, and pumps need enormous power. | Raise chamber pressure and flow; see the pump power needed (in car engines) and what a pressure-fed tank would weigh instead. |
| 6 | `cycles` | Where does the power for the pumps come from? | Engine cycles: gas generator, staged combustion, full-flow staged combustion, expander, electric. Each is an answer to "what drives the turbine, and where does that gas go afterwards?" | An animated plumbing diagram. Switch cycles, follow the fuel and the oxygen, see pressures and what is thrown away. |
| 7 | `cooling` | Why doesn't the engine melt? | The gas is hotter than the melting point of the wall. Regenerative cooling, film cooling, ablation and radiation. Plus injectors, ignition and combustion instability. | A slice of chamber wall: change coolant flow, film cooling and wall material, watch the wall temperature against its limit. |
| 8 | `spacex-engines` | What makes Merlin and Raptor what they are? | Everything so far, applied: Merlin (kerosene, gas generator, built for cost and reuse) and Raptor (methane, full-flow staged combustion, very high pressure). Vacuum versions, Draco and SuperDraco. Why methane. Why many small engines. | Put engines side by side on the same axes, throttle them, and take them from sea level to vacuum. |

### Part III — Other ways to push

| # | Page | The question | The idea | What you drive |
|---|------|--------------|----------|----------------|
| 9 | `solid-boosters` | How does a rocket with no pumps and no valves work? | A solid motor burns from its surface inward, so the shape of the hole in the propellant is the throttle program. Simple and powerful, but it cannot be shut down. | Choose the shape cut into the grain and watch it burn back; the thrust curve draws itself. |
| 10 | `space-engines` | What changes when the engine only ever runs in vacuum? | Big vacuum nozzles, simple pressure-fed engines that must light every time, small thrusters for pointing, and ion engines: tiny thrust, huge exhaust speed. Thrust and efficiency trade against each other through power. | Fly the same trip with a chemical engine and an ion engine: propellant used against time taken. |

### Part IV — Getting to orbit

| # | Page | The question | The idea | What you drive |
|---|------|--------------|----------|----------------|
| 11 | `staging` | Why do rockets drop pieces of themselves? | Staging beats the rocket equation by throwing away empty tanks. Thrust-to-weight, and the speed lost to gravity and to air on the way up. | Build a two-stage rocket and see the Δv budget: what you have, what gravity and drag take, what is left. |
| 12 | `to-orbit` | What does it take to stay up? | Orbit is not about height; it is about going sideways so fast that you keep missing the ground. The gravity turn, engine cut-off, stage separation, and the last burn that makes the orbit round. | Launch. Choose when and how hard to tip over. Reach orbit, or see exactly why you fell back. |

## Why this order

- Chapters 1 and 2 give the two numbers that everything else is in service of: **thrust**
  and **exhaust speed**. The reader learns that exhaust speed is what the rocket equation
  rewards.
- Chapters 3 and 4 answer "so how do you get exhaust speed?" in two steps: make the gas hot
  and light, then turn its heat into directed speed.
- Part II is then motivated, not a parts list. Every piece of engine hardware exists to
  raise pressure, survive heat, or do it again tomorrow.
- Chapter 8 is the payoff for Parts I and II: the reader can now read a Raptor cutaway and
  say why each choice was made.
- Part III widens the view only after one kind of engine is understood well, so solids and
  ion engines are seen as different answers to the same two numbers.
- Part IV puts the engine under a vehicle. Chapter 12 uses everything.

## Misconceptions each chapter is built to break

1. Rockets push against the air or the ground.
2. Twice the fuel gives twice the speed.
3. A bigger fire means a better engine (rather than faster exhaust).
4. A nozzle is a funnel that squeezes the gas to speed it up; a bigger nozzle is always better.
5. The tanks push the propellant in.
6. The exhaust from the pump turbine is waste by nature.
7. Engines are made of metal that can take the heat.
8. Raptor is "just a bigger Merlin".
9. Solid boosters are simple, so they are easy.
10. Ion engines are weak, so they are worse.
11. Staging is only about dropping weight; the engines are the same job at every stage.
12. Space is high up, and things in orbit float because there is no gravity there.

## Later, not in the first twelve

- Coming back: boostback, entry burn, landing burn, and what reuse costs in payload.
- Moving between orbits: transfers, rendezvous, and why burning at the low point pays more.
- Re-entry and heat shields.
- Nuclear thermal and other engines that do not exist in flight yet.

## Design

Reading is on paper; experiments are windows. The page is a pale drafting-vellum sheet with
ink-blue text, like a technical report. Each simulation is a dark window cut into the page,
as if looking into a test cell at night. Colours carry meaning and are used the same way on
every page, following propellant plumbing diagrams: **fuel is red-orange, oxidizer is blue,
hot gas is amber**. Type: STIX Two Text for reading (the typeface of scientific
publishing), B612 for controls and readouts (designed for aircraft cockpit displays).

The index page draws the twelve chapters along an ascent trajectory, from the pad to orbit.
The reader's progress fills the trajectory.
