# Part I dossier: first principles (chapters 1 to 4)

Research dossier for `thrust`, `rocket-equation`, `combustion` and `nozzle`, following the brief in
`demos/rockets/docs/research/BRIEF.md`.

## Read this first: how the facts were checked

Status markers used in every fact table:

- `verified`: I read the figure in the primary source itself (fetched page or PDF).
- `derived`: I computed it; the computation is shown. Inputs carry their own status.
- `recalled, not re-read`: I know the figure from the named primary document, but partway
  through this work page fetching was switched off (to stop manual approval prompts) and I
  could only search, not open. The document, page and table are named so someone can check
  it. **The page must not print a `recalled` figure until it has been checked.**
- `unverified`: could not confirm; do not print.

Two practical limits shaped the dossier:

1. SpaceX no longer publishes Merlin or Raptor specific impulse, stage dry masses, or the
   Merlin 1D sea-level expansion ratio in its current user's guide. The running real-world
   examples for chapters 1 and 2 are therefore the Saturn V F-1 and the Saturn V stages,
   which NASA documented in detail. Merlin appears only with the figures SpaceX does publish
   (thrust, engine count, Merlin Vacuum's 165:1 nozzle).
2. The theoretical propellant performance figures in chapter 3 could not be re-read from a
   NASA table in this session. They are given as `recalled` from a standard tabulation, with
   the exact NASA CEA run conditions so they can be regenerated with NASA's own CEA program
   before printing (see chapter 3, open questions). All chapter 4 test cases are computed
   here and are `derived`.

Global constants used throughout:

- Standard gravity $g_0 = 9.80665\ \mathrm{m\,s^{-2}}$, exact by definition (NIST CODATA
  table, source [1], `verified`). NASA Glenn's specific-impulse page rounds it to 9.8 [3];
  the simulations must use the exact value.
- Molar gas constant $R_u = 8.314462618\ \mathrm{J\,mol^{-1}\,K^{-1}}$ (exact since the
  2019 SI redefinition; CODATA [1], `recalled, not re-read` for the line itself, but the
  value is fixed by the defined Boltzmann and Avogadro constants).
- Unit conversions: 1 lbf = 4.4482216152605 N, 1 lb = 0.45359237 kg (exact by definition),
  1 psi = 6894.757 Pa, 1 ft = 0.3048 m.

Calculation scripts used for every `derived` number are reproduced in the appendix at the
end, so the simulation code can be unit-tested against the same numbers.

---

# Chapter 1 — `thrust`: How do you push when there is nothing to push against?

## 1.1 Core explanation (draft prose)

### Standing on ice with a bag of bricks

Picture yourself on perfectly smooth ice, holding a bag of bricks. You throw one brick
forward as hard as you can. You slide backward. Nothing pushed you except the brick: your
hands pushed on it, and it pushed back on your hands, equally hard, for exactly as long.

That is the whole secret of a rocket. A rocket is a machine for throwing mass out of the
back, very fast, all the time. Each bit of exhaust gets a shove backward from the engine,
and the engine gets the same shove forward. There is no air, no ground and no launch pad in
that sentence, and none is needed.

### The ledger that never changes

Momentum is mass times velocity, with a direction. If nothing outside pushes on a system,
its total momentum cannot change. Before the rocket throws anything, rocket plus
propellant sit still: total momentum zero. After it has thrown some exhaust backward, the
exhaust carries momentum pointing back, and the rocket carries exactly as much pointing
forward. The sum is still zero.

I find this easier to trust as bookkeeping than as a force. Every kilogram that leaves
backward at 3 kilometres per second writes 3,000 kilogram-metres-per-second into the
"backward" column. The rocket has to write the same amount into the "forward" column. It
does that by speeding up.

[[SIM: A cart floating in empty space throws small blocks backward. Sliders: mass per
second, and throw speed. Readouts: thrust, cart speed, and a two-column momentum ledger
(cart forward, thrown mass backward) with their sum. The reader should notice that the sum
stays at zero while both columns grow, and that there is no ground or air anywhere in the
picture.]]

### Thrust is mass flow times exhaust speed

How hard does the throwing push? Throw twice as much per second and you get twice the
push. Throw it twice as fast and you also get twice the push. The push is the momentum you
hand to the exhaust each second:

thrust = (mass thrown per second) × (speed it leaves at).

Engineers call the first factor the mass flow rate and the second the exhaust velocity.
Both matter for thrust, but they do not matter equally for the rocket as a whole. A rocket
carries all its propellant with it, so the mass it throws is mass it had to lift. Getting
thrust from a high exhaust speed is cheap in propellant; getting it from a high mass flow
is expensive. That difference is what the next chapter is about, and it is why engine
designers chase exhaust speed above almost everything else.

[[SIM: Same cart. Lock thrust at a fixed value and let the reader trade mass flow against
exhaust speed (one slider, the other follows). A fuel gauge shows how long the propellant
lasts. The reader should notice that the same thrust lasts far longer when it comes from
fast exhaust.]]

### A real engine: the F-1

The five F-1 engines at the bottom of the Saturn V are the best-documented large kerosene
engines ever built. NASA rated each one at 1,522,000 pounds of thrust at sea level, about
6.77 meganewtons, and Rocketdyne's own account of the engine gives its specific impulse as
265 seconds. Specific impulse multiplied by standard gravity is the effective exhaust
speed: about 2.6 kilometres per second.

Divide the thrust by that speed and you get the mass flow: about 2,600 kilograms of
kerosene and liquid oxygen every second, per engine. That is roughly a family car's worth
of propellant, every half-second, from each of five engines. The stage as a whole burned
through about 13 tonnes per second.

Notice how the magnitudes split. The exhaust speed is "only" a few kilometres per second,
which is ordinary for a chemical rocket. The enormous thrust comes from the enormous mass
flow, and the price is that the first stage was empty in about two and a half minutes.

### It does not push on the air

The commonest picture of a rocket is that the flame pushes against the ground or the air.
If that were true, a rocket would push hardest on the pad and grow weaker as it climbed
into thinner air, and it would not work at all in space.

The opposite happens. The same engine gives *more* thrust as the air thins out. The air
does not help; it gets in the way.

Here is why. The gas leaving the nozzle is still at some pressure, the exit pressure. Air
around the rocket presses on the engine too. The full thrust has a second, smaller term:
the exit pressure minus the outside pressure, multiplied by the area of the nozzle exit.
At sea level the outside pressure is about one atmosphere, and it pushes back on the whole
exit area. In vacuum the outside pressure is zero, so nothing pushes back and the thrust is
higher.

For a typical first-stage engine the gain from sea level to vacuum is around ten percent.
For an engine with a very wide nozzle built only for vacuum, the sea-level figure can be
tiny or meaningless, because the air would crush the flow inside the nozzle. Chapter 4 is
about that.

[[SIM: The same engine with an outside-pressure slider from 1 atm to 0. Readouts: the
momentum term, the pressure term and total thrust, as stacked bars. The reader should
notice that the momentum term does not change, the pressure term goes from negative (or
small) to positive, and thrust rises as the air goes away.]]

### Specific impulse: one number for efficiency

Engineers quote engine efficiency as specific impulse, in seconds. It is thrust divided by
the weight of propellant used per second, where "weight" uses standard gravity,
9.80665 metres per second squared. Multiply specific impulse by that same constant and you
get back the effective exhaust speed. So "311 seconds" and "3.05 km/s" are the same
statement in two units. I will mostly use exhaust speed, because it is the physical
quantity; specific impulse is the label you will see on data sheets.

The word *effective* matters. The effective exhaust speed folds the pressure term into a
single number: it is thrust divided by mass flow, whatever the air is doing. That is why
one engine has two specific impulses, a sea-level one and a higher vacuum one.

### What you can now explain

A rocket moves because it throws mass backward, and momentum is conserved. Thrust is the
mass flow times the effective exhaust speed. Air only reduces thrust. Next question: if
thrust is so easy, why is a rocket almost entirely propellant?

## 1.2 The one equation

$$F = \dot m\, v_e + (p_e - p_a)\,A_e, \qquad c \equiv \frac{F}{\dot m} = I_{sp}\, g_0$$

- $F$: thrust, N. The readout.
- $\dot m$: mass flow rate of propellant leaving the nozzle, kg/s. The "mass per second"
  slider.
- $v_e$: exhaust gas speed at the nozzle exit (relative to the rocket), m/s. The "throw
  speed" slider.
- $p_e$: static pressure of the gas at the nozzle exit, Pa. Fixed by the engine in chapter
  1; the reader shapes it in chapter 4.
- $p_a$: ambient (outside) pressure, Pa. The "outside pressure" slider.
- $A_e$: nozzle exit area, m². Fixed by the engine.
- $c$: effective exhaust velocity, m/s. Shown as a readout.
- $I_{sp}$: specific impulse, s. Shown as a readout.
- $g_0 = 9.80665\ \mathrm{m/s^2}$: standard gravity, a defined constant used only to turn
  m/s into seconds. It has nothing to do with the local gravity where the engine runs.

NASA Glenn gives this form of the thrust equation [2], [4] and the definition
$I_{sp} = F/(\dot m g_0) = v_{eq}/g_0$ [3].

## 1.3 Derivation layer

**Assumptions.** Steady operation; one-dimensional flow at the nozzle exit (uniform $v_e$
and $p_e$ across $A_e$, all velocity axial); the rocket is held fixed (test stand) or we
work in its instantaneous rest frame; no air enters the engine.

**Momentum version (the cart).** In a short time $dt$ the rocket, mass $m$, speed $v$,
ejects $dm_p = \dot m\,dt$ of exhaust at speed $v_e$ relative to itself, i.e. at
$v - v_e$ in the ground frame. With no external force, momentum is conserved:

$$m v = (m - dm_p)(v + dv) + dm_p\,(v - v_e).$$

Expanding and dropping the product of two small quantities:

$$m\,dv = v_e\, dm_p \quad\Rightarrow\quad m\frac{dv}{dt} = \dot m\, v_e .$$

The left side is mass times acceleration, so the push on the rocket is
$F = \dot m\, v_e$. This is the whole of the cart simulation.

**Control-volume version (adds the pressure term).** Draw a control surface around the
engine, cutting across the nozzle exit plane. The forces on the gas inside are the
reaction from the engine walls, $-F_{\text{wall}}$, and the pressure forces on the
boundary. Outside the engine every part of the surface feels the ambient pressure $p_a$,
which integrates to zero over a closed surface, so only the difference at the exit plane
survives: on the exit plane the gas inside is pushed by $p_e$ outward and the surroundings
push by $p_a$ inward. The steady momentum balance in the axial direction (momentum leaving
per second equals net force on the control volume) gives

$$F = \dot m\, v_e + (p_e - p_a)A_e .$$

Here $F$ is the net axial force of gas and atmosphere on the engine structure, which is the
thrust. Two consequences:

1. Thrust is largest in vacuum ($p_a = 0$): $F_{\text{vac}} = F_{\text{SL}} + p_{a,\text{SL}} A_e$.
   The difference between vacuum and sea-level thrust is exactly the sea-level pressure
   times the exit area (inside the model).
2. Effective exhaust velocity $c = F/\dot m = v_e + (p_e-p_a)A_e/\dot m$ depends on $p_a$;
   $I_{sp} = c/g_0$ by definition.

## 1.4 Model for the simulation

**Cart in space (momentum ledger).**

- State: cart mass $m(t)$ (dry mass plus remaining propellant), cart speed $v(t)$, total
  ejected mass $m_{\text{ej}}$ and its momentum $P_{\text{ej}}$.
- Each step: $\Delta m = \dot m\,\Delta t$ (capped at remaining propellant). Ejected mass
  moves at $v - v_e$ in the starting frame. Update by exact momentum conservation, not by
  $F/m$, so the ledger closes to round-off:
  $v_{\text{new}} = \big(m v - \Delta m (v - v_e)\big)/(m - \Delta m)$,
  $P_{\text{ej}} \mathrel{+}= \Delta m\,(v - v_e)$.
- Ledger readout: $m v + P_{\text{ej}}$ must equal 0 (starting at rest) to floating-point
  precision.
- Ranges: $\dot m$ 0.1 to 20 kg/s, $v_e$ 50 to 5,000 m/s (allow a "thrown by hand" 10 m/s
  end for the ice-and-bricks picture if desired), cart dry mass 100 to 10,000 kg,
  propellant 0 to 10,000 kg. Defaults: dry 1,000 kg, propellant 1,000 kg, $\dot m$ =
  10 kg/s, $v_e$ = 2,500 m/s.
- Pressure-term version: $F = \dot m v_e + (p_e - p_a)A_e$ with $p_a$ from 0 to
  101,325 Pa. Use the numbers of test case C below as defaults (they come from the
  chapter 4 nozzle model, so the two chapters agree).

**Test cases** (all `derived`, script in appendix):

| Case | Inputs | Expected |
|---|---|---|
| A. Ledger | dry 1,000 kg, propellant 1,000 kg, $\dot m$ = 10 kg/s, $v_e$ = 2,500 m/s, run until empty (100 s) | thrust 25,000 N while burning; final speed $2500\ln 2 = 1{,}732.9$ m/s (step size → 0); ledger sum 0 within $10^{-9}$ relative |
| B. F-1 magnitudes | $F$ = 1,522,000 lbf = 6.7702 MN, $I_{sp}$ = 265 s | $c$ = 2,598.8 m/s, $\dot m$ = 2,605 kg/s |
| C. Pressure term | Engine of chapter 4 test case 1: $p_c$ = 100 bar, $\gamma$ = 1.2, $\varepsilon$ = 16, $A_t$ = 0.01 m², $T_c$ = 3,500 K, $M$ = 22 g/mol | $\dot m$ = 56.39 kg/s, $v_e$ = 2,995 m/s, $p_e$ = 67,703 Pa, $A_e$ = 0.16 m²; $F_{\text{vac}}$ = 179.7 kN, $F_{\text{SL}}$ = 163.5 kN (difference = 101,325 × 0.16 = 16.21 kN); $I_{sp,\text{vac}}$ = 325.0 s, $I_{sp,\text{SL}}$ = 295.7 s |

Case A note: with a finite step the exact-momentum update approaches the rocket-equation
result from above as the step shrinks. With $\Delta t$ = 0.01 s (0.1 kg per step) the
final speed is 1,732.93 m/s, 0.06 m/s above the continuous limit 1,732.87 m/s, and the
ledger sum is about $4\times10^{-9}$ kg·m/s against column totals of $3.5\times10^{6}$
(round-off). Test with a tolerance of 0.1 m/s at that step, or test the ledger exactly.

## 1.5 What the model leaves out

- Real nozzle exit flow is not uniform or perfectly axial; a bell nozzle loses roughly a
  percent or two to divergence. Matters only when comparing to a data sheet to the last
  percent.
- The cart ignores gravity and drag. Correct for the "nothing to push against" point; it
  matters from chapter 11 on.
- Thrust here is steady. Real engines have start-up and shut-down transients and slight
  oscillations; irrelevant for this chapter.
- The pressure term treats the outside air as a uniform pressure on the exit plane. When
  the nozzle is so overexpanded that the flow separates inside it, this fails (chapter 4).

## 1.6 Prediction prompt

**Before the first experiment:** "A rocket engine runs on a test stand at sea level, then
the same engine runs in the vacuum of space. What happens to its thrust?"

- A. It drops to zero: there is nothing to push against.
- B. It drops: there is less air to push against.
- C. It stays exactly the same.
- **D. It goes up.** (correct)

Why B is tempting: every everyday propulsion we know (walking, wheels, propellers, oars)
does push on something outside, so "less to push on, less push" feels like common sense.

## 1.7 Check-yourself questions

1. *An astronaut stranded a few metres from the station has only a full fire extinguisher.
   What should she do with it, and does it matter which way the nozzle points?*
   Point it away from the station and fire. The gas she throws away from the station
   carries momentum one way, so she gains the same amount toward the station. Direction is
   everything; there is nothing outside for the gas to push on.
2. *Engine X throws 100 kg/s at 3 km/s. Engine Y throws 300 kg/s at 1 km/s. Which has more
   thrust, and which would you rather carry on a long trip?*
   Equal thrust (300 kN each, ignoring the pressure term). Prefer X: it uses a third as much
   propellant per second for the same push.
3. *An engine gives 845 kN at sea level and 914 kN in vacuum. Its exit area is 0.68 m². Is
   that consistent with the thrust equation?*
   Yes. The equation predicts the difference to be $p_{a}A_e$ = 101,325 Pa × 0.68 m² ≈ 69 kN,
   which is the difference given. (Invented engine; numbers chosen to be consistent.)

## 1.8 Fact table

| # | Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|---|
| 1.1 | Standard acceleration of gravity $g_n$ | 9.806 65 | m s⁻² | exact by definition | [1], CODATA ASCII table, line "standard acceleration of gravity" | verified |
| 1.2 | Rocket thrust equation $F = \dot m V_e + (p_e - p_0)A_e$ | — | — | NASA Glenn Beginner's Guide | [2]; also [4] | verified |
| 1.3 | $I_{sp} = F/(\dot m g_0) = V_{eq}/g_0$ | — | s | NASA Glenn (page rounds $g_0$ to 9.8) | [3] | verified |
| 1.4 | F-1 rated thrust (Saturn V, Apollo 11 engines) | 1,522,000 | lbf | sea level, per engine; 7,610,000 lbf for five | [8] Apollo by the Numbers key-facts table (footnote: S-IC thrust at sea level); [6] p. 19–20 ("uprated" from 1.5 M lbf, ±1.5 %) | verified |
| 1.4a | same in SI | 6.7702 | MN | 1,522,000 × 4.44822 | — | derived |
| 1.5 | F-1 specific impulse | 265 | s | Biggs does not say sea level or vacuum; with the 1,522,000 lbf sea-level rating I treat it as sea level, see open question O1.1 | [6] p. 19 | verified (value); condition unstated |
| 1.6 | F-1 effective exhaust velocity | 2,599 | m/s | 265 × 9.80665 | — | derived |
| 1.7 | F-1 mass flow | 2,605 | kg/s | 6.7702 MN / 2,598.8 m/s, per engine | — | derived |
| 1.8 | F-1 chamber pressure | 1,100 | psi | design value | [6] p. 19 | verified |
| 1.9 | F-1 mixture ratio | 2.27 | — | LOX : RP-1 by mass | [6] p. 19 | verified |
| 1.10 | S-IC propellant consumed, AS-503 (Apollo 8) prediction | LOX 3,099,262; RP-1 1,328,084 | lb | flight manual propellant weight summary | [7] fig. 2-21, p. 2-13 | verified |
| 1.11 | S-IC burn time, AS-503 | 150.7 | s | nominal | [7] p. 1-6 table and p. 4-1 | verified |
| 1.12 | S-IC average total flow | 13,330 | kg/s | (3,099,262 + 1,328,084) lb × 0.45359 / 150.7 s | — | derived |
| 1.13 | Cross-check of 1.7 from 1.12 | 2,665 | kg/s per engine | 13,330 / 5; agrees with 1.7 within 2.3 %. Rough: the centre engine shuts down early and thrust rises with altitude, so this is only a magnitude check | — | derived |
| 1.14 | Merlin 1D sea-level thrust | 854 kN (190,000 lbf) | kN | per engine, Falcon 9, 2021 guide. The two figures disagree by 1 %: 190,000 lbf = 845 kN. See O1.2 | [5] pp. 8–9 | verified |
| 1.15 | Falcon 9 first stage | 9 | engines | Merlin 1D; 7,686 kN total at liftoff | [5] pp. 8–9 | verified |
| 1.16 | Merlin Vacuum thrust | 981 | kN (220,500 lbf) | vacuum | [5] p. 9 | verified |
| 1.17 | Merlin 1D / MVac specific impulse | — | s | not published in the 2021 guide | [5] | unverified: do not print |
| 1.18 | J-2 (S-IVB, Apollo 12) thrust and Isp | 206,956 lbf; 428.90 s | lbf; s | first burn, STDV+127 s, reduced to standard altitude conditions, flight reconstruction | [9] Table 7-1, p. 7-5 | verified |
| 1.19 | J-2 flows (same slice) | LOX 400.27; LH₂ 82.26 | lbm/s | MR 4.866 | [9] Table 7-1 | verified |
| 1.20 | J-2 check: $F/\dot m$ vs $I_{sp}g_0$ | 4,206.05 vs 4,206.07 | m/s | 920.59 kN / 218.87 kg/s | — | derived (agrees to 0.0005 %) |

The J-2 numbers are the hydrogen counterpart of the F-1: about 220 kg/s leaving at
4.2 km/s. They make a good one-line contrast ("the hydrogen engine throws a twelfth as
much per second, 60 % faster").

## 1.9 Sources (chapter 1)

Numbers refer to the combined list in the "Sources" section at the end of this file.
Chapter 1 uses [1], [2], [3], [4], [5], [6], [7], [8], [9].

## 1.10 Open questions

- **O1.1** F-1 specific impulse condition. Biggs [6] gives 265 s without saying sea level or
  vacuum. The cross-check from stage consumption (2,665 kg/s per engine, about 259 s if
  combined with the sea-level rating) is consistent with sea level, and a vacuum Isp of
  265 s for a 16:1 kerosene engine would be implausibly low. I would print "about 2.6 km/s"
  and "about 2.6 tonnes per second", which survive either reading, and not print a
  sea-level/vacuum pair for the F-1 until a NASA engine data sheet is read (for example the
  MSFC "F-1 Engine Fact Sheet" in the Saturn V News Reference; NASA hosts an image of it at
  https://www.nasa.gov/image-detail/msfc-9264931, which I could not read as text).
- **O1.2** Merlin 1D thrust: the 2021 Falcon User's Guide gives "854 kN (190,000 lbf)",
  which are not the same number. Print 845 kN only if quoting lbf, or say "about 850 kN".
  SpaceX has uprated Merlin repeatedly; any figure must carry its document date.
- **O1.3** Merlin specific impulse is not in any current SpaceX document I could find. Do
  not print one.

---

# Chapter 2 — `rocket-equation`: Why is a rocket almost all propellant?

## 2.1 Core explanation (draft prose)

### The Saturn V, by weight

On the pad, an Apollo Saturn V weighed about 2,940 tonnes. When the third stage reached
Earth orbit, the whole thing that was still flying weighed about 136 tonnes: the third
stage with the fuel it still needed for the Moon, plus the spacecraft. NASA's flight report
for Apollo 12 gives both numbers. Twenty-one parts out of twenty-two had been burned or
thrown away just to get into a low orbit.

The first stage on its own shows the same thing. It weighed about 2,170 tonnes when it
lit. Of that, about 2,010 tonnes was kerosene and liquid oxygen it would burn, and the empty
stage was about 138 tonnes. A stage 42 metres tall and 10 metres wide was, by weight, a
thin aluminium skin around its propellant: about 92 parts propellant to 6 parts structure.

Why? Chapter 1 made thrust look easy. The trouble is not thrust. It is that a rocket must
carry its own reaction mass, and the mass it will throw later has to be pushed now.

### Every kilogram pays for the ones above it

Think about the very last kilogram of propellant the rocket burns. By then the rocket is
light and fast, and that kilogram gives a good kick. But it has been riding along since
liftoff. Every kilogram burned before it had to accelerate it too.

Now think about the kilogram burned just before that one. It had to accelerate the last
kilogram as well as the rocket. And the one before that had to carry both. Each
kilogram of propellant is partly spent carrying other propellant.

So the cost of speed is not linear. Asking for a little more speed means a little more
propellant at the end, which means more propellant before it to carry that, and so on all
the way down. The arithmetic of that chain is an exponential.

### The equation

The result is Tsiolkovsky's rocket equation. The speed change a rocket can give itself,
Δv, is the exhaust speed times the natural logarithm of the mass ratio: the mass when full
divided by the mass when empty.

Read it the other way round and the exponential shows. To get a speed change equal to one
exhaust speed, the rocket has to be 2.7 times heavier full than empty. Two exhaust speeds
needs 7.4 times. Three needs 20. Each extra exhaust speed of Δv multiplies the full mass
by another 2.7.

The equation has nothing in it about how hard the engine pushes, how long it burns, or how
the propellant is pumped. Only two numbers count: how fast the exhaust leaves, and what
fraction of the rocket is propellant. That is why chapter 1 said exhaust speed matters
most.

[[SIM: A rocket to fill. Sliders: payload mass, structure mass (or structure as a percent
of propellant), propellant mass, and exhaust speed. Readouts: mass ratio, Δv, and a bar
showing Δv against a target line. The reader should notice that doubling the propellant
adds much less than double the Δv, and that past some point adding propellant adds almost
nothing, because the tank that holds it is heavy too.]]

### Twice the fuel is not twice the speed

Take a rocket whose empty mass is 10 tonnes, with 20 tonnes of propellant. Full, it is 30
tonnes; the mass ratio is 3. Double the propellant to 40 tonnes and the mass ratio becomes
5. The logarithm of 3 is 1.10; the logarithm of 5 is 1.61. Twice the propellant bought
less than 50 % more speed, and that is before counting the bigger tank you need to hold it.

Count the tank and it gets worse. If the tank and engines weigh a tenth as much as the
propellant they hold, a kerosene rocket with a 3 km/s exhaust can never exceed about
7.2 km/s however big you make it, even with no payload at all. Every extra tonne of
propellant brings its own tenth of a tonne of tank, and the mass ratio creeps up toward 11
and stops.

[[SIM: Second mode of the same window. Fix payload and the structure-to-propellant ratio;
the reader drags a Δv target. The rocket redraws to scale and a curve plots propellant
needed against Δv. The reader should notice the curve turning up and becoming vertical at a
finite Δv: an asymptote, set by exhaust speed and how light the tank is.]]

### What orbit asks for

To stay in a low orbit, a few hundred kilometres up, you must be going sideways at about
7.8 kilometres per second. The climb costs more than that. For as long as the rocket is
pointing partly upward, part of its thrust only holds it up against gravity, and that part
buys no speed. The air drags on it too. NASA's own teaching material from the Apollo era
puts the total for a typical launch at about 9.1 km/s of rocket Δv, of which about 1.2 km/s
is lost to gravity, drag and steering; launching eastward gets back about 0.5 km/s from the
Earth's rotation.

Put 9.4 km/s into the rocket equation with a kerosene exhaust speed of 3 km/s and the
rocket must be 23 times heavier full than empty: 96 % propellant, with tank, engines,
computers and payload all fitting in the last 4 %. The Saturn V first stage was about 6 % structure before anything was
put on top of it. That is why nobody flies to orbit on one kerosene stage, and chapter 11
shows the way out: drop the empty tanks on the way.

### What you can now explain

The rocket equation: Δv is exhaust speed times the logarithm of the mass ratio. Propellant
needed grows exponentially with the speed you want, so the only cheap way to more speed is
faster exhaust. Next question: where does exhaust speed come from?

## 2.2 The one equation

$$\Delta v = v_e \ln\frac{m_0}{m_f}, \qquad \frac{m_0}{m_f} = e^{\Delta v / v_e}$$

- $\Delta v$: change in speed the rocket can give itself (no gravity, no drag), m/s.
  Readout and target line.
- $v_e$: effective exhaust velocity ($= I_{sp}\,g_0$, chapter 1), m/s. Exhaust-speed
  slider.
- $m_0$: full (initial) mass = payload + structure + propellant, kg. Sum of the three mass
  sliders.
- $m_f$: final (empty) mass = payload + structure, kg.
- $m_0/m_f$: mass ratio $R$. Readout.
- Propellant mass fraction $\zeta = m_p/m_0 = 1 - 1/R$. Readout ("percent propellant").

## 2.3 Derivation layer

**Assumptions.** Constant effective exhaust velocity $v_e$ relative to the rocket; no
external forces (no gravity, no drag); straight-line motion.

From chapter 1, momentum conservation over $dt$ gives $m\,dv = v_e\,dm_p$. The rocket's
mass falls as propellant leaves: $dm = -dm_p$. So

$$dv = -v_e\,\frac{dm}{m}.$$

Integrate from full ($m_0$, $v_0$) to empty ($m_f$, $v_f$):

$$\Delta v = v_f - v_0 = -v_e\int_{m_0}^{m_f}\frac{dm}{m} = v_e\ln\frac{m_0}{m_f}.$$

**The asymptote with structure.** Let structure mass be a fixed fraction $k$ of propellant
mass, $m_s = k\,m_p$, payload $m_{pl}$. Then
$m_0 = m_{pl} + (1+k)m_p$, $m_f = m_{pl} + k\,m_p$, and solving
$m_0 = R\,m_f$ for propellant:

$$m_p = \frac{(R-1)\,m_{pl}}{1 + k - R\,k}, \qquad R = e^{\Delta v/v_e}.$$

The denominator reaches zero at $R = (1+k)/k$, so no amount of propellant can exceed

$$\Delta v_{\max} = v_e \ln\!\left(1 + \frac{1}{k}\right)$$

even with zero payload. For $k$ = 0.1 and $v_e$ = 3,000 m/s: $\Delta v_{\max}$ =
7,194 m/s.

**With gravity (preview of chapter 11).** For vertical flight in uniform gravity $g$,
$m\,dv/dt = \dot m v_e - m g$, which integrates (constant $\dot m$, burn time $t_b$) to
$\Delta v = v_e\ln(m_0/m_f) - g\,t_b$. The second term is the gravity loss, and it is why
a long, gentle burn near the ground is expensive.

**Historical note** (for the page, optional): the relation is named after Konstantin
Tsiolkovsky, who published it in 1903. I did not open a primary copy of the 1903 paper in
this session, so the page should state the name and year only if someone checks a primary
copy (see O2.3).

## 2.4 Model for the simulation

- Inputs and ranges: payload 0 to 100 t (default 10 t); structure either absolute 0.5 to
  200 t (default 10 t) or as $k$ = 0.03 to 0.3 of propellant (default 0.08); propellant
  0 to 2,000 t (default 100 t); $v_e$ 2,000 to 4,600 m/s, with presets "kerosene ≈ 3.0
  km/s", "methane ≈ 3.3 km/s", "hydrogen ≈ 4.4 km/s" labelled as round illustrative values
  (vacuum, typical; chapter 3 explains them; not tied to a named engine).
- Outputs: $R$, $\Delta v$, propellant fraction, and the propellant-vs-Δv curve with its
  asymptote $v_e\ln(1+1/k)$.
- Reference lines: 7.8 km/s ("orbital speed, low orbit"), about 9.1 to 9.4 km/s ("what a
  launch to low orbit costs, including losses"). See fact table for what is solid.

**Test cases** (`derived`):

| Case | Inputs | Expected |
|---|---|---|
| A | $v_e$ = 3,000 m/s, $m_0/m_f$ = 10 | $\Delta v$ = 6,907.8 m/s |
| B | $v_e$ = 4,400 m/s, payload 1,000 kg, structure 2,000 kg, propellant 27,000 kg | $R$ = 10, $\Delta v$ = 10,131.4 m/s |
| C | $v_e$ = 3,000 m/s, target 9,400 m/s | $R$ = 22.95, propellant fraction 95.64 % |
| D | $k$ = 0.1, payload 1,000 kg | propellant needed: at $v_e$ = 3,000 m/s, 2,075 kg for 3 km/s, 7,527 kg for 5 km/s, 135,403 kg for 7 km/s, impossible (∞) for 8 km/s; at $v_e$ = 4,400 m/s, 1,083 / 2,683 / 6,416 / 10,664 kg for the same targets, 29,504 kg for 9.4 km/s |
| E | asymptote, $k$ = 0.1 | $\Delta v_{\max}$ = 7,193.7 m/s at 3,000 m/s; 10,550.7 m/s at 4,400 m/s |

Mass-ratio table for the page (`derived`, $R = e^{\Delta v/v_e}$):

| Δv \ $v_e$ | 2,500 m/s | 3,000 m/s | 3,500 m/s | 4,400 m/s |
|---|---|---|---|---|
| 1,000 m/s | 1.49 | 1.40 | 1.33 | 1.26 |
| 3,000 m/s | 3.32 | 2.72 | 2.36 | 1.98 |
| 5,000 m/s | 7.39 | 5.29 | 4.17 | 3.12 |
| 7,800 m/s | 22.65 | 13.46 | 9.29 | 5.89 |
| 9,400 m/s | 42.95 | 22.95 | 14.67 | 8.47 |
| 12,000 m/s | 121.5 | 54.60 | 30.83 | 15.29 |

Propellant fraction needed for 9,400 m/s: 97.7 %, 95.6 %, 93.2 %, 88.2 % for the four
exhaust speeds.

## 2.5 What the model leaves out

- Gravity and drag losses (chapter 11). They are why "Δv to orbit" (about 9.1 to 9.4 km/s)
  is larger than orbital speed (7.8 km/s).
- Staging (chapter 11). The single-stage asymptote is exactly what staging escapes.
- Exhaust speed is taken as constant; a real first-stage engine's effective exhaust speed
  rises by roughly 10 % as the air thins (chapter 1).
- Residual propellant: stages never burn their tanks dry. The Saturn V S-IC still held
  tens of tonnes of propellant at cutoff on Apollo 12 [9] Table 5-2. Treat "propellant" as
  usable propellant.
- Structure that scales with propellant is a crude model; real tank mass scales with volume
  and pressure, and engines with thrust.

## 2.6 Prediction prompt

"A rocket with a full tank reaches 3 km/s. You double the amount of propellant (and
ignore the extra tank weight). How fast does it go now?"

- A. 6 km/s.
- B. A bit more than 6 km/s, because it is lighter at the end.
- **C. Less than 6 km/s.** (correct; with a 3 km/s exhaust and the numbers below, about
  4.5 km/s)
- D. Still 3 km/s.

Why A is tempting: for a car, twice the fuel really does give twice the range, because the
car does not have to accelerate its fuel to its own top speed.

(Numbers behind the correct option: payload+structure 10 t, propellant 17.2 t gives
$R$ = 2.72, $\Delta v$ = 3.00 km/s; propellant 34.4 t gives $R$ = 4.44, $\Delta v$ =
4.47 km/s. `derived`; the simulation should reproduce whatever specific numbers it shows.)

## 2.7 Check-yourself questions

1. *Rocket A has a mass ratio of 4, rocket B a mass ratio of 8, same engine. Does B get
   twice the Δv of A?*
   No. $\ln 8 = 3\ln 2$ and $\ln 4 = 2\ln 2$, so B gets 1.5 times as much. Doubling the
   mass ratio always adds the same fixed amount, $v_e \ln 2$, about 0.69 exhaust speeds.
2. *Engineers offer you either 10 % more propellant in the same tank, or 10 % faster
   exhaust. For a rocket with mass ratio 10, which buys more Δv?*
   Faster exhaust: it adds 10 % to Δv. Ten percent more propellant raises the mass ratio
   from 10 to about 10.9 (if propellant was 90 % of the mass), adding only about 4 %.
3. *Why can't a single kerosene stage reach orbit if its tank and engines weigh a tenth of
   its propellant?*
   With $k$ = 0.1 the mass ratio can never exceed 11, so Δv cannot exceed
   $3\,\text{km/s}\times\ln 11 \approx 7.2$ km/s, less than the roughly 9.3 km/s a launch
   needs, whatever the size of the rocket.

## 2.8 Fact table

| # | Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|---|
| 2.1 | Saturn V vehicle mass at S-IC ignition, AS-507 (Apollo 12) | 6,484,620 | lbm | flight reconstruction | [9] Mission plan, p. xxv | verified |
| 2.2 | Mass at orbit insertion, AS-507 | 300,003 | lbm | S-IVB with TLI propellant + IU + spacecraft | [9] p. xxv | verified |
| 2.3 | same in SI; ratio | 2,941.4 t; 136.1 t; ratio 21.6; 4.63 % reaches orbit | — | conversions | — | derived |
| 2.4 | S-IC dry weight, SA-503 | ≈ 305,100 | lb | Apollo 8 flight manual (1968), "approximately" | [7] p. 1-6 table, p. 4-1 | verified |
| 2.5 | S-IC gross weight at ignition, SA-503 | ≈ 4,792,200 | lb | same | [7] p. 1-6, p. 4-1 | verified |
| 2.6 | S-IC propellant consumed, SA-503 | 4,427,346 | lb | LOX 3,099,262 + RP-1 1,328,084 | [7] fig. 2-21, p. 2-13 | verified (sum derived) |
| 2.7 | S-IC in SI: gross, dry, consumed | 2,173.7 t; 138.4 t; 2,008.2 t | t | conversions | — | derived |
| 2.8 | S-IC propellant / gross; dry / gross | 92.4 %; 6.4 % | — | from 2.4–2.6 | — | derived |
| 2.9 | S-IC structure ratio $k$ = dry / consumed propellant | 0.0689 | — | so $\Delta v_{\max} = v_e\ln(1+1/k)$ = 7.13 km/s at 2.6 km/s, 8.22 km/s at 3.0 km/s, with no payload at all | — | derived |
| 2.9a | S-IC height; diameter (Apollo 11) | 138.030 ft (42.07 m); 33.000 ft (10.06 m) | ft | | [8] key-facts table | verified (SI derived) |
| 2.10 | S-II dry; gross, SA-503 | ≈ 88,400 (98,659 with S-IC/S-II interstage); ≈ 1,034,900 | lb | | [7] p. 1-6, p. 5-1 | verified |
| 2.11 | S-II usable propellant, SA-503 | LOX 785,247; LH₂ 150,487 | lb | | [7] fig. 2-22 | verified |
| 2.12 | S-IVB dry; gross at ignition, SA-503 | ≈ 33,142; ≈ 262,300 | lb | page notes the dry weight basis; I could not confirm whether it includes the aft interstage, see O2.2 | [7] p. 1-6, p. 6-1 | verified (value); basis unclear |
| 2.13 | S-IVB usable propellant, SA-503 | LOX 190,103; LH₂ 38,531 | lb | | [7] fig. 2-23 | verified |
| 2.14 | Circular orbital speed at 100 statute miles | 25,750 | ft/s | = 7,848.6 m/s | [10] pp. 7–8 | verified (SI derived) |
| 2.15 | Ideal velocity capability needed to reach orbit, typical launch | 30,000 | ft/s | = 9,144 m/s; losses "about 4000 ft/s" (1.22 km/s) in the text, 4,250 ft/s by the document's own arithmetic | [10] p. 10 | verified |
| 2.16 | Benefit of launching due east from Cape Canaveral | 1,550 | ft/s | = 472 m/s | [11] "Earth rotation" section | verified |
| 2.17 | Single-stage example in the same NASA lesson | $I_{sp}$ 390 s, needs weight ratio 11.0, "no weight for payload" | — | | [10] p. 10 | verified |
| 2.18 | Δv to LEO "about 9.3 to 9.5 km/s" with a gravity/drag/steering breakdown | — | — | no primary breakdown found; see O2.1 | — | unverified |

SpaceX dry masses: SpaceX does not publish Falcon 9 stage dry masses or propellant loads
in the 2021 Falcon User's Guide [5] (I found thrust, dimensions and propellants but no
masses). Do not print Falcon 9 stage masses.

## 2.9 Sources (chapter 2)

Uses [5], [7], [9], [10], [11] in the combined list.

## 2.10 Open questions

- **O2.1** A NASA or peer-reviewed *breakdown* of ascent losses (gravity, drag, steering)
  for a real vehicle was not found. The only primary figure I read is NASA TM X-52398 [10]:
  about 30,000 ft/s (9.1 km/s) ideal, with losses about 4,000 ft/s. I would print "about
  9 to 9.5 km/s, of which about 1.2 to 1.5 km/s is lost to gravity and air" and cite [10],
  rather than the brief's "9.3 to 9.5", which I could not source. A later researcher could
  compute a Saturn V breakdown from the AS-506/507 flight evaluation reports (stage masses
  at each event plus reconstructed Isp give ideal Δv; the postflight trajectory gives the
  inertial velocity at insertion).
- **O2.2** S-IVB dry-weight basis (with or without the aft interstage) is unclear in the
  text I read of [7]. Not important for the page; only S-IC figures are needed for the
  prose.
- **O2.3** Tsiolkovsky 1903 attribution: well known, but I did not read a primary copy.
  NASA history pages discuss it; check before printing the year.
- **O2.4** The Apollo 12 FER figures (2.1, 2.2) and the SA-503 flight manual figures
  (2.4–2.13) are from different flights. The prose uses them separately ("the whole
  vehicle", "the first stage"); do not combine them into one calculation.

---

# Chapter 3 — `combustion`: Where does the exhaust speed come from?

## 3.1 Core explanation (draft prose)

### Gas is already fast

The air in the room is not still. Its molecules fly about at around 500 metres per second,
faster than an airliner cruises, bouncing off each other and off you billions of
times a second. You do not notice because they go in every direction equally, and the
pushes cancel. What you feel as air pressure is the sum of all those tiny collisions.

So a gas is a store of speed. The problem for a rocket is not to make molecules move fast;
they already do. The problem is that they move in every direction. Chapter 4 is about
lining them up. This chapter is about how fast they are to begin with, because that sets
the ceiling.

### Hot and light means fast

Two things set how fast gas molecules move: temperature and mass. Temperature is, in a
precise sense, a measure of the average energy of the random motion. At a given
temperature every kind of molecule carries the same average kinetic energy, half the
mass times the speed squared. So light molecules must move faster to carry the same
energy.

Put numbers on it. At room temperature, a nitrogen molecule's typical (root-mean-square)
speed is about 520 m/s. A hydrogen molecule, fourteen times lighter, moves at about
1,930 m/s. Heat the gas to 3,500 kelvin, the temperature inside a rocket chamber, and a
water molecule moves at about 2,200 m/s, a hydrogen molecule at about 6,600 m/s.

The speed goes as the square root of temperature divided by molecular mass. That ratio,
temperature over molar mass, is the figure of merit for a rocket propellant.

[[SIM: A box of gas, a few hundred bouncing particles. Sliders: temperature (300 to
4,000 K) and molecular mass (2 to 44 g/mol, with presets H₂, H₂O, N₂, CO₂). Beside the box,
a histogram of particle speeds with the Maxwell-Boltzmann curve drawn over it and a marker
at the rms speed. The reader should notice that four times the temperature only doubles the
speed, and that quartering the mass does the same.]]

### The speeds are spread out

Not every molecule has the average speed. Collisions keep reshuffling energy, and the
result is a definite spread, the Maxwell-Boltzmann distribution: few very slow molecules,
a broad hump, and a long tail of fast ones. The histogram in the box settles onto that
curve whatever speeds you start the particles with. The shape is the fingerprint of
energy being shared at random.

### Burning makes the gas hot

A rocket engine burns a fuel with an oxidizer, usually liquid oxygen. The chemical bonds in
the products (mostly water and carbon dioxide) hold less energy than the bonds in the fuel
and oxygen did. The difference comes out as heat: the product molecules are born moving,
spinning and vibrating fast. Inside a kerosene or methane engine the gas reaches around
3,500 kelvin, hotter than the melting point of any metal the engine is made of
(chapter 7 deals with that).

The best a nozzle could ever do is turn all of that heat into straight-backward motion.
For an ideal gas, that ceiling depends on the same ratio again, chamber temperature over
molar mass, plus a factor that depends on how the molecule stores energy.

### Why a bigger fire is not the point

It is tempting to think a better engine has a hotter or bigger flame. Bigger, in the sense
of more propellant per second, gives more thrust (chapter 1) but no more exhaust speed.
Hotter helps, but only as the square root, and the hottest flames are often not the best
propellants.

Look at the three main rocket propellants burned with oxygen. Kerosene gives the hottest
flame of the three, around 3,700 K. Methane is a little cooler. Hydrogen burns coolest,
around 3,000 K at its best mixture. Yet hydrogen has by far the fastest exhaust, because its
exhaust is light. Kerosene and methane produce water, carbon dioxide and carbon monoxide,
with an average molar mass around 21 to 23 grams per mole. A hydrogen engine's exhaust is
mostly water mixed with leftover hydrogen, averaging about 10 grams per mole. Divide
temperature by mass and hydrogen comes out nearly twice as good, which is about a third more
exhaust speed. That third is worth a great deal through the rocket equation.

[[SIM: Second panel of the same window: "burn it". Choose kerosene, methane or hydrogen
with oxygen; a slider sets the mixture ratio. Readouts: flame temperature, exhaust molar
mass, their ratio, and the ideal exhaust speed. A bar chart compares the three. The reader
should notice that the flame-temperature bar and the exhaust-speed bar rank the propellants
differently.]]

### Why engines run fuel-rich

Chemistry says the hottest flame comes from burning exactly enough oxygen for all the fuel
(for hydrogen, about 8 kilograms of oxygen per kilogram of hydrogen). Real engines use less
oxygen than that. They run fuel-rich.

The reason is the same ratio. Leaving some fuel unburned lowers the temperature a little,
but it also fills the exhaust with light molecules: hydrogen and carbon monoxide instead of
water and carbon dioxide. Up to a point the molar mass falls faster than the temperature,
so the exhaust gets faster. For hydrogen and oxygen the best exhaust speed comes at about
4 kilograms of oxygen per kilogram of hydrogen, half the "complete" amount. A cooler, less
oxidizing exhaust is also kinder to the hardware.

### Density: the other side of the trade

If hydrogen is so good, why does anyone use anything else? Look at the tanks.

Liquid hydrogen is extraordinarily light: about 71 kilograms per cubic metre, a fourteenth
the density of water. Liquid oxygen is 1,140, kerosene about 810, liquid methane about 420.
On the Saturn V's second stage, the hydrogen tank had about three times the volume of the
oxygen tank but held about a fifth of the mass. Big tanks mean heavy tanks, more air drag
and more surface to insulate, since liquid hydrogen boils at 20 kelvin.

So hydrogen wins on exhaust speed and loses on tank size; kerosene is the reverse; methane
sits between them, with an exhaust speed somewhat above kerosene's and tanks somewhat
bigger. Hydrogen engines also usually run richer in oxygen than the best-exhaust-speed
mixture (around 5 to 6 instead of 4) because oxygen is dense and the tanks shrink. Which
propellant is best depends on which stage and which job; chapter 8 returns to why SpaceX
chose methane.

### What you can now explain

Exhaust speed starts as the random speed of hot gas molecules, which goes as the square
root of temperature over molar mass. Burning sets the temperature; the chemistry of the
products sets the mass. Light exhaust beats hot exhaust. Next question: the molecules are
fast, but going every which way. How does a nozzle line them up?

## 3.2 The one equation

$$v_e = \sqrt{\frac{2\gamma}{\gamma-1}\,\frac{R_u T_c}{M}\left[1-\left(\frac{p_e}{p_c}\right)^{(\gamma-1)/\gamma}\right]}$$

- $v_e$: ideal exhaust speed at the nozzle exit, m/s. Readout.
- $T_c$: chamber (flame) temperature, K. Temperature slider in the box; set by propellant
  and mixture ratio in the "burn it" panel.
- $M$: mean molar mass of the exhaust, kg/mol. Molecular-mass slider; set by propellant
  and mixture ratio.
- $R_u = 8.314462618$ J/(mol·K): molar gas constant.
- $\gamma$: ratio of specific heats $c_p/c_v$ of the exhaust (about 1.2 for hot combustion
  gas, 1.4 for cold air, 1.67 for a monatomic gas). It measures how much of the gas's
  energy sits in translation versus rotation and vibration. A preset per propellant; an
  advanced slider.
- $p_e/p_c$: nozzle exit pressure over chamber pressure, the "how far you expand" ratio.
  Fixed at a typical value in this chapter (for example 1/100); the reader controls it in
  chapter 4. With $p_e/p_c \to 0$ the bracket goes to 1 and $v_e$ reaches its ceiling
  $v_{\max} = \sqrt{2\gamma R_u T_c/((\gamma-1)M)}$.

Kinetic theory companion (for the gas box):
$v_{\text{rms}} = \sqrt{3R_uT/M}$, mean speed $\bar v = \sqrt{8R_uT/(\pi M)}$, most probable
speed $v_p = \sqrt{2R_uT/M}$.

## 3.3 Derivation layer

**Kinetic theory.** For an ideal gas in equilibrium at temperature $T$, the mean
translational kinetic energy per molecule is $\tfrac32 k_BT$. With molecular mass
$m = M/N_A$: $\tfrac12 m\langle v^2\rangle = \tfrac32 k_BT \Rightarrow
v_{\text{rms}} = \sqrt{3k_BT/m} = \sqrt{3R_uT/M}$. The Maxwell-Boltzmann speed
distribution is

$$f(v) = 4\pi\left(\frac{m}{2\pi k_BT}\right)^{3/2} v^2 \exp\!\left(-\frac{mv^2}{2k_BT}\right),$$

whose maximum is at $v_p = \sqrt{2k_BT/m}$ and mean at $\sqrt{8k_BT/(\pi m)}$.

**Ideal exhaust speed.** Assumptions: steady, adiabatic, frictionless flow (isentropic);
calorically perfect ideal gas with constant $\gamma$ and $M$ (composition "frozen" from
chamber to exit); negligible velocity in the chamber. The steady-flow energy equation along
the nozzle says stagnation enthalpy is constant:

$$h_c = h_e + \tfrac12 v_e^2 \quad\Rightarrow\quad v_e^2 = 2c_p(T_c - T_e).$$

For an ideal gas $c_p = \dfrac{\gamma}{\gamma-1}\dfrac{R_u}{M}$, and along an isentrope
$T_e/T_c = (p_e/p_c)^{(\gamma-1)/\gamma}$. Substituting:

$$v_e^2 = \frac{2\gamma}{\gamma-1}\frac{R_uT_c}{M}\left[1-\left(\frac{p_e}{p_c}\right)^{(\gamma-1)/\gamma}\right].$$

The temperature drop $T_c - T_e$ is literally the random thermal motion being converted to
directed motion: the gas leaves cold and fast. Comparing with $v_{\text{rms}}$: for
$\gamma$ = 1.2, $v_{\max}/v_{\text{rms}} = \sqrt{2\gamma/(3(\gamma-1))} = 2.0$, so the
ceiling on exhaust speed is about twice the rms molecular speed in the chamber. The factor
exceeds 1 because a polyatomic gas also stores energy in rotation and vibration, which the
expansion converts too.

**Fuel-rich optimum (qualitative).** At fixed $\gamma$ and pressure ratio,
$v_e \propto \sqrt{T_c/M}$. Moving from the stoichiometric mixture toward fuel-rich, $T_c$
falls slowly near its peak (the peak is flat and is itself on the fuel-rich side because of
dissociation) while $M$ falls steadily as light H₂ and CO replace H₂O and CO₂. The maximum
of $T_c/M$ therefore lies on the fuel-rich side. Quantitative values need an equilibrium
code (NASA CEA [13]), not this formula.

**Frozen versus shifting equilibrium.** As gas expands and cools, some dissociated
fragments (OH, H, O, CO) recombine and release heat. Assuming composition is frozen at the
chamber value gives a lower bound on $v_e$; assuming equilibrium shifts all the way gives an
upper bound. Real engines lie between; published tables state which they use [13].

## 3.4 Model for the simulation

**Gas box (kinetic theory).**

- 2D or 3D hard-sphere or soft-disc gas; display scaled speeds. Initialise particles with
  any speed distribution; collisions relax it to Maxwell-Boltzmann (in 2D the equilibrium
  is the 2D form $f(v) \propto v\,e^{-mv^2/2k_BT}$; draw the curve that matches the
  dimension simulated).
- Readouts in physical units computed from the formulas, not from particle pixels:
  $v_{\text{rms}}$, $\bar v$, $v_p$ for the chosen $T$ and $M$.
- Ranges: $T$ 100 to 4,000 K (default 300 K); $M$ 2 to 44 g/mol (default 28, N₂).

Test cases (`derived`, $R_u$ = 8.314462618):

| Gas | $T$ (K) | $v_{\text{rms}}$ (m/s) | $\bar v$ (m/s) | $v_p$ (m/s) |
|---|---|---|---|---|
| N₂ (28.014 g/mol) | 300 | 516.8 | 476.2 | 422.0 |
| H₂ (2.016 g/mol) | 300 | 1,926.6 | 1,775.0 | 1,573.1 |
| H₂O (18.015 g/mol) | 3,500 | 2,201.4 | 2,028.2 | 1,797.4 |
| H₂ (2.016 g/mol) | 3,500 | 6,580.6 | 6,062.8 | 5,373.0 |
| CO₂ (44.01 g/mol) | 3,500 | 1,408.4 | 1,297.6 | 1,150.0 |

**"Burn it" panel.** The panel should not compute chemistry. It should look up
pre-computed values (flame temperature, exhaust molar mass, $\gamma$) for each propellant at
a handful of mixture ratios from a NASA CEA run made once, offline, at stated conditions,
and then apply the ideal formula. Proposed CEA run (rocket problem, infinite-area
combustor): $p_c$ = 1,000 psia (68.95 bar); exit pressure 14.696 psia (1 atm), i.e. an
optimum sea-level expansion, plus a vacuum point at $\varepsilon$ = 40; equilibrium
(shifting) and frozen-at-throat both reported; reactants at their normal boiling points
(LOX 90.17 K, LH₂ 20.27 K, LCH₄ 111.6 K) and RP-1 at 298.15 K; mixture ratios O/F by mass:
H₂ 3, 4, 5, 6, 7, 8; CH₄ 2.5, 3.0, 3.2, 3.6, 4.0; RP-1 2.0, 2.27, 2.56, 2.8, 3.0;
NTO/MMH 1.65, 2.0, 2.17. Until that run exists, the panel can use the values in the next
table, which must be labelled "approximate" and not printed as sourced figures.

Interim values (recalled standard tabulation of CEA-type results at $p_c$ = 1,000 psia,
expanded to 1 atm, shifting equilibrium; `recalled, not re-read`; see O3.1):

| Propellant | O/F (mass) | $T_c$ (K) | $M$ exhaust (g/mol) | $\gamma$ | $c^*$ (m/s) | $I_{sp}$ sea level, optimum expansion (s) |
|---|---|---|---|---|---|---|
| LOX / LH₂ | 4.02 | 2,999 | ≈ 10.0 (see note) | 1.26 | 2,386 | 391 |
| LOX / CH₄ | 3.20 | 3,526 | 19.6 | 1.20 | 1,835 | 311 |
| LOX / RP-1 | 2.56 | 3,676 | 22.6 | 1.24 | 1,799 | 300 |
| NTO / MMH | 2.17 | 3,385 | 21.5 | 1.25 | 1,720 | 288 |

Consistency check I ran (`derived`, ideal frozen formula, $c^* = \sqrt{R_uT_c/M}/\Gamma(\gamma)$):
with the molar masses as I first recalled them, model $c^*$ came out 2,536 (LOX/H₂),
1,886, 1,772 and 1,739 m/s against 2,386, 1,835, 1,799, 1,720 tabulated. The hydrogen
mismatch disappears if $M$ ≈ 10.0 g/mol (which is also what the chemistry suggests for
O/F = 4: about 40 % of the moles are unburned H₂), so I have put 10.0 in the table; the
other rows agree within 3 %, which is typical of frozen-vs-shifting and constant-$\gamma$
error. This confirms that **the row values are roughly right but not reliable to the
digit**: regenerate with CEA.

Test cases for the ideal formula (`derived`):

| Case | Inputs | Expected |
|---|---|---|
| A | $T_c$ = 3,500 K, $M$ = 22 g/mol, $\gamma$ = 1.2, $p_e/p_c$ = 0.01 | $v_e$ = 2,916.4 m/s ($I_{sp}$ 297.4 s) |
| B | $T_c$ = 3,000 K, $M$ = 10 g/mol, $\gamma$ = 1.25, $p_e/p_c$ = 0.01 | $v_e$ = 3,874.7 m/s ($I_{sp}$ 395.1 s) |
| C | as A, $p_e/p_c \to 0$ | $v_{\max}$ = 3,984.1 m/s |
| D | ratio check | B/A = 1.329; $\sqrt{(T_c/M)_B/(T_c/M)_A}$ = 1.373; B's larger $\gamma$ (1.25 against 1.2) takes back the difference |

## 3.5 What the model leaves out

- Real combustion gas is a mixture whose composition, $\gamma$ and $M$ change through the
  nozzle (recombination). The constant-$\gamma$ formula is good to a few percent; CEA is
  needed for figures that will be compared with data sheets.
- Real engines lose a few percent to incomplete mixing and combustion (measured by
  "$c^*$ efficiency", typically 0.95 to 0.99), to nozzle divergence and boundary layers,
  and, for some, to film cooling with fuel. Data-sheet Isp is therefore below CEA Isp.
- The gas box is a hard-sphere gas: it has no rotation or vibration, so its $\gamma$ is
  5/3 (3D) or 2 (2D). That is fine for showing speeds; do not use the box to illustrate
  $\gamma$.
- Chamber pressure barely changes ideal $v_e$ at a fixed pressure ratio; it matters
  through dissociation (higher pressure, less dissociation, slightly hotter) and through
  how large an expansion ratio is usable at sea level (chapter 4) and engine size
  (chapter 5).

## 3.6 Prediction prompt

"Oxygen burned with kerosene makes a hotter flame than oxygen burned with hydrogen.
Which gives the faster exhaust?"

- A. Kerosene, because its flame is hotter.
- **B. Hydrogen.** (correct)
- C. About the same: the temperatures are close.
- D. Impossible to say without knowing the engine size.

Why A is tempting: in everyday life a hotter fire does more (cooks faster, melts more), and
"hotter" sounds like "more energetic".

## 3.7 Check-yourself questions

1. *Two gases at the same temperature: one with molecules four times as heavy as the
   other. How do their typical molecular speeds compare?*
   The heavy one is half as fast. Same temperature means same average kinetic energy, so
   speed goes as one over the square root of mass.
2. *An engineer proposes adding oxygen to a hydrogen engine until the mixture is exactly
   stoichiometric, "to burn all the fuel". What happens to the exhaust speed?*
   It falls. The flame gets slightly hotter, but the exhaust loses its light, unburned
   hydrogen and becomes heavy water; temperature over molar mass drops.
3. *Why might a first stage use kerosene or methane even though hydrogen gives a faster
   exhaust?*
   Hydrogen's density is about 71 kg/m³ against about 810 for kerosene, so the tanks, and
   the structure and drag that come with them, are several times larger for the same mass
   of propellant. For a first stage, which must also push hard through thick air, the
   smaller, denser vehicle often wins.

## 3.8 Fact table

| # | Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|---|
| 3.1 | $R_u$ | 8.314 462 618 | J mol⁻¹ K⁻¹ | exact | [1] | recalled, not re-read (value fixed by SI definition) |
| 3.2 | Kinetic-theory speeds (table above) | see 3.4 | m/s | | — | derived |
| 3.3 | Theoretical $T_c$, $M$, $\gamma$, $c^*$, $I_{sp}$ for four propellant pairs | see interim table | | $p_c$ 1,000 psia, expanded to 1 atm, shifting | standard tabulation of CEA results (I recall it from Sutton & Biblarz, *Rocket Propulsion Elements*, 9th ed., 2017, Table 5-5, which is a textbook, not freely readable); NASA source to regenerate: [13], [23] | recalled, not re-read: **do not print until regenerated with CEA** |
| 3.4 | Stoichiometric O/F, H₂ | 7.94 | — | $2\cdot15.999/(2\cdot2\cdot1.008)$ | — | derived |
| 3.5 | Stoichiometric O/F, CH₄ | 3.99 | — | $4\cdot15.999/(12.011+4\cdot1.008)$ | — | derived |
| 3.6 | Stoichiometric O/F, RP-1 approximated as (CH₁.₉₅)ₙ | 3.41 | — | composition approximation | — | derived (composition assumed) |
| 3.7 | LOX normal boiling point; saturated liquid density there | 90.19 K; 1,141 kg/m³ | | NIST WebBook fluid properties (Schmidt-Wagner EOS) | [16] | recalled, not re-read |
| 3.8 | Normal hydrogen normal boiling point; liquid density | 20.37 K; 70.8 kg/m³ | | NIST WebBook (Leachman EOS); parahydrogen 20.27 K, about the same density | [16] | recalled, not re-read |
| 3.9 | Methane normal boiling point; liquid density | 111.67 K; 422 kg/m³ | | NIST WebBook (Setzmann-Wagner EOS) | [16] | recalled, not re-read |
| 3.10 | RP-1 density | ≈ 810 kg/m³ near room temperature (spec range roughly 799 to 815 kg/m³ at 15.6 °C) | | RP-1 is a specification, not a pure substance; no single boiling point (distils over a range) | NIST RP-1 work [17]; MIL-DTL-25576 (US military spec, not opened) | recalled, not re-read |
| 3.11 | Bulk propellant density at stated O/F (using 3.7–3.10) | LOX/RP-1 at 2.56: 1,024; LOX/CH₄ at 3.6: 833; LOX/H₂ at 6.0: 361; at 4.02: 285 | kg/m³ | $\rho_b = (1+r)/(r/\rho_o + 1/\rho_f)$ | — | derived from recalled inputs |
| 3.12 | S-II tank volumes, SA-503 | LH₂ 37,737; LOX 12,745.5 | ft³ | ratio 2.96 | [7] fig. 5-1, p. 5-2 | verified (ratio derived) |
| 3.13 | S-II usable propellant mass ratio LOX : LH₂ | 5.22 | — | 785,247 / 150,487 lb | [7] fig. 2-22 | derived from verified |
| 3.14 | S-IVB tank volumes, SA-503 | LOX ≈ 2,830; LH₂ ≈ 10,500 | ft³ | ratio 3.71 | [7] pp. 6-14, 6-16 | verified |
| 3.15 | J-2 operating mixture ratio | 4.866 (S-IVB first burn, Apollo 12); manual cites 5.0 nominal | — | richer in oxygen than the Isp optimum near 4 | [9] Table 7-1; [7] p. 2-15 | verified |
| 3.16 | F-1 mixture ratio | 2.27 | — | LOX : RP-1 | [6] p. 19 | verified |

## 3.9 Sources (chapter 3)

Uses [1], [6], [7], [9], [13], [16], [17], [23] in the combined list (and the textbook
noted in 3.3).

## 3.10 Open questions

- **O3.1 (important)** No NASA-published CEA table was read in this session. The interim
  table is recalled and is internally inconsistent in at least one place (LOX/H₂ molar
  mass). Before anything from it is printed, someone should run NASA CEA (the NASA Glenn
  CEA program [23], or its web front end) at the conditions in 3.4 and replace the table.
  SP-125 (Huzel and Huang) [14] also has theoretical performance charts for these
  propellants at 1,000 psia; it would be a citable NASA source for a cross-check.
- **O3.2** The prose says kerosene flame ≈ 3,700 K, methane slightly cooler, hydrogen
  ≈ 3,000 K, and exhaust molar mass about 21 to 23 g/mol for the carbon fuels and about
  10 g/mol for hydrogen. These rest on the recalled table. The qualitative ranking is safe;
  the numbers must come from the CEA run.
- **O3.3** NIST densities and boiling points are recalled. The NIST WebBook fluid pages
  (webbook.nist.gov/chemistry/fluid) give them directly; one lookup per fluid at 1 atm
  saturation would make them `verified`.
- **O3.4** "Molecules in room air move at around 500 m/s, faster than an airliner
  cruises" rests on the derived 517 m/s rms for N₂ at 300 K; airliner cruise (about
  250 m/s) is common knowledge and unsourced. Keep it loose or drop it.

---

# Chapter 4 — `nozzle`: Why is the nozzle shaped like a bell?

## 4.1 Core explanation (draft prose)

### A funnel would be wrong

Look at a rocket engine and the obvious guess is that the nozzle is a funnel: squeeze the
gas and it speeds up, like water from a hose when you put your thumb over the end. But the
nozzle does not narrow toward the exit. It narrows, reaches a tight waist, the throat, and
then flares out wide again. The flared part, the bell, is usually most of the engine you
can see. If squeezing speeds gas up, why open it out?

Because the gas changes its behaviour at the speed of sound.

### Below the speed of sound, squeezing speeds it up

The gas leaves the combustion chamber slowly, at a few percent of the speed of sound, but
hot and at high pressure. In the converging part of the nozzle it does behave like water
in a narrowing pipe: the same mass per second has to get through a smaller hole, so it moves
faster. Its pressure and temperature drop as it goes: the random thermal motion from
chapter 3 is being turned into motion along the nozzle.

At the narrowest point the gas reaches exactly the speed of sound. That is not a
coincidence of design; it is where the flow has to be sonic if the pressure ratio across
the engine is large enough, and for any rocket it is. The throat is then "choked". Lowering
the pressure downstream cannot pull any more gas through it, because the news of that lower
pressure travels at the speed of sound and cannot get upstream past gas already moving at
that speed. The mass flow is fixed by the throat area and the chamber conditions alone.

### Above the speed of sound, widening speeds it up

Past the throat the gas is supersonic, and supersonic gas behaves the other way around. In
a widening channel it speeds up further, because its density now falls faster than its
speed rises: a supersonic gas expands to fill the larger area by thinning out, and the
energy for that comes from its remaining heat. Pressure and temperature keep falling, speed
keeps rising. By the exit of a sea-level engine the gas may be at Mach 3 to 4, at less than
half its chamber temperature, and at a hundredth of its chamber pressure.

So the bell is not a funnel. It is the second half of a converging-diverging nozzle, the
part that keeps converting heat into speed after the gas has passed the speed of sound.

[[SIM: A nozzle drawn in profile with the hot gas flowing through it. Graphs below it share
its horizontal axis: Mach number, pressure, temperature and density along the nozzle.
Controls: the exit width (area ratio). The reader should notice the Mach line crossing 1
exactly at the throat, and pressure and temperature falling all the way to the exit while
speed rises.]]

### How wide should it open?

Each extra bit of widening lowers the exit pressure and raises the exhaust speed. In vacuum
you would like to go on forever; the gains get smaller and the bell gets enormous and
heavy, so you stop somewhere sensible. In air, there is a better answer.

Recall the pressure term from chapter 1: thrust includes the exit pressure minus the
outside pressure, times the exit area. If the gas leaves above the outside pressure, the
nozzle is *under-expanded*: you threw away some push you could have had with a longer bell,
and the plume balloons out after leaving. If it leaves below the outside pressure, it is
*over-expanded*: the air presses inward on the part of the bell where the gas has already
dropped below ambient, and that pressing subtracts thrust. The most thrust, for a given
engine at a given outside pressure, comes when the exit pressure exactly matches the
outside pressure.

That is why there is no single best nozzle. The best one depends on the air outside, and a
first-stage engine climbs from one atmosphere to almost none in a couple of minutes.

[[SIM: Same nozzle. Add an outside-pressure slider from sea level to vacuum and show the
plume. Readouts: exit pressure, outside pressure, thrust, Isp. The reader should notice:
plume pinched inward and thrust below its best when the bell is too wide for the air;
plume flaring outward when it is too narrow; and that the area ratio giving the most thrust
moves to larger values as the outside pressure drops.]]

### Too wide at sea level: the flow tears away

Over-expansion has a limit. If the bell is much too wide for the air outside, the outside
pressure pushes back into the nozzle and the flow detaches from the wall partway down the
bell, leaving a region of recirculating air between jet and wall. NASA's design guidance
for nozzles describes this flow separation and gives rules of thumb for where it happens:
roughly when the gas pressure at the wall falls to between a quarter and four-tenths of the
outside pressure. Separation is not only a loss. It can be unsteady and asymmetric, putting
large sideways loads on the bell. That is one reason an engine with a vacuum-sized bell is
hard to test-fire at sea level.

### Shock diamonds

Behind a rocket at low altitude you often see a chain of bright diamonds in the plume. When
the exhaust leaves at a pressure different from the air around it, the jet over-corrects:
an over-expanded jet is squeezed by the air, compressed through oblique shock waves,
then over-expands again, and so on. The gas is reheated where it is compressed, and it glows
there. The diamonds are the visible pulse of the exhaust adjusting its pressure to the air.

### Why sea-level and vacuum engines look different

A first-stage engine has to work at sea level without the flow tearing away, so its bell is
short: the F-1 expanded its gas to sixteen times the throat area. An engine that only ever
fires in vacuum can afford a huge bell. SpaceX's Merlin Vacuum, the Falcon 9 second-stage
engine, uses a nozzle with an exit 165 times the throat area, and hydrogen upper-stage
engines go further still. Falcon 9 shows both answers on one rocket: nine Merlins with
short nozzles at the bottom, and one vacuum version of the Merlin with a vast nozzle on top.

### What you can now explain

The throat chokes at the speed of sound; the bell then keeps accelerating the supersonic
gas by letting it expand. Thrust is best when the exit pressure matches the air, so
sea-level engines have short bells and vacuum engines enormous ones. That completes Part I:
thrust and exhaust speed, why exhaust speed is precious, where it comes from, and how a
nozzle collects it. Part II asks the engineer's question: how do you get the propellant into
a chamber at a hundred atmospheres in the first place?

## 4.2 The one equation

The equation the reader has earned is the thrust coefficient, which splits thrust into
"chamber pressure times throat area" and "how well the nozzle uses it":

$$F = C_F\,p_c A_t,\qquad C_F = \sqrt{\frac{2\gamma^2}{\gamma-1}\left(\frac{2}{\gamma+1}\right)^{\frac{\gamma+1}{\gamma-1}}\left[1-\left(\frac{p_e}{p_c}\right)^{\frac{\gamma-1}{\gamma}}\right]} + \left(\frac{p_e}{p_c}-\frac{p_a}{p_c}\right)\frac{A_e}{A_t}$$

- $F$: thrust, N. Readout.
- $p_c$: chamber pressure, Pa. Slider.
- $A_t$: throat area, m². Slider (or fixed engine size).
- $A_e/A_t = \varepsilon$: area (expansion) ratio. The "exit width" control.
- $p_e$: exit pressure, Pa, set by $\varepsilon$ and $\gamma$ through the area-Mach relation
  (below). Readout.
- $p_a$: outside pressure, Pa. Slider, sea level (101,325 Pa) to vacuum.
- $\gamma$: ratio of specific heats of the exhaust (chapter 3). Propellant preset.

First term: momentum thrust per unit $p_cA_t$; second: the pressure term of chapter 1.
$C_F$ is largest at a given $p_a$ when $p_e = p_a$. Companion results:

- Area-Mach relation: $\dfrac{A}{A_t} = \dfrac{1}{M}\left[\dfrac{2}{\gamma+1}\left(1+\dfrac{\gamma-1}{2}M^2\right)\right]^{\frac{\gamma+1}{2(\gamma-1)}}$
- Isentropic ratios: $\dfrac{p}{p_c} = \left(1+\dfrac{\gamma-1}{2}M^2\right)^{-\frac{\gamma}{\gamma-1}}$,
  $\dfrac{T}{T_c} = \left(1+\dfrac{\gamma-1}{2}M^2\right)^{-1}$,
  $\dfrac{\rho}{\rho_c} = \left(1+\dfrac{\gamma-1}{2}M^2\right)^{-\frac{1}{\gamma-1}}$
- Choked mass flow: $\dot m = \dfrac{p_cA_t}{c^*}$, with
  $c^* = \dfrac{\sqrt{R_uT_c/M}}{\Gamma}$, $\Gamma = \sqrt{\gamma}\left(\dfrac{2}{\gamma+1}\right)^{\frac{\gamma+1}{2(\gamma-1)}}$
- Specific impulse: $I_{sp} = c^*C_F/g_0$, so $c = c^*C_F$: the chamber (propellant)
  sets $c^*$, the nozzle sets $C_F$.

These are the standard quasi-one-dimensional isentropic results. NASA Glenn gives the
mass-flow, area-ratio, exit-temperature, exit-pressure, exit-velocity and thrust forms
directly [4]; NACA Report 1135 [12] tabulates the isentropic ratios. (In [4] $p_t$, $T_t$
are total, i.e. chamber, conditions.)

## 4.3 Derivation layer

**Assumptions.** Steady, quasi-one-dimensional (properties uniform across each section),
adiabatic and frictionless (isentropic), calorically perfect ideal gas with constant
$\gamma$ and $M$ (frozen composition), chamber velocity negligible (chamber = stagnation
state).

1. *Energy.* $h + u^2/2 = h_c$, with $h = c_pT$, $c_p = \gamma R/(\gamma-1)$, $R = R_u/M$,
   and $a^2 = \gamma RT$, gives $T_c/T = 1 + \tfrac{\gamma-1}{2}M^2$.
2. *Isentropic relations.* $p/p_c = (T/T_c)^{\gamma/(\gamma-1)}$ and
   $\rho/\rho_c = (T/T_c)^{1/(\gamma-1)}$ give the ratios above.
3. *Area-velocity relation.* Mass conservation $\rho u A$ = const gives
   $d\rho/\rho + du/u + dA/A = 0$. Momentum (Euler) gives $dp = -\rho u\,du$, and for an
   isentropic flow $dp = a^2 d\rho$. Eliminating:
   $$\frac{dA}{A} = (M^2 - 1)\frac{du}{u}.$$
   For $M < 1$, speeding up ($du > 0$) needs $dA < 0$ (converge); for $M > 1$, it needs
   $dA > 0$ (diverge). At $M = 1$, $dA = 0$: sonic speed can only occur at the minimum
   area. This one line is the reason for the bell.
4. *Area-Mach relation.* Write $\rho u A = \rho^* a^* A_t$ and substitute the ratios from
   step 2 with $M = 1$ at the throat; this gives the $A/A_t$ formula above.
5. *Choked mass flow.* $\dot m = \rho^* a^* A_t$ with $\rho^* = \rho_c(2/(\gamma+1))^{1/(\gamma-1)}$,
   $a^* = \sqrt{2\gamma RT_c/(\gamma+1)}$ and $\rho_c = p_c/(RT_c)$ gives
   $\dot m = p_cA_t\,\Gamma/\sqrt{RT_c}$, i.e. $c^* = p_cA_t/\dot m = \sqrt{RT_c}/\Gamma$.
   The flow is choked when $p_a/p_c$ is below the critical ratio
   $(2/(\gamma+1))^{\gamma/(\gamma-1)}$ (0.564 for $\gamma$ = 1.2, 0.528 for air); every
   rocket is far below it.
6. *Thrust coefficient.* $F = \dot m u_e + (p_e - p_a)A_e$; with $u_e$ from chapter 3 and
   $\dot m$ from step 5, dividing by $p_cA_t$ gives $C_F$.
7. *Best expansion.* $\partial F/\partial A_e$ at fixed $p_c$, $A_t$: the change in momentum
   thrust, $\dot m\,du_e = -A_e\,dp_e$ (from the Euler equation integrated across the
   last slice), cancels against $A_e\,dp_e$ from the pressure term, leaving
   $dF = (p_e - p_a)\,dA_e$. Thrust rises with $A_e$ while $p_e > p_a$ and falls once
   $p_e < p_a$: the maximum is at $p_e = p_a$.
8. *Over-expansion and separation.* The isentropic solution assumes the flow stays attached
   to the wall. When $p_e$ is well below $p_a$, the adverse pressure gradient separates the
   boundary layer. Two published empirical criteria: the Summerfield criterion, separation
   when wall pressure falls to roughly 0.25 to 0.4 of ambient (as summarised in NASA
   SP-8120 [15]); and Schmucker's criterion
   $p_{\text{sep}}/p_a = (1.88\,M_{\text{sep}} - 1)^{-0.64}$ [24]. Both are
   `recalled, not re-read` in this session (see O4.2).

## 4.4 Model for the simulation

**Inputs and ranges** (defaults in bold):

- Chamber pressure $p_c$: 10 to 300 bar (**100 bar**).
- Chamber temperature $T_c$: 2,500 to 3,800 K (**3,500 K**).
- Ratio of specific heats $\gamma$: 1.10 to 1.40 (**1.20**); presets 1.20 to 1.26 by
  propellant (chapter 3 interim table, pending the CEA run).
- Exhaust molar mass $M$: 8 to 30 g/mol (**22 g/mol**).
- Throat area $A_t$: 0.001 to 0.2 m² (**0.01 m²**, a 113 mm diameter throat).
- Area ratio $\varepsilon$: 1.5 to 250 (**16**).
- Ambient pressure $p_a$: 0 to 101,325 Pa (**101,325 Pa**). Optionally an altitude
  slider mapped to the U.S. Standard Atmosphere 1976 (not researched here; chapter 11/12
  dossier).

**Computation.**

1. $c^*$, $\dot m = p_cA_t/c^*$.
2. Exit Mach $M_e$: solve the area-Mach relation on the supersonic branch for
   $\varepsilon$ (Brent or Newton on $M \in (1, 50]$; bracket is safe). For the drawn
   profile also solve the subsonic branch upstream of the throat.
3. $p_e$, $T_e$, $\rho_e$, $u_e = M_e\sqrt{\gamma RT_e}$.
4. $F = \dot m u_e + (p_e - p_a)A_e$; $C_F = F/(p_cA_t)$; $I_{sp} = F/(\dot m g_0)$.
5. Regime label: $p_e/p_a > 1.05$ "under-expanded", 0.95 to 1.05 "matched", below that
   "over-expanded"; "flow separates" when $p_e/p_a$ is below the Summerfield value 0.4
   (or Schmucker's value, if the designer prefers one rule; see O4.2).
6. When separated: show the separation point at the area ratio $\varepsilon_{\text{sep}}$
   where the isentropic wall pressure equals the criterion pressure, and estimate thrust
   by treating the nozzle as if it ended there (the separated part is assumed to sit at
   ambient pressure and contribute nothing). Label the readout "estimate". This is a
   standard first-order approximation, not a prediction of side loads.
7. Profile along the nozzle (for the graphs): for a set of stations with known $A(x)/A_t$,
   compute $M$, $p/p_c$, $T/T_c$, $\rho/\rho_c$, $u$.

**Test cases** (`derived`, computed with the script in the appendix; 4 significant
figures; $R_u$ = 8.314462618, $g_0$ = 9.80665, $p_{a,\text{SL}}$ = 101,325 Pa):

| Case | Inputs | Exit Mach | $p_e/p_c$ | $C_F$ vac | $C_F$ SL | Other |
|---|---|---|---|---|---|---|
| TC1 | $\gamma$ 1.2, $\varepsilon$ 16, $p_c$ 100 bar, $T_c$ 3,500 K, $M$ 22 g/mol, $A_t$ 0.01 m² | 3.604 | 6.770 × 10⁻³ ($p_e$ = 67,700 Pa; $p_e/p_a$ = 0.6682, attached by both criteria) | 1.797 | 1.635 | $c^*$ = 1,773 m/s; $\dot m$ = 56.39 kg/s; $F_{vac}$ = 179.7 kN; $F_{SL}$ = 163.5 kN; $I_{sp,vac}$ = 325.0 s; $I_{sp,SL}$ = 295.7 s; $u_e$ = 2,995 m/s; $T_e/T_c$ = 0.4349 |
| TC2 | as TC1 but $\varepsilon$ 165 (Merlin-Vacuum-like ratio, generic gas) | 5.257 | 3.518 × 10⁻⁴ ($p_e$ = 3,518 Pa) | 1.983 | 0.3113 (ideal model; invalid, flow separates) | $F_{vac}$ = 198.3 kN, $I_{sp,vac}$ = 358.6 s; at SL: Summerfield (0.4 $p_a$) separation at $\varepsilon_{sep}$ = 23.80 ($M$ 3.879), truncated estimate $C_F$ = 1.597, $F$ = 159.7 kN, $I_{sp}$ = 288.7 s; Schmucker separation at $\varepsilon_{sep}$ = 29.84 ($M$ 4.035, $p_{sep}/p_a$ = 0.2993), estimate $C_F$ = 1.556, $F$ = 155.6 kN, $I_{sp}$ = 281.5 s |
| TC3 | air check: $\gamma$ 1.4, $M_e$ = 2 | 2.000 | 0.1278 | — | — | $A/A_t$ = 1.6875, $T/T_0$ = 0.5556, $\rho/\rho_0$ = 0.2300 (matches the standard tabulated values for $M$ = 2, $\gamma$ = 1.4, cf. NACA 1135 table [12]) |
| TC4 | as TC1 but $p_c$ 70 bar | 3.604 | 6.770 × 10⁻³ ($p_e$ = 47,390 Pa) | 1.797 | 1.566 | $\dot m$ = 39.47 kg/s; $F_{SL}$ = 109.6 kN; $I_{sp,SL}$ = 283.1 s. Same nozzle, lower chamber pressure: sea-level performance drops, vacuum $C_F$ unchanged |
| TC5 | as TC1 but $\varepsilon$ 40 | 4.239 | 2.087 × 10⁻³ ($p_e/p_a$ = 0.2060) | 1.884 | 1.479 (ideal; separated by both criteria: Schmucker $p_{sep}/p_a$ = 0.2886 at this $M_e$) | $I_{sp,vac}$ = 340.8 s |
| TC6 | matched expansion at sea level, $\gamma$ 1.2, $p_c$ 100 bar | 3.391 | $p_e = p_a$ | — | 1.643 | $\varepsilon$ = 11.75; compare TC1 (1.635): a 16:1 bell is slightly over-expanded at sea level for 100 bar |
| TC7 | throat state, $\gamma$ 1.2 | 1 | 0.5645 | — | — | $T^*/T_c$ = 0.9091, $\rho^*/\rho_c$ = 0.6209, $\Gamma(1.2)$ = 0.6485, $\Gamma(1.4)$ = 0.6847; $C_F$ limit as $\varepsilon\to\infty$ in vacuum, $\gamma$ 1.2: 2.247 |

Profile check for TC1 (stations by area ratio; $u$ in m/s):

| $A/A_t$ | branch | $M$ | $p/p_c$ | $T/T_c$ | $\rho/\rho_c$ | $u$ |
|---|---|---|---|---|---|---|
| 4 | subsonic | 0.1498 | 0.9866 | 0.9978 | 0.9889 | 188.6 |
| 1 | throat | 1.000 | 0.5645 | 0.9091 | 0.6209 | 1,201 |
| 2 | supersonic | 2.055 | 0.1208 | 0.7031 | 0.1718 | 2,171 |
| 8 | supersonic | 3.122 | 0.01687 | 0.5064 | 0.03331 | 2,799 |
| 16 | supersonic | 3.604 | 0.006770 | 0.4349 | 0.01557 | 2,995 |

$C_F$ against ambient pressure (TC1 engine vs TC2 engine, ideal attached flow, `derived`):
at $p_a$ = 101,325 / 50,000 / 10,000 / 0 Pa: $\varepsilon$ 16 gives 1.635 / 1.717 / 1.781 /
1.797; $\varepsilon$ 165 gives 0.311 (invalid, separated) / 1.158 (still separated by
Summerfield: $p_e/p_a$ = 0.070) / 1.818 / 1.983. In the ideal attached-flow model the
crossover, where the big nozzle overtakes the small one, is at $p_a$ = 12,490 Pa
($C_F$ = 1.777 for both). The big nozzle's flow is attached only below
$p_a$ = 8,795 Pa by the Summerfield 0.4 rule, or below 14,236 Pa by Schmucker's rule, so
near the crossover the two criteria disagree; the simulation should show the separated
estimate wherever its chosen criterion says so. The picture for the page: the small bell
wins in thick air, the big bell wins in thin air, and they swap at roughly a tenth of an
atmosphere for this engine (`derived`).

## 4.5 What the model leaves out

- **Frozen, constant-$\gamma$ gas.** Real exhaust recombines as it cools, adding a few
  percent of exhaust speed; $\gamma$ and $M$ vary along the nozzle. Matters when comparing
  with data sheets.
- **Divergence and boundary layers.** A real bell's exit flow is not perfectly axial, and
  the wall boundary layer carries less momentum; real $C_F$ is typically a percent or two
  below the ideal. A conical nozzle with half-angle $\alpha$ loses the factor
  $(1+\cos\alpha)/2$ (about 1.7 % at 15°); bells are contoured to reduce this. (Standard
  result; SP-8120 [15] covers nozzle contours, `recalled, not re-read`.)
- **Separation and side loads.** The model flags separation with an empirical rule and
  gives a first-order thrust estimate. Real separation is unsteady, can reattach
  ("restricted shock separation"), and produces side loads; the model says nothing about
  those.
- **Plume.** Shock diamonds and plume shape are drawn qualitatively from $p_e/p_a$; the
  model does not solve the external jet.
- **Chamber.** The chamber is treated as a stagnation reservoir. Real chambers have a
  finite contraction ratio and a small pressure loss from accelerating the gas before the
  throat.
- **Heat.** No heat transfer to the wall (chapter 7).

## 4.6 Prediction prompt

"You make the bell of a rocket nozzle longer and wider, keeping everything else the same.
What happens to the thrust at sea level?"

- A. It always goes up: more nozzle, more push.
- B. It always goes down: the gas has further to travel.
- **C. It goes up at first, then down.** (correct)
- D. Nothing: thrust is set in the chamber.

Why A is tempting: in vacuum it is true (thrust keeps rising, with diminishing returns),
and "bigger is better" holds for most hardware we know.

## 4.7 Check-yourself questions

1. *Why can't you get a faster exhaust by simply making the nozzle converge to a very small
   exit?*
   A converging nozzle can only bring the gas up to the speed of sound, at its narrowest
   point. To go supersonic the channel must widen after the throat; squeezing harder just
   chokes the flow at Mach 1.
2. *An engine's exhaust leaves at 0.3 atmospheres. Is it better suited to sea level or to
   high altitude, and what would you change for sea level?*
   Altitude: at sea level it is over-expanded (exit pressure well below the 1 atm
   outside, and near the point where the flow may separate). For sea level, shorten the bell
   (smaller area ratio) or raise the chamber pressure, so the exit pressure is closer to
   1 atm.
3. *Falcon 9's second-stage engine is a vacuum version of the first-stage Merlin. Why
   does the second-stage version have a nozzle exit 165 times its
   throat area, far larger than the first stage's?*
   It only ever fires in near-vacuum, where a wider bell always adds thrust and exhaust
   speed and there is no outside air to make the flow separate; the limit is the weight
   and length of the bell, not the atmosphere.

## 4.8 Fact table

| # | Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|---|
| 4.1 | Rocket nozzle flow and thrust equations (choked $\dot m$, area ratio, $T_e$, $p_e$, $V_e$, $F$) | — | — | NASA Glenn "Thrust Equations Summary" | [4] | verified |
| 4.2 | Isentropic flow tables | — | — | NACA Report 1135 (Ames Research Staff, 1953) | [12] | recalled, not re-read (equations independently verified via [4] and TC3) |
| 4.3 | F-1 nozzle area ratio | 16:1 (tube-wall section to 10:1, then a nozzle extension) | — | Saturn V F-1 | [6] p. 20; [7] p. 4-4 | verified |
| 4.4 | F-1 chamber pressure | 1,100 psi (7.58 MPa) | psi | design value | [6] p. 19 | verified (SI derived) |
| 4.5 | Merlin Vacuum nozzle expansion ratio | 165:1 | — | Falcon 9 second stage, fixed nozzle, 2021 guide | [5] p. 8 | verified |
| 4.6 | Merlin 1D (sea-level) expansion ratio | — | — | not in [5] | — | unverified: do not print |
| 4.7 | RS-25 nozzle area ratio | 69:1 | — | SLS RS-25 | NASA SLS RS-25 fact sheet [18]; L3Harris RS-25 spec sheet [20] | recalled, not re-read |
| 4.8 | RL10B-2 nozzle area ratio | 285:1 (with nozzle extension deployed) | — | Delta IV upper stage | L3Harris RL10 spec sheet [19] | recalled, not re-read |
| 4.9 | Other RL10 variants (A-4-2, C-1, C-3) | — | — | ratios differ by variant; I did not trust my memory of them | [19] | unverified: do not print |
| 4.10 | Raptor expansion ratio | — | — | SpaceX has not published one in a document I could read | — | unverified: do not print |
| 4.11 | Summerfield separation criterion | wall pressure ≈ 0.25 to 0.4 × ambient at separation | — | empirical | NASA SP-8120 [15] | recalled, not re-read |
| 4.12 | Schmucker separation criterion | $p_{sep}/p_a = (1.88M - 1)^{-0.64}$ | — | empirical, from overexpanded-nozzle tests | [24] | recalled, not re-read |
| 4.13 | Critical (choking) pressure ratio | 0.5645 ($\gamma$ 1.2); 0.5283 ($\gamma$ 1.4) | — | | — | derived |
| 4.14 | All test cases in 4.4 | see tables | | | — | derived |

## 4.9 Sources (chapter 4)

Uses [4], [5], [6], [7], [12], [15], [18], [19], [20], [21], [24] in the combined list.

## 4.10 Open questions

- **O4.1** Real expansion ratios other than F-1 (16:1) and Merlin Vacuum (165:1) are
  recalled. The page can make its point with just those two verified ratios plus the
  generic simulation; RS-25 69:1 and RL10B-2 285:1 should be printed only after someone
  opens the NASA/L3Harris sheets [18]–[20].
- **O4.2** Separation criteria: I recall SP-8120 [15] discussing the Summerfield-type
  criterion (about 0.25 to 0.4 of ambient) and Schmucker's correlation coming from his
  1973 TU München reports, available in NASA translation (NASA TM-77396, "Flow processes
  in overexpanded chemical rocket nozzles. Part 1: Flow separation", which I believe is
  NTRS 19840011402 [24]; the search result pointed there but I could not open it). Check
  both, then choose one criterion for the simulation; I suggest Schmucker (it depends on
  Mach number and gives the more conservative, i.e. later, separation for high-Mach bells;
  see TC2: ε 29.8 vs 23.8).
- **O4.3** The prose says "Mach 3 to 4 at the exit of a sea-level engine" and "less than
  half its chamber temperature, a hundredth of its chamber pressure": these come from the
  model (TC1: Mach 3.60, $T_e/T_c$ 0.43, $p_e/p_c$ 0.0068), not from a named engine. Keep
  them framed as typical.
- **O4.4** "Vacuum engines are not test-fired at sea level with their full nozzles"
  because of separation loads is a reasonable general statement; I have no primary source
  for a specific engine. Soften to "usually cannot be" or source it.
- **O4.5** The prose and question 3 call the second-stage engine "a vacuum version of the
  Merlin", which is how [5] names it (Merlin Vacuum, MVac). I did not read an explicit
  statement of which parts are shared with Merlin 1D, so the page should not claim more.

---

# Sources (combined, numbered)

"Read" means I opened the document in this session. "Not opened" means I found the
document's address by search but could not open it after fetching was switched off; facts
from it are `recalled, not re-read`.

1. NIST, CODATA Internationally Recommended Values of the Fundamental Physical Constants,
   ASCII table, https://physics.nist.gov/cuu/Constants/Table/allascii.txt. Read. Used for
   $g_n$ = 9.806 65 m s⁻² (exact). (The value page `physics.nist.gov/cgi-bin/cuu/Value?gn`
   failed to load twice.)
2. NASA Glenn Research Center, Beginner's Guide to Rockets, "Rocket Thrust Equation",
   https://www.grc.nasa.gov/www/k-12/airplane/rockth.html. Read. Thrust equation, no
   free-stream momentum term for a rocket.
3. NASA Glenn Research Center, "Specific Impulse",
   https://www.grc.nasa.gov/www/k-12/airplane/specimp.html. Read. Definition of $I_{sp}$
   (page rounds $g_0$ to 9.8 m/s²).
4. NASA Glenn Research Center, Beginner's Guide to Aeronautics, "Thrust Equations
   Summary", https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/thrust-equations-summary/.
   Read. Choked mass flow, area-Mach relation, exit $T$, $p$, $V$, thrust.
5. SpaceX, Falcon User's Guide, September 2021,
   https://www.spacex.com/media/falcon-users-guide-2021-09.pdf. Read (first ~100k
   characters of 158k). Merlin 1D thrust (pp. 7–9), Merlin Vacuum thrust and 165:1 nozzle
   (pp. 8–9), Falcon 9 engine counts and propellants. No Isp or stage masses found.
6. Biggs, Robert (Pratt & Whitney Rocketdyne), "Rocketdyne F-1 Saturn V First Stage
   Engine", in *Remembering the Giants: Apollo Rocket Propulsion Development* (NASA
   Monographs in Aerospace History), 2009, NTRS 20100027316,
   https://ntrs.nasa.gov/api/citations/20100027316/downloads/20100027316.pdf. Read.
   F-1 thrust history, Isp 265 s, chamber pressure 1,100 psi, MR 2.27, 16:1 nozzle
   (pp. 19–20).
7. NASA Marshall Space Flight Center, *Saturn V Flight Manual SA-503* (MSFC-MAN-503),
   1968, https://www.nasa.gov/wp-content/uploads/static/history/afj/ap08fj/pdf/sa503-flightmanual.pdf.
   Read (about 300k of 500k characters). Stage weights (p. 1-6, pp. 4-1, 5-1, 6-1),
   propellant weight summaries (figs. 2-21 to 2-23), F-1 nozzle 10:1/16:1 (p. 4-4), tank
   volumes (fig. 5-1, pp. 6-14, 6-16), J-2 mixture ratio 5.0 (p. 2-15).
8. Orloff, Richard W., *Apollo by the Numbers: A Statistical Reference*, NASA SP-2000-4029,
   "Launch Vehicle/Spacecraft Key Facts",
   https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_18-11_Launch_Vehicle-Spacecraft_Key_Facts.htm.
   Read. Apollo 11 F-1 rated thrust 1,522,000 lbf at sea level; S-IC dimensions.
9. NASA MSFC, *Saturn V Launch Vehicle Flight Evaluation Report, AS-507, Apollo 12
   Mission*, 1970,
   https://www.nasa.gov/wp-content/uploads/static/history/afj/ap12fj/pdf/a12-saturn-v-fer.pdf.
   Read (OCR text; Table 5-1 is garbled and was not used). Vehicle mass at ignition and at
   orbit insertion (p. xxv); S-IVB Table 7-1; S-IC propellant mass history Table 5-2.
10. Zimmerman, Arthur V., "Launch Vehicles", chapter 11 of *Exploring in Aerospace
    Rocketry*, NASA TM X-52398, NASA Lewis Research Center, 1966–67, NTRS 19680010821,
    https://ntrs.nasa.gov/api/citations/19680010821/downloads/19680010821.pdf. Read.
    Orbital speed 25,750 ft/s, ideal velocity needed ≈ 30,000 ft/s, losses ≈ 4,000 ft/s,
    single-stage example (pp. 7–13).
11. MacKay, John S., and Weber, Richard J., *Performance Charts for Multistage Rocket
    Boosters*, NASA TN D-582, 1961, NTRS 20020060129,
    https://ntrs.nasa.gov/api/citations/20020060129/downloads/20020060129.pdf. Read.
    Earth-rotation benefit 1,550 ft/s for due-east launch from Cape Canaveral.
12. Ames Research Staff, *Equations, Tables, and Charts for Compressible Flow*, NACA
    Report 1135, 1953, https://ntrs.nasa.gov/citations/19930091059 (NASA-hosted PDF:
    https://www.nasa.gov/wp-content/uploads/2023/03/equations-tables-charts-compressibleflow-report-1135.pdf).
    Not opened. Isentropic tables (cross-check for TC3).
13. Gordon, Sanford, and McBride, Bonnie J., *Computer Program for Calculation of Complex
    Chemical Equilibrium Compositions and Applications*, NASA RP-1311, 1994 (Part I) and
    1996 (Part II), https://ntrs.nasa.gov/citations/19950013764. Not opened. The method
    behind all theoretical propellant performance; frozen vs. shifting equilibrium.
14. Huzel, Dieter K., and Huang, David H., *Design of Liquid Propellant Rocket Engines*,
    NASA SP-125, 2nd ed., 1971 (1st ed. 1967), https://ntrs.nasa.gov/citations/19710019929.
    Not opened. Suggested citable NASA cross-check for chapter 3 performance figures.
15. NASA, *Liquid Rocket Engine Nozzles*, NASA SP-8120 (Space Vehicle Design Criteria),
    1976, https://ntrs.nasa.gov/citations/19770009165. Not opened. Flow separation
    criteria, nozzle contours.
16. NIST Chemistry WebBook, SRD 69, "Thermophysical Properties of Fluid Systems",
    https://webbook.nist.gov/chemistry/fluid/. Not opened. Boiling points and liquid
    densities of O₂, H₂, CH₄.
17. NIST (Bruno, T. J., et al.), "Thermophysical Properties Measurements and Models for
    Rocket Propellant RP-1: Phase I",
    https://www.nist.gov/publications/thermophysical-properties-measurements-and-models-rocket-propellant-rp-1phase-i.
    Not opened. RP-1 density.
18. NASA, "RS-25 Engine" SLS fact sheet, 2015,
    https://www.nasa.gov/wp-content/uploads/2020/09/final_sls_rs25_fact_sheet_508_07312015.pdf.
    Not opened. RS-25 area ratio.
19. L3Harris (Aerojet Rocketdyne), RL10 specification sheet, 2024,
    https://www.l3harris.com/sites/default/files/2024-01/AJRD-LHX_RL10_SpecSheet_CMYK_APPROVED_011024.pdf.
    Not opened. RL10 variant area ratios.
20. L3Harris (Aerojet Rocketdyne), RS-25 specification sheet, 2023,
    https://www.L3Harris.com/sites/default/files/2023-07/AJRD-LHX_RS-25_SpecSheet_CMYK_061423_APPROVED.pdf.
    Not opened. RS-25 cross-check.
21. NASA Glenn Research Center, Beginner's Guide to Aeronautics, "Isentropic Flow" and
    "Interactive Nozzle",
    https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/isentrop and
    https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/nozzle. Not opened. Readable
    companions for the derivation layer; the nozzle simulator is a useful reference
    implementation to compare against.
22. (Not a source to cite.) Sutton, G. P., and Biblarz, O., *Rocket Propulsion Elements*,
    9th ed., Wiley, 2017, Table 5-5: where my interim chapter 3 values come from, from
    memory. Textbook, not freely readable; replace with a CEA run.
23. NASA Glenn Research Center, "Chemical Equilibrium with Applications" (CEA program page),
    https://www.nasa.gov/glenn/research/chemical-equilibrium-with-applications. Not opened.
    The tool to regenerate the chapter 3 table.
24. Schmucker, R. H., *Flow Processes in Overexpanded Chemical Rocket Nozzles. Part 1:
    Flow Separation*, NASA TM-77396 (translation of TU München report TB-7, 1973), believed
    to be NTRS 19840011402, https://ntrs.nasa.gov/citations/19840011402. Not opened;
    identification of the NTRS record is itself unconfirmed. Separation criterion.

Not used, deliberately: Wikipedia and its mirrors, Purdue course pages, Scribd uploads,
enthusiast sites. The archived SpaceX Falcon 9 pages that used to list Merlin Isp could not
be opened (web.archive.org blocked).

# Appendix: calculation scripts

Run with Python 3 and SciPy. These produced every `derived` number above.

```python
# nozzle.py — chapter 4 (and chapter 1 test case C)
import math
from scipy.optimize import brentq
Ru = 8.314462618; g0 = 9.80665; pa_sl = 101325.0

def area_ratio(M, g):
    return (1/M) * ((2/(g+1)) * (1 + (g-1)/2*M*M))**((g+1)/(2*(g-1)))
def mach_sup(eps, g): return brentq(lambda M: area_ratio(M, g) - eps, 1.0000001, 100)
def mach_sub(eps, g): return brentq(lambda M: area_ratio(M, g) - eps, 1e-9, 0.9999999)
def pr(M, g): return (1 + (g-1)/2*M*M)**(-g/(g-1))   # p/pc
def tr(M, g): return 1/(1 + (g-1)/2*M*M)              # T/Tc
def rr(M, g): return (1 + (g-1)/2*M*M)**(-1/(g-1))   # rho/rhoc
def Gam(g):  return math.sqrt(g) * (2/(g+1))**((g+1)/(2*(g-1)))
def cstar(Tc, Mw, g): return math.sqrt(Ru/Mw*Tc) / Gam(g)

def cf(g, eps, pc, pa):
    Me = mach_sup(eps, g); pepc = pr(Me, g)
    mom = math.sqrt(2*g*g/(g-1) * (2/(g+1))**((g+1)/(g-1)) * (1 - pepc**((g-1)/g)))
    return Me, pepc, mom, mom + pepc*eps, mom + (pepc - pa/pc)*eps  # ..., Cf_vac, Cf(pa)

# TC1: g=1.2, eps=16, pc=100e5, Tc=3500, Mw=0.022, At=0.01
#   mdot = pc*At/cstar; F = Cf*pc*At; Isp = cstar*Cf/g0
# Separation (truncated-nozzle estimate): find eps_sep where pr(mach_sup(eps))*pc
#   equals the criterion pressure (0.4*pa, or pa*(1.88*M-1)**-0.64), then evaluate
#   Cf with eps = eps_sep and the given pa.
```

```python
# chapter 1–3 helpers
import math
g0 = 9.80665; Ru = 8.314462618; lbf = 4.4482216152605; lb = 0.45359237
F1 = 1522000*lbf; mdot_F1 = F1/(265*g0)                 # 6.7702e6 N, 2605 kg/s
SIC_flow = (3099262 + 1328084)*lb/150.7                  # 13,330 kg/s
def dv(ve, m0, mf): return ve*math.log(m0/mf)
def prop_needed(dv, ve, m_pay, k):                       # structure = k * propellant
    R = math.exp(dv/ve); den = 1 + k - R*k
    return (R - 1)*m_pay/den if den > 0 else math.inf
def vrms(T, M): return math.sqrt(3*Ru*T/M)
def ve_ideal(Tc, M, g, pe_pc):
    return math.sqrt(2*g/(g-1)*Ru*Tc/M*(1 - pe_pc**((g-1)/g)))
# Ledger test: exact momentum update per step
#   v_new = (m*v - dm*(v - ve)) / (m - dm);  P_ej += dm*(v - ve)
```

# Summary for the designer

**Solid (verified in primary sources or derived from them):** the thrust and specific
impulse definitions (NASA Glenn), $g_0$ (NIST), F-1 thrust, 265 s Isp, 1,100 psi,
MR 2.27 and 16:1 nozzle (NASA/Rocketdyne), the derived F-1 mass flow (about 2.6 t/s per
engine at about 2.6 km/s), Saturn V stage weights and propellant loads (SA-503 flight
manual), Apollo 12 mass at ignition and at orbit insertion (21.6 : 1), J-2 Isp 428.9 s
with flows (Apollo 12 FER), Merlin 1D and MVac thrust and the 165:1 MVac nozzle (SpaceX
2021 guide), NASA's 1960s figure of about 30,000 ft/s ideal velocity to orbit, all the
nozzle mathematics and every simulation test case.

**Shaky:** chapter 3's theoretical propellant table (flame temperatures, molar masses,
$\gamma$, $c^*$, Isp), which is recalled and partly inconsistent; NIST densities and
boiling points (recalled, almost certainly right, one lookup each to confirm); RS-25 and
RL10 expansion ratios; the separation criteria and their sources; whether the F-1's 265 s
is sea level.

**Do not print:** any Merlin or Raptor specific impulse; Merlin 1D or Raptor expansion
ratio; Falcon 9 stage masses; a gravity/drag/steering breakdown of the Δv to orbit; the
chapter 3 table values as sourced figures before a CEA run; RL10 variant ratios other than
B-2 (and B-2 only after checking).
