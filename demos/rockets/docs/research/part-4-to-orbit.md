# Research dossier — Part IV: chapters 11 (`staging`) and 12 (`to-orbit`)

Research date: 7 December 2026. One source list serves both chapters (it is at the end of
chapter 12, section 12.9, numbered S1, S2, ...). The ascent model and its test runs are in
Appendix A (code) and Appendix B (printed output).

## How to read the status labels

- `verified`: I read the figure myself in the source (a page fetched during this research).
- `derived`: I computed it; the computation is shown or is in the appendix script.
- `recalled, not re-read`: I know the figure from the named primary document, but I could
  not open that document during this research (page fetching was switched off part-way, by
  the coordinator's instruction). The document, page and table are named so it can be
  checked. **The page must not print these until someone checks them.**
- `unverified`: could not confirm at all. Must not be printed.
- `model`: an output of the simulation model in Appendix A. It may be printed as "in this
  model", never as a fact about the real rocket.

Two caveats that apply throughout:

1. **SpaceX does not publish Falcon 9 stage dry masses, propellant loads or specific
   impulse.** Its user's guide says that mass-to-orbit figures are given on request [S1, p. 11]
   and gives no stage masses at all [S1]. Every Falcon 9 mass split and Isp in this dossier is
   therefore an *estimate* and is labelled so. The Saturn V figures come from NASA's own
   post-flight report and are the ones to use whenever the page needs real stage masses.
2. The Apollo 11 flight evaluation report [S6] was read as an OCR text layer of a scan; a few
   digits were garbled. Figures marked `verified` from [S6] were legible and consistent with
   each other; the garbled ones are listed in Open questions.

---

# Chapter 11 — `staging`: Why do rockets drop pieces of themselves?

## 11.1 Core explanation (draft prose)

### The empty tank problem

Chapter 2 left us with an awkward fact. The speed a rocket can reach depends on the ratio of
its mass when full to its mass when empty, and the dependence is logarithmic: doubling the
ratio adds a fixed amount of speed, no more. Every kilogram of tank, pump and engine is still
on board at the very end, when the rocket is lightest and every kilogram counts most.

Picture the last minute of a single-stage flight. The engines are pushing a structure built to
hold five hundred tonnes of propellant, and the tanks are nearly empty. Most of the mass being
accelerated is now aluminium that has finished its job. Staging is the obvious fix: when a set
of tanks is empty, throw it away, along with the engines that were sized to lift it.

### Same rocket, cut in two

Take a Falcon-9-class rocket in round numbers: about 519 tonnes of propellant, about 30 tonnes
of structure and engines, and 15 tonnes of payload. These masses are my estimates; SpaceX does
not publish them. Give every engine the same exhaust speed, an Isp of 311 seconds.

Flown as one stage that keeps all of its structure, the mass ratio is 563.6/44.6 = 12.6 and
the rocket equation gives about 7.7 km/s. Cut the same hardware into a big lower stage and a
small upper stage, and drop the lower one when it is empty: about 3.9 km/s from the first stage
plus 5.9 km/s from the second, 9.8 km/s in total. Same propellant, same structure, same
engines. Two kilometres per second came from nothing but throwing the right thing away at the
right time.

That difference decides everything. Reaching a low orbit takes roughly 9 to 9.5 km/s of ideal
rocket speed in my ascent model, because gravity and air take their share on the way up. The
single stage cannot get there with any payload at all. The two-stage rocket can.

[[SIM: staging-split. Same masses as above. A slider moves the cut between stage 1 and stage
2 (from "no cut" to a tiny upper stage). The reader should notice that Δv rises steeply from
"one stage" to a sensible split, flattens near the best split, and falls again if the upper
stage is made too small.]]

### How big should each stage be?

If both stages have the same engines and the same ratio of structure to propellant, the best
split is the one that gives each stage the same mass ratio. That makes the lower stage far
heavier than the upper: in the example, about 86 percent of the rocket's mass belongs to stage
1. In practice the upper stage gets the better engine (a bigger nozzle, made for vacuum), so it
pays to make it relatively larger. The optimum is broad: a few percent either way costs little.

Real stages carry remarkably little structure. On Apollo 11, the Saturn V's first stage weighed
2,279 tonnes at ignition, of which 131 tonnes were the stage itself, under 6 percent. The second
stage was about 7.5 percent structure and the third about 9.5 percent [S6, Sec. 20]. The upper
stages are proportionally heavier because their engines, interstages and insulation do not
shrink as fast as their tanks.

### Lifting off: why barely more than 1 g is wasteful

At liftoff the Saturn V's engines pushed with about 34,000 kN [S7, Sec. II] against a weight of
about 28,400 kN [S6, Sec. 20]: a thrust-to-weight ratio of 1.2. A Falcon 9 starts nearer 1.4.

The difference matters because while the rocket climbs, gravity takes 9.8 m/s of speed away
every second. With a thrust-to-weight ratio of 1.2, five sixths of the thrust only holds the
rocket up and one sixth accelerates it. At 1.0 the rocket hovers and burns propellant for
nothing. The longer the early climb takes, the more speed gravity takes. That is gravity loss.

So why not 3? Because engines are heavy, the structure must then take larger loads, and the
air is thick near the ground. An upper stage is different: by the time it lights, the rocket is
already high and moving fast, mostly sideways, so it is no longer fighting gravity head-on. It
can start with a thrust-to-weight ratio below 1. The Saturn V's third stage never reached 0.7 g
during its first burn [S6, Table 4-1].

### Max-Q

The air pushes back with a pressure that grows with density and with the square of speed:
$q = \tfrac12\rho v^2$. Near the ground the rocket is slow; high up the air is thin. In between,
about a minute after launch, $q$ peaks. This is max-Q, the moment of greatest aerodynamic load.
Apollo 11 met it 83 seconds after liftoff at 13.6 km altitude, at 35.2 kPa, about a third of an
atmosphere pressing on the nose [S6, Table 4-1]. SpaceX's sample Falcon 9 timelines put max-Q
at 67 to 74 seconds [S1, p. 66].

Many rockets throttle down through max-Q to keep the load inside the design limit, then throttle
back up. The Saturn V's F-1 engines did not throttle; it shut its centre engine early instead,
to keep the acceleration near 4 g as the stage got light [S7, Sec. II].

### Side by side, or one on top

Stacking stages one on top of another is serial staging. Strapping boosters to the side of a
core, all lit at liftoff, is parallel staging. Parallel stages give enormous thrust at the
ground, when it is most needed, and drop off early.

Most upper stages light only after the lower stage has separated. In between, the propellant
floats forward in its tanks, so small rockets push the stage first to settle it: the Saturn V
used ullage rockets for exactly this [S7, Sec. I]. Falcon 9 releases its stages with latches
and four pneumatic pushers [S1, p. 9]. Hot staging skips the pause: the upper stage lights while
still attached, and its exhaust escapes through an open structure between the stages. No
propellant settling is needed, and no speed is lost to a coasting gap. Soyuz has always done
this for its upper stage, and SpaceX's Starship does it too.

### What reuse costs

Bringing a first stage back means not burning all of its propellant on the way up. The booster
keeps a reserve for turning around, slowing for re-entry and landing, and carries legs and fins.
All of that is mass that does not become upper-stage speed. In my model, keeping back 12 percent
of the first stage's propellant cuts the payload to a 200 km orbit from about 24 tonnes to about
17 tonnes. That is the price of reuse, paid in payload, and repaid by flying the same booster
again.

### The budget

[[SIM: dv-budget. The reader builds a two-stage rocket: stage masses, Isp at sea level and in
vacuum, thrust, payload. The page shows each stage's ideal Δv, then flies the rocket with the
chapter-12 integrator and splits that ideal Δv into: speed you end with, gravity loss, drag
loss, steering loss, plus Earth's free 408 m/s. Notice: gravity loss is the big one (about
1.7 km/s), drag is tiny for a large rocket (tens of m/s), and a low liftoff thrust-to-weight
makes the gravity bar grow fast.]]

(Prose word count, excluding SIM notes: about 1,050.)

## 11.2 The one equation

For a rocket of $N$ stages fired one after another,

$$\Delta v_\text{ideal} \;=\; \sum_{i=1}^{N} v_{e,i}\,\ln\frac{m_{0,i}}{m_{f,i}}$$

- $\Delta v_\text{ideal}$: the speed the stages could add with no gravity and no air (m/s). The
  readout "ideal Δv".
- $v_{e,i} = g_0\,I_{sp,i}$: effective exhaust speed of stage $i$ (m/s), set by the reader's
  Isp control; $g_0 = 9.80665$ m/s².
- $m_{0,i}$: mass when stage $i$ lights: this stage full plus everything above it (kg).
- $m_{f,i}$: mass when stage $i$ burns out: the same minus stage $i$'s propellant (kg).
  The stage's empty mass is then dropped before stage $i+1$ lights, which is the whole point.

The sim then shows the flown budget:
$\Delta v_\text{ideal} = v_\text{final, rel. ground} + \Delta v_\text{gravity} + \Delta v_\text{drag} + \Delta v_\text{steering} - (\text{small centrifugal term})$,
with Earth's rotation added on top (section 11.4).

## 11.3 Derivation layer

**Per stage.** During stage $i$'s burn the rocket equation of chapter 2 applies unchanged,
$\Delta v_i = v_{e,i}\ln(m_{0,i}/m_{f,i})$. Dropping a stage changes the mass without changing
velocity (the separation impulse is negligible), so the next stage starts at the speed the last
one reached, with a new, smaller $m_{0,i+1} = m_{f,i} - m_{s,i}$, where $m_{s,i}$ is stage $i$'s
structural (dry) mass. Adding the burns gives the sum.

**Why staging wins.** One stage with total structure $m_s = \sum m_{s,i}$ and propellant
$m_p = \sum m_{p,i}$ ends at $m_\text{pay} + m_s$. With stages, the final mass of each burn excludes
the structure already dropped. Each log term has a smaller denominator than the single-stage
equivalent would allow, so the sum is larger whenever $m_{s,i} > 0$. With no structure at all
($m_s = 0$) staging gains nothing: the sum of logs telescopes to $\ln(m_0/m_\text{pay})$.

**Optimal split (equal $v_e$, equal structural fraction).** Let
$\varepsilon = m_s/(m_s + m_p)$ be the same for every stage, and $R_i = m_{0,i}/m_{f,i}$. The payload
fraction of stage $i$ is
$\lambda_i = m_{0,i+1}/m_{0,i}$, and one can show $R_i = 1/(\varepsilon + (1-\varepsilon)\lambda_i)$.
Maximise $\sum \ln R_i$ subject to $\prod \lambda_i = m_\text{pay}/m_0$ fixed. The symmetric
Lagrange conditions give all $\lambda_i$ equal, hence all $R_i$ equal:

$$R = \frac{1}{\varepsilon + (1-\varepsilon)\,(m_\text{pay}/m_0)^{1/N}}, \qquad \Delta v = N v_e \ln R .$$

Assumptions: same $v_e$ and $\varepsilon$ in every stage; the payload ratio is fixed; ideal Δv
only (losses ignored). With different $v_e$, the stage with the higher $v_e$ should carry a
larger share of the Δv. (Check: with $\varepsilon = 0.06$, $v_e = 311 g_0$, payload 15 t and 548.6 t
of stages, a brute-force search puts 86.0 % of the stage mass in stage 1 and gives mass ratios
4.69 and 4.68, equal as predicted; see 11.4 test case 3.)

**Gravity loss and thrust-to-weight.** Along the flight path, with flight-path angle $\gamma$
above the horizontal, thrust at angle $\alpha$ to the velocity, drag $D$:

$$\dot v = \frac{F}{m}\cos\alpha - \frac{D}{m} - g\sin\gamma .$$

Integrating, $\Delta v_\text{ideal} = \int F/m\,dt = \Delta v + \int g\sin\gamma\,dt + \int D/m\,dt + \int (F/m)(1-\cos\alpha)\,dt$.
During a vertical climb ($\gamma = 90°$) every second costs $g$; with liftoff thrust-to-weight
$n = F/(m g)$, the acceleration is $(n-1)g$, so the fraction of thrust that goes into speed is
$(n-1)/n$: 17 % at $n = 1.2$, 29 % at $n = 1.4$.

**Dynamic pressure.** $q = \tfrac12 \rho v^2$ (Pa), with $\rho$ from the standard atmosphere and $v$
the speed relative to the air. Drag is $D = q\,C_D A$.

## 11.4 Model for the simulation

**Shared integrator.** The Δv-budget sim uses the same 2-D ascent model as chapter 12
(Appendix A, `fly()`), with the default guidance below. Losses are integrated, not assumed.

**Inputs and ranges** (defaults are the Falcon-9-class preset):

| Control | Range | Default | Status of default |
|---|---|---|---|
| Stage 1 propellant | 100–800 t | 405 t | estimate |
| Stage 1 dry mass (incl. interstage) | 5–60 t | 25.6 t | estimate |
| Stage 1 sea-level thrust | 2,000–12,000 kN | 7,686 kN | verified [S1, p. 7] |
| Stage 1 Isp sea level / vacuum | 200–380 s | 282 / 311 s | recalled, not re-read (estimate) |
| Stage 2 propellant | 20–200 t | 114 t | estimate (from 397 s burn [S2] × flow) |
| Stage 2 dry mass | 1–15 t | 4.0 t | estimate |
| Stage 2 vacuum thrust | 200–3,000 kN | 981 kN | verified [S1, p. 9; S2] |
| Stage 2 Isp (vacuum) | 300–460 s | 348 s | recalled, not re-read (estimate) |
| Payload | 0–40 t | 15 t | choice |
| Fairing (dropped at 110 km) | fixed | 1.9 t | estimate |
| Drag: $C_D$, diameter | fixed | 0.5, 3.66 m | $C_D$ estimate; 3.66 m verified [S1, p. 9] |
| Reserve kept in stage 1 for landing | 0–20 % | 0 % | choice (12 % shows reuse cost) |

How the stage-1 thrust is modelled: the mass flow is fixed by the vacuum rating, and thrust
falls with ambient pressure, $F = \dot m g_0 I_{sp}(p)$ with
$I_{sp}(p) = I_{sp,\text{vac}} - (I_{sp,\text{vac}} - I_{sp,\text{SL}})\,p/p_0$. This is the same as
$F = F_\text{vac} - p A_e$ from chapter 4. With 7,686 kN at sea level and Isp 282/311 s, the flow
is 2,779 kg/s and the vacuum thrust 8,476 kN (derived). Stage-1 burn time is then 405,000/2,779 =
145.7 s, which happens to match SpaceX's sample LEO timeline MECO at T+145 s [S1, p. 66].

**Saturn V preset (Apollo 11, AS-506), three stages** (masses in kg; [S6] Sec. 20 unless noted):

| Stage | Dropped mass ("dry") | Propellant burned | Thrust | Isp SL / vac | Status |
|---|---|---|---|---|---|
| S-IC | 167,666 (= mass at S-IC/S-II separation 823,625 − S-II ignition mass 659,626, plus 3,667 kg burned between cut-off and separation) | 2,071,716 (liftoff 2,899,008 − cut-off 827,292) | 34,020 kN at sea level (7,648,000 lbf) [S7, Sec. II] | 261.8 / 313.5 s | masses verified; thrust verified; Isp derived (below) |
| S-II | 55,126 (S-II dry 36,158 + interstage, escape tower, residuals) | 438,000 | 5,071 kN vac (1,140,000 lbf) [S7, Fig. 1-6] | – / 421 s | dry verified; split and propellant estimate; Isp recalled, not re-read |
| S-IVB + payload | 11,273 dry; payload (IU + spacecraft) 48,320 | 106,907 loaded (only ~31 t used to reach parking orbit) | 903 kN (203,000 lbf) [S7, Fig. 1-6] | – / 421 s | dry and propellant verified; payload derived; Isp recalled |

Centre-engine cut-offs: S-IC at 135.2 s (throttle step to 4/5) [S6, Table 4-1]; S-II at 298 s
after its ignition (S-II CECO at 460.6 s range time, ignition about 162.3 s) [S6]. Drag area from a
10.06 m (33 ft) diameter (recalled, not re-read: [S7, Sec. I], stage dimensions figure), $C_D$ 0.5
(estimate). Launch azimuth 72° from 28.6° N gives an in-plane ground speed of 388 m/s (derived).

S-IC flow and Isp (derived): flow $f$ with five engines satisfies
$f \cdot 135.2 + 0.8 f \cdot (161.6-135.2) = 2{,}071{,}716$ kg, so $f = 13{,}253$ kg/s.
$I_{sp,SL} = 34{,}020\text{ kN}/(13{,}253 \cdot 9.80665) = 261.8$ s. Using the flight manual's
thrust near centre-engine cut-off, 9,160,000 lbf [S7, Sec. II], at the same flow gives 313.5 s; that
is an upper bound because the real flow rose during flight. Use these as model parameters, not as
published F-1 Isp values.

**Test cases** (for unit tests; all from Appendix B or the short script in Appendix A.4):

1. Ideal Δv, Falcon-9-class, payload 15 t, fairing ignored, Isp 311 / 348 s:
   stage 1 3,867 m/s; stage 2 6,641 m/s; total 10,508 m/s. With Isp 311 s in both stages:
   3,867 + 5,935 = 9,802 m/s. One stage holding everything (mass ratio 12.637): 7,736 m/s.
   Single-stage payload for 9,802 m/s with the same 519 t of propellant and 29.6 t of structure:
   −7.9 t (impossible).
2. Flown budget, default Falcon-9-class (TEST 1): ideal 9,169 m/s (3,762 + 5,407); final speed
   relative to the ground 7,328; gravity loss 1,765; drag 26; steering 57; centrifugal gain 5;
   books close to 2 m/s. Orbit 290 × 200 km, 8.26 t of stage-2 propellant left.
3. Optimal split, $\varepsilon = 0.06$, $v_e = 311 g_0$, 548.6 t of stages, 15 t payload: best stage-1
   share 0.860, Δv 9,423 m/s, mass ratios 4.692 and 4.682.
4. Saturn V S-IC alone (TEST 6, kick 2.9°): ideal Δv 3,691 m/s; cut-off at 161.6 s, 66.6 km,
   2,824 m/s inertial. The flight report gives 66.1 km and 2,764 m/s at 161.6 s [S6, Sec. 4]:
   the model is 2 % fast, consistent with the Isp upper bound above.
5. Payload capacity to a 200 km perigee in this model (guidance searched over a grid): expendable
   24.2 t; with 8 / 12 / 16 % of stage-1 propellant held back: 19.4 / 17.0 / 14.8 t (±0.2 t).
   For comparison SpaceX lists 22,800 kg to LEO [S2] (orbit not specified on that page).

## 11.5 What the model leaves out

- **Real guidance.** The model's pitch kick and linear upper-stage pitch law are crude. Real
  vehicles use closed-loop guidance that chooses the steering to maximise payload. My numbers for
  gravity loss are therefore a little high, and a better law would carry more payload.
- **Constant drag coefficient.** Real $C_D$ peaks near Mach 1 and changes with angle of attack.
  For a large rocket drag loss is small (tens of m/s) so this hardly matters; for a small rocket
  it matters a lot (drag scales with area, mass with volume).
- **No throttling for max-Q or for g-limits** in the default preset (the Stage class supports
  throttle steps; Saturn V uses them for centre-engine cut-off).
- **No structure or load limits.** The model does not break the rocket at high $q$; the page
  should flag $q$ above about 40 kPa as "beyond what real rockets are designed for" only as a
  qualitative warning, not as a sourced limit.
- **2-D, launch due east.** Out-of-plane motion and launch azimuth are ignored (Earth's rotation
  is projected into the launch plane).
- **Reuse cost** is modelled only as propellant held back; landing legs, grid fins and the
  heavier structure of a reusable stage are not added.

## 11.6 Prediction prompt

*Question:* "Take a rocket and cut it into two stages, using exactly the same tanks, propellant
and engines. Dropping the empty first stage on the way up changes its top speed by..."

- A. Nothing: same fuel, same speed.
- B. A few percent.
- **C. About a quarter more speed.** (correct: 7.7 to 9.8 km/s in the example)
- D. It doubles.

Why A is tempting: it feels like energy bookkeeping, and the propellant is the same; but the
rocket equation charges for every kilogram still on board, and an empty tank is a kilogram you
no longer pay to accelerate.

## 11.7 Check yourself

1. *A rocket with liftoff thrust-to-weight 1.05 and one with 1.5 burn the same propellant. Which
   reaches orbit with more payload, and why?* The 1.5. At 1.05 only 5 % of the thrust accelerates
   the rocket at first; the rest just holds it up, so the climb is slow and gravity takes far more
   speed.
2. *Why can an upper stage have a thrust-to-weight ratio below 1 when a first stage cannot?*
   The first stage must climb straight up from rest against all of gravity. The upper stage is
   already high and moving mostly sideways at several km/s; it only needs to add horizontal speed
   while its path curves, so it does not need to out-push its weight.
3. *Max-Q happens about a minute into the flight, not at liftoff and not at engine cut-off. Why?*
   $q = \tfrac12\rho v^2$: at liftoff $v$ is small; later the air is too thin. The product peaks in
   between, at roughly 11–14 km for these rockets.

## 11.8 Fact table (chapter 11)

| Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|
| Falcon 9 height | 70 | m | both stages, interstage, standard fairing | S1 p. 9; S2 | verified |
| Falcon 9 diameter | 3.66 (S2 says 3.7) | m | both stages | S1 p. 9; S2 | verified |
| Falcon 9 mass | 549,054 | kg | as listed on SpaceX page; does not say whether payload is included | S2 | verified |
| Falcon 9 payload to LEO | 22,800 | kg | expendable implied; orbit not stated | S2 | verified |
| Falcon 9 payload to GTO / Mars | 8,300 / 4,020 | kg | as listed | S2 | verified |
| Merlin sea-level thrust | 854 (user's guide, "up to") / 845 (vehicle page) | kN | per engine | S1 p. 7; S2 | verified; sources disagree |
| Stage 1 sea-level thrust | 7,686 | kN | nine Merlins | S1 p. 7 | verified (S2: "more than 1.7 million lbf") |
| Stage 2 thrust (Merlin Vacuum) | 981 | kN | vacuum | S1 p. 9; S2 | verified |
| Stage 2 burn time | 397 | s | as listed | S2 | verified |
| Stage separation | latches released by helium, 4 pneumatic pushers | – | Falcon 9 | S1 p. 9 | verified |
| Mass-to-orbit numbers | available on request | – | user's guide gives no LEO/GTO masses | S1 p. 11 | verified |
| Max Q (sample timelines) | T+67 (LEO) / T+74 (GTO) | s | table mapping LEO/GTO inferred from table numbering | S1 p. 66 | verified (mapping: see Open questions) |
| Falcon 9 liftoff T/W | 1.43 (no payload) / 1.39 (with 15 t) | – | 7,686 kN / (549,054 kg [+15 t] × g0) | S1, S2 | derived |
| Saturn V liftoff mass | 2,899,008 | kg | Apollo 11, holddown release, actual | S6 Table 20-1 | verified |
| Saturn V S-IC ignition mass | 2,938,315 | kg | actual | S6 Table 20-1 | verified |
| S-IC / S-II / S-IVB dry mass | 130,522 / 36,158 / 11,273 | kg | Apollo 11 actual | S6 Tables 20-1, 20-3, 20-5 | verified |
| S-IC / S-II / S-IVB total at ignition | 2,278,688 / 479,964 / 119,119 | kg | actual (S-II value read as "about") | S6 Tables 20-9, 20-3 | verified (S-II: OCR) |
| Structural fraction S-IC / S-II / S-IVB | 5.7 / 7.5 / 9.5 | % | dry ÷ total at ignition | S6 | derived |
| S-IC sea-level thrust | 7,648,000 lbf = 34,020 kN | – | Saturn V SA-503 nominal, rising to ~9,160,000 lbf at CECO | S7 Sec. II | verified |
| F-1 thrust | 1,522,000 lbf each, 7,610,000 total | lbf | nominal, approximations | S7 Fig. 1-6 | verified |
| F-1 chamber pressure / flow | ~1,150 psi; ~3 t/s per engine | – | SP-4206 narrative | S9 ch. 4 | verified |
| Saturn V liftoff T/W | 1.20 | – | 34,020 kN / (2,899,008 × g0) | S6, S7 | derived |
| S-IC centre engine cut-off purpose | limit acceleration to nominal 3.98 g | – | SA-503 | S7 Sec. II | verified |
| Max acceleration S-IC / S-II / S-IVB burn 1 | 3.94 / 1.82 / 0.69 | g | Apollo 11, total inertial | S6 Table 4-1 | verified |
| Max dynamic pressure, Apollo 11 | 35.2 kPa (3.52 N/cm², 735.2 lbf/ft²) | – | at 83.0 s, 13.6 km | S6 Table 4-1 | verified |
| Max-Q, SA-503 nominal | ~740 lbf/ft² at 1:16.6 | – | prediction | S7 Sec. II | verified |
| Saturn V separation | delayed dual-plane S-IC/S-II; retrorockets on spent stage; ullage rockets | – | SA-503 | S7 Sec. I | verified |
| Ullage motors | S-IC: 4 × 23,000 lbf, 3.75 s (as read); S-IVB: 2 × 3,390 lbf, 3.87 s | – | SA-503 | S7 Sec. I | verified (see Open questions) |
| Soyuz hot staging (upper stage lit before separation, exhaust through open truss) | – | – | Soyuz LV | S13 | recalled, not re-read |
| Starship hot staging, first flown on Flight 2 (18 Nov 2023) | – | – | SpaceX | S16 | recalled, not re-read |
| Falcon 9 GTO: 5.5 t (reusable) vs 8.3 t (expendable) | – | t | SpaceX capabilities sheet | S12 | recalled, not re-read; do not print |
| Shuttle main engines throttled down through max-Q | – | – | Shuttle ascent | S15 | recalled, not re-read; no numbers |
| Model: payload capacity, expendable / 12 % reserve | 24.2 / 17.0 | t | 200 km perigee, this model | App. A | model |


## 11.9 Sources

See the combined list in section 12.9.

## 11.10 Open questions (chapter 11)

- **Falcon 9 stage masses and Isp** are not published by SpaceX. All splits here are estimates
  tuned so that the model's expendable LEO capacity (24.2 t to a 200 km perigee) lands near
  SpaceX's 22,800 kg [S2]. The page should say "Falcon-9-class, estimated".
- **Merlin thrust**: 854 kN per engine and 7,686 kN total in the 2021 user's guide [S1, p. 7]
  against 845 kN per engine on the current vehicle page [S2]. I would print the user's guide
  figure with its date because it is a formal document and gives both the per-engine and total
  numbers; or print "about 7.6–7.7 MN" with both sources. A newer user's guide (May 2025) exists
  at `https://www.spacex.com/assets/media/falcon-users-guide-2025-05-09.pdf` but I could not read
  it [S18].
- **Falcon 9 "mass 549,054 kg"** on the vehicle page does not say whether payload is included.
- **Vacuum thrust of stage 1**: I recall an older SpaceX page giving 8,227 kN (vacuum) and Isp of
  282 s / 311 s for Merlin 1D; the current page shows neither, so the model's 8,476 kN is derived
  from 7,686 kN × 311/282 and is internally consistent but not a SpaceX figure.
- **Reuse cost**: SpaceX's own expendable-versus-reusable figures (e.g. the GTO numbers in its
  capabilities sheet [S12], and statements by Elon Musk) could not be read during this research.
  Do not print a SpaceX percentage. The model's 12 %-reserve result (24.2 → 17.0 t) can be
  printed as a model result.
- **Saturn V ullage/retro rockets**: the fetched summary of [S7] attributes "4 ullage rockets of
  23,000 lb, 3.75 s" to the S-IC. From memory the S-II ullage rockets sat on the S-II aft
  interstage and the S-IC carried retrorockets; the attribution should be checked on the page of
  [S7] Sec. I before any of these numbers is printed.
- **[S6] OCR**: the S-IC OECO speed (2,764 m/s, last digit uncertain) and the S-II/S-IVB stage
  masses at separation were partly garbled. I avoided printing anything that depends on the
  S-II cut-off mass. The S-IVB stack mass at ignition used for the model (~166.5 t, from 367,000 lb
  in [S8], OCR) is consistent with the S-IVB loads but is not printable.

---

# Chapter 12 — `to-orbit`: What does it take to stay up?

## 12.1 Core explanation (draft prose)

### Throwing a ball very hard

Throw a ball sideways and it falls to the ground a few metres away. Throw it harder and it lands
farther off. Newton drew this as a cannon on a very high mountain: each shot faster than the last,
each landing farther around the curve of the Earth, until one shot falls just as fast as the
ground curves away beneath it. That shot never lands. It is in orbit.

The numbers are friendlier than they sound. In its first second, anything dropped falls about
4.9 metres. The Earth's surface curves away from a straight line by the same 4.9 metres over a
horizontal distance of about 7.9 km. So a ball moving sideways at about 7.9 km/s falls 4.9 m
in a second and finds the ground has dropped 4.9 m too. It is still falling. It is just never
getting any closer.

### There is gravity up there

At 400 km, roughly where the International Space Station flies, gravity is still 8.7 m/s²,
89 percent of its strength on the ground. Astronauts float not because gravity has stopped but
because they and their station are falling together, around the Earth, all the time. A scale
between your feet and the floor reads nothing in a falling lift for the same reason.

Orbit is about speed, not height. At 200 km a circular orbit needs 7.79 km/s and takes 88
minutes; at 400 km, 7.67 km/s and 92 minutes. Higher orbits are slower, because gravity is weaker
there and a gentler curve will do.

[[SIM: cannonball. A cannon on a 400 km tower over a to-scale Earth with no air. One slider:
horizontal speed, 0–11 km/s. Notice: below about 7.55 km/s the shot hits the ground; between
7.55 and 7.67 km/s it misses the Earth on an ellipse that dips below the tower height; at 7.67 km/s
the path is a circle; above it the ellipse swings out on the far side; above about 10.85 km/s
(escape speed at 400 km) it never comes back. Test values (derived): ground-grazing speed
$\sqrt{2GM R_E/(r(r+R_E))}$ = 7,555 m/s with r = 6,771 km; escape $\sqrt{2GM/r}$ = 10,851 m/s.]]

### Height is cheap; speed is expensive

Lifting one kilogram from the ground to 200 km and holding it there at rest takes 1.9 MJ. Putting
the same kilogram into a circular orbit at 200 km takes 32.2 MJ, about seventeen times as much.
Almost all of the work of reaching orbit is spent on going sideways fast. The height is the easy
part: it is mostly there to get above the air, so that the speed is not dragged away.

### The ascent

That is why a launch looks the way it does. The rocket rises straight up for the first few
seconds to clear the tower and to get some speed. Then it tips a few degrees east, the pitch-over.
From there on it mostly lets gravity do the steering: the engines push along the direction of
motion, gravity bends that direction slowly toward the horizontal, and the rocket follows. This
is the gravity turn. Keeping the nose along the flight path means the air pushes on the nose, not
on the side of a long thin rocket that would break if pushed sideways. NASA's Saturn V flight
manual describes its pitch program as aiming for a near zero-lift gravity-turn trajectory [S7].

About a minute in comes max-Q. After about two and a half minutes the first stage's engines
cut off (main engine cut-off, MECO), the stages separate, and a few seconds later the second
stage lights. Once the rocket is above most of the air, the fairing, the nose cover protecting
the payload, is dropped. The second stage then burns for six minutes or more, pitching its nose
down as the speed builds, until second engine cut-off (SECO).

Here is NASA's timeline for SpaceX's CRS-9 cargo launch in July 2016: max-Q at 1:08, MECO 2:21,
separation 2:24, second-stage ignition 2:32, SECO 9:02, Dragon separation 9:37 [S3].

### Straight in, or coast and finish the circle

A rocket can insert directly: the second stage burns until the orbit's low point is high enough.
Or it can burn into an ellipse that reaches the target height on the far side, coast for half an
orbit, and burn again at the high point to make the orbit round. The second way is how you reach a
higher orbit efficiently. SpaceX's sample low-orbit timeline does this: first cut-off at about
8.5 minutes, then a 4-second second burn at about 51 minutes [S1, p. 66].

### Why east, and why your latitude matters

The Earth turns eastward. At the equator the ground moves at 465 m/s; at Cape Canaveral, at about
28.5° N, it moves at about 408 m/s. A rocket launched east starts with that speed for free. One
launched west must first cancel it, then build up the whole orbital speed the other way, which in
my model costs the same Falcon-9-class rocket its orbit.

Latitude also limits which orbits you can reach directly. An orbit's plane must pass through the
Earth's centre, and the launch site is on that plane at the moment of launch. So the orbit's
inclination can be no smaller than the site's latitude: from Florida, 28.5° is the lowest you can
get without spending extra fuel to turn the orbit later. SpaceX's user's guide lists 28.5° to
55° from its Florida pads for low orbits [S1, Table 3-1].

[[SIM: launch. The reader controls the pitch-over (when and how hard) and the second stage's
pitch law, and chooses direct insertion or coast-and-circularise. Notice: a kick of 3.5° gives
orbit; 6° drives the rocket back into the air at high speed; a kick that comes too late leaves
the rocket climbing too steeply, so gravity takes the speed and the second stage runs dry on a
path that falls back. The bars show where the ideal Δv went: gravity, drag, steering.]]

(Prose word count, excluding SIM notes: about 820.)

## 12.2 The one equation

$$v_\text{circ} = \sqrt{\frac{GM}{r}}$$

- $v_\text{circ}$: the speed needed for a circular orbit (m/s); the cannonball slider and the
  launch sim's target.
- $GM = 3.98600\times10^{14}$ m³/s²: Earth's gravitational parameter [S5].
- $r = R_E + h$: distance from Earth's centre (m), with $R_E = 6{,}371$ km (mean radius) [S5] and
  $h$ the orbit's altitude, which the reader sets.

Check: $h$ = 200 km gives 7,788.5 m/s; $h$ = 400 km gives 7,672.6 m/s (derived).

## 12.3 Derivation layer

**Circular orbit.** For uniform circular motion the needed inward acceleration is $v^2/r$; gravity
supplies $GM/r^2$. Setting them equal gives $v = \sqrt{GM/r}$, and the period
$T = 2\pi r/v = 2\pi\sqrt{r^3/GM}$.

**Cannonball geometry.** Over a horizontal distance $x \ll R$, a circle of radius $R$ drops below
its tangent by $d \approx x^2/(2R)$. In one second an object falls $\tfrac12 g t^2 \approx 4.9$ m.
Equal drops need $x^2/(2R) = \tfrac12 g$, so $x = \sqrt{gR}$ per second: $v = \sqrt{gR} = \sqrt{GM/R}$,
7.91 km/s at the surface (derived; a "surface orbit" ignoring air and mountains).

**Gravity at altitude.** $g(h) = GM/(R_E+h)^2$: 9.820 m/s² at the surface (matching the NSSDC mean
surface gravity [S5]), 9.232 at 200 km, 8.694 at 400 km (88.5 %).

**Energy per kilogram.** Potential energy difference from the surface to radius $r$:
$\Delta U = GM(1/R_E - 1/r)$. Kinetic energy in circular orbit: $K = GM/(2r)$.
- 200 km, at rest (non-rotating Earth): $\Delta U$ = 1.904 MJ/kg. ($mgh$ with $g_0$ would give
  1.961 MJ/kg: 3 % too high, because gravity weakens with height.)
- 200 km circular orbit: $\Delta U + K$ = 1.904 + 30.330 = 32.235 MJ/kg; ratio 16.9.
- 400 km: $\Delta U$ = 3.696, $K$ = 29.434, total 33.130 MJ/kg; ratio 9.0.
- A pad at 28.5° on the rotating Earth already has $\tfrac12(408)^2$ = 83 kJ/kg of kinetic energy.
These are minimum energies of the payload; the rocket also spends energy on its own propellant
and losses. The speed needed to coast straight up to 200 km with no air is
$\sqrt{2\Delta U}$ = 1,952 m/s.

**Orbit from a state vector (what the sim computes).** With position $\mathbf r$ and inertial
velocity $\mathbf v$ in the plane:

$$\varepsilon = \frac{v^2}{2} - \frac{GM}{r},\qquad h = x v_y - y v_x,\qquad a = -\frac{GM}{2\varepsilon},\qquad e = \sqrt{1 + \frac{2\varepsilon h^2}{GM^2}}$$
$$r_\text{apo} = a(1+e),\qquad r_\text{peri} = a(1-e),\qquad \text{altitudes} = r - R_E .$$

If $\varepsilon \ge 0$ the path is open (escape). If $r_\text{peri} < R_E$ the path hits the Earth.

**Gravity turn.** With thrust along the velocity ($\alpha = 0$) and no lift, the flight-path angle
$\gamma$ (from horizontal) obeys

$$\dot\gamma = -\left(\frac{g}{v} - \frac{v}{r}\right)\cos\gamma ,$$

so the path bends toward horizontal fastest when the rocket is slow, and stops bending once
$v^2 = g r$ (orbital speed). The vertical rise and the small kick set the initial $\gamma$; after
that gravity alone shapes the path. The zero-lift condition is the reason: a rocket flying with its
nose on the velocity has no angle of attack and so no side load in max-Q. The Saturn V flight
manual describes its biased pitch program as aiming at a near zero-lift gravity-turn path [S7,
Sec. II]. The minus sign is for $\gamma$ measured upward; with Earth's rotation included the
sim applies the turn to the velocity relative to the air.

**Minimum inclination.** In the inertial frame the orbit plane contains Earth's centre and, at
launch, the pad. The inclination $i$ satisfies $\cos i = \cos\phi\,\sin\beta$ for launch latitude
$\phi$ and azimuth $\beta$ (from north), so $i \ge \phi$ with equality for a due-east launch. Lower
inclinations need a plane change later.

**Loss books.** Along any unit vector $\hat u$ tied to the velocity, dotting the equation of
motion gives $\dot v = (F/m)\,\hat t\cdot\hat u - (D/m)\,\hat d\cdot\hat u + \mathbf g\cdot\hat u$, so

$$\int\frac{F}{m}dt = \Delta v + \underbrace{\int -\mathbf g\cdot\hat v\,dt}_{\text{gravity}} + \underbrace{\int \frac{D}{m}dt}_{\text{drag}} + \underbrace{\int \frac{F}{m}(1-\cos\alpha)\,dt}_{\text{steering}} .$$

The sim books these along the velocity relative to the rotating ground ("what the reader sees"),
which adds one small term, the centrifugal push $\omega^2\,\mathbf r\cdot\hat v_\text{rel}$ (a few m/s).
The Coriolis force is perpendicular to $\mathbf v_\text{rel}$ and does no work. In the inertial frame
the same flight books about 600 m/s more as "steering" and 600 m/s less as "gravity", because
the rocket rises vertically while already moving east at 408 m/s; both books close (Appendix B).
I recommend the ground-relative books for the page, with Earth's rotation shown as its own
"free" bar.

## 12.4 Model for the simulation

**State and equations.** Inertial 2-D frame, origin at Earth's centre, launch plane = equatorial
plane of the model, pad at $(0, R_E)$, east = $+x$ at the pad. State $(x, y, v_x, v_y, m)$:

$$\dot{\mathbf r} = \mathbf v,\qquad \dot{\mathbf v} = -\frac{GM}{r^3}\mathbf r + \frac{F}{m}\hat{\mathbf t} - \frac{1}{2m}\rho\,|\mathbf v_\text{rel}|\,\mathbf v_\text{rel}\,C_D A,\qquad \dot m = -\dot m_\text{engine}$$

with $\mathbf v_\text{rel} = \mathbf v - \boldsymbol\omega\times\mathbf r$, i.e. $(v_x - \omega y,\; v_y + \omega x)$ in the
code, where $\omega = \Omega_E\cos\phi$ projects the rotation into the launch plane
($\Omega_E = 2\pi/23.9345$ h [S5]). Thrust $F = \dot m g_0 I_{sp}(p)$ with
$I_{sp}(p) = I_{sp,\text{vac}} - (I_{sp,\text{vac}} - I_{sp,\text{SL}})\,p/p_0$. RK4 with a fixed step,
0.05 s (0.1–0.2 s is fine for interactive use; Appendix B shows 0.02 s vs 0.05 s differ by under
2 km in perigee). The last step of a burn is shortened so a stage never burns more than it holds.

**Atmosphere: U.S. Standard Atmosphere 1976 [S10]** (status: recalled, not re-read; values are the
standard's defining constants and base values, Table 4 and the layer definitions in Part 1;
check before printing any of them on the page — the sim may use them).
Constants: $R^* = 8.31432$ J/(mol K), $M_0 = 28.9644$ g/mol, $g_0 = 9.80665$ m/s²,
$r_0 = 6{,}356.766$ km for geopotential height $H = r_0 z/(r_0+z)$.

| Layer base, geopotential km | Base temperature, K | Lapse rate, K/km | Base pressure, Pa |
|---|---|---|---|
| 0 | 288.15 | −6.5 | 101,325 |
| 11 | 216.65 | 0.0 | 22,632.06 |
| 20 | 216.65 | +1.0 | 5,474.889 |
| 32 | 228.65 | +2.8 | 868.0187 |
| 47 | 270.65 | 0.0 | 110.9063 |
| 51 | 270.65 | −2.8 | 66.93887 |
| 71 | 214.65 | −2.0 | 3.956420 |
| 84.852 (top) | 186.946 | – | 0.3734 |

Within a layer: if lapse $L \ne 0$, $T = T_b + L(H-H_b)$ and $p = p_b (T_b/T)^{g_0 M_0/(R^* L)}$;
if $L = 0$, $p = p_b\exp[-g_0 M_0 (H-H_b)/(R^* T_b)]$; $\rho = p M_0/(R^* T)$.
Above 86 km (geometric), interpolate $\ln\rho$ between tabulated densities: 86 km 6.958e-6,
100 km 5.604e-7, 120 km 2.222e-8, 150 km 2.076e-9, 200 km 2.541e-10, 300 km 1.916e-11,
500 km 5.215e-13, 1000 km 3.561e-15 kg/m³ (recalled, not re-read, [S10] Table 1); treat
pressure as zero there for Isp.

*Simpler option:* $\rho = 1.225\,e^{-z/8.5\text{ km}}$ (scale height 8.5 km from [S5]; the NSSDC
sheet gives a surface density of 1.217 kg/m³, the standard atmosphere 1.225). It overestimates
density above 15 km (3× at 47 km), yet the default flight still reaches orbit with drag loss
31 m/s instead of 26 (TEST 1c), because max-Q comes earlier and lower.

**Guidance** (parameters the reader can change):
- Vertical rise until speed relative to the air reaches `kick_speed` (default 60 m/s, about 14 s).
- Pitch kick: thrust tipped `kick_angle` (default 3.5°, range 0–10°) east of vertical, held until
  the air-relative velocity has tipped as far.
- Gravity turn for the rest of stage 1: thrust along the air-relative velocity.
- Upper stage: thrust pitch above the local horizontal goes linearly from `up_pitch0` to
  `up_pitch1` over the total upper-stage burn time (defaults 10° → 5°; ranges −20° to +45°).
- Cut-off: *direct* when perigee ≥ target (200 km); *coast* when apogee ≥ target (e.g. 400 km)
  while still climbing, then coast to apogee (radial speed changes sign from + to −) and burn
  prograde until the orbit is round (perigee within 2 km of the current altitude, or ≥ target).
- Separation coast 7 s (Falcon 9's sample timelines show 8 s from MECO to second-engine start [S1,
  p. 66]; CRS-9 showed 11 s [S3]). Fairing dropped above 110 km (estimate).

**End states:** `orbit` (perigee > 150 km after cut-off); `crash` (altitude < 0); `suborbital`
(propellant used up, or cut-off, with perigee ≤ 150 km). Show "out of propellant" whenever the
last stage ran dry before the cut-off condition.

**Outputs:** altitude and speed (inertial and relative to ground) against time; the path drawn
around a to-scale Earth; apogee and perigee from the state vector (12.3); the ideal Δv per stage
and the loss bars (gravity, drag, steering, centrifugal gain, Earth's rotation); max-Q with time
and altitude.

**Default parameter set, Falcon-9-class rocket, verified to reach orbit (Appendix B, TEST 1):**

| Parameter | Value | Status |
|---|---|---|
| Earth GM, R, rotation | 3.98600e14 m³/s², 6,371.0 km, 23.9345 h | verified [S5] |
| Launch latitude, direction | 28.5°, due east (ground speed 408.3 m/s) | derived |
| Stage 1: dry, propellant | 25,600 kg, 405,000 kg | estimate |
| Stage 1: thrust SL, Isp SL/vac | 7,686 kN, 282/311 s (flow 2,779 kg/s) | thrust verified [S1]; Isp recalled, not re-read |
| Stage 2: dry, propellant | 4,000 kg, 114,000 kg | estimate |
| Stage 2: thrust, Isp | 981 kN vac, 348 s (flow 287.5 kg/s; burn 396.6 s) | thrust verified [S1, S2]; Isp recalled; 397 s burn verified [S2] |
| Payload, fairing | 15,000 kg, 1,900 kg (dropped at 110 km) | choice / estimate |
| $C_D$, reference area | 0.5, 10.52 m² (3.66 m diameter) | estimate / verified diameter |
| Guidance | kick 60 m/s, 3.5°; upper pitch 10° → 5°; direct, 200 km perigee | tuned in model |
| Step | 0.05 s, RK4 | – |

**Test cases** (Appendix B; all at dt = 0.05 s):

| Case | Expected |
|---|---|
| TEST 1 default | orbit; SECO 520.6 s; 290.1 × 200.5 km; stage-2 propellant left 8,260 kg; max-Q 37.0 kPa at 63.3 s, 11.0 km; MECO 145.7 s at 83.4 km, 2,895 m/s inertial; ideal Δv 9,169 m/s; losses (ground books) gravity 1,765, drag 26, steering 57 m/s |
| TEST 2 coast to 400 km (upper pitch 20° → 0°) | cut-off 1 at 522.5 s into 403 × 282 km; apogee burn at 2,457.9 s, 0.8 s long; final 403.4 × 384.5 km; 7,484 kg left |
| TEST 3 pitch-over far too late (kick at 600 m/s, 18.2 km, 76.6 s) | suborbital, out of propellant at 549.3 s, 498.9 km, 7,047 m/s; apogee 513 km, perigee −1,246 km; gravity loss 3,126 m/s |
| TEST 3 (milder: kick at 150 m/s) | suborbital; perigee −386 km |
| TEST 3b kick too hard (6°) | crash at 443.6 s; stage 1 ends at 51 km; second stage dives into the air (q above 1 MPa) with 30 t of propellant unburned |
| TEST 4 purely vertical, non-rotating Earth | both stages fire straight up; burnout at 549.3 s, 1,253.6 km, 5,629 m/s; **peak 4,569.6 km at 1,886 s**; energy check from burnout state gives 4,569.6 km; falls back at 3,420.6 s |
| TEST 4b purely vertical, rotating Earth | peak 4,610.1 km at 1,898 s |
| TEST 5 launched west | suborbital: 2,681 × 49.6 km at propellant exhaustion |
| TEST 7 Saturn V to parking orbit (kick 2.9°, upper pitch 35° → 0°, pitch law over 520 s) | orbit at 705.4 s, 237.7 × 183.7 km; S-IVB has 70.5 t left. Flight report: insertion at 709.3 s into 186.0 × 183.2 km with 135.7 t total mass [S6] |

**Which vehicle numbers are sourced:** thrusts (both stages), diameter, height, Falcon 9 total
mass, the 397 s second-stage burn, and the timeline event times are SpaceX's or NASA's. Stage
dry and propellant masses, Isp values, $C_D$ and the fairing mass are estimates; the model's
expendable capacity (24.2 t to a 200 km perigee) against SpaceX's 22,800 kg to LEO [S2] is the
main check that the estimates are sensible. Its first-stage burn (145.7 s) matches the user's guide
LEO MECO at T+145 s [S1] and max-Q at 63 s compares with T+67 s [S1] and 1:08 [S3].

## 12.5 What the model leaves out

- **Three dimensions.** Launch azimuth, inclination and the out-of-plane part of Earth's rotation
  are not modelled. Fine for a due-east launch; for polar or ISS-inclination launches the free
  rotation speed is smaller (about 408 × sin(azimuth) m/s in-plane).
- **Earth's oblateness** ($J_2$ = 1.08263e-3 [S5]) and the equatorial bulge: they shift orbits slowly
  (precession); irrelevant during a ten-minute ascent.
- **Real guidance and attitude dynamics.** The rocket is a point; it turns instantly. Real ascent
  guidance is closed-loop (e.g. the Shuttle's and Saturn's iterative guidance), which reduces
  steering and gravity losses. The model's sensitivity to the kick angle (3.5° orbits, 6° crashes)
  is real in spirit but exaggerated by the open-loop upper-stage law.
- **Aerodynamics** beyond a constant $C_D$: no lift, no wind, no Mach dependence.
- **Engine details:** no throttling, start-up transients or tail-off; mass flow fixed by the
  vacuum rating. Real F9 throttles for max-Q and to limit acceleration.
- **Atmosphere above 86 km** is tabulated density only; solar activity changes it by factors of
  several at 200–500 km, which matters for how long an orbit lasts but not for the ascent.
- **Orbit decay** after insertion is not simulated (a 150 km perigee orbit would decay within
  days in reality).

## 12.6 Prediction prompt

*Question:* "At 400 km, where the ISS flies, how strong is Earth's gravity compared with on the
ground?"

- A. Zero: that is why astronauts float.
- B. About 10 %.
- C. About half.
- **D. About 90 %.** (correct: 8.7 m/s², 89 %)

Why A is tempting: everything in the station floats, and "zero gravity" is how it is usually
described; but the floating comes from falling freely, not from a lack of gravity.

## 12.7 Check yourself

1. *Two satellites circle the Earth, one at 200 km and one at 400 km. Which is faster?* The lower
   one (7.79 vs 7.67 km/s). Gravity is stronger there, so it needs more speed to keep missing the
   ground.
2. *Why does a rocket going to orbit spend most of its flight going sideways rather than up?*
   Because orbit is mainly speed: reaching 200 km costs 1.9 MJ/kg, but the orbital speed there
   costs 30.3 MJ/kg. Height only gets you out of the air; sideways speed keeps you up.
3. *A launch site is at 45° N. Can a rocket from there reach an orbit with 30° inclination
   without extra manoeuvres? Why or why not?* No. The orbit's plane passes through Earth's centre
   and the launch site, so its inclination is at least the site's latitude, 45°. Going lower needs
   a plane change later, which costs a lot of Δv.

## 12.8 Fact table (chapter 12)

| Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|
| Earth GM | 0.39860 × 10⁶ | km³/s² | | S5 | verified |
| Earth radius: equatorial / mean / polar | 6,378.137 / 6,371.000 / 6,356.752 | km | | S5 | verified |
| Sidereal rotation period | 23.9345 | h | | S5 | verified |
| Mean surface gravity | 9.820 | m/s² | | S5 | verified |
| Surface pressure / density / scale height | 1,014 mb / 1.217 kg/m³ / 8.5 km | – | | S5 | verified |
| J2 | 1,082.63 × 10⁻⁶ | – | | S5 | verified |
| Circular speed 200 km / 400 km | 7,788.5 / 7,672.6 | m/s | mean radius | S5 | derived |
| Period 200 km / 400 km | 88.35 / 92.41 | min | | S5 | derived |
| Gravity at 200 / 400 km | 9.232 / 8.694 | m/s² | 94.0 / 88.5 % of surface | S5 | derived |
| Energy to 200 km at rest / 200 km orbit | 1.904 / 32.235 | MJ/kg | non-rotating start | S5 | derived |
| Ground speed at equator / 28.5° | 465.1 / 408.3 (eq. radius) | m/s | | S5 | derived |
| Falcon 9 sample timeline, LEO (Table 8-4) | Max Q 67 s; MECO 145; sep 148; SES-1 156; fairing 195; SECO-1 514; SES-2 3,086; SECO-2 3,090; payload sep 3,390 | s | sample, mapping inferred | S1 p. 66 | verified |
| Falcon 9 sample timeline, GTO (Table 8-3) | Max Q 74; MECO 147; sep 151; SES-1 158; fairing 222; SECO-1 484; SES-2 1,636; SECO-2 1,696; sep 1,996 | s | sample | S1 p. 66 | verified |
| First-stage powered flight | about three minutes; fairing typically early in second-stage flight | – | | S1 p. 64 | verified |
| CRS-9 timeline (18 Jul 2016) | Max Q 1:08; MECO 2:21; sep 2:24; S2 start 2:32; boostback 2:42; entry burn 6:31; landing burn 7:38; SECO 9:02; Dragon sep 9:37 | mm:ss | Falcon 9 Full Thrust | S3 p. 2 | verified |
| Crew-12 timeline (13 Feb 2026) | liftoff 5:15; Max Q 5:16; MECO, sep, S2 start 5:17; SECO 5:23; Dragon sep 5:24 a.m. EST | clock min | minute resolution only | S4 | verified |
| Falcon launch inclinations | LEO 28.5–55° Eastern Range; 55–66° Vandenberg; polar/SSO 66–145°; GTO up to 28.5° | ° | | S1 Table 3-1 | verified |
| Falcon axial load envelope | 6 g (standard payloads) / 8.5 g (light) | g | limit levels | S1 Figs. 4-1, 4-2 | verified |
| Saturn V gravity turn | pitch program aimed at a near zero-lift gravity-turn path; roll/pitch start ~9.6 s; tower clear ~450 ft | – | SA-503 | S7 Sec. II | verified |
| Apollo 11 Mach 1 | 66.3 s, 7.8 km | – | | S6 Table 4-1 | verified |
| Apollo 11 S-IC OECO | 161.6 s, 66.1 km, ~2,764 m/s space-fixed | – | last digit of speed uncertain | S6 | verified (speed OCR) |
| Apollo 11 S-IC/S-II separation | 162.3 s, 66.7 km, 2,773.9 m/s | – | | S6 | verified |
| Apollo 11 S-II CECO / OECO | 460.6 s, 180.2 km, 5,707.5 m/s / 548.2 s, 187.3 km | – | | S6 | verified |
| Apollo 11 S-II/S-IVB separation | 549.0 s, 6,918.8 m/s | – | | S6 | verified |
| Apollo 11 parking orbit insertion | 709.3 s, 191.1 km, 7,793.1 m/s space-fixed | – | | S6 | verified |
| Apollo 11 parking orbit | 186.0 × 183.2 km, 32.521°, period 88.18 min | – | | S6 Table 4-5 | verified |
| Apollo 11 parking orbit insertion mass | 135,669 | kg | | S6 summary | verified |
| ISS orbit | about 400 km (≈250 statute miles), ≈17,500 mph, ≈16 orbits/day | – | | S14 | recalled, not re-read |
| Model: TEST 1 to TEST 7 numbers | see 12.4 | – | | App. B | model |

## 12.9 Sources (both chapters)

S1. SpaceX. *Falcon User's Guide*, September 2021.
`https://www.spacex.com/media/falcon-users-guide-2021-09.pdf`. Read (fetched). Used: dimensions
(p. 9), Merlin thrust (p. 7), separation and fairing systems (p. 9), mass-to-orbit on request
(p. 11), launch sites and inclinations (Table 3-1, p. 11), load envelopes (Figs. 4-1, 4-2), mission
profile text (p. 64) and sample timelines (Tables 8-3, 8-4, p. 66).

S2. SpaceX. *Falcon 9* vehicle page. Read at `https://new.spacex.com/vehicles/falcon-9`
(a spacex.com subdomain; the main URL `https://www.spacex.com/vehicles/falcon-9/` renders by script
and returned no figures). Date of the page not shown. Used: height, diameter, mass, payloads,
Merlin and MVac thrust, second-stage burn time, fairing size.

S3. NASA / SpaceX. *SpaceX CRS-9 Press Kit*, July 2016.
`https://www.nasa.gov/sites/default/files/atoms/files/spacex_crs9_press_kit.pdf`. Read. Used: launch
and Dragon deployment timeline (p. 2).

S4. NASA (E. Niles-Carnes). "NASA's SpaceX Crew-12 Launch Milestones", Commercial Crew blog,
13 February 2026. `https://www.nasa.gov/blogs/commercialcrew/2026/02/13/nasas-spacex-crew-12-launch-milestones/`.
Read. Used: a current Falcon 9 timeline (minute resolution, includes booster return events).

S5. NASA Goddard, NSSDC. *Earth Fact Sheet*. `https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html`.
Read. Used: GM, radii, rotation, surface gravity, pressure, density, scale height, J2.

S6. NASA Marshall Space Flight Center, Saturn V Flight Evaluation Working Group. *Saturn V Launch
Vehicle Flight Evaluation Report AS-506, Apollo 11 Mission*, MPR-SAT-FE-69-9, 20 September 1969.
Read as a scan at `https://ibiblio.org/apollo/Documents/lvfea-AS506-Apollo11.pdf` (Virtual AGC
archive copy of the NASA report; an NTRS or nasa.gov copy should be found before publication).
Used: trajectory events (Table 4-1, Sec. 4), parking orbit (Table 4-5), max-Q, accelerations,
mass characteristics (Sec. 20, Tables 20-1, 20-3, 20-5, 20-9).

S7. NASA Marshall Space Flight Center. *Saturn V Flight Manual SA-503*, MSFC-MAN-503 (NASA
TM-X-72151), 1 November 1968. NTRS 19750063889 (`https://ntrs.nasa.gov/citations/19750063889`);
read at `https://www.nasa.gov/wp-content/uploads/static/history/afj/ap08fj/pdf/sa503-flightmanual.pdf`.
Used: engine and stage table (Fig. 1-6), S-IC thrust profile, ascent profile and gravity turn,
max-Q, centre-engine cut-off reason, staging sequence (Secs. I and II).

S8. NASA. *Technical Information Summary, Apollo 11 (AS-506) Apollo Saturn V Space Vehicle*,
NASA-TM-X-62812, 25 June 1969. `https://ntrs.nasa.gov/citations/19700011707`. Read (poor OCR).
Used only as a cross-check (100 n mi parking orbit; S-IVB weights, OCR).

S9. R. E. Bilstein. *Stages to Saturn*, NASA SP-4206, 1980, chapter 4.
`https://www.nasa.gov/wp-content/uploads/static/history/SP-4206/ch4.htm`. Read. Used: F-1 thrust,
chamber pressure, propellant flow (background only).

S10. NOAA, NASA, USAF. *U.S. Standard Atmosphere, 1976*, NOAA-S/T 76-1562, October 1976. NTRS
19770009539, `https://ntrs.nasa.gov/citations/19770009539`. **Not opened** (recalled, not re-read).
Used: layer table (Part 1, defining constants and Table 4) and densities above 86 km (Table 1).

S11. Boeing Aerophysics Group. *Saturn V Aerothermodynamics Flight Evaluation Summary, AS-501
through AS-503*, D5-15796-1, 1969. NTRS 20160013592. Read. Used: J-2 mixture-ratio step (5.5 to 4.5)
(p. 4-9), background only.

S12. SpaceX. *Capabilities & Services* sheet. `https://spacex.com/media/Capabilities&Services.pdf`.
**Not opened.** Would be the source for reusable versus expendable payloads; do not print.

S13. Arianespace. *Soyuz User's Manual*, Issue 2 Revision 0, March 2012. **Not opened.** Hot staging
of the Soyuz third stage (recalled).

S14. NASA. *International Space Station* lithograph, lg-2019-11-026-JSC.
`https://www.nasa.gov/wp-content/uploads/2020/06/lg-2019-11-026-jsc_iss_litho_final_printnocrops_3-19-20.pdf`.
**Not opened.** ISS altitude, speed, orbits per day (recalled).

S15. NASA. *NSTS 1988 News Reference Manual* (Space Shuttle). **Not opened, URL not found.** Shuttle
main-engine throttle-down through max-Q (recalled). Do not print numbers.

S16. SpaceX. Starship Flight 2 mission page (November 2023). **Not opened, URL not found.** First hot
staging of Starship (recalled).

S17. NASA Glenn Research Center, Beginner's Guide to Rockets, "The Drag Equation". **Not opened.**
The drag equation $D = \tfrac12 C_D \rho v^2 A$ is also derived in this dossier; no number depends on it.

S18. SpaceX. *Falcon User's Guide*, 9 May 2025.
`https://www.spacex.com/assets/media/falcon-users-guide-2025-05-09.pdf`. **Not opened.** Newer than
S1; should be checked for changed thrust and timelines.

## 12.10 Open questions (chapter 12)

- **Falcon 9 speeds and altitudes at MECO and SECO** are shown in SpaceX webcasts but not in any
  document I could read. The page should show the model's values (MECO ≈ 83 km, 2.9 km/s inertial;
  SECO ≈ 250 km, 7.75 km/s) labelled "in this model", not as Falcon 9 data.
- **Which sample timeline is LEO and which GTO** in [S1, p. 66]: the extraction did not show table
  captions; I mapped them by table numbers and by content (the LEO profile with a ~50-minute coast
  and a 4-second second burn fits a circularisation at higher altitude). Check before printing.
- **ISS numbers** were not re-read [S14]. The page can compute 7.67 km/s and 92.4 min at 400 km
  itself; it should not quote NASA's "17,500 mph" until checked.
- **U.S. Standard Atmosphere 1976 values** [S10] are from memory of the standard's tables. They are
  the well-known defining values, and the code reproduces 101,325 Pa and 1.225 kg/m³ at sea level
  and 22,700 Pa at 11 km geometric altitude, but they must be checked against Table 4 before the
  page prints the table.
- **Hot staging (Soyuz, Starship)** and **Shuttle throttling** are stated from memory; print them
  only qualitatively, or check [S13], [S15], [S16] first.
- **A NASA-hosted copy of the AS-506 flight evaluation report** [S6] should replace the ibiblio
  link before publication.
- **A NASA report with a documented velocity-loss breakdown** for Saturn V or the Shuttle was
  asked for in the task; I did not find one I could open. Instead, the model reproduces the Saturn V
  S-IC burn to within 2 % in speed and 1 % in altitude (TEST 6) and the parking-orbit insertion time
  to 4 s (TEST 7), and its loss books for that flight (ground-relative: gravity 1,639, drag 45,
  steering 165 m/s) can be printed as "the model's estimate for Apollo 11".

---

# Appendix A — the ascent model (Python, run with Python 3, standard library only)

Four files in one folder: `ascent.py` (model), `presets.py` (Saturn V), `run_v2.py` (test
cases, output in Appendix B), `capacity.py` (payload search), `ch11_numbers.py` (chapter 11
arithmetic). Port `ascent.py` line for line to TypeScript; the test cases in 11.4 and 12.4 are its unit tests.

## A.1 ascent.py

```python
"""To Orbit, chapters 11-12: 2-D point-mass launch around a round, rotating Earth.
Fixed-step RK4. Pure Python (math only) so it ports line-for-line to TypeScript.

Frame: inertial, origin at Earth's centre, the launch plane is the x-y plane, the pad starts
at (0, R_E), and "east / downrange" is +x at the pad. The atmosphere co-rotates with the ground.
"""
import math

# ---- Earth: NASA NSSDC Earth Fact Sheet --------------------------------------------------
GM    = 3.98600e14                  # m^3 s^-2   (0.39860 x 10^6 km^3 s^-2)
R_E   = 6371.0e3                    # m, volumetric mean radius
OMEGA = 2*math.pi/(23.9345*3600.0)  # rad/s, sidereal rotation period 23.9345 h
G0    = 9.80665                     # m s^-2, standard gravity (defines Isp in seconds)
P0    = 101325.0                    # Pa, standard sea-level pressure

# ---- U.S. Standard Atmosphere 1976 -------------------------------------------------------
R_STAR, M0 = 8.31432, 28.9644e-3          # J/(mol K), kg/mol
R_AIR = R_STAR/M0
R0_GEO = 6356.766e3                       # m, radius used for geopotential altitude
# base geopotential altitude (m), base temperature (K), lapse rate (K/m), base pressure (Pa)
LAYERS = [(0.0,     288.15, -0.0065, 101325.0),
          (11000.0, 216.65,  0.0,     22632.06),
          (20000.0, 216.65,  0.0010,   5474.889),
          (32000.0, 228.65,  0.0028,    868.0187),
          (47000.0, 270.65,  0.0,       110.9063),
          (51000.0, 270.65, -0.0028,     66.93887),
          (71000.0, 214.65, -0.0020,      3.956420)]
# above 86 km (geometric altitude): tabulated densities, log-linear interpolation
UPPER = [(86e3, 6.958e-6), (100e3, 5.604e-7), (120e3, 2.222e-8), (150e3, 2.076e-9),
         (200e3, 2.541e-10), (300e3, 1.916e-11), (500e3, 5.215e-13), (1000e3, 3.561e-15)]

def atm1976(z):
    """geometric altitude z (m) -> (pressure Pa, density kg/m^3)."""
    z = max(z, 0.0)
    if z < 86e3:
        h = R0_GEO*z/(R0_GEO + z)                  # geopotential altitude
        hb, Tb, L, pb = LAYERS[0]
        for layer in LAYERS:
            if h >= layer[0]: hb, Tb, L, pb = layer
        if L == 0.0:
            T = Tb; p = pb*math.exp(-G0*M0*(h - hb)/(R_STAR*Tb))
        else:
            T = Tb + L*(h - hb); p = pb*(Tb/T)**(G0*M0/(R_STAR*L))
        return p, p/(R_AIR*T)
    for (z1, r1), (z2, r2) in zip(UPPER, UPPER[1:]):
        if z < z2:
            return 0.0, r1*math.exp(math.log(r2/r1)*(z - z1)/(z2 - z1))  # p < 0.4 Pa: vacuum
    return 0.0, 0.0

def atm_exp(z, rho0=1.225, H=8500.0):
    """Simpler option: isothermal exponential atmosphere, p proportional to rho."""
    rho = rho0*math.exp(-max(z, 0.0)/H)
    return P0*rho/rho0, rho

# ---- vehicle -----------------------------------------------------------------------------
class Stage:
    """dry: mass dropped at separation (structure, engines, residuals), kg
       prop: usable propellant burned in flight, kg
       F_vac: vacuum thrust at full throttle, N
       isp_sl, isp_vac: s.  Mass flow is fixed by the vacuum rating; thrust falls with
       ambient pressure as F = mdot*g0*Isp(p), Isp(p) = Isp_vac - (Isp_vac - Isp_sl)*p/p0.
       steps: list of (seconds after this stage's ignition, throttle fraction) applied to both
       thrust and flow, e.g. Saturn V centre-engine cut-off = 4/5 of the engines."""
    def __init__(s, name, dry, prop, F_vac, isp_sl, isp_vac, steps=()):
        s.name, s.dry, s.prop, s.F_vac = name, dry, prop, F_vac
        s.isp_sl, s.isp_vac, s.steps = isp_sl, isp_vac, list(steps)
        s.mdot_full = F_vac/(isp_vac*G0)
    def throttle(s, tb):
        k = 1.0
        for t_on, frac in s.steps:
            if tb >= t_on: k = frac
        return k
    def thrust_and_flow(s, p, tb):
        k = s.throttle(tb)
        isp = s.isp_vac - (s.isp_vac - s.isp_sl)*p/P0
        return k*s.mdot_full*G0*isp, k*s.mdot_full

def falcon9_class(payload=15000.0):
    """Sea-level thrust 7,686 kN and second-stage 981 kN from SpaceX; Isp, dry and propellant
    masses, Cd and fairing are ESTIMATES (see dossier). Stage-1 vacuum thrust = 7,686 kN x 311/282."""
    return dict(name='Falcon-9-class', payload=payload, fairing=1900.0, fairing_alt=110e3,
                Cd=0.5, A=math.pi*(3.66/2)**2, sep_coast=7.0,
                stages=[Stage('stage 1', 25600.0, 405000.0, 7686e3*311.0/282.0, 282.0, 311.0),
                        Stage('stage 2',  4000.0, 114000.0,  981e3, 348.0, 348.0)])

# ---- the flight --------------------------------------------------------------------------
def fly(veh, ground_speed=None, lat_deg=28.5, kick_speed=60.0, kick_angle_deg=3.5,
        up_pitch0_deg=30.0, up_pitch1_deg=-5.0, insertion='direct', target_peri=200e3,
        target_apo=400e3, vertical_only=False, atm=atm1976, dt=0.05, tmax=6000.0,
        stop_after_stage=None, record_every=1.0, upper_burn_s=None):
    """Guidance:
       stage 1  vertical until air-relative speed reaches kick_speed; thrust tipped
                kick_angle_deg east of local vertical and held there until the air-relative
                velocity has tipped as far; then gravity turn (thrust along air-relative velocity).
       upper    thrust pitch above local horizontal changes linearly from up_pitch0 to
                up_pitch1 over the total upper-stage burn time.
       cut-off  'direct': when perigee >= target_peri.  'coast': when apogee >= target_apo while
                still climbing; coast to apogee; burn prograde until the orbit is round.
       Losses are booked along the ground-relative velocity (see dossier) and along the
       inertial velocity; both books close to the ideal delta-v."""
    w = OMEGA*math.cos(math.radians(lat_deg)) if ground_speed is None else ground_speed/R_E
    stages = veh['stages']
    m = sum(s.dry + s.prop for s in stages) + veh['payload'] + veh['fairing']
    st = [0.0, R_E, w*R_E, 0.0, m]                       # x, y, vx, vy, m
    t = 0.0; i = 0                                       # i: active stage index
    prop = [s.prop for s in stages]
    mode = 'burn'            # burn | sep | coast | circ | done
    t_ign = 0.0; t_sep_end = None; fairing_on = veh['fairing'] > 0
    kicked = [False, False]; climbing = [False]
    upper_burn = upper_burn_s or (sum(s.prop/s.mdot_full for s in stages[1:]) or 1.0)
    t_upper0 = None
    books = dict(ideal=0.0, g=0.0, d=0.0, s=0.0, c=0.0, gi=0.0, di=0.0, si=0.0)
    ideal_by_stage = [0.0]*len(stages)
    maxq = (0.0, 0.0, 0.0); zmax = (0.0, 0.0); events = []; hist = []
    status = None

    def ground_rel(x, y, vx, vy):          # velocity relative to the co-rotating air
        return vx - w*y, vy + w*x

    def orbit(x, y, vx, vy):
        r = math.hypot(x, y); eps = 0.5*(vx*vx + vy*vy) - GM/r
        if eps >= 0: return float('inf'), None
        a = -GM/(2*eps); h = x*vy - y*vx
        e = math.sqrt(max(0.0, 1.0 + 2.0*eps*h*h/GM**2))
        return a*(1 + e) - R_E, a*(1 - e) - R_E

    def direction(x, y, vx, vy, t):
        r = math.hypot(x, y); ux, uy = x/r, y/r; ex, ey = uy, -ux   # up, downrange
        if vertical_only: return ux, uy
        if mode == 'circ':
            v = math.hypot(vx, vy); return vx/v, vy/v
        if i == 0:
            if not kicked[0]: return ux, uy
            gx_, gy_ = ground_rel(x, y, vx, vy); g = math.hypot(gx_, gy_)
            k = math.radians(kick_angle_deg)
            tilt = math.atan2(gx_*ex + gy_*ey, gx_*ux + gy_*uy)
            if not kicked[1] and tilt < k:
                return math.cos(k)*ux + math.sin(k)*ex, math.cos(k)*uy + math.sin(k)*ey
            kicked[1] = True
            return gx_/g, gy_/g
        f = min(max((t - t_upper0)/upper_burn, 0.0), 1.0)
        th = math.radians(up_pitch0_deg + (up_pitch1_deg - up_pitch0_deg)*f)
        return math.cos(th)*ex + math.sin(th)*ux, math.cos(th)*ey + math.sin(th)*uy

    def deriv(s, t, on):
        x, y, vx, vy, m = s
        r = math.hypot(x, y); p, rho = atm(r - R_E)
        gx, gy = -GM*x/r**3, -GM*y/r**3
        ax_, ay_ = ground_rel(x, y, vx, vy); va = math.hypot(ax_, ay_)
        D = 0.5*rho*va*va*veh['Cd']*veh['A']
        Dx, Dy = (-ax_/va*D, -ay_/va*D) if va > 0 else (0.0, 0.0)
        if on:
            F, mdot = stages[i].thrust_and_flow(p, t - t_ign); tx, ty = direction(x, y, vx, vy, t)
        else:
            F = mdot = tx = ty = 0.0
        return [vx, vy, gx + (F*tx + Dx)/m, gy + (F*ty + Dy)/m, -mdot], \
               (F, mdot, tx, ty, Dx, Dy, gx, gy, 0.5*rho*va*va)

    while t < tmax:
        x, y, vx, vy, m = st
        r = math.hypot(x, y); z = r - R_E; v = math.hypot(vx, vy)
        if z < -1.0 and t > 1.0: status = 'crash'; break
        ap, pe = orbit(x, y, vx, vy)
        on = False
        if mode == 'burn':
            if i == 0 and not kicked[0] and not vertical_only and \
               math.hypot(*ground_rel(x, y, vx, vy)) >= kick_speed:
                kicked[0] = True; events.append(('pitch kick', t, z, v))
            if prop[i] <= 1e-9:
                name = stages[i].name
                if i + 1 < len(stages) and stop_after_stage != i:
                    events.append((f'{name} cut-off and separation', t, z, v))
                    st[4] -= stages[i].dry; i += 1; mode = 'sep'; t_sep_end = t + veh['sep_coast']
                    continue
                events.append((f'{name} cut-off (propellant used up)', t, z, v))
                mode = 'done'; continue
            if i > 0 and not vertical_only:
                if insertion == 'coast' and ap >= target_apo and x*vx + y*vy > 0:
                    events.append((f'cut-off 1 (orbit {ap/1e3:.0f} x {pe/1e3 if pe is not None else float("nan"):.0f} km), coast', t, z, v)); mode = 'coast'; continue
                if insertion == 'direct' and pe is not None and pe >= target_peri:
                    events.append(('cut-off: orbit reached', t, z, v)); mode = 'done'; continue
            on = True
        elif mode == 'sep':
            if t >= t_sep_end:
                mode = 'burn'; t_ign = t
                if t_upper0 is None: t_upper0 = t
                events.append((f'{stages[i].name} ignition', t, z, v)); continue
        elif mode == 'coast':
            if x*vx + y*vy > 0: climbing[0] = True
            if climbing[0] and x*vx + y*vy <= 0:
                events.append(('apogee: second burn starts', t, z, v)); mode = 'circ'; t_ign = t; continue
        elif mode == 'circ':
            if prop[i] <= 1e-9:
                events.append(('second burn: propellant used up', t, z, v)); mode = 'done'; continue
            if pe is not None and pe >= min(target_peri, z - 2000.0):
                events.append(('second burn cut-off: orbit made round', t, z, v)); mode = 'done'; continue
            on = True
        elif mode == 'done':
            if not vertical_only:
                status = 'orbit' if (pe is not None and pe > 150e3) else 'suborbital'
                break
        if fairing_on and i > 0 and z > veh['fairing_alt']:
            fairing_on = False; st[4] -= veh['fairing']; events.append(('fairing jettison', t, z, v))
            continue
        # ---- one RK4 step (shortened so a stage never burns more than it has)
        h = dt
        if on:
            _, mdot0 = stages[i].thrust_and_flow(atm(z)[0], t - t_ign)
            if mdot0 > 0 and prop[i] < mdot0*dt: h = max(prop[i]/mdot0, 1e-6)
        dt_full = dt; dt = h
        k1, aux = deriv(st, t, on)
        k2, _ = deriv([a + 0.5*dt*b for a, b in zip(st, k1)], t + 0.5*dt, on)
        k3, _ = deriv([a + 0.5*dt*b for a, b in zip(st, k2)], t + 0.5*dt, on)
        k4, _ = deriv([a + dt*b for a, b in zip(st, k3)], t + dt, on)
        new = [a + dt/6.0*(b + 2*c + 2*d + e) for a, b, c, d, e in zip(st, k1, k2, k3, k4)]
        # ---- loss books (left-point rule, same dt)
        F, mdot, tx, ty, Dx, Dy, gx, gy, q = aux
        ax_, ay_ = ground_rel(x, y, vx, vy); va = math.hypot(ax_, ay_)
        hx, hy = (ax_/va, ay_/va) if va > 1e-9 else (x/r, y/r)
        ix, iy = (vx/v, vy/v) if v > 1e-9 else (x/r, y/r)
        a_T = F/m
        books['ideal'] += a_T*dt; ideal_by_stage[i] += a_T*dt
        books['s']  += a_T*(1 - (tx*hx + ty*hy))*dt;  books['si'] += a_T*(1 - (tx*ix + ty*iy))*dt
        books['d']  += -(Dx*hx + Dy*hy)/m*dt;         books['di'] += -(Dx*ix + Dy*iy)/m*dt
        books['g']  += -(gx*hx + gy*hy)*dt;           books['gi'] += -(gx*ix + gy*iy)*dt
        books['c']  += w*w*(x*hx + y*hy)*dt           # centrifugal push in the rotating frame
        if on: prop[i] -= mdot*dt
        if q > maxq[0] and mode in ('burn', 'sep'): maxq = (q, t, z)
        if z > zmax[0]: zmax = (z, t)
        st = new; t += dt
        if on and dt < dt_full: prop[i] = 0.0
        dt = dt_full
        if record_every and abs(t/record_every - round(t/record_every)) < 0.5*dt/record_every:
            hist.append((t, z, math.hypot(*ground_rel(*st[:4])), math.hypot(st[2], st[3]), st[4]))
    x, y, vx, vy, m = st
    ap, pe = orbit(x, y, vx, vy)
    return dict(status=status or 'timeout', t=t, alt=math.hypot(x, y) - R_E,
                v=math.hypot(vx, vy), v_rel=math.hypot(*ground_rel(x, y, vx, vy)),
                apo=ap, peri=pe, m=m, prop_left=prop, maxq=maxq, zmax=zmax, events=events,
                books=books, ideal_by_stage=ideal_by_stage, v_pad=w*R_E, hist=hist)
```

## A.2 presets.py

```python
import math
from ascent import Stage, G0
LBF = 4.4482216
def saturn_v_as506():
    """Apollo 11 (AS-506) actual masses from MPR-SAT-FE-69-9 Sec. 20 (OCR, see dossier);
    thrust from the SA-503 flight manual; flows and Isp derived; S-II/S-IVB Isp recalled."""
    f5 = 2071716.0/(135.2 + 0.8*(161.6 - 135.2))          # kg/s, 5 F-1s, derived
    isp_sl = 7648000*LBF/(f5*G0)                            # s, derived
    isp_vac = 9160000*LBF/(f5*G0)                           # s, derived (upper bound)
    sic = Stage('S-IC', 167666.0, 2071716.0, f5*G0*isp_vac, isp_sl, isp_vac, steps=[(135.2, 0.8)])
    j2_isp = 421.0
    sii_F = 1140000*LBF
    sii = Stage('S-II', 55126.0, 438000.0, sii_F, 200.0, j2_isp, steps=[(298.3, 0.8)])
    sivb = Stage('S-IVB', 11273.0, 106907.0, 203000*LBF, 200.0, j2_isp)
    return dict(name='Saturn V (Apollo 11)', payload=48320.0, fairing=0.0, fairing_alt=1e9,
                Cd=0.5, A=math.pi*(10.06/2)**2, sep_coast=3.0, stages=[sic, sii, sivb]), (f5, isp_sl, isp_vac)
```

## A.3 run_v2.py

```python
import sys, math
sys.path.insert(0, '/tmp/p4work/v2')
from ascent import *
from presets import saturn_v_as506
def km(x): return 'inf' if x == float('inf') else ('-' if x is None else f"{x/1e3:.1f}")
def show(name, r):
    b = r['books']
    print(f"\n== {name}\n   end: {r['status']} at t={r['t']:.1f} s, altitude {r['alt']/1e3:.1f} km, inertial speed {r['v']:.0f} m/s,"
          f" apogee {km(r['apo'])} km, perigee {km(r['peri'])} km, mass {r['m']:.0f} kg")
    print(f"   propellant left per stage (kg): {[round(p) for p in r['prop_left']]}")
    print(f"   max-Q {r['maxq'][0]/1e3:.1f} kPa at t={r['maxq'][1]:.1f} s, altitude {r['maxq'][2]/1e3:.1f} km; highest point {r['zmax'][0]/1e3:.1f} km at t={r['zmax'][1]:.0f} s")
    print(f"   ideal dv {b['ideal']:.0f} m/s  (per stage {[round(d) for d in r['ideal_by_stage']]})")
    print(f"   ground-relative books: final speed rel. ground {r['v_rel']:.0f} + gravity {b['g']:.0f} + drag {b['d']:.0f} + steering {b['s']:.0f} - centrifugal {b['c']:.0f}"
          f" = {r['v_rel']+b['g']+b['d']+b['s']-b['c']:.0f}   (ground speed at pad {r['v_pad']:.0f} m/s)")
    print(f"   inertial books:        speed gained {r['v']-abs(r['v_pad']):.0f} + gravity {b['gi']:.0f} + drag {b['di']:.0f} + steering {b['si']:.0f}"
          f" = {r['v']-abs(r['v_pad'])+b['gi']+b['di']+b['si']:.0f}")
    for e in r['events']:
        print(f"   {e[0]:40s} t={e[1]:7.1f} s  alt={e[2]/1e3:7.1f} km  v_inertial={e[3]:6.0f} m/s")

if __name__ == '__main__':
    print("atmosphere check (z km, p Pa, rho kg/m3):")
    for z in [0, 11, 20, 32, 47, 51, 71, 86, 100, 200]:
        p, rho = atm1976(z*1e3); pe, re = atm_exp(z*1e3)
        print(f"   {z:4d}  {p:12.5g}  {rho:12.5g}   exp-fit rho {re:10.4g}")
    print(f"orbital speed 200 km {math.sqrt(GM/(R_E+200e3)):.1f} m/s, 400 km {math.sqrt(GM/(R_E+400e3)):.1f} m/s; ground speed equator {OMEGA*6378.137e3:.1f}, at 28.5 deg {OMEGA*R_E*math.cos(math.radians(28.5)):.1f}")

    D = dict(kick_angle_deg=3.5, up_pitch0_deg=10, up_pitch1_deg=5, dt=0.05)
    show("TEST 1  Falcon-9-class default, 15 t payload, direct insertion", fly(falcon9_class(), **D))
    show("TEST 1b same, dt = 0.02 s (step-size check)", fly(falcon9_class(), **{**D, 'dt': 0.02}))
    show("TEST 1c same, exponential atmosphere (rho0 1.225, H 8.5 km)", fly(falcon9_class(), atm=atm_exp, **D))
    r2 = fly(falcon9_class(), insertion='coast', target_apo=400e3, target_peri=380e3,
             **{**D, 'up_pitch0_deg': 20, 'up_pitch1_deg': 0})
    show("TEST 2  coast and circularise at 400 km (upper pitch 20 -> 0 deg)", r2)
    for ks in [150, 600]:
        show(f"TEST 3  pitch-over far too late: kick at {ks} m/s", fly(falcon9_class(), kick_speed=ks, **D))
    show("TEST 3b kick too hard: 6 degrees", fly(falcon9_class(), **{**D, 'kick_angle_deg': 6.0}))
    r = fly(falcon9_class(), vertical_only=True, dt=0.05, ground_speed=0.0)
    show("TEST 4  purely vertical, both stages, non-rotating Earth", r)
    e = [ev for ev in r['events'] if 'used up' in ev[0]][0]
    rb = R_E + e[2]; vb = e[3]
    print(f"   check: peak from burnout state by energy conservation = {(1/(1/rb - vb*vb/(2*GM)) - R_E)/1e3:.1f} km")
    show("TEST 4b purely vertical, rotating Earth (28.5 deg)", fly(falcon9_class(), vertical_only=True, dt=0.05))
    show("TEST 5  same rocket launched westward (ground speed -408 m/s)", fly(falcon9_class(), ground_speed=-OMEGA*R_E*math.cos(math.radians(28.5)), **D))

    sv, (f5, isl, ivac) = saturn_v_as506()
    print(f"\nSaturn V derived: S-IC flow {f5:.0f} kg/s, Isp_SL {isl:.1f} s, Isp at CECO {ivac:.1f} s; liftoff mass {sum(s.dry+s.prop for s in sv['stages'])+sv['payload']:.0f} kg")
    gs = OMEGA*6378.137e3*math.cos(math.radians(28.6))*math.sin(math.radians(72.0))
    for kick in [2.5, 2.9, 3.0]:
        show(f"TEST 6  Saturn V S-IC only (compare FER: OECO 161.6 s, 66.1 km, 2764 m/s space-fixed), kick {kick} deg at 60 m/s",
             fly(sv, ground_speed=gs, kick_angle_deg=kick, stop_after_stage=0, dt=0.05))
    for kick, p0, p1 in [(2.9, 35, 0)]:
        show(f"TEST 7  Saturn V to parking orbit (FER: insertion 709.3 s, 191.1 km, 7793.1 m/s; orbit 186.0 x 183.2 km), kick {kick}, upper pitch {p0}->{p1}",
             fly(sv, ground_speed=gs, kick_angle_deg=kick, up_pitch0_deg=p0, up_pitch1_deg=p1, target_peri=183e3, dt=0.05, upper_burn_s=520.0))
```

## A.4 capacity.py and ch11_numbers.py

```python
import sys; sys.path.insert(0,'/tmp/p4work/v2')
from ascent import *
def capable(veh):
    for kick in [3.0,3.5,4.0]:
        for p0 in [10,20,30,40]:
            for p1 in [-10,-5,0,5,10]:
                r=fly(veh,kick_angle_deg=kick,up_pitch0_deg=p0,up_pitch1_deg=p1,dt=0.2,target_peri=200e3)
                if r['status']=='orbit' and r['peri']>=199e3: return (kick,p0,p1,round(r['apo']/1e3),round(r['peri']/1e3))
    return None
def capacity(make):
    lo,hi=10000.0,40000.0
    while hi-lo>200:
        mid=(lo+hi)/2
        if capable(make(mid)): lo=mid
        else: hi=mid
    return round(lo), capable(make(lo))
print('expendable booster: max payload to perigee >= 200 km:', capacity(falcon9_class))
for frac in [0.08, 0.12, 0.16]:
    def mk(p, frac=frac):
        v=falcon9_class(p); s1=v['stages'][0]; held=frac*s1.prop
        v['stages'][0]=Stage('stage 1', s1.dry+held, s1.prop-held, s1.F_vac, s1.isp_sl, s1.isp_vac)
        return v
    print(f'booster keeps {frac:.0%} of its propellant for return:', capacity(mk))
```

```python
import math, sys; sys.path.insert(0,'/tmp/p4work/v2')
from ascent import GM, R_E, G0, OMEGA
LBF=4.4482216
ln=math.log
print("--- single vs two stage, Falcon-9-class masses (estimates), payload 15 t, fairing ignored")
s1d,s1p,s2d,s2p,pl=25600,405000,4000,114000,15000
for isp1,isp2,lab in [(311,348,'stage Isp: 311 s (stage-1 vac) / 348 s'),(311,311,'same engine both: 311 s')]:
    m0=s1d+s1p+s2d+s2p+pl
    dv1=isp1*G0*ln(m0/(m0-s1p)); dv2=isp2*G0*ln((s2d+s2p+pl)/(s2d+pl))
    print(f"  two stages [{lab}]: m0={m0} kg; dv1={dv1:.0f} dv2={dv2:.0f} total={dv1+dv2:.0f} m/s")
    for isp in (isp1,):
        dvs=isp*G0*ln(m0/(m0-s1p-s2p))
        print(f"  ONE stage, all tanks and structure kept, Isp {isp}: m0/mf={m0/(m0-s1p-s2p):.3f} dv={dvs:.0f} m/s")
# single stage payload for same dv as two-stage w/ same structure total
print("--- what payload can the single stage carry to the two-stage dv (isp 311 both)?")
m0=s1d+s1p+s2d+s2p+pl
dv2st=311*G0*ln(m0/(m0-s1p))+311*G0*ln((s2d+s2p+pl)/(s2d+pl))
# single stage with same dry 29.6 t and prop 519t: mf = 29600+P; (519000+29600+P)/(29600+P)=exp(dv/ve)
R=math.exp(dv2st/(311*G0)); P=(s1p+s2p - (R-1)*(s1d+s2d))/(R-1)
print(f"  two-stage dv {dv2st:.0f}; mass ratio needed {R:.2f}; single-stage payload {P:.0f} kg (negative = impossible)")
print("--- optimal split, two stages, equal Isp (311 s) and structural fraction eps=dry/(dry+prop)")
eps=0.06; mtot_minus_pl=548600.0; pl=15000.0
best=None
for f in [i/1000 for i in range(500,990)]:
    m1=f*mtot_minus_pl; m2=mtot_minus_pl-m1   # stage gross masses
    m0=m1+m2+pl; mf1=m0-(1-eps)*m1; m02=m2+pl; mf2=m02-(1-eps)*m2
    dv=311*G0*(ln(m0/mf1)+ln(m02/mf2))
    if best is None or dv>best[0]: best=(dv,f,m0/mf1,m02/mf2)
print(f"  eps={eps}: best first-stage share of gross mass {best[1]:.3f}, dv {best[0]:.0f}, mass ratios {best[2]:.3f} / {best[3]:.3f}")
print("--- Saturn V AS-506 (FER Sec. 20, actual, kg)")
sic_tot,sic_dry=2278688,130522; sii_tot,sii_dry=479964,36158; sivb_tot,sivb_dry=119119,11273
for n,tot,dry in [('S-IC',sic_tot,sic_dry),('S-II',sii_tot,sii_dry),('S-IVB',sivb_tot,sivb_dry)]:
    print(f"  {n}: dry/total at ignition = {dry/tot*100:.1f} %, total/dry = {tot/dry:.1f}")
f5 = 2071716.0/(135.2+0.8*26.4); isl=7648000*LBF/(f5*G0); ivac=9160000*LBF/(f5*G0)
print(f"  S-IC flow (derived) {f5:.0f} kg/s; Isp_SL {isl:.1f} s; Isp at CECO thrust {ivac:.1f} s")
mr=2899008/827292
print(f"  S-IC liftoff->OECO mass ratio {mr:.3f}, ln {ln(mr):.3f}; ideal dv at Isp 262/290/313: {[round(i*G0*ln(mr)) for i in (262,290,313)]}")
gs=465.1*math.cos(math.radians(28.6))
print(f"  pad inertial speed {gs:.0f} m/s (in-plane at az 72: {gs*math.sin(math.radians(72)):.0f}); FER OECO space-fixed 2764 -> gain approx {2764-gs:.0f}")
print("--- thrust to weight at liftoff")
W=2899008*G0; print(f"  Saturn V: 7,648,000 lbf={7648000*LBF/1e3:.0f} kN; weight {W/1e3:.0f} kN; T/W {7648000*LBF/W:.3f}; nominal 7,610,000 lbf -> {7610000*LBF/W:.3f}")
for F in (7607e3, 9*845e3, 7686e3):
    for m in (549054, 549054+15000):
        print(f"  Falcon 9: F={F/1e3:.0f} kN, m={m} kg: T/W {F/(m*G0):.3f}")
print(f"  F9 upper stage at ignition (model): 981 kN / ((4000+114000+15000+1900) kg*g0) = {981e3/((4000+114000+15000+1900)*G0):.3f}")
print("--- dynamic pressure check: Saturn V max-Q 735.2 lbf/ft2 =", 735.2*LBF/0.09290304, "Pa; 3.52 N/cm2 =", 3.52e4, "Pa")
print("--- 1 g hover waste: T/W=1.1 means only 10% of thrust accelerates; gravity loss rate g per second of vertical flight")
```

# Appendix B — printed results

## B.1 run_v2.py

```text
atmosphere check (z km, p Pa, rho kg/m3):
      0    1.0132e+05         1.225   exp-fit rho      1.225
     11         22700        0.3648   exp-fit rho     0.3358
     20        5529.3       0.08891   exp-fit rho     0.1165
     32        889.06      0.013555   exp-fit rho    0.02839
     47        115.85     0.0014965   exp-fit rho   0.004861
     51        70.458     0.0009069   exp-fit rho   0.003036
     71        4.4796    7.1965e-05   exp-fit rho  0.0002887
     86             0     6.958e-06   exp-fit rho  4.944e-05
    100             0     5.604e-07   exp-fit rho  9.523e-06
    200             0     2.541e-10   exp-fit rho  7.404e-11
orbital speed 200 km 7788.5 m/s, 400 km 7672.6 m/s; ground speed equator 465.1, at 28.5 deg 408.3

== TEST 1  Falcon-9-class default, 15 t payload, direct insertion
   end: orbit at t=520.6 s, altitude 253.2 km, inertial speed 7753 m/s, apogee 290.1 km, perigee 200.5 km, mass 27260 kg
   propellant left per stage (kg): [0, 8260]
   max-Q 37.0 kPa at t=63.3 s, altitude 11.0 km; highest point 261.8 km at t=414 s
   ideal dv 9169 m/s  (per stage [3762, 5407])
   ground-relative books: final speed rel. ground 7328 + gravity 1765 + drag 26 + steering 57 - centrifugal 5 = 9171   (ground speed at pad 408 m/s)
   inertial books:        speed gained 7344 + gravity 1151 + drag 21 + steering 655 = 9171
   pitch kick                               t=   14.0 s  alt=    0.4 km  v_inertial=   413 m/s
   stage 1 cut-off and separation           t=  145.7 s  alt=   83.4 km  v_inertial=  2895 m/s
   stage 2 ignition                         t=  152.7 s  alt=   93.8 km  v_inertial=  2861 m/s
   fairing jettison                         t=  164.1 s  alt=  110.0 km  v_inertial=  2886 m/s
   cut-off: orbit reached                   t=  520.6 s  alt=  253.2 km  v_inertial=  7753 m/s

== TEST 1b same, dt = 0.02 s (step-size check)
   end: orbit at t=520.6 s, altitude 253.9 km, inertial speed 7751 m/s, apogee 288.2 km, perigee 200.1 km, mass 27251 kg
   propellant left per stage (kg): [0, 8251]
   max-Q 36.9 kPa at t=63.4 s, altitude 11.0 km; highest point 262.3 km at t=414 s
   ideal dv 9171 m/s  (per stage [3763, 5409])
   ground-relative books: final speed rel. ground 7326 + gravity 1767 + drag 26 + steering 57 - centrifugal 5 = 9172   (ground speed at pad 408 m/s)
   inertial books:        speed gained 7343 + gravity 1153 + drag 21 + steering 655 = 9172
   pitch kick                               t=   14.0 s  alt=    0.4 km  v_inertial=   413 m/s
   stage 1 cut-off and separation           t=  145.7 s  alt=   83.4 km  v_inertial=  2895 m/s
   stage 2 ignition                         t=  152.7 s  alt=   93.9 km  v_inertial=  2860 m/s
   fairing jettison                         t=  164.0 s  alt=  110.0 km  v_inertial=  2885 m/s
   cut-off: orbit reached                   t=  520.6 s  alt=  253.9 km  v_inertial=  7751 m/s

== TEST 1c same, exponential atmosphere (rho0 1.225, H 8.5 km)
   end: orbit at t=520.9 s, altitude 247.0 km, inertial speed 7767 m/s, apogee 316.2 km, perigee 200.2 km, mass 27159 kg
   propellant left per stage (kg): [0, 8159]
   max-Q 34.4 kPa at t=67.4 s, altitude 12.7 km; highest point 257.3 km at t=409 s
   ideal dv 9176 m/s  (per stage [3757, 5420])
   ground-relative books: final speed rel. ground 7343 + gravity 1751 + drag 31 + steering 57 - centrifugal 5 = 9178   (ground speed at pad 408 m/s)
   inertial books:        speed gained 7359 + gravity 1138 + drag 27 + steering 655 = 9178
   pitch kick                               t=   14.0 s  alt=    0.4 km  v_inertial=   413 m/s
   stage 1 cut-off and separation           t=  145.7 s  alt=   82.8 km  v_inertial=  2887 m/s
   stage 2 ignition                         t=  152.7 s  alt=   93.1 km  v_inertial=  2853 m/s
   fairing jettison                         t=  164.8 s  alt=  110.0 km  v_inertial=  2880 m/s
   cut-off: orbit reached                   t=  520.9 s  alt=  247.0 km  v_inertial=  7767 m/s

== TEST 2  coast and circularise at 400 km (upper pitch 20 -> 0 deg)
   end: orbit at t=2458.7 s, altitude 403.4 km, inertial speed 7665 m/s, apogee 403.4 km, perigee 384.5 km, mass 26484 kg
   propellant left per stage (kg): [0, 7484]
   max-Q 37.0 kPa at t=63.3 s, altitude 11.0 km; highest point 403.4 km at t=2458 s
   ideal dv 9268 m/s  (per stage [3762, 5506])
   ground-relative books: final speed rel. ground 7231 + gravity 2000 + drag 26 + steering 18 - centrifugal 6 = 9270   (ground speed at pad 408 m/s)
   inertial books:        speed gained 7257 + gravity 1368 + drag 21 + steering 623 = 9270
   pitch kick                               t=   14.0 s  alt=    0.4 km  v_inertial=   413 m/s
   stage 1 cut-off and separation           t=  145.7 s  alt=   83.4 km  v_inertial=  2895 m/s
   stage 2 ignition                         t=  152.7 s  alt=   93.8 km  v_inertial=  2861 m/s
   fairing jettison                         t=  164.1 s  alt=  110.0 km  v_inertial=  2889 m/s
   cut-off 1 (orbit 403 x 282 km), coast    t=  522.5 s  alt=  306.0 km  v_inertial=  7747 m/s
   apogee: second burn starts               t= 2457.9 s  alt=  403.4 km  v_inertial=  7636 m/s
   second burn cut-off: orbit made round    t= 2458.7 s  alt=  403.4 km  v_inertial=  7665 m/s

== TEST 3  pitch-over far too late: kick at 150 m/s
   end: suborbital at t=549.3 s, altitude 498.8 km, inertial speed 7370 m/s, apogee 558.9 km, perigee -385.8 km, mass 19000 kg
   propellant left per stage (kg): [0, 0]
   max-Q 33.2 kPa at t=61.6 s, altitude 10.6 km; highest point 498.8 km at t=549 s
   ideal dv 10403 m/s  (per stage [3763, 6640])
   ground-relative books: final speed rel. ground 6930 + gravity 2980 + drag 21 + steering 482 - centrifugal 9 = 10405   (ground speed at pad 408 m/s)
   inertial books:        speed gained 6962 + gravity 2302 + drag 15 + steering 1127 = 10405
   pitch kick                               t=   30.1 s  alt=    2.1 km  v_inertial=   435 m/s
   stage 1 cut-off and separation           t=  145.7 s  alt=  107.2 km  v_inertial=  2458 m/s
   fairing jettison                         t=  147.0 s  alt=  110.1 km  v_inertial=  2447 m/s
   stage 2 ignition                         t=  152.7 s  alt=  123.0 km  v_inertial=  2396 m/s
   stage 2 cut-off (propellant used up)     t=  549.3 s  alt=  498.8 km  v_inertial=  7370 m/s

== TEST 3  pitch-over far too late: kick at 600 m/s
   end: suborbital at t=549.3 s, altitude 498.9 km, inertial speed 7047 m/s, apogee 513.4 km, perigee -1245.9 km, mass 19000 kg
   propellant left per stage (kg): [0, 0]
   max-Q 33.1 kPa at t=61.5 s, altitude 10.6 km; highest point 498.9 km at t=549 s
   ideal dv 10403 m/s  (per stage [3763, 6640])
   ground-relative books: final speed rel. ground 6607 + gravity 3126 + drag 21 + steering 661 - centrifugal 9 = 10406   (ground speed at pad 408 m/s)
   inertial books:        speed gained 6639 + gravity 2474 + drag 14 + steering 1279 = 10406
   pitch kick                               t=   76.6 s  alt=   18.2 km  v_inertial=   725 m/s
   stage 1 cut-off and separation           t=  145.7 s  alt=  108.3 km  v_inertial=  2388 m/s
   fairing jettison                         t=  146.5 s  alt=  110.1 km  v_inertial=  2381 m/s
   stage 2 ignition                         t=  152.7 s  alt=  124.3 km  v_inertial=  2324 m/s
   stage 2 cut-off (propellant used up)     t=  549.3 s  alt=  498.9 km  v_inertial=  7047 m/s

== TEST 3b kick too hard: 6 degrees
   end: crash at t=443.6 s, altitude -0.0 km, inertial speed 1171 m/s, apogee 2.0 km, perigee -6302.4 km, mass 51279 kg
   propellant left per stage (kg): [0, 30379]
   max-Q 1581.8 kPa at t=403.3 s, altitude 11.7 km; highest point 78.1 km at t=238 s
   ideal dv 7059 m/s  (per stage [3759, 3301])
   ground-relative books: final speed rel. ground 772 + gravity 775 + drag 5424 + steering 92 - centrifugal 2 = 7060   (ground speed at pad 408 m/s)
   inertial books:        speed gained 763 + gravity 304 + drag 5417 + steering 576 = 7060
   pitch kick                               t=   14.0 s  alt=    0.4 km  v_inertial=   413 m/s
   stage 1 cut-off and separation           t=  145.7 s  alt=   51.1 km  v_inertial=  3206 m/s
   stage 2 ignition                         t=  152.7 s  alt=   55.2 km  v_inertial=  3193 m/s

== TEST 4  purely vertical, both stages, non-rotating Earth
   end: crash at t=3420.6 s, altitude -0.1 km, inertial speed 1723 m/s, apogee 154.8 km, perigee -6371.0 km, mass 19000 kg
   propellant left per stage (kg): [0, 0]
   max-Q 33.1 kPa at t=61.6 s, altitude 10.6 km; highest point 4569.6 km at t=1886 s
   ideal dv 10403 m/s  (per stage [3763, 6640])
   ground-relative books: final speed rel. ground 1723 + gravity 3133 + drag 5537 + steering 0 - centrifugal 0 = 10393   (ground speed at pad 0 m/s)
   inertial books:        speed gained 1723 + gravity 3133 + drag 5537 + steering 0 = 10393
   stage 1 cut-off and separation           t=  145.7 s  alt=  108.1 km  v_inertial=  2325 m/s
   fairing jettison                         t=  146.6 s  alt=  110.1 km  v_inertial=  2317 m/s
   stage 2 ignition                         t=  152.7 s  alt=  124.1 km  v_inertial=  2258 m/s
   stage 2 cut-off (propellant used up)     t=  549.3 s  alt= 1253.6 km  v_inertial=  5629 m/s
   check: peak from burnout state by energy conservation = 4569.6 km

== TEST 4b purely vertical, rotating Earth (28.5 deg)
   end: crash at t=3446.5 s, altitude -0.0 km, inertial speed 1783 m/s, apogee 157.5 km, perigee -6362.5 km, mass 19000 kg
   propellant left per stage (kg): [0, 0]
   max-Q 33.1 kPa at t=61.5 s, altitude 10.6 km; highest point 4610.1 km at t=1898 s
   ideal dv 10403 m/s  (per stage [3763, 6640])
   ground-relative books: final speed rel. ground 1735 + gravity 3129 + drag 5535 + steering 3 - centrifugal 10 = 10393   (ground speed at pad 408 m/s)
   inertial books:        speed gained 1375 + gravity 2631 + drag 5492 + steering 895 = 10393
   stage 1 cut-off and separation           t=  145.7 s  alt=  108.4 km  v_inertial=  2363 m/s
   fairing jettison                         t=  146.4 s  alt=  110.0 km  v_inertial=  2356 m/s
   stage 2 ignition                         t=  152.7 s  alt=  124.4 km  v_inertial=  2298 m/s
   stage 2 cut-off (propellant used up)     t=  549.3 s  alt= 1257.5 km  v_inertial=  5653 m/s

== TEST 5  same rocket launched westward (ground speed -408 m/s)
   end: suborbital at t=549.3 s, altitude 114.7 km, inertial speed 8449 m/s, apogee 2681.0 km, perigee 49.6 km, mass 19000 kg
   propellant left per stage (kg): [0, 0]
   max-Q 37.8 kPa at t=63.5 s, altitude 11.0 km; highest point 199.7 km at t=339 s
   ideal dv 10399 m/s  (per stage [3762, 6638])
   ground-relative books: final speed rel. ground 8864 + gravity 1420 + drag 27 + steering 94 - centrifugal 4 = 10402   (ground speed at pad -408 m/s)
   inertial books:        speed gained 8041 + gravity 1255 + drag 17 + steering 1089 = 10402
   pitch kick                               t=   14.0 s  alt=    0.4 km  v_inertial=   413 m/s
   stage 1 cut-off and separation           t=  145.7 s  alt=   77.7 km  v_inertial=  2253 m/s
   stage 2 ignition                         t=  152.7 s  alt=   86.9 km  v_inertial=  2214 m/s
   fairing jettison                         t=  172.0 s  alt=  110.0 km  v_inertial=  2247 m/s
   stage 2 cut-off (propellant used up)     t=  549.3 s  alt=  114.7 km  v_inertial=  8449 m/s

Saturn V derived: S-IC flow 13253 kg/s, Isp_SL 261.8 s, Isp at CECO 313.5 s; liftoff mass 2899008 kg

== TEST 6  Saturn V S-IC only (compare FER: OECO 161.6 s, 66.1 km, 2764 m/s space-fixed), kick 2.5 deg at 60 m/s
   end: suborbital at t=161.6 s, altitude 75.4 km, inertial speed 2738 m/s, apogee 153.2 km, perigee -6033.0 km, mass 827402 kg
   propellant left per stage (kg): [0, 438000, 106907]
   max-Q 32.6 kPa at t=76.2 s, altitude 11.0 km; highest point 75.3 km at t=162 s
   ideal dv 3692 m/s  (per stage [3692, 0, 0])
   ground-relative books: final speed rel. ground 2387 + gravity 1269 + drag 40 + steering 0 - centrifugal 3 = 3693   (ground speed at pad 388 m/s)
   inertial books:        speed gained 2349 + gravity 621 + drag 34 + steering 690 = 3693
   pitch kick                               t=   22.8 s  alt=    0.6 km  v_inertial=   393 m/s
   S-IC cut-off (propellant used up)        t=  161.6 s  alt=   75.4 km  v_inertial=  2738 m/s

== TEST 6  Saturn V S-IC only (compare FER: OECO 161.6 s, 66.1 km, 2764 m/s space-fixed), kick 2.9 deg at 60 m/s
   end: suborbital at t=161.6 s, altitude 66.6 km, inertial speed 2824 m/s, apogee 116.7 km, perigee -5977.9 km, mass 827402 kg
   propellant left per stage (kg): [0, 438000, 106907]
   max-Q 34.3 kPa at t=76.6 s, altitude 11.0 km; highest point 66.6 km at t=162 s
   ideal dv 3691 m/s  (per stage [3691, 0, 0])
   ground-relative books: final speed rel. ground 2457 + gravity 1193 + drag 45 + steering 0 - centrifugal 3 = 3692   (ground speed at pad 388 m/s)
   inertial books:        speed gained 2436 + gravity 557 + drag 39 + steering 659 = 3692
   pitch kick                               t=   22.8 s  alt=    0.6 km  v_inertial=   393 m/s
   S-IC cut-off (propellant used up)        t=  161.6 s  alt=   66.6 km  v_inertial=  2824 m/s

== TEST 6  Saturn V S-IC only (compare FER: OECO 161.6 s, 66.1 km, 2764 m/s space-fixed), kick 3.0 deg at 60 m/s
   end: suborbital at t=161.6 s, altitude 64.4 km, inertial speed 2844 m/s, apogee 108.6 km, perigee -5965.5 km, mass 827402 kg
   propellant left per stage (kg): [0, 438000, 106907]
   max-Q 34.8 kPa at t=76.7 s, altitude 11.0 km; highest point 64.4 km at t=162 s
   ideal dv 3691 m/s  (per stage [3691, 0, 0])
   ground-relative books: final speed rel. ground 2473 + gravity 1174 + drag 47 + steering 0 - centrifugal 3 = 3692   (ground speed at pad 388 m/s)
   inertial books:        speed gained 2456 + gravity 542 + drag 41 + steering 652 = 3692
   pitch kick                               t=   22.8 s  alt=    0.6 km  v_inertial=   393 m/s
   S-IC cut-off (propellant used up)        t=  161.6 s  alt=   64.4 km  v_inertial=  2844 m/s

== TEST 7  Saturn V to parking orbit (FER: insertion 709.3 s, 191.1 km, 7793.1 m/s; orbit 186.0 x 183.2 km), kick 2.9, upper pitch 35->0
   end: orbit at t=705.4 s, altitude 222.5 km, inertial speed 7768 m/s, apogee 237.7 km, perigee 183.7 km, mass 130185 kg
   propellant left per stage (kg): [0, 0, 70480]
   max-Q 34.3 kPa at t=76.6 s, altitude 11.0 km; highest point 222.5 km at t=705 s
   ideal dv 9211 m/s  (per stage [3691, 4501, 1019])
   ground-relative books: final speed rel. ground 7366 + gravity 1639 + drag 45 + steering 165 - centrifugal 4 = 9212   (ground speed at pad 388 m/s)
   inertial books:        speed gained 7380 + gravity 954 + drag 39 + steering 839 = 9212
   pitch kick                               t=   22.8 s  alt=    0.6 km  v_inertial=   393 m/s
   S-IC cut-off and separation              t=  161.6 s  alt=   66.6 km  v_inertial=  2824 m/s
   S-II ignition                            t=  164.6 s  alt=   69.3 km  v_inertial=  2815 m/s
   S-II cut-off and separation              t=  535.8 s  alt=  209.2 km  v_inertial=  6770 m/s
   S-IVB ignition                           t=  538.8 s  alt=  209.7 km  v_inertial=  6769 m/s
   cut-off: orbit reached                   t=  705.4 s  alt=  222.5 km  v_inertial=  7768 m/s
```

## B.2 capacity.py (binary search, resolution about ±0.2 t)

```text
expendable booster: max payload to perigee >= 200 km: (24180, (3.5, 20, 5, 306, 203))
booster keeps 8% of its propellant for return: (19375, (4.0, 40, 0, 376, 201))
booster keeps 12% of its propellant for return: (17031, (3.5, 40, 0, 278, 204))
booster keeps 16% of its propellant for return: (14805, (3.0, 40, 0, 317, 202))
```

## B.3 ch11_numbers.py

```text
--- single vs two stage, Falcon-9-class masses (estimates), payload 15 t, fairing ignored
  two stages [stage Isp: 311 s (stage-1 vac) / 348 s]: m0=563600 kg; dv1=3867 dv2=6641 total=10508 m/s
  ONE stage, all tanks and structure kept, Isp 311: m0/mf=12.637 dv=7736 m/s
  two stages [same engine both: 311 s]: m0=563600 kg; dv1=3867 dv2=5935 total=9802 m/s
  ONE stage, all tanks and structure kept, Isp 311: m0/mf=12.637 dv=7736 m/s
--- what payload can the single stage carry to the two-stage dv (isp 311 both)?
  two-stage dv 9802; mass ratio needed 24.88; single-stage payload -7862 kg (negative = impossible)
--- optimal split, two stages, equal Isp (311 s) and structural fraction eps=dry/(dry+prop)
  eps=0.06: best first-stage share of gross mass 0.860, dv 9423, mass ratios 4.692 / 4.682
--- Saturn V AS-506 (FER Sec. 20, actual, kg)
  S-IC: dry/total at ignition = 5.7 %, total/dry = 17.5
  S-II: dry/total at ignition = 7.5 %, total/dry = 13.3
  S-IVB: dry/total at ignition = 9.5 %, total/dry = 10.6
  S-IC flow (derived) 13253 kg/s; Isp_SL 261.8 s; Isp at CECO thrust 313.5 s
  S-IC liftoff->OECO mass ratio 3.504, ln 1.254; ideal dv at Isp 262/290/313: [3222, 3566, 3849]
  pad inertial speed 408 m/s (in-plane at az 72: 388); FER OECO space-fixed 2764 -> gain approx 2356
--- thrust to weight at liftoff
  Saturn V: 7,648,000 lbf=34020 kN; weight 28430 kN; T/W 1.197; nominal 7,610,000 lbf -> 1.191
  Falcon 9: F=7607 kN, m=549054 kg: T/W 1.413
  Falcon 9: F=7607 kN, m=564054 kg: T/W 1.375
  Falcon 9: F=7605 kN, m=549054 kg: T/W 1.412
  Falcon 9: F=7605 kN, m=564054 kg: T/W 1.375
  Falcon 9: F=7686 kN, m=549054 kg: T/W 1.427
  Falcon 9: F=7686 kN, m=564054 kg: T/W 1.390
  F9 upper stage at ignition (model): 981 kN / ((4000+114000+15000+1900) kg*g0) = 0.742
--- dynamic pressure check: Saturn V max-Q 735.2 lbf/ft2 = 35201.566281577005 Pa; 3.52 N/cm2 = 35200.0 Pa
--- 1 g hover waste: T/W=1.1 means only 10% of thrust accelerates; gravity loss rate g per second of vertical flight
```
