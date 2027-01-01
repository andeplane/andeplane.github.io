# Chapter 8 dossier: `spacex-engines` — What makes Merlin and Raptor what they are?

Status: complete draft. Research date: 7 December 2026.

## Method note (read first)

- Partway through this research the coordinator changed the method: no further page fetches
  (WebFetch), only web-search result text. Status labels in this dossier therefore mean:
  - `verified` — I read it in a fetched primary page earlier in this session, or the search-result
    text from the primary source's own domain (spacex.com, content.spacex.com, x.com/SpaceX,
    x.com/elonmusk, nasa.gov, faa.gov, blueorigin.com, l3harris.com ...) states it.
  - `derived` — computed by me; computation shown.
  - `recalled, not re-read` — I know the figure from the named primary document but did not see it
    in a fetched page or result text in this session. Page/table given so it can be checked. The
    page must not print it until someone checks it.
  - `secondary` — from a news report of a dated statement or event; acceptable only for events
    (flight outcomes) where no fetchable primary exists.
  - `unverified` — could not confirm. Do not print.
- spacex.com vehicle pages are JavaScript-rendered and returned no content; SpaceX mission pages
  were read through SpaceX's own content API (`content.spacex.com/api/spacex-website/missions/...`),
  which serves the same text as `spacex.com/launches/...`.
- x.com posts could not be opened (robots); the post text shown in search results on x.com is used
  under the rule above.

## Status at a glance (as of 7 December 2026)

- **Falcon 9 / Merlin**: current primary figures come from the *Falcon User's Guide*, change log
  "Version 8, March 2025", served at `spacex.com/assets/media/falcon-users-guide-2025-05-09.pdf`
  (read in full-text extraction on 7 Dec 2026, first ~40 % of the document). It gives thrust,
  throttle range, restart, cycle, pintle injector, copper-alloy regenerative liner, MVac 165:1
  nozzle and TEA-TEB ignition. It gives **no Isp, no chamber pressure, no engine mass**.
- **Raptor 3** is the flying engine. Starship/Super Heavy V3 has flown four times with it:
  Flight 12 (22 May 2026), 13 (24 Jul 2026), 14 (28 Sep 2026, first orbital flight) and
  15 (13 Nov 2026; ship caught by the tower on 14 Nov, per press). Flight 16 is reported as
  targeted for mid-December 2026 (press only; do not print a date).
- **Raptor 3 thrust is a moving target.** SpaceX's 3 Aug 2024 figure is 280 tf at sea level; Elon
  Musk wrote on 26 Oct 2026 that "we can only reliably get to around 230 t-F with Raptor 3", and the
  same day that Raptor 4 "will be 300 tons of thrust at sea level". The page must present 280 tf as
  the stated design figure and say plainly that the flying engines have been run lower.
- **Starship V3 counts**: 33 Raptor 3 on Super Heavy; 6 on the ship (3 sea-level, 3 vacuum),
  verified from SpaceX flight pages. **Planned (V4)**: FAA's April 2025 Tiered EA lists an
  "upgraded" Super Heavy with 35 engines and 103 MN, and an upgraded Starship with 9 engines and
  28.7 MN.

---

## 1. Core explanation (draft prose)

### Two engines, one question

Everything in the first seven chapters comes down to two numbers: how hard an engine pushes, and
how fast its exhaust leaves. SpaceX has built two large engines, and they answer those two numbers
in very different ways. Merlin, which flies Falcon 9, is the cheap and certain answer. Raptor, which
flies Starship, is the ambitious one. I find it useful to read them side by side, because nearly
every difference between them is a choice you can now explain.

### Merlin: the sure way

Merlin burns kerosene (RP-1) with liquid oxygen. Kerosene is dense, stays liquid at room
temperature, and rocket engines had been burning it with oxygen since the 1950s. It is not the
fastest exhaust you can get, but it is a well-mapped road.

The pumps are driven by a gas generator. A small side stream of propellant burns in its own little
chamber, at a temperature low enough for the turbine blades to survive, spins the turbine, and is
then thrown overboard. That is the price of the cycle: a few percent of the propellant does no
useful work in the main chamber. What you buy is simplicity. The turbine never has to sit at the
main chamber's pressure, and the pump and the chamber are almost independent of each other.

Two more choices show the same taste. The injector is a pintle, a single central post that sprays
propellant outward in a sheet; SpaceX says it gives the engine inherent combustion stability, the
problem that chapter 7 warned about. And the chamber and nozzle are cooled by the fuel itself,
flowing through channels milled into a copper-alloy liner before it is burned.

The first Merlin, in 2006, had an ablative chamber that charred away as it ran. The next version,
Merlin 1C, was cooled by its own fuel. Merlin 1D, flying since 2013, is the one Falcon 9 uses
today. Each one pushes 845 kN at sea level. Nine of them sit under the first stage, so one can fail
and the others can still finish much of the job.

[[SIM: Merlin 1D on the common axes, sea level. The reader should notice the exit pressure is
below the outside pressure at sea level, so a little thrust is lost to the air around the bell.]]

### The second stage: same engine, bigger bell

The upper stage carries one Merlin Vacuum. Its chamber is a Merlin's, but its nozzle is huge: the
exit area is 165 times the throat. In vacuum that turns more of the heat into speed, as chapter 4
promised. At sea level the same bell would be a disaster, because the gas would leave at a small
fraction of an atmosphere and the outside air would push back on the inside of the bell.

### Coming home on one engine

A returning Falcon 9 booster lands on a single Merlin. The Falcon User's Guide gives the sea-level
throttle range as 845 kN down to about 482 kN. A nearly empty booster weighs much less than that,
so even at its lowest setting one engine lifts more than the booster's weight. It cannot hover. The
landing burn is timed so that speed and height reach zero together, and the engine shuts down at
that moment.

### Raptor: why methane

Raptor burns methane with liquid oxygen. SpaceX has given its reasons in Elon Musk's papers and
talks, and each one connects to an earlier chapter.

Methane leaves less soot behind when it burns fuel-rich, so the inside of the engine stays clean,
which matters when an engine is meant to fly many times. Its exhaust is lighter than kerosene's, so
for the same chamber temperature it leaves faster. Liquid methane is stored at about 112 kelvin and
liquid oxygen at about 90, so the two tanks are cold in the same way and can share a wall. Both
propellants can be boiled a little and fed back to pressurise their own tanks, so the vehicle does
not need a separate helium supply. And on Mars, methane and oxygen can be made from carbon dioxide
in the air and water in the ground.

### Why full flow, and why such high pressure

Raptor's cycle is full-flow staged combustion. There are two preburners. One burns a little oxygen
in all of the methane and drives the methane pump. The other burns a little methane in all of the
oxygen and drives the oxygen pump. Both hot gas streams then go into the main chamber, where they
finish burning. Nothing is thrown overboard; every gram of propellant goes out through the nozzle.

Because all the propellant flows through the turbines, each turbine can run cooler for the same
power. That is what lets Raptor reach chamber pressures that Merlin never tries for. Musk said
Raptor 2 ran routinely at 300 bar in January 2022, and that a Raptor 3 test reached 350 bar in May
2023.

Why chase pressure? Thrust is chamber pressure times throat area times a number set by the nozzle
shape. Super Heavy is 9 metres across, and every engine has to fit under that circle. If you double
the chamber pressure, you double the thrust from the same throat. Higher pressure also lets a short,
sea-level bell expand the gas further before it meets the air, which raises the exhaust speed at
sea level.

[[SIM: put Merlin 1D, Raptor 3 and RS-25 on the same axes. Push the outside pressure from sea level
to vacuum. The reader should notice that all three gain, and that the gain is largest for the
engine whose bell is widest relative to its throat.]]

### From Raptor 1 to Raptor 3

In August 2024 SpaceX published three versions side by side. Raptor 1: 185 tonnes-force of thrust,
2,080 kg. Raptor 2: 230 tonnes-force, 1,630 kg. Raptor 3: 280 tonnes-force, 1,525 kg. Once the
plumbing and protection that the vehicle has to carry for each engine are added, the totals were
3,630, 2,875 and 1,720 kg.

The last column is the one I find most telling. Musk explained that Raptor 3 routes its secondary
flows inside the engine and cools exposed parts with propellant, so it needs no heat shield around
it and no fire suppression. The engine got stronger mainly by getting simpler.

The flight record is more sober than the brochure. Raptor 3 first flew on Starship's twelfth test
flight, on 22 May 2026. On that flight one booster engine shut down on the way up, several failed
to relight for the return burn, and the ship lost one vacuum engine and still reached its planned
path. By the fourteenth flight, in September 2026, the ship reached orbit for the first time. In
October 2026 Musk wrote that Raptor 3 can only reliably reach around 230 tonnes-force, and that
Raptor 4 is meant to reach 300.

### Why so many engines

Super Heavy carries 33 Raptors. Many medium engines, rather than a few huge ones, let one design be
built in large numbers and improved quickly, let the vehicle steer by throttling and swivelling
engines, and let it lose an engine and carry on. They also make the return possible: a booster
that lands with three of its 33 engines lit can throttle low enough to come down gently.

### Small engines

Dragon carries two kinds of much smaller engines. Draco thrusters steer it in orbit. SuperDraco
engines, built into its sides, are there to pull the capsule away from a failing rocket. Both burn
nitrogen tetroxide with monomethylhydrazine, which ignite on contact, and both are fed by tank
pressure alone, with no pumps, because they must light instantly and every time. SuperDraco's
chamber is 3D-printed from a nickel superalloy. Starlink satellites go further still and use
electric thrusters; chapter 10 is about them.

Notes for the designer on the prose:
- Every number in the prose appears in the fact tables below with its status. Four statements in
  the prose rest on `recalled, not re-read` sources and must be checked before publishing: the
  Merlin history (1A ablative 2006, 1C regenerative, 1D from 2013), the methane rationale as
  SpaceX's stated reasons (Musk, *New Space* 2017), the boiling points (NIST WebBook), and the
  SuperDraco printed Inconel chamber and NTO/MMH propellants (SpaceX Dragon page / SpaceX 2014
  release). If they cannot be checked, cut them; the chapter stands without them.
- "Musk said" statements are claims by the builder, dated. Do not turn them into measurements.

---

## 2. The one equation

$$F = C_F\,p_c\,A_t,\qquad C_F = \eta_n\,\Gamma\sqrt{\frac{2\gamma}{\gamma-1}\left[1-\left(\frac{p_e}{p_c}\right)^{\frac{\gamma-1}{\gamma}}\right]} + \frac{p_e-p_a}{p_c}\,\frac{A_e}{A_t}$$

with $\Gamma=\sqrt{\gamma}\left(\frac{2}{\gamma+1}\right)^{\frac{\gamma+1}{2(\gamma-1)}}$.

For the page the short form is the point: **thrust = chamber pressure × throat area × thrust
coefficient**. And the efficiency follows from the same symbols:

$$I_{sp} = \frac{c^*\,C_F}{g_0},\qquad \dot m = \frac{p_c A_t}{c^*}.$$

| Symbol | Meaning | Tied to on the page |
|---|---|---|
| $F$ | thrust, N | the thrust readout |
| $p_c$ | chamber pressure, Pa | the throttle (the sim throttles by lowering $p_c$) and the engine choice (97 bar Merlin model, 300–350 bar Raptor) |
| $A_t$ | throat area, m² | fixed per engine; shown as the throat circle in the engine silhouettes |
| $C_F$ | thrust coefficient (dimensionless, about 1.5–2) | what the nozzle adds; changes as the reader moves the outside pressure |
| $A_e/A_t=\varepsilon$ | expansion (area) ratio | fixed per engine; Merlin 1D ≈ 16 (model), MVac 165 (SpaceX) |
| $p_e$ | exit pressure, set by $\varepsilon$, $\gamma$ and $p_c$ | the exit-pressure bar next to the outside-pressure bar |
| $p_a$ | outside (ambient) pressure | the altitude / pressure slider |
| $\gamma$ | ratio of specific heats of the exhaust (effective) | not a control; a per-propellant constant (1.20–1.25) |
| $\eta_n$ | nozzle efficiency (divergence, friction) | not a control; fitted per engine, 0.95–1.0 |
| $c^*$ | characteristic velocity, m/s: how good the chamber is (hot, light gas) | the propellant choice from chapter 3 |
| $g_0$ | 9.80665 m/s², converts exhaust speed to Isp in seconds | — |

---

## 3. Derivation layer

Assumptions: steady, one-dimensional, isentropic flow of a calorically perfect gas with constant
$\gamma$ and molar mass from chamber to exit; chamber velocity negligible; choked throat; a single
exit plane with uniform properties. (These are the chapter-4 assumptions; derivation of the
isentropic relations: NACA Report 1135, eqs. 44–45 and 80–86; Huzel & Huang, NASA SP-125, ch. 1.)

1. **Thrust from momentum and pressure** (chapter 1 plus the pressure term from chapter 4): a
   control volume around the engine gives
   $$F = \dot m\,v_e + (p_e - p_a)A_e .$$
2. **Exit velocity** from the steady energy equation, $h_c = h_e + v_e^2/2$, with
   $h = c_pT$, $c_p=\gamma R/(\gamma-1)$ and the isentrope $T_e/T_c=(p_e/p_c)^{(\gamma-1)/\gamma}$:
   $$v_e=\sqrt{\frac{2\gamma}{\gamma-1}\,R T_c\left[1-\left(\frac{p_e}{p_c}\right)^{\frac{\gamma-1}{\gamma}}\right]},\qquad R=\frac{R_u}{\mathcal M}.$$
3. **Choked mass flow**: at the throat $M=1$, which gives
   $$\dot m=\frac{p_cA_t}{\sqrt{RT_c}}\,\Gamma\equiv\frac{p_cA_t}{c^*},\qquad c^*=\frac{\sqrt{RT_c}}{\Gamma}.$$
4. **Combine**: $F=\dot m v_e+(p_e-p_a)A_e=p_cA_t\left[\Gamma\frac{v_e}{\sqrt{RT_c}}+\frac{p_e-p_a}{p_c}\varepsilon\right]=p_cA_tC_F$.
   A nozzle efficiency $\eta_n$ is applied to the momentum term only.
5. **Exit pressure from the area ratio** (solve for the supersonic root $M_e$):
   $$\varepsilon=\frac{1}{M_e}\left[\frac{2}{\gamma+1}\left(1+\frac{\gamma-1}{2}M_e^2\right)\right]^{\frac{\gamma+1}{2(\gamma-1)}},\qquad \frac{p_e}{p_c}=\left(1+\frac{\gamma-1}{2}M_e^2\right)^{-\frac{\gamma}{\gamma-1}} .$$
6. **Sea level to vacuum**: because $\dot m$, $v_e$ and $p_e$ do not depend on $p_a$,
   $$F_{vac}-F_{SL}=p_{a,SL}\,A_e,\qquad I_{sp,vac}-I_{sp,SL}=\frac{c^*\,\varepsilon}{g_0}\,\frac{p_{a,SL}}{p_c}.$$
   This one line is worth showing on the page: the gain from sea level to vacuum is just the air
   pressure acting on the exit area. It is also how I fitted $c^*$ for engines whose builders publish
   both Isp values (section 4).
7. **Throttling** (lowering $p_c$ with fixed $A_t$): $\dot m$ and the momentum part of $F$ fall in
   proportion to $p_c$, but the $-p_aA_e$ term does not, so sea-level Isp falls as you throttle down,
   and $p_e$ falls with $p_c$ until the flow separates from the bell wall.
8. **Why chamber pressure buys thrust per area**: at fixed $\varepsilon$, $F\propto p_cA_t$, so the
   thrust that fits under a fixed base area rises in proportion to $p_c$; and at fixed $p_e$ (set so
   the bell does not separate at sea level), a higher $p_c$ allows a larger $p_c/p_e$, a larger
   $\varepsilon$, and therefore higher sea-level $C_F$ and Isp.

---

## 4. Model for the simulation

### 4.1 Equations

Per engine, store $(\gamma, p_{c,100\%}, \varepsilon, \eta_n, c^*, A_t)$. For a throttle setting
$\tau$ (fraction of rated chamber pressure) and an outside pressure $p_a$:

```
pc   = tau * pc_rated
Me   = supersonic root of area-Mach relation(eps, gamma)        # once per engine
pe   = pc * (1 + (gamma-1)/2*Me^2)^(-gamma/(gamma-1))
CFm  = eta_n * Gamma(gamma) * sqrt(2*gamma/(gamma-1) * (1 - (pe/pc)^((gamma-1)/gamma)))
CF   = CFm + (pe - pa)/pc * eps
F    = pc * At * CF
mdot = pc * At / cstar
Isp  = F / (mdot * g0)
separated = pe < 0.3 * pa       # flag only; see section 5
```

If the reader throttles "by thrust" (as the Falcon User's Guide states its throttle range), solve
for $\tau$ with a 1-D root find. Outside pressure: U.S. Standard Atmosphere 1976 (sea level
101,325 Pa); for the slider, an exponential with 7.0–8.5 km scale height is adequate for display,
but use the 1976 table if the page prints altitudes.

### 4.2 How the parameters were obtained

- **γ** is an *effective* constant per propellant family, not a measured value: 1.22 for
  kerosene/oxygen (it reproduces the RD-180's and F-1's published sea-level and vacuum Isp with
  η_n ≈ 1.0), 1.20 for methane/oxygen (assumed; no engine with fully published data was available),
  1.25 for hydrogen/oxygen.
- **c\*** for engines with published $p_c$, ε and both Isp values comes directly from step 6 of the
  derivation: $c^* = g_0 (I_{vac}-I_{SL})\,p_c/(\varepsilon\,p_{a})$. Then $\eta_n$ is fitted to the
  vacuum Isp. $A_t$ comes from sea-level thrust.
- **Merlin 1D**: SpaceX publishes thrust and (historically) Isp but **not** chamber pressure,
  expansion ratio or throat size. I **assumed** $p_c$ = 97 bar and η_n = 0.98, then solved for ε and
  c\* so that the model reproduces 282 s and 311 s. Result ε = 15.6. Note that the exit diameter
  (1.04 m) does not depend on the assumed $p_c$, because $A_e$ is fixed by
  $(F_{vac}-F_{SL})/p_a$ once Isp and sea-level thrust are given.
- **Merlin Vacuum**: same chamber as the 1D (same $p_c$, c\*), ε = 165 from SpaceX, η_n fitted to
  348 s (gives 1.00), $A_t$ from 981 kN.
- **Raptor 2 and 3**: $p_c$ is Musk's stated value (300 bar, 350 bar). SpaceX's "specific impulse"
  figures (347 s, 350 s) are read as the **vacuum Isp of the sea-level engine** (Musk, 9 Sep 2019:
  sea-level Raptor's vacuum Isp is ~350 s, ~380 s with the vacuum nozzle). ε = 34 is **assumed**
  (SpaceX has published no Raptor expansion ratio); η_n = 0.98 assumed; c\* fitted to the vacuum Isp;
  $A_t$ from sea-level thrust. The model's sea-level Isp (325 s, 331 s) is therefore an **output of
  assumptions**, not a SpaceX figure.
- **Raptor Vacuum**: ε = 90 **assumed**, η_n = 1.0, c\* fitted to Musk's 378 s (28 Jun 2021); throat
  taken equal to Raptor 2's because SpaceX has published no RVac thrust. Its c\* comes out 3 % above
  the sea-level Raptor 2 fit; see Open questions — the single-γ model cannot get from 347 s to
  378 s with the same chamber unless ε ≈ 320, so either SpaceX's sea-level figure is conservative or
  the sea-level nozzle loses more than 2 %.

### 4.3 Parameter table (from the fitting script, run 7 Dec 2026)

| Engine | γ | p_c bar | ε | η_n | c\* m/s | A_t cm² | D_e m | F_SL kN | F_vac kN | Isp_SL s | Isp_vac s | ṁ kg/s | p_e bar |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Merlin 1D | 1.22 | 97.0 (assumed) | 15.59 (fit) | 0.98 (assumed) | 1747 (fit) | 550.2 | 1.04 | 845 | 932 | 282.0 | 311.0 | 306 | 0.638 |
| Merlin Vacuum | 1.22 | 97.0 (assumed) | 165 (SpaceX) | 1.000 (fit) | 1747 (from 1D) | 517.6 | 3.30 | (116)* | 981 | (41)* | 348.0 | 287 | 0.031 |
| Raptor 2 | 1.20 | 300 (Musk) | 34 (assumed) | 0.98 (assumed) | 1855 (fit) | 437.1 | 1.38 | 2256 | 2406 | 325.3 | 347.0 | 707 | 0.770 |
| Raptor 3 | 1.20 | 350 (Musk) | 34 (assumed) | 0.98 (assumed) | 1871 (fit) | 451.8 | 1.40 | 2746 | 2902 | 331.2 | 350.0 | 845 | 0.898 |
| Raptor Vacuum | 1.20 | 300 (Musk, R2) | 90 (assumed) | 1.00 (assumed) | 1906 (fit) | 437.1 (=R2) | 2.24 | (2152)* | 2551 | (319)* | 378.0 | 688 | 0.225 |
| RS-25 | 1.25 | 206.4 | 69 | 0.948 (fit) | 2499 (fit) | 627.0 | 2.35 | 1859 | 2297 | 366.0 | 452.3 | 518 | 0.174 |
| RD-180 | 1.22 | 256.6 | 36.87 | 0.999 (fit) | 1785 (fit) | 872.0 | 2.02 | 3827 | 4153 | 311.3 | 337.8 | 1254 | 0.550 |
| F-1 | 1.22 | 67.7 | 16 | 0.996 (fit) | 1679 (fit) | 6510 | 3.64 | 6770 | 7825 | 263.0 | 304.0 | 2625 | 0.430 |

\* Vacuum nozzles at sea level: the ideal model gives these numbers, but the flow would separate
(p_e far below 0.3 p_a); the sim must show "flow separation — not meaningful" instead of a number.

Residuals: by construction the fitted engines reproduce their two target Isp values exactly and the
sea-level thrust exactly. Independent checks: Merlin 1D modelled vacuum thrust 932 kN against the
914 kN that SpaceX's older Falcon 9 page gave (+2.0 %; the two SpaceX figures are themselves
inconsistent, see Open questions); RD-180 modelled vacuum thrust 4,153 kN against ULA's 4,152 kN
(recalled) (0.0 %); F-1 modelled vacuum thrust 7,825 kN against NASA's ~7.77 MN (1,748,000 lbf,
recalled) (+0.7 %); RS-25 modelled vacuum thrust 2,297 kN against 2,279 kN (512,300 lbf, recalled)
(+0.8 %). With a fixed γ (no η_n) the hydrocarbon engines fit within 0.1 % and RS-25 within 1.2 %.

Caveat for the designer: the RS-25 fit gives c\* = 2,499 m/s, higher than a real hydrogen/oxygen
c\* at its mixture ratio. That is a symptom of the published sea-level and vacuum Isp being quoted
at different power levels or rounded; the fit still reproduces the published performance, which is
all the sim needs, but do not print the fitted c\* or η_n as properties of the engine.

### 4.4 Ranges and defaults

- Outside pressure: 0 – 101,325 Pa (default 101,325). Display altitude via US Std Atmosphere 1976.
- Throttle: per engine, limited to the builder's range where published: Merlin 1D 57–100 % of
  thrust at sea level (Falcon User's Guide: 190,000 → 108,300 lbf), MVac 64–100 % (220,500 →
  140,679 lbf). Raptor: SpaceX has published no throttle range; allow 40–100 % and label it
  "illustrative". Others: RS-25 67–109 % of rated power level (recalled NASA fact sheet; check), RD-180
  47–100 % (recalled ULA paper; check), F-1 not throttleable (fixed).
- Default engines on screen: Merlin 1D, Raptor 3, RS-25. Optional: MVac, Raptor 2, RVac, RD-180,
  F-1, BE-4 (BE-4: Blue Origin publishes thrust and cycle but not p_c/ε/Isp; show as a thrust-only
  marker or leave out of the Isp chart).

### 4.5 Unit-test cases (expected outputs of the model above)

1. **Merlin 1D, full throttle, sea level** ($\tau=1$, $p_a$=101,325 Pa): F = 845 kN (±1 kN),
   Isp = 282.0 s, ṁ = 306 kg/s, p_e = 0.638 bar.
2. **Merlin 1D, vacuum** ($p_a$ = 0): F = 932 kN, Isp = 311.0 s. **Sea level at minimum throttle**
   (solve for F = 481.7 kN = 108,300 lbf): $\tau$ = 0.610 ($p_c$ = 59.2 bar), Isp = 263.5 s,
   ṁ = 186 kg/s, p_e/p_a = 0.38 (no separation flag at the 0.3 threshold).
3. **Raptor 3, sea level and 20 kPa**: at $p_a$ = 101,325 Pa: F = 2,746 kN (= 280 tf), Isp = 331.2 s;
   at $p_a$ = 20,000 Pa: F = 2,871 kN, Isp = 346.3 s; vacuum 2,902 kN, 350.0 s.
4. **Merlin Vacuum at 50 kPa**: Isp 196.5 s, F 554 kN, and the separation flag must be ON
   (p_e = 0.031 bar < 0.3 × 0.5 bar).
5. **Identity check**: for any engine, $F_{vac}-F_{SL}$ must equal $101{,}325\,\text{Pa}\times A_e$
   (Merlin 1D: 87 kN = 101,325 × 0.858 m²).

The fitting script (Python, numpy/scipy) is reproduced in the appendix at the end of this file.

---

## 5. What the model leaves out, and when that matters

- **Real chemistry.** One constant γ and one c\* per engine. Real exhaust changes composition as it
  cools in the nozzle (shifting equilibrium), and c\* depends on mixture ratio and pressure. Fine for
  comparing engines at their rated point; it matters if the reader changes mixture ratio (not
  offered) or if anyone treats the fitted c\* or γ as a property of the engine.
- **Throttling is idealised.** The model keeps c\*, γ and η_n fixed as p_c drops. Real engines
  also shift mixture ratio and lose some combustion efficiency at low power. Matters at the bottom
  of the throttle range; the landing-burn numbers are approximate.
- **Flow separation** is only flagged, with a rough threshold (p_e < 0.3 p_a; published criteria
  range from about 0.25 to 0.4 of ambient). Real separation is unsteady, depends on the bell
  contour, and can produce side loads. Matters for every vacuum nozzle below ~20 km, and for
  sea-level engines throttled very low.
- **Geometry is not sourced for SpaceX engines.** Merlin's chamber pressure and expansion ratio and
  every Raptor expansion ratio are assumptions or fits. The sim reproduces SpaceX's published
  thrust and Isp; it does not reveal SpaceX's hardware.
- **No transients, no start-up, no turbomachinery.** The cycle (gas generator vs full flow) changes
  only c\* through the fit; the few percent that Merlin's gas generator dumps is folded into its
  c\*. Chapter 6 covers the cycle.
- **Plume and base effects.** Many engines close together (33 under Super Heavy) interact: base
  heating, plume recirculation and the change of the effective outside pressure behind the vehicle.
  Ignored; matters for vehicle design, not for comparing engines.
- **Engine mass and T/W** are not modelled; they come from the fact tables.

---

## 6. Prediction prompt

**Before the first experiment:** "Take Merlin 1D and Raptor 3 from the launch pad to space. Which
one gains more thrust, in percent?"

- A. Merlin 1D gains more. **(correct: model +10.3 % vs Raptor 3 +5.7 %)**
- B. Raptor 3 gains more, because it is the more advanced engine.
- C. Both gain the same percentage, because the air pressure drop is the same.
- D. Neither gains; thrust is set in the chamber.

Why B is tempting: people expect the better engine to be better everywhere. In fact Raptor's very
high chamber pressure is precisely what makes it good *at sea level*: its exhaust leaves the bell at
nearly ambient pressure, so the air has less to take away. The gain from sea level to vacuum is
just $p_aA_e$, relative to the sea-level thrust $p_cA_tC_F$, so it is smaller for the engine with the
higher $p_c$.

(Derived: Merlin 1D 845 → 932 kN = +10.3 %; Raptor 3 2,746 → 2,902 kN = +5.7 %, from the model in
section 4. With SpaceX's own older Merlin vacuum figure, 914 kN, Merlin's gain is +8.2 % — still
the larger.)

---

## 7. Check-yourself questions

1. **Merlin Vacuum and Merlin 1D share the same chamber. Why can't Falcon 9's first stage simply use
   nine Merlin Vacuums for more efficiency?**
   Answer: at sea level the 165:1 bell would leave the gas far below outside pressure; the air would
   push on the inside of the bell and the flow would separate. The big bell only pays where the
   outside pressure is near zero.
2. **Raptor 3's thrust rose from Raptor 2's 230 tf to 280 tf while its throat stayed about the same
   size in the model. What had to change?**
   Answer: chamber pressure (300 → 350 bar). With the nozzle shape fixed, $F = C_Fp_cA_t$, so thrust
   scales with chamber pressure. That is why SpaceX chases pressure: more thrust from the same
   footprint under a 9-metre booster.
3. **A returning Falcon 9 booster lands with one Merlin at its minimum throttle, about 482 kN. Why
   can it not hover a metre above the deck?**
   Answer: a nearly empty booster weighs much less than 482 kN, and one engine cannot throttle
   lower or be split in two, so thrust exceeds weight and the booster would climb. The burn is timed
   so speed reaches zero exactly at touchdown, and the engine then shuts down.

---

## 8. Fact tables

Status key: V = `verified`, D = `derived`, R = `recalled, not re-read` (do not print until checked),
S = `secondary`, U = `unverified` (do not print). Source numbers refer to section 9.

### 8.1 Merlin 1D (Falcon 9 first stage, "Block 5" era; figures from Falcon User's Guide v8, March 2025 unless noted)

| Fact | Value | Unit | Context | Src | Status |
|---|---|---|---|---|---|
| Sea-level thrust per engine | 845 (190,000 lbf) | kN | per engine, sea level; FUG pp. 8–9 | 1 | V |
| Engines on first stage | 9 | — | FUG Table 2-1, p. 10 | 1 | V |
| First-stage liftoff thrust | 7,605 (1,710,000 lbf) | kN | FUG p. 9; Table 2-1 p. 10 prints 7,686 kN with the same lbf | 1 | V (conflict; print 7,605 kN = 9 × 845 and = 1.71 Mlbf) |
| Throttle range, sea level | 190,000 → 108,300 lbf (845 → 482 kN; 57 %) | lbf | FUG Table 2-1, p. 10 | 1 | V (lbf); D (kN, %) |
| Propellants | LOX / RP-1 | — | FUG p. 7, Table 2-1 | 1 | V |
| Cycle | gas generator (FUG says "not staged combustion") | — | FUG p. 9 | 1 | V |
| Injector | pintle; "inherent combustion stability" | — | FUG p. 9 | 1 | V |
| Cooling | regenerative; milled copper-alloy liner, chamber and nozzle | — | FUG p. 9 | 1 | V |
| Restart | yes | — | FUG Table 2-1 | 1 | V |
| Engine-out | engine-out capability through much of first-stage flight | — | FUG p. 5 | 1 | V |
| Tank pressurisation | heated helium (both stages) | — | FUG Table 2-1 | 1 | V |
| Ignition | TEA-TEB (pyrophoric) | — | FUG names TEA-TEB for MVac (p. 10); for M1D ground start and relights, not seen in the extracted text | 1 | R for M1D |
| Isp sea level / vacuum | 282 / 311 | s | SpaceX Falcon 9 web page, c. 2013–2016 (archived); not in current FUG | — | R |
| Vacuum thrust per engine | 914 (205,500 lbf) | kN | older SpaceX Falcon 9 page, c. 2016–2019 | — | R |
| Thrust-to-weight | ">150" claimed at qualification (2012) | — | SpaceX 2012 press release, reported by Spaceflight Now (spaceflightnow.com/news/n1206/25merlin1d/) | — | U (not opened) |
| Chamber pressure | not published by SpaceX (9.7 MPa / ~1,410 psi circulates in secondary sources) | — | — | — | U |
| Expansion ratio | not published (16 is widely repeated) | — | model fit gives 15.6 | — | U (the fit is D) |
| Mixture ratio | not published | — | — | — | U |
| Engine mass | not published | — | — | — | U |
| Mass flow per engine | 306 | kg/s | $F/(I_{sp}g_0)$ = 845,000/(282 × 9.80665) | — | D |
| History | 1A ablative (Falcon 1, 2006); 1C regenerative; 1D first flight Sep 2013 | — | needs a SpaceX source | — | R / U |
| Octaweb | engine arrangement (8 around 1) introduced with v1.1 | — | term not in the extracted FUG text | — | U |

### 8.2 Merlin Vacuum (Falcon 9 second stage)

| Fact | Value | Unit | Context | Src | Status |
|---|---|---|---|---|---|
| Vacuum thrust | 981 (220,500 lbf) | kN | FUG Table 2-1 | 1 | V |
| Throttle range | 220,500 → 140,679 lbf (64 %) | lbf | FUG Table 2-1 | 1 | V (lbf), D (%) |
| Expansion ratio | 165:1, fixed, non-deploying | — | FUG pp. 6, 10 | 1 | V |
| Ignition | dual redundant TEA-TEB pyrophoric igniters | — | FUG p. 10 | 1 | V |
| Restart | yes | — | FUG Table 2-1 | 1 | V |
| Vacuum Isp | 348 | s | SpaceX Falcon 9 page (archived, c. 2016–2019) | — | R |
| Nozzle extension material | niobium alloy, radiatively cooled | — | SpaceX Falcon 9 page (archived) | — | R |
| Burn time | ~397 s | s | SpaceX Falcon 9 page (archived) | — | R |
| Exit diameter (model) | 3.30 | m | $A_e = \varepsilon A_t$ from the fit | — | D |

### 8.3 Raptor (all versions)

| Fact | Value | Unit | Context, date | Src | Status |
|---|---|---|---|---|---|
| Raptor 1 SL thrust | 185 | tf (1,814 kN) | SpaceX post, 3 Aug 2024 | 6 | V (tf); D (kN) |
| Raptor 1 "specific impulse" | 350 | s | same post; read as vacuum Isp of the sea-level engine (src 11) | 6, 11 | V (number); D (interpretation) |
| Raptor 1 engine mass | 2,080 | kg | same post | 6 | V |
| Raptor 1 engine + vehicle-side commodities | 3,630 | kg | same post | 6 | V |
| Raptor 2 SL thrust | 230 | tf (2,256 kN) | same post | 6 | V |
| Raptor 2 "specific impulse" | 347 | s | same post | 6 | V |
| Raptor 2 engine mass | 1,630 | kg | same post | 6 | V |
| Raptor 2 engine + commodities | 2,875 | kg | same post (search text truncated before this value) | 6 | R |
| Raptor 3 SL thrust | 280 | tf (2,746 kN) | SpaceX post, 3 Aug 2024 | 5 | V |
| Raptor 3 "specific impulse" | 350 | s | same post | 5 | V |
| Raptor 3 engine mass | 1,525 | kg | same post | 5 | V |
| Raptor 3 engine + commodities | 1,720 | kg | same post | 5 | V |
| Raptor 3 T/W (engine / with commodities) | 184 / 163 | — | 280,000 kgf ÷ 1,525 kg; ÷ 1,720 kg | — | D |
| Raptor 2 T/W | 141 / 80 | — | 230,000 ÷ 1,630; ÷ 2,875 | — | D |
| Raptor 1 T/W | 89 / 51 | — | 185,000 ÷ 2,080; ÷ 3,630 | — | D |
| Raptor 2 chamber pressure | 300 ("routinely") | bar | Musk, 3 Jan 2022 | 7 | V (builder claim) |
| Raptor 3 test chamber pressure | 350, at 269 t thrust | bar | Musk, 13 May 2023 (test, not flight rating) | 8 | V (builder claim) |
| Raptor 1 record chamber pressure | ~268–269 bar (Feb 2019) | bar | Musk post, Feb 2019; only press reports seen | — | U |
| Raptor 3 reliable thrust | "around 230 t-F" | tf | Musk, 26 Oct 2026 | 14 | V (builder claim) |
| Raptor 4 target | 300 tf at sea level, "hopefully about the same mass" | tf | Musk, 26 Oct 2026 | 15 | V (builder claim, future) |
| Raptor 3: no heat shield, no fire suppression; secondary flow paths internalised, regenerative cooling of exposed parts | — | — | Musk, 3 Aug 2024; 23 Jun 2024 | 9, 10 | V |
| SL Raptor vacuum Isp ~350; with vacuum nozzle ~380 | s | — | Musk, 9 Sep 2019 | 11 | V |
| RVac Isp | 378 ("this version"), >380 later | s | Musk, 28 Jun 2021 | 12 | V (builder claim) |
| RVac first unit shipped to McGregor | 5 Sep 2020 | — | SpaceX post | 18 | V |
| Propellants | liquid methane / liquid oxygen | — | SpaceX flight pages; papers | 2, 23 | V |
| Cycle | full-flow staged combustion | — | Musk *New Space* 2017 | 23 | R |
| Mixture ratio | ~3.6–3.8 (2016–17 papers) | — | — | 23, 24 | R |
| Chamber pressure in papers | 300 bar (2017 paper), 250 bar (2018 paper) | bar | design figures | 23, 24 | R |
| Expansion ratio (any version) | not published for current engines | — | model assumes 34 (SL), 90 (RVac) | — | U |
| Ignition | spark-ignited torch igniters (widely stated) | — | no primary seen | — | U |
| Throttle range | not published | — | — | — | U |
| Sea-level Isp of SL engine | not published (model: 325 s R2, 331 s R3) | s | model output | — | D (model only) |
| RVac thrust | not published for current version | — | — | — | U |

### 8.4 Starship / Super Heavy and flight history

| Fact | Value | Unit | Context | Src | Status |
|---|---|---|---|---|---|
| Super Heavy V3 engines | 33 Raptor 3 | — | Flights 12–14 pages | 2, 3, 4 | V |
| Starship V3 engines | 6 (3 sea-level + 3 vacuum) | — | Flight 12 ("six Raptor engines"; one "Raptor 3 vacuum engine" lost; landing on "two Raptor engines"); Flight 14 ("three sea-level Raptors") | 2, 4 | V |
| Flight 12 (first V3, first Raptor 3, first from Pad 2) | 22 May 2026, 5:30 p.m. CT | — | one booster engine shut down on ascent; boostback could not light all planned engines; ship lost one RVac, reached planned trajectory; splashed down on two Raptors | 2 | V |
| Flight 12 cause | 5 of 33 booster engines failed to relight; ship ignition sequence change caused 90° booster orientation error; RVac loss had "interconnected causes" | — | SpaceX analysis as reported | 22 | S |
| Flight 13 | 24 Jul 2026 | — | all 33 lit; 33-engine boostback (first on V3) ended early; soft splashdown of ship; 20 Starlink V3 deployed | 3 | V |
| Flight 14 (first orbital Starship flight) | 28 Sep 2026 | — | one booster engine shut down in climb; boostback 31 of 33; landing 11 of 13 then 5 then 3; ship lost one RVac, others burned longer; orbit insertion and first deorbit burn on one sea-level Raptor; 26 Starlink V3 | 4 | V |
| Flight 15 | 13 Nov 2026 | — | ship to orbit (~275 km), 26 Starlink V3; booster diverted to Gulf; Ship 42 caught by tower 14 Nov 2026 ~4:18 p.m. EST (first ship catch) | 19, 20, 21 | S |
| Super Heavy V3 liftoff thrust | not published by SpaceX in any source I could read; press: ">18 million pounds" (~80 MN) | — | — | 19 | S / U |
| Liftoff thrust at stated rating | 33 × 280 tf = 9,240 tf = 90.6 MN | — | arithmetic on SpaceX's rating | 5 | D (not a measured liftoff thrust; do not print as "Super Heavy's thrust") |
| Liftoff thrust at Musk's "reliable" level | 33 × 230 tf = 7,590 tf = 74.4 MN | — | arithmetic | 14 | D |
| Musk 2023 projection | 33 × 269 t = 8,877 t, "19.5 million pounds" | — | Musk, 13 May 2023 | 8 | V (claim) |
| FAA "upgraded" Super Heavy | 35 engines, 103 MN, 4,100 t propellant, 80 m long, 9 m diameter | — | FAA Final Tiered EA (Boca Chica cadence), Exec. Summary Table ES.2, p. 5, Apr 2025 | 16 | V |
| FAA "upgraded" Starship | 9 engines, 28.7 MN, 2,650 t propellant, 70 m | — | same table | 16 | V |
| FAA 2022 PEA vehicle | SH 37 engines (as printed), 74 MN, 3,700 t; ship 6 engines, 12 MN, 1,500 t | — | same table | 16 | V |
| Per-engine thrust implied by FAA "upgraded" SH | 103 MN / 35 = 2.94 MN = 300 tf | — | matches Musk's Raptor 4 target | 16, 15 | D |
| Launch cadence authorised at Boca Chica | up to 25 per year | — | FAA Final Tiered EA, Feb 2026, §1.1 | 17 | V |
| Thrust per base area, Super Heavy at 280 tf | 1.42 | MN/m² | 90.6 MN over π(4.5 m)² = 63.6 m² | — | D |
| Thrust per base area, Falcon 9 | 0.72 | MN/m² | 7,605 kN over π(1.83 m)² = 10.5 m² | 1 | D |
| Thrust per base area, Saturn V | 0.42 | MN/m² | 33.4 MN over π(5.03 m)² (10.06 m diameter, recalled) | 28 | D on R inputs |

### 8.5 Draco, SuperDraco, Starlink

| Fact | Value | Unit | Context | Src | Status |
|---|---|---|---|---|---|
| Draco thrusters on Crew Dragon | 16, ~400 N (90 lbf) each | — | SpaceX Dragon page; NASA CCP press kit | 31, 32 | R |
| SuperDraco | 8 engines, ~71 kN (16,000 lbf) each, launch abort | — | same | 31, 32 | R |
| Propellants / feed | NTO / MMH, hypergolic, pressure-fed | — | same | 31, 32 | R |
| SuperDraco chamber | 3D-printed (DMLS) Inconel | — | SpaceX 2014 release | — | R |
| Starlink propulsion | Hall-effect thrusters (krypton on v1, argon on v2 mini) | — | SpaceX Starlink updates | — | R — leave to chapter 10 |

### 8.6 Common-axes comparison (for the side-by-side view)

All rows except the derived ones are `R` unless marked; the comparison numbers for non-SpaceX
engines could not be re-read after the method change and must be checked against the named
document before printing.

| Engine (version) | Builder / source | Propellants | Cycle | F_SL kN | F_vac kN | Isp SL / vac s | p_c bar | ε | MR | Mass kg | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Merlin 1D (FUG v8, 2025) | SpaceX [1] | LOX/RP-1 | gas generator | 845 V | 914 R | 282 / 311 R | n.p. | n.p. | n.p. | n.p. | mixed |
| Raptor 2 (2024 post) | SpaceX [6], Musk [7] | LOX/CH4 | full-flow SC | 2,256 V | n.p. | — / 347 V | 300 V | n.p. | n.p. | 1,630 V | V |
| Raptor 3 (2024 post) | SpaceX [5], Musk [8,14] | LOX/CH4 | full-flow SC | 2,746 V (≈2,256 "reliable", 2026) | n.p. | — / 350 V | 350 V (test) | n.p. | n.p. | 1,525 V | V |
| RS-25 (SLS) | L3Harris spec sheet [25]; NASA [26] | LOX/LH2 | fuel-rich SC | 1,859 (418,000 lbf) | 2,279 (512,300 lbf) | 366 / 452 | 206 (2,994 psia) | 69 | 6.0 | ~3,500 | R |
| F-1 (Saturn V) | NASA [28] | LOX/RP-1 | gas generator | 6,770 (1,522,000 lbf) | ~7,770 | 263 / 304 | 67.7 (982 psia) | 16 | 2.27 | ~8,400 | R |
| RD-180 (Atlas V) | ULA [27] (built by NPO Energomash) | LOX/RP-1 | ox-rich SC | 3,827 (860,200 lbf) | 4,152 | 311.3 / 337.8 | 256.6 | 36.87 | 2.72 | ~5,480 | R |
| BE-4 (Vulcan, New Glenn) | Blue Origin [29] | LOX/LNG | ox-rich SC | 2,450 (550,000 lbf) | n.p. | n.p. | n.p. | n.p. | n.p. | n.p. | R |

n.p. = not published by the builder (as far as I could find). Liftoff-thrust comparison: Saturn V
7.5 million lbf (33.4 MN) and SLS Block 1 8.8 million lbf (39.1 MN), NASA figures [28, 30], R.

---

## 9. Sources

Primary unless marked. "Read" = fetched and read in this session; "result text" = statement seen
in search-result text from the source's own domain; "not re-read" = cited from knowledge of the
document, to be checked.

1. SpaceX. *Falcon User's Guide*, Version 8 (change log: March 2025), file dated 2025-05-09.
   https://www.spacex.com/assets/media/falcon-users-guide-2025-05-09.pdf — Read (text of first ~40 %).
   Merlin 1D / MVac thrust, throttle, cycle, injector, cooling, igniters, 165:1, engine-out, F9/FH
   dimensions.
2. SpaceX. "Starship's Twelfth Flight Test" mission page, 2026.
   https://www.spacex.com/launches/starship-flight-12 (read via
   https://content.spacex.com/api/spacex-website/missions/starship-flight-12) — Read. V3/Raptor 3
   debut, engine counts, outcomes.
3. SpaceX. Starship Flight 13 mission page, 2026. https://www.spacex.com/launches/starship-flight-13
   (via content.spacex.com/api/spacex-website/missions/starship-flight-13) — Read.
4. SpaceX. Starship Flight 14 mission page, 2026. https://www.spacex.com/launches/starship-flight-14
   (via content.spacex.com/api/spacex-website/missions/starship-flight-14) — Read. First orbital flight;
   engine-out and relight details.
5. SpaceX (@SpaceX), post on X, 3 Aug 2024: Raptor 3 thrust 280 tf, Isp 350 s, 1,525 kg, 1,720 kg.
   https://x.com/SpaceX/status/1819772716339339664 — result text.
6. SpaceX (@SpaceX), post on X, 3 Aug 2024: "Performance stats of previous versions" (Raptor 1, 2).
   https://x.com/SpaceX/status/1819795288116330594 — result text (truncated after Raptor 2 mass).
7. Elon Musk, post on X, 3 Jan 2022: Raptor 2 "now operates routinely at 300 bar main chamber
   pressure". https://x.com/elonmusk/status/1478125263233990657 — result text.
8. Elon Musk, post on X, 13 May 2023: Raptor V3 350 bar, 269 t; 33 × = 8,877 t, 19.5 Mlbf.
   https://x.com/elonmusk/status/1657249739925258240 — result text.
9. Elon Musk, post on X, 3 Aug 2024: Raptor 3 needs no heat shield.
   https://x.com/elonmusk/status/1819597689283121225 — result text.
10. Elon Musk, post on X, 23 Jun 2024: regenerative cooling and secondary flow paths integral;
    testing at McGregor. https://x.com/elonmusk/status/1804871620114214978 — result text.
11. Elon Musk, post on X, 9 Sep 2019: sea-level Raptor vacuum Isp ~350 s, ~380 s with vacuum nozzle.
    https://twitter.com/elonmusk/status/1171118891671490560 — result text.
12. Elon Musk, post on X, 28 Jun 2021: 378 s with this RVac. https://x.com/elonmusk/status/1409368907480113155 — result text.
13. Elon Musk, post on X, 11 Feb 2019: aiming for 380 s, maybe 382. https://x.com/elonmusk/status/1094789114258313216 — result text.
14. Elon Musk, post on X, 26 Oct 2026: "We can only reliably get to around 230 t-F with Raptor 3".
    https://x.com/elonmusk/status/2114767355045871828 — result text.
15. Elon Musk, post on X, 26 Oct 2026: Raptor 4 300 t at sea level, about the same mass.
    https://x.com/elonmusk/status/2114718275238277610 — result text.
16. FAA. *Executive Summary, Final Tiered Environmental Assessment for SpaceX Starship/Super Heavy
    Vehicle Increased Cadence at the SpaceX Boca Chica Launch Site*, April 2025, Table ES.2 p. 5.
    https://www.faa.gov/media/94341 — Read. Engine counts, stage thrust, propellant.
17. FAA. *Final Tiered EA, Additional Launch Trajectories and Starship RTLS Mission Profiles*, Feb 2026.
    https://www.faa.gov/space/stakeholder_engagement/spacex_starship/Final_Tiered_EA_Additional_Launch_Trajectories_Starship_RTLS_mission_profiles_SpaceX_Starship-Super_Heavy_Boca_Chica.pdf — Read. Cadence (25/yr).
18. SpaceX (@SpaceX), post on X, 5 Sep 2020: first RVac shipped to McGregor.
    https://x.com/SpaceX/status/1302038129990279168 — result text.
19. *Secondary.* J. Dinner, Space.com, 13 Nov 2026, Flight 15 launch.
    https://www.space.com/space-exploration/launches-spacecraft/spacex-starship-flight-15-chopsticks-double-catch-super-heavy-ship — Read.
20. *Secondary.* M. Smith, SpacePolicyOnline, 13–14 Nov 2026 (quotes SpaceX's Dan Huot on the booster
    divert). https://spacepolicyonline.com/?p=91790 — Read.
21. *Secondary.* J. Dinner, Space.com, 16 Nov 2026, Ship 42 tower catch.
    https://www.space.com/space-exploration/launches-spacecraft/relive-starships-historic-flight-15-with-our-best-photos-from-launch-and-mechazilla-tower-catch — Read.
22. *Secondary.* Space.com, 13 Jul 2026, SpaceX's Flight 12 findings.
    https://www.space.com/space-exploration/launches-spacecraft/spacex-targets-july-16-for-starship-flight-13-reveals-what-went-wrong-on-previous-launch — Read.
23. E. Musk, "Making Humans a Multi-Planetary Species", *New Space* 5(2), 2017.
    https://doi.org/10.1089/space.2017.29009.emu — not re-read. Raptor design figures, methane rationale.
24. E. Musk, "Making Life Multi-Planetary", *New Space* 6(1), 2018.
    https://doi.org/10.1089/space.2018.29013.emu — not re-read. Revised Raptor figures.
25. L3Harris (Aerojet Rocketdyne). *RS-25 Propulsion System* spec sheet, 2024.
    https://www.l3harris.com/sites/default/files/2024-07/l3harris-ar-rs-25-spec-sheet.pdf — not re-read.
26. NASA. *SLS RS-25 Engine Fact Sheet*, 2026.
    https://www.nasa.gov/wp-content/uploads/2026/03/sls-5637-sls-rs-25-engine-fact-sheet-508.pdf — not re-read.
27. ULA. *RD-180 Engine: An Established Record of Performance and Reliability on Atlas Launch Vehicles*.
    https://www.ulalaunch.com/docs/default-source/evolution/rd-180-engine-an-established-record-of-performance-and-reliability-on-atlas-launch-vehicles.pdf — not re-read.
28. NASA MSFC. Betts et al., "Waking a Giant" (F-1 engine), NTRS 20140011656.
    https://ntrs.nasa.gov/api/citations/20140011656/downloads/20140011656.pdf — not re-read. F-1 figures.
    For Saturn V liftoff thrust and diameter use a NASA Saturn V fact sheet or the Saturn V Flight
    Manual (to locate on NTRS).
29. Blue Origin. Engines page. https://www.blueorigin.com/engines — not re-read. BE-4 thrust and cycle.
30. NASA. *Space Launch System Reference Guide* (SLS Block 1 liftoff thrust 8.8 Mlbf) — not re-read; locate on nasa.gov.
31. NASA. *Commercial Crew Program Press Kit*. https://www.nasa.gov/commercial-crew-program-press-kit/ — not re-read. Draco/SuperDraco.
32. SpaceX. Dragon vehicle page. https://www.spacex.com/vehicles/dragon — page renders no text to a fetcher; not re-read.
33. NACA Report 1135, *Equations, Tables, and Charts for Compressible Flow*, 1953. NTRS 19930091059 — derivation reference (standard).
34. D. K. Huzel and D. H. Huang, *Design of Liquid Propellant Rocket Engines*, NASA SP-125, 1967. NTRS — derivation reference (standard).
35. NOAA/NASA/USAF, *U.S. Standard Atmosphere, 1976*. NTRS 19770009539 — atmosphere for the slider.
36. NIST Chemistry WebBook (methane normal boiling point 111.7 K; oxygen 90.2 K) — not re-read.

---

## 10. Open questions and conflicts

1. **Raptor 3's real thrust.** SpaceX's 280 tf (3 Aug 2024) vs Musk's "reliably around 230 t-F"
   (26 Oct 2026). Press numbers for V3 liftoff thrust ("over 18 million lbf", ≈ 247 tf per engine;
   and 7,590 tf, = 33 × 230) suggest the flying rating is below 280. SpaceX has published no V3
   liftoff thrust that I could read. **Print**: "rated at 280 tonnes-force (SpaceX, 2024); Musk said
   in Oct 2026 that the engines can be run reliably at about 230". Do not print a Super Heavy V3
   liftoff thrust as a fact.
2. **What SpaceX's "specific impulse" means.** 350/347/350 s for the sea-level variants is far too
   high for sea-level Isp of a sea-level methalox engine; Musk (9 Sep 2019) gives ~350 s as the
   *vacuum* Isp of the sea-level engine. I use that reading. The page should label these "vacuum Isp
   of the sea-level engine (SpaceX)".
3. **Raptor sea-level-to-RVac gap.** 347 s (SL engine, vacuum) → 378 s (RVac) cannot be reproduced
   by one ideal nozzle model with the same chamber unless ε_RVac ≈ 320 (with ε_SL = 34). Either the
   sea-level nozzle is markedly less efficient (short bell), the 347 s figure is conservative, or the
   numbers refer to different engine builds (Musk's 378 s is from 2021). The sim fits RVac separately
   and says so.
4. **Merlin vacuum thrust vs Isp.** SpaceX's older figures (845 kN SL, 914 kN vac → +8.2 %) and
   (282 s, 311 s → +10.3 %) are inconsistent for one engine at one throttle; they probably come from
   different revisions. The model follows the Isp pair (vacuum 932 kN). The page should print FUG's
   845 kN and either both Isp values with "SpaceX, c. 2015" or none.
5. **Falcon 9 first-stage thrust**: FUG v8 prints both 7,605 kN (p. 9) and 7,686 kN (Table 2-1) for
   1,710,000 lbf. 1,710,000 lbf = 7,606 kN and 9 × 845 kN = 7,605 kN, so 7,686 looks like a typo. Print "7.6 MN (1.71 million lbf)".
6. **Merlin chamber pressure, expansion ratio, mass and T/W** — not in any SpaceX document I could
   read. Commonly repeated: 9.7 MPa, ε = 16, ~470 kg, T/W ~180–200. Do not print.
7. **Merlin history and Octaweb** need a SpaceX source (Falcon 1 user's guide; SpaceX press
   releases of 2008 and 2013). Not checked.
8. **Raptor cycle, mixture ratio, ignition, throttle range, expansion ratio**: full-flow staged
   combustion is SpaceX's own description (New Space 2017 paper, IAC talks) but I could not re-read it
   after the method change. Mixture ratio, igniter type, throttle range and expansion ratios of current
   engines are unpublished.
9. **FAA Table ES.2 "37 engines"** for the 2022 PEA Super Heavy is as printed (the flown booster had
   33). Do not quote it as a flown configuration.
10. **Flight 15 and the ship catch** come only from press (Space.com, SpacePolicyOnline). SpaceX's
    own Flight 15 page did not open. Print only with "SpaceX caught the ship on the tower on
    14 November 2026 (reported)" or check spacex.com first.
11. **Merlin Vacuum's gas-generator exhaust** and the details of how the niobium extension is cooled
    could not be verified; the prose avoids them.

---

## Appendix: fitting script (Python 3, numpy, scipy)

```python
import numpy as np
from scipy.optimize import brentq
g0 = 9.80665; PA = 101325.0
def mach_from_eps(eps, g):
    f = lambda M: (1/M)*((2/(g+1))*(1+(g-1)/2*M*M))**((g+1)/(2*(g-1))) - eps
    return brentq(f, 1.0001, 50)
def pe_pc(eps, g):
    M = mach_from_eps(eps, g); return (1+(g-1)/2*M*M)**(-g/(g-1))
def cf_mom(eps, g):
    r = pe_pc(eps, g)
    return np.sqrt(2*g*g/(g-1)*(2/(g+1))**((g+1)/(g-1))*(1-r**((g-1)/g)))
def cf_eff(eps, g, eta, pc, pa):
    return eta*cf_mom(eps, g) + (pe_pc(eps, g) - pa/pc)*eps
def fit_c_eta(pc, eps, g, isl, ivac):          # engines with published pc, eps, both Isp
    c = (ivac - isl)*g0*pc/(eps*PA)             # from Isp_vac - Isp_SL = c* eps pa/(pc g0)
    eta = (ivac*g0/c - pe_pc(eps, g)*eps)/cf_mom(eps, g)
    return c, eta
# Merlin 1D: gamma 1.22, pc 97 bar (ASSUMED), eta 0.98 (ASSUMED); solve eps, c* for 282/311 s
g, pc = 1.22, 97e5
eps = brentq(lambda e: (311*g0/cf_eff(e,g,.98,pc,0))*cf_eff(e,g,.98,pc,PA)/g0 - 282, 5, 60)
c = 311*g0/cf_eff(eps, g, .98, pc, 0)
At = 845e3/(pc*cf_eff(eps, g, .98, pc, PA))
# Raptor 3: gamma 1.20, pc 350 bar (Musk), eps 34 and eta 0.98 ASSUMED; c* from 350 s (vacuum)
p = 350e5; c3 = 350*g0/cf_eff(34, 1.2, .98, p, 0); At3 = 280*9806.65/(p*cf_eff(34, 1.2, .98, p, PA))
```
