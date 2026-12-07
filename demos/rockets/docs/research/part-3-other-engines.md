# Research dossier: Part III, other ways to push (chapters 9 and 10)

Chapters: 9 `solid-boosters`, 10 `space-engines`. Prepared 7 December 2026.

## How to read the status marks in this dossier

Midway through this research the method changed: page fetching was stopped and only search
results could be used. So there are four marks, not three:

- `verified`: I read the figure in the primary document itself (fetched before the change).
- `derived`: I computed it; the computation is shown or the script is given.
- `recalled, not re-read`: I know the figure from the named primary document, but I could not
  open the document to confirm it after page fetching stopped. The document, and where in it,
  are named so it can be checked. **The page must not print these until someone has checked
  them against the named document.**
- `unverified`: I could not confirm it; the page must not print it.

Some NTRS scans are OCR'd typewriter reports. Where I read a number in OCR text, the fact table
says so; the figures were internally consistent (see the sanity checks), which is good evidence
the OCR did not corrupt them.

---

# Chapter 9 — `solid-boosters`: How does a rocket with no pumps and no valves work?

Misconception to break: *solid boosters are simple, so they are easy.*

## 1. Core explanation (draft prose)

### A rocket that is its own fuel tank

Every engine so far has had plumbing: tanks, pumps, valves, an injector. A solid rocket motor
has none of that. It is a tube, packed with a rubbery solid that already contains both the
fuel and the oxygen it needs, with a nozzle on one end. Light the inside and it burns until it
is gone.

The Space Shuttle's boosters show what that solid is. By mass, about 70 percent was ammonium
perchlorate, a salt that releases oxygen when it decomposes. Sixteen percent was fine aluminium
powder, the main fuel. A trace of iron oxide sped up the burning, and the remaining 14 percent
was a synthetic rubber (a polymer called PBAN) and the epoxy that cured it. The rubber is fuel
too, but its main job is to hold the powder together, the way the rubber in an eraser holds it
in one piece. Each booster held about 500 tonnes of this, poured as a thick paste into steel
case segments and cured.

### It burns only where it can see the flame

The propellant does not burn all at once. It burns only on its exposed surface, and that surface
moves into the propellant at a steady pace, always perpendicular to itself, like ice melting
from the outside of a block. For the Shuttle propellant the surface moved at about 9.3
millimetres per second at its reference chamber pressure: a centimetre a second, through a
block more than a metre thick, for two minutes.

So the amount of gas made each second is simple to state:

gas made per second = (area of burning surface) × (how fast it recedes) × (density of the solid).

That is the whole control system. There is no throttle valve. The only throttle is the area of
the burning surface, and that is fixed the day the propellant is cast.

[[SIM: grain cross-section. Start with a plain round hole. Press "burn". The reader should see
the hole grow as a circle, the perimeter readout rise, and the thrust trace climb as it does.]]

### The pressure sets itself

How fast the surface recedes depends on the pressure in the chamber: higher pressure pushes the
flame closer to the surface and heats it faster. Measured burn rates follow a simple power law,
rate ∝ pressure to the power n, and for the Shuttle propellant n is about a third.

Now there is a loop. More pressure makes the solid burn faster, which makes more gas, which
raises the pressure. What stops it running away? The nozzle. The throat is choked, so the gas
leaving through it grows in direct proportion to the pressure. Gas made grows like pressure to
the power one-third; gas leaving grows like pressure to the power one. Whatever the starting
point, the two lines cross at exactly one pressure, and the chamber settles there within a
fraction of a second.

This is also why n must be less than 1. If burning sped up faster than the nozzle could take
the extra gas away, a small rise in pressure would make a bigger rise, and the motor would
burst. Propellant chemists work hard to keep n low. With n = 0.34, ten percent more burning
area gives about 16 percent more pressure. With n = 0.9, the same change would give 160 percent.

### The shape of the hole is the throttle program

Because the pressure follows the burning area, the shape of the hole cast into the propellant
decides the thrust for the whole flight.

- **End burner.** Propellant fills the case and burns only on its back face, like a cigarette.
  The area never changes, so thrust is constant, but small and long.
- **Round bore.** A cylindrical hole down the middle. As it burns, the circle grows and its
  perimeter with it. Thrust rises all the way: a *progressive* motor.
- **Star.** A star-shaped hole starts with a lot of perimeter in a small hole. As it burns, the
  points round off and lose length while the whole thing grows outward. The two effects can
  nearly cancel, giving almost flat thrust: a *neutral* motor.
- **Slots and fins (finocyl).** Slots cut across or along the grain add area early, then burn
  away. They let a designer put a burst of thrust at the start.

[[SIM: switch the port to a star. Change the number of points and their depth. The reader
should notice: deep, narrow points give a high, flat thrust curve; shallow points give a
rising curve; and at the end there are small pieces of propellant left in the corners against
the case that burn out slowly, giving a long weak tail (the slivers).]]

The Shuttle booster used this on purpose. Its forward segment had an eleven-point star; the
other segments had simple tapered round bores. The star gave a lot of burning area at liftoff,
for maximum thrust when the vehicle was heaviest. About fifty seconds in, the star burned out,
and the thrust fell back just as the vehicle passed through the thickest, fastest air, where the
aerodynamic load peaks. A throttle program, written in rubber, decades before launch.

### Why use them, and what it costs

Solids are dense, store for years, and need nothing at launch but a spark. They give enormous
thrust from a compact package: each Shuttle booster pushed with about 13.7 meganewtons at sea
level. That is why they are the boosters on the Shuttle, the Space Launch System, Ariane 6 and
Vega-C.

But their exhaust is slower than a good liquid engine's (a vacuum specific impulse of about 268
seconds for the Shuttle booster, against well over 300 for liquid oxygen engines). And once lit,
a solid cannot be shut off and cannot be throttled except by the shape already cast into it.
Steering needs the whole nozzle to swivel: the Shuttle nozzle sat on a flexible bearing of
rubber and steel layers that let it tilt.

The case is the combustion chamber, so every joint must hold chamber pressure (about 4.6 MPa,
46 atmospheres, on average) while hot gas presses on it for two minutes. On 28 January 1986,
on a cold morning, a seal in a joint between two segments of Challenger's right booster failed,
and hot gas escaped through it. The vehicle broke up 73 seconds after launch and seven people
died. Simple to describe is not the same as easy to build.

Between solids and liquids sits the hybrid: a solid fuel, often a rubber, with a liquid or gas
oxidizer flowed through its port. It can be throttled and shut off with one valve, but its burn
rate is set by how fast fuel vapour and oxidizer mix in the flowing gas, which is slow and hard
to scale, so hybrids have stayed small.

### What you can now explain

A solid motor has no valves because the propellant's shape and its burn-rate law do the job of
the valves. Chamber pressure settles where gas made equals gas leaving, and the burning area
writes the thrust curve. Next question: what changes when the engine never fires in air at all?

## 2. The one equation

$$
P_c=\left(a\,\rho_p\,c^{*}\,\frac{A_b}{A_t}\right)^{\frac{1}{1-n}},\qquad F=C_F\,P_c\,A_t
$$

- $P_c$: chamber pressure (Pa). Readout.
- $a$, $n$: burn-rate coefficient and pressure exponent in $r=aP_c^{\,n}$. The reader can change
  $n$ (advanced slider); $a$ is fixed by the propellant.
- $\rho_p$: propellant density (kg/m³). Fixed (Shuttle propellant).
- $c^{*}$: characteristic velocity (m/s), how much chamber pressure the hot gas gives per unit
  mass flow per unit throat area. Fixed by the propellant.
- $A_b$: burning surface area (m²) = port perimeter × grain length. Set by the port shape the
  reader chooses, and it changes as the grain burns.
- $A_t$: throat area (m²). Slider.
- $F$: thrust (N); $C_F$: thrust coefficient (dimensionless, about 1.7 in vacuum for a nozzle like
  the Shuttle booster's).

## 3. Derivation layer

Assumptions: quasi-steady chamber (gas stored in the chamber changes slowly compared with flow
through it), uniform pressure in the chamber, burn rate depends only on pressure
(Saint-Robert/Vieille law), choked throat, ideal gas with fixed $c^*$.

Mass made by the burning surface each second (the surface recedes at $r$, sweeping a volume
$A_b r$ of solid of density $\rho_p$):

$$\dot m_{\text{gen}} = \rho_p\,A_b\,r = \rho_p\,A_b\,a P_c^{\,n}.$$

Mass leaving through a choked throat (NASA Glenn's choked-flow relation,
$\dot m = \frac{A_t p_t}{\sqrt{T_t}}\sqrt{\frac{\gamma}{R}}\left(\frac{\gamma+1}{2}\right)^{-\frac{\gamma+1}{2(\gamma-1)}}$,
written compactly by defining $c^*$):

$$\dot m_{\text{out}} = \frac{P_c A_t}{c^*},\qquad
c^*=\frac{\sqrt{R T_c}}{\Gamma},\quad
\Gamma=\sqrt{\gamma}\left(\frac{2}{\gamma+1}\right)^{\frac{\gamma+1}{2(\gamma-1)}}.$$

Steady state, $\dot m_{\text{gen}}=\dot m_{\text{out}}$ (strictly, the gas also has to fill the
volume vacated by the burned solid; that term is $\rho_{\text{gas}}A_b r$ and is about 0.2 to 0.3 % of
$\rho_p A_b r$ at these pressures, so it is dropped):

$$\rho_p A_b a P_c^{\,n}=\frac{P_cA_t}{c^*}\;\Rightarrow\;P_c^{\,1-n}=a\rho_p c^*\frac{A_b}{A_t}
\;\Rightarrow\;P_c=\left(a\rho_p c^*\frac{A_b}{A_t}\right)^{1/(1-n)}.$$

Stability: perturb $P_c\to P_c(1+\epsilon)$. Then $\dot m_{\text{gen}}\propto(1+n\epsilon)$
and $\dot m_{\text{out}}\propto(1+\epsilon)$. Net gas into the chamber is
$\propto (n-1)\epsilon$, which opposes the perturbation only if $n<1$. With the gas-storage term,
$\frac{V}{RT_c}\frac{dP_c}{dt}=\rho_pA_baP_c^{\,n}-\frac{P_cA_t}{c^*}$, whose linearisation
decays with time constant $\tau = \frac{V}{A_t c^*\Gamma^2 (1-n)}$, finite and positive only if
$n<1$.

Sensitivity: $\frac{dP_c}{P_c}=\frac{1}{1-n}\frac{dA_b}{A_b}$. With $n=0.34$ the amplification is
1.52; with $n=0.9$ it is 10.

Thrust: from the thrust equation $F=\dot m v_e+(p_e-p_a)A_e$ (NASA Glenn), dividing by
$P_cA_t$ defines $C_F$, so $F=C_F P_c A_t$ with
$C_F = C_{F,\text{vac}}-\varepsilon\,p_a/P_c$ where $\varepsilon=A_e/A_t$.
Specific impulse follows as $I_{sp}=C_F c^*/g_0$.

Burn time for a round bore (inhibited ends, burning only on the bore, radius $\rho$ from $r_0$ to
case radius $R$): $A_b=2\pi\rho L$, so $d\rho/dt = a P_c^{\,n} = C\rho^{m}$ with
$m=n/(1-n)$ and $C=a\left(a\rho_pc^*2\pi L/A_t\right)^{m}$. Integrating,

$$t_b=\frac{R^{1-m}-r_0^{1-m}}{(1-m)\,C}.$$

A general port shape regresses by Huygens' principle: after the surface has receded a distance
$y$ (the "web burned"), the burning surface is the set of points at distance exactly $y$ from the
original port, inside the case. That is what the simulation computes.

## 4. Model for the simulation

### State and update

- Geometry is 2-D (cross-section), extruded over grain length $L$; ends inhibited by default.
- Precompute, once per port shape, a **distance field** $d(x,y)$: distance from each propellant
  cell to the initial port (e.g. `distance_transform_edt` on a grid; 1 mm cells on a 0.6 m case
  works). Cells outside the case are excluded.
- Burned area $A_{\text{burn}}(w)$ = area of cells with $d\le w$ inside the case. Port perimeter
  $\mathcal P(w)=dA_{\text{burn}}/dw$ (finite difference over bins of about 4 cells; smaller bins
  are noisy). Store $\mathcal P(w)$ as a table.
- Time march: $A_b=\mathcal P(w)L$, $P_c$ from the equation above, $dw/dt=aP_c^{\,n}$,
  $F=\max(C_F P_c A_t,0)$. Step 1 to 10 ms.
- **Web burnout and slivers.** The web is the distance from the port's furthest-out point to the
  case (for a star, $R-r_{\text{tip}}$; for a round bore, $R-r_0$). After web burnout, the
  distance-field method handles slivers automatically: the remaining propellant sits in the
  corners and $\mathcal P(w)$ falls toward zero, so pressure and thrust tail off. Stop when
  $\mathcal P$ drops below 2 % of its initial value, or when $P_c$ falls below about 0.3 MPa (below
  roughly 1 MPa the power law and steady-state assumption are poor; shade the trace there).
- Optional gas-storage tail-off: after $A_b\to0$, $P_c$ decays as $e^{-t/\tau}$ with
  $\tau=V/(A_tc^*\Gamma^2)$; for the test motors $\tau\approx0.08$ s, so it is invisible on a
  10-second plot and can be skipped.
- End burner (side-on view): $A_b=\pi R^2$ constant, regresses along the axis; burn time $L/r$.

### Parameter values (Shuttle RSRM propellant TP-H1148, PBAN/AP/Al)

| Parameter | Value (SI) | Basis | Status |
|---|---|---|---|
| $\rho_p$ | 1771 kg/m³ | 1.7714 g/cm³, JPL 79-29 Table 3-1 [S5] | verified |
| burn rate $r_{\text{ref}}$ | 9.35 mm/s at 4.309 MPa (0.368 in/s at 625 psia, 60 °F) | Thiokol RSRM reports [S3, S4] | verified |
| $n$ | 0.34 | PBAN, 86 % solids, 16 % Al: $n=0.3401$ [S6] | verified (similar, not identical, propellant) |
| $a$ | $5.188\times10^{-5}$ m s⁻¹ Pa⁻ⁿ (= 5.69 mm/s with $P$ in MPa) | $a=r_{\text{ref}}/P_{\text{ref}}^{\,n}$ | derived |
| $c^*$ | 1540 m/s (delivered); 1578 m/s theoretical | delivered from $I_{sp}g_0/C_F$; theoretical JPL 79-29 [S5] | derived / verified |
| $C_{F,\text{vac}}$ | 1.71 | Thiokol thrust/pressure ratio 3916 in² ÷ throat area (54 in dia, 2290 in²) [S2, S4] | derived |
| $\varepsilon$ | 7.3 | (146/54)², HAER p. 366 [S2] | derived |
| $p_a$ | 0 (vacuum) or 101 325 Pa | US Standard Atmosphere sea level | standard |
| $A_t$ slider | 0.005 to 0.05 m² (teaching motor) | chosen | — |
| $n$ slider (advanced) | 0.2 to 0.95 | chosen; real composites 0.3 to 0.5 [S6] | — |
| $L$ | 2.0 m | chosen | — |
| case radius $R$ | 0.30 m | chosen | — |

Cross-check of $a$: the NASA-contract PBAN batch law $r=0.04222P^{0.3401}$ (in/s, psi) [S6] gives
0.377 in/s at 625 psia, 2.4 % above the RSRM's 0.368 in/s. Consistent.

Cross-check of $c^*$ and $C_F$ against the real motor: with $C_{F,\text{vac}}=1.71$ and
$c^*=1540$ m/s, $I_{sp,\text{vac}}=1.71\times1540/9.80665=268.5$ s, against the delivered 267 to
268.4 s [S3, S4]. With the web-average pressure of 664.8 psia (4.58 MPa) and a 54-inch throat,
$\dot m=P_cA_t/c^*=4.40$ t/s, against propellant mass ÷ web time = 501.7 t / 111.7 s = 4.49 t/s
(the throat erodes during the burn, which raises the real flow; 2 % agreement is good). Implied
average burning area: about 260 m².

### Numeric test cases (script: see end of chapter; all `derived`)

Common: $\rho_p=1771.4$, $n=0.34$, $a=5.18783\times10^{-5}$ (SI), $c^*=1540$ m/s,
$C_{F,\text{vac}}=1.71$, $\varepsilon=7.31$, $L=2.0$ m, case radius $R=0.30$ m, ends inhibited.

**Test A, round bore.** Bore radius $r_0=0.15$ m, throat diameter 0.12 m ($A_t=0.011310$ m²).

| Quantity | Initial | At web burnout |
|---|---|---|
| $A_b$ | 1.8850 m² | 3.7699 m² |
| $A_b/A_t$ | 166.7 | 333.3 |
| $P_c$ | 4.219 MPa | 12.061 MPa |
| burn rate | 9.281 mm/s | 13.263 mm/s |
| thrust, vacuum | 81.6 kN | 233.2 kN |
| thrust, sea level | 73.2 kN | 224.9 kN |
| mass flow | 30.99 kg/s | 88.57 kg/s |

Burn time 13.32 s (analytic formula and 1 ms Euler march agree to 1 ms). Propellant 751.3 kg.
Vacuum total impulse 1.978 MN·s, $I_{sp,\text{vac}}$ 268.5 s; sea level 253.4 s. Pressure nearly
triples: the point of the test (a plain tube is strongly progressive, which is why big motors do
not use one alone).

**Test B, end burner.** Face area $\pi R^2=0.2827$ m², throat sized for 4.0 MPa:
$A_t=0.001757$ m² (diameter 0.0473 m). Burn rate 9.114 mm/s, burn time 219.5 s, vacuum thrust
12.02 kN, constant.

**Test C, 8-point star.** Star polygon port with $N=8$ points, valley radius 0.08 m, tip radius
0.20 m (straight edges tip to valley), throat diameter 0.16 m ($A_t=0.020106$ m²). Grid 1 mm,
perimeter bins 4 mm.
- Initial perimeter: analytic 2.076 m (polygon: $2N\sqrt{r_v^2+r_t^2-2r_vr_t\cos(\pi/N)}$); grid
  1.934 m in the first 4 mm bin (the sharp valleys lose length immediately, so the grid's first bin
  is about 7 % low; test with that tolerance).
- Chamber pressure 5.24 MPa at start (grid), between 5.04 and 6.01 MPa up to web burnout: roughly
  neutral (±9 %).
- Vacuum thrust about 180 kN at start, 190 kN mid-burn.
- Web 0.100 m, reached at 9.75 s. Slivers: 107 kg of 828 kg (12.9 %), burning out between about
  10 and 17 s as a falling tail.
- Total vacuum impulse 2.18 MN·s; $I_{sp}$ 268.4 s.
- Grid check on a circle: perimeter at $w=0.05$ m reads 1.284 m against exact 1.257 m (+2 %).

Star geometry scan (same grid), to guide the sliders: 6 points (0.08/0.20) rises 34 % before web
burnout with 22 % sliver; 8 points (0.08/0.20) rises 9 %, 13 % sliver; 11 points (0.10/0.20) dips
then rises (−16 %/+6 %), 8 % sliver. More points: flatter and less sliver.

## 5. What the model leaves out

- **Erosive burning.** Fast gas along a long, narrow port raises the burn rate near the aft end.
  Matters at ignition in long motors with small ports; shapes the real Shuttle pressure peak.
- **Pressure varies along the port** (the head end is higher than the aft end). Matters for
  long, slender grains.
- **Ignition transient and tail-off.** The real Shuttle motor reached full thrust in about 0.2 s
  [S2 p. 382]; our steady model jumps to it instantly. Tail-off from gas storage is ignored.
- **Throat erosion.** The throat grows during the burn, so $A_b/A_t$ and pressure drop slowly
  in a real motor. Matters for long burns with ablative throats.
- **Temperature.** $a$ rises with propellant temperature, so a warm motor burns faster at higher
  pressure for a shorter time. Matters for real launch-day predictions (the Thiokol reports quote
  burn rate at 60 °F).
- **Constant $C_F$ and $c^*$.** Real values fall a little at low pressure, and at sea level a
  nozzle designed for high pressure is badly overexpanded late in the burn (flow separation, not
  modelled). The clamp $F\ge0$ hides the worst of this.
- **3-D grain shapes** (tapered bores, segments, slots across the grain) are reduced to one
  cross-section times length.

## 6. Prediction prompt

"This motor has a plain round hole down the middle. As it burns, its thrust will…"
- (a) fall steadily, because the fuel is being used up
- (b) stay the same
- (c) **rise, because the burning surface grows** (correct)
- (d) rise and then fall in a hump

Why (a) is tempting: with a car or a candle, running low on fuel means less, and here the fuel is
indeed running out; but thrust depends on how much surface is burning, not on how much is left.

## 7. Check-yourself questions

1. **You fit a nozzle with twice the throat area to the same motor. What happens to chamber
   pressure, thrust and burn time?** Pressure falls to 0.35 of its value, thrust to 0.70, and the
   burn lasts 1.43 times as long. Pressure goes as $(A_b/A_t)^{1/(1-n)}=2^{-1.52}$; thrust is
   $C_FP_cA_t$, and the slower burn rate ($\propto P_c^{0.34}$) stretches the burn.
2. **Why would a propellant with a pressure exponent of 1.2 be useless for a rocket?** Because a
   small rise in pressure would make gas faster than the throat could pass it, raising pressure
   further: no stable operating point, and the case bursts. Stability needs $n<1$.
3. **The Shuttle booster's star burned out about 50 seconds after liftoff. Why was that a feature
   and not a flaw?** It cut thrust while the vehicle went through the region of maximum
   aerodynamic pressure, limiting loads on the vehicle, then the round bores carried on. The
   throttle program was cast into the grain.

## 8. Fact table (chapter 9)

| Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|
| Shuttle SRM propellant composition | AP 69.6, Al 16, Fe₂O₃ 0.4, binder (PBAN + epoxy) 14 | mass % | TP-H1148 baseline, 86 % solids | [S5] Table 2-1 | verified |
| Same, finer split of binder | PBAN 12.04, epoxy 1.96 | mass % | NSTS 1988 News Reference, SRB section | [S10] | recalled, not re-read |
| Same, rounded | AP ~70, Al 16, PBAN 12, epoxy 2, iron oxide 0.7 | mass % | HAER TX-116 p. 365 | [S2] | verified; 0.7 % iron oxide conflicts (sum 100.7 %); print 0.4 % from [S5] |
| Same, as NASA fact sheet | Al 16, AP "almost 70" | mass % | 2005 fact sheet | [S1] | verified |
| Propellant density | 1.7714 | g/cm³ | TP-H1148 theoretical/measured, Table 3-1 | [S5] | verified |
| Flame temperature | 3515 | K | at 690 N/cm² | [S5] Table 3-1 | verified |
| c* theoretical | 1578 | m/s | at 690 N/cm² (6.9 MPa) | [S5] Table 3-1 | verified |
| Isp theoretical vacuum | 276.7 | s | ε = 7 | [S5] Table 3-1 | verified |
| c* delivered | ≈1540 | m/s | from Isp_vac 268.4 s and C_F 1.71 | [S2, S4] | derived |
| Burn rate | 0.368 (9.35 mm/s) | in/s | 625 psia (4.31 MPa), 60 °F; RSRM-9 delivered; RSRM-4 0.3684/0.3685 | [S3, S4] | verified (OCR text) |
| Pressure exponent n | 0.3401 | – | PBAN, 86 % solids, 16 % Al, ARC batch 3502 (not the RSRM itself) | [S6] | verified |
| a for that batch | 0.04222 | in/s per psi^n | same | [S6] | verified |
| Typical n range | 0.3 to 0.7, always < 1 | – | course text | [S9] | verified (textbook notes, secondary) |
| Propellant per booster | 1,106,106 / 1,105,712 (≈ 501.7 t) | lb | RSRM-9 left/right, pre-fire | [S4] Tables 3.13–3.14 | verified (OCR) |
| Propellant per booster | ≈1.1 million | lb | 2005 fact sheet | [S1] | verified |
| Booster weight | 1,298,500 full; 186,800 inert | lb | 2005 fact sheet | [S1] | verified |
| Web-average chamber pressure | 660.8 (4.56 MPa); 664.8 in STS-35 nominal | psia | RSRM nominal prediction | [S3, S4] | verified (OCR) |
| Maximum chamber pressure | 914 to 918 (≈6.3 MPa) | psia | ignition peak, nominal | [S3, S4] | verified (OCR) |
| Web time / action time | 111.7 / 123.4 | s | RSRM-9 nominal | [S4] Table 3.4 | verified (OCR) |
| Max sea-level thrust | 3.06–3.07 (13.6–13.7 MN) | Mlbf | nominal, per motor | [S3, S4] | verified (OCR) |
| Web-average vacuum thrust | 2.59–2.60 (11.5–11.6 MN) | Mlbf | per motor | [S3, S4] | verified (OCR) |
| Delivered vacuum Isp | 267.1 to 268.4 | s | nominal predictions; flights 266.7–267.6 | [S3, S4] | verified (OCR) |
| Vacuum thrust ÷ chamber pressure | 3916 | lbf/psia (= in²) | used to convert pressure to thrust | [S3] p. 4 | verified (OCR) |
| Throat diameter / exit diameter | ≈54 / 146 | in | RSRM nozzle | [S2] p. 366 | verified |
| Expansion ratio | 7.3 | – | (146/54)² | [S2] | derived |
| Flex bearing gimbal capability | up to 8 | degrees, any direction | bearing ≈7000 lb, ≈100 in dia | [S2] p. 366 | verified |
| Nozzle swivel in use | up to 3.5 | degrees | 2005 fact sheet | [S1] | verified (print with "steered by swivelling up to 3.5°"; 8° is the bearing capability) |
| Grain shape | 11-point star (forward segment); double truncated cone (centre and aft) | – | | [S2] p. 365 | verified |
| Forward segment burnout | ≈50 | s after launch | | [S2] p. 382 | verified |
| Thrust cut near max-Q | "about one third" | – | NSTS 1988 News Reference SRB section | [S10] | recalled, not re-read (do not print the fraction) |
| Time to full thrust | 0.2 | s | | [S2] p. 382 | verified |
| SRB share of liftoff thrust | ≈80 % | – | first two minutes | [S1], [S2] p. 337 | verified |
| Segments | 4 (forward, forward-centre, aft-centre, aft) | – | Shuttle RSRM | [S2] p. 364 | verified |
| SLS booster thrust | 3.6 million (16.0 MN) | lbf | per booster | [S7] | verified |
| SLS booster burn | 126 | s | | [S7] | verified |
| SLS booster size / mass | 177 ft long, 12 ft dia, 1.6 million lb | – | per booster | [S7] | verified |
| SLS booster segments / propellant | 5; 25 % more propellant than Shuttle's | – | | [S7] | verified |
| SLS booster consumption | about 6 tons per second | – | | [S7] | verified |
| SLS boosters' share of liftoff thrust | more than 75 % | – | | [S7] | verified |
| Challenger | 28 Jan 1986; failure of the pressure seal in the aft field joint of the right SRM; breakup at about 73 s | – | Rogers Commission Vol. 1, Ch. IV, "The Cause of the Accident" | [S11] | recalled, not re-read (well known, but must be checked against [S11] before printing) |
| P120C | ≈142 t propellant; Vega-C first stage and Ariane 6 strap-on booster; largest monolithic carbon-fibre SRM case | – | ESA pages | [S12] | recalled, not re-read |
| Teaching-motor test cases | see section 4 | – | | script | derived |

## 9. Sources (chapter 9)

- [S1] NASA, "Space Shuttle Propulsion Systems" fact sheet (Marshall Space Flight Center), 2005.
  https://www.nasa.gov/wp-content/uploads/2016/08/174533main_shuttle_propulsion.pdf — composition
  (rounded), propellant mass, booster weights, swivel angle, 80 % thrust share. Read.
- [S2] National Park Service / NASA, Historic American Engineering Record HAER No. TX-116, Space
  Transportation System, Part V "Solid Rocket Booster and Reusable Solid Rocket Motor", hosted at
  https://www.nasa.gov/sites/default/files/files/5.pdf — grain shapes (p. 365), nozzle and flex
  bearing (p. 366), forward-segment burnout at ≈50 s and 0.2 s rise (p. 382), segments
  (p. 364), propellant mass (p. 360). Read (the first 100 000 and next 51 000 characters).
- [S3] Thiokol Corp., "RSRM-II (360W011) Final Report: Ballistics Mass Properties (STS-35)",
  TWR-17550-10, 1991. https://ntrs.nasa.gov/citations/19910010890 — burn rate, pressures,
  thrusts, Isp, thrust/pressure ratio 3916. Read (OCR).
- [S4] Drendel, A. S., Richards, M. C. (Thiokol), "RSRM-9 (360L009) Final Report: Ballistics Mass
  Properties", TWR-17548-10, 1990. https://ntrs.nasa.gov/citations/19900016748 — web/action
  time, pressures, thrust, Isp, propellant weights. Read (OCR). Also Drendel and Richards,
  "RSRM-4 Final Report", TWR-17543-10, 1989,
  https://ntrs.nasa.gov/api/citations/19900003336/downloads/19900003336.pdf — burn rate
  0.3684/0.3685 in/s, Isp. Read.
- [S5] Anderson, F. A., West, W. R. (JPL), "Alternate Propellant Program, Phase I Final Report",
  JPL Publication 79-29 / NASA-CR-158815, 1979.
  https://ntrs.nasa.gov/api/citations/19790020174/downloads/19790020174.pdf — baseline TP-H1148
  composition, density, flame temperature, c*, theoretical Isp (Tables 2-1, 3-1). Read.
- [S6] Byington, M. (Atlantic Research Corp.), "Final Report for the NASA Reload Program",
  NAS8-38668, 1993. https://ntrs.nasa.gov/api/citations/19940032938/downloads/19940032938.pdf —
  burn-rate laws for HTPB and PBAN 86 %-solids propellants (Attachments 4–11). Read.
- [S7] NASA, "Space Launch System Solid Rocket Booster" reference page.
  https://www.nasa.gov/reference/space-launch-system-solid-rocket-booster/ — SLS booster
  figures. Read.
- [S8] NASA Glenn Research Center, "Solid Rocket Engine" (https://www.grc.nasa.gov/www/k-12/airplane/srockth.html)
  and "Rocket Thrust Summary" (https://www.grc.nasa.gov/www/k-12/airplane/rktthsum.html) — gas
  production proportional to flame-front area; hole shape controls thrust; choked mass flow and
  thrust equation. Read.
- [S9] Niemeyer, K. (Oregon State University), *Rocket Propulsion* course notes, "Solid rockets".
  https://kyleniemeyer.github.io/rocket-propulsion/chemical-rockets/solid-rockets — cross-check of
  the equilibrium-pressure equation and $n<1$ argument; typical n. Read. University course notes:
  use for the derivation only, not for hardware figures.
- [S10] NASA, NSTS 1988 News Reference Manual, "Solid Rocket Boosters" section (formerly
  science.ksc.nasa.gov/shuttle/technology/sts-newsref/srb.html). Fetch failed (robots.txt
  unreachable); figures from it are `recalled, not re-read`.
- [S11] Presidential Commission on the Space Shuttle Challenger Accident (Rogers Commission),
  Report, Vol. 1, 1986, Chapter IV. https://www.nasa.gov/history/rogersrep/v1ch4.htm — found by
  search, not opened.
- [S12] ESA, "ESA-developed P120C solid rocket motor enters production" and "Final hot firing
  proves P120C booster for Ariane 6".
  https://esa.int/Enabling_Support/Space_Transportation/ESA-developed_P120C_solid_rocket_motor_enters_production
  — found by search, not opened.
- [S13] NASA SP-8076 "Solid Propellant Grain Design and Internal Ballistics" (1972),
  https://ntrs.nasa.gov/citations/19730007077, and SP-8039 "Solid Rocket Motor Performance
  Analysis and Prediction" (1971), https://ntrs.nasa.gov/citations/19720011135. Citation pages
  read; the PDFs returned unreadable OCR, so nothing is cited from their text.
- [S14] Northrop Grumman Propulsion Products Catalog,
  https://northropgrumman.com/space/-/wp-content/uploads/NG-Propulsion-Products-Catalog.pdf —
  found by search, not opened; no figures used.

## 10. Open questions (chapter 9)

- The thrust reduction at max-Q (the familiar "about one third") is in the NSTS News Reference,
  which I could not open. The page can show the effect from the simulation and say only that the
  star burned out about 50 s in [S2].
- Iron oxide: 0.4 % [S5] against 0.7 % [S2]. [S5] sums to 100 %; [S2] does not. Print 0.4 %.
- The RSRM pressure exponent itself was not found in a readable document; n = 0.34 comes from a
  similar PBAN propellant [S6]. Say "about one third" on the page.
- Delivered c* (1540 m/s) is derived from two figures in different documents, with the throat
  taken at its initial size. The throat erodes, so the true average c* is probably a little
  higher (1550 to 1580 m/s).
- Max sea-level thrust 3.07 Mlbf with vacuum $F/P_c = 3916$ in² and the sea-level back-pressure
  term (14.7 psi × 16 700 in² exit ≈ 0.25 Mlbf) implies about 850 psia at the moment of maximum
  thrust, not the 914–918 psia maximum pressure. The reports do not say when each maximum occurs,
  so I cannot reconcile them fully. Do not multiply maximum pressure by 3916 on the page.
- Prose that rests on `recalled, not re-read` facts and must be checked before printing: the
  Challenger paragraph (date, "a seal in a joint between two segments of the right booster",
  "73 seconds", "cold morning") against Rogers Commission Vol. 1 Ch. IV [S11]; "Ariane 6 and
  Vega-C" against ESA [S12]; "rubber and steel layers" in the flex bearing (HAER [S2] p. 366 says
  only "flexible bearing"; drop the layers if unconfirmed).
- SLS booster propellant mass (I recall about 1.4 million lb, i.e. 25 % more than the Shuttle's
  1.1) is not on the NASA page I read. Do not print a mass; print "25 % more" [S7].

---

# Chapter 10 — `space-engines`: What changes when the engine only ever runs in vacuum?

Misconception to break: *ion engines are weak, so they are worse.*

## 1. Core explanation (draft prose)

### No air to push back

In chapter 4 the nozzle had to stop widening where the exhaust pressure matched the air outside,
or the air would squeeze the flow and cost thrust. In space there is no air outside. Every bit
of extra widening turns a little more of the gas's leftover heat into speed, so a vacuum nozzle
is as big as the designer can afford to carry and fit under the fairing.

You can see it on SpaceX's own rockets. The Merlin on the first stage of a Falcon 9 has a small
nozzle; the Merlin Vacuum on the second stage has a bell several times wider, with an exit
area well over a hundred times its throat area. The RL10, the hydrogen engine that has flown on
upper stages since the 1960s, has versions whose nozzle exit is a few hundred times the throat
area, and an extending skirt that slides into place after separation so the engine fits on the
rocket. The gain is real but it flattens out: each doubling of exit area buys less, and at some
point the extra metal weighs more than the extra speed is worth.

[[SIM (short, optional): the chapter 4 nozzle at zero outside pressure. Drag the exit wider and
watch the exhaust speed creep up toward its limit while the nozzle mass climbs.]]

### An engine that must light every time

A launch engine fires once, for a few minutes, with a crew of engineers watching. An engine in
space may have to light dozens of times over years, alone, and a failure to light can lose the
mission. That changes what a good engine is.

The Apollo service module engine is the classic answer. It had no pumps: helium gas at high
pressure pushed the propellants straight into the chamber. The propellants were hypergolic, a
fuel and an oxidizer that ignite the instant they touch, so there was no igniter to fail. Open
two valves and it runs; close them and it stops. The price is performance. Tanks that hold the
feed pressure must be thick, so chamber pressure stays low, and the storable hypergolic
propellants give a slower exhaust than kerosene or hydrogen with oxygen. Their exhaust speed is
about 3 km/s, against about 4.5 km/s for an RL10. The other price is that the usual hypergols are
toxic and corrosive.

Restarting in weightlessness has its own odd problem. In a half-empty tank floating in orbit, the
liquid may be anywhere, clinging to the walls with bubbles in the middle. Open the valve and the
engine may swallow gas. So stages first give a small push with little thrusters to settle the
liquid to the back of the tank, or use screens and vanes inside the tank that hold liquid over
the outlet by surface tension. And cryogenic propellants, especially liquid hydrogen, slowly boil
away in sunlight, so a hydrogen stage has hours, not years.

### Little thrusters for pointing

Turning a spacecraft needs only tiny, precise pushes. The simplest is cold gas: a valve lets
compressed nitrogen out of a nozzle. It is clean and simple, and its exhaust is slow. The usual
workhorse is the hydrazine monopropellant thruster: a single liquid flows over a catalyst bed,
decomposes into hot gas, and leaves through a nozzle. One tank, one valve, no ignition. Many
satellites carry a dozen thrusters each pushing with about one newton, roughly the weight of an
apple, and SpaceX's Dragon steers with sixteen Draco hypergolic thrusters.

### Ion engines: the opposite trade

Chapter 3 said exhaust speed comes from heat, and heat runs out: no flame gets the exhaust much
past 4.5 km/s. An electric thruster skips the flame. It strips an electron off each atom of a
heavy gas, usually xenon, and pulls the ion through a voltage, the way a battery pushes current.
An ion falling through 1100 volts leaves at about 40 km/s, ten times faster than any chemical
exhaust.

The catch is power. The beam's kinetic energy per second is half the thrust times the exhaust
speed. With a fixed amount of electricity from the solar panels, a faster exhaust must mean less
thrust. NASA's Deep Space 1 ion engine used about 2.3 kilowatts, a few kettles' worth, and pushed
with about 92 millinewtons: the weight of a sheet of paper. Hall thrusters use a lower voltage and
a different trap for electrons; their exhaust is slower than a gridded ion engine's, so they give
more thrust per kilowatt, which is why they move Starlink satellites and the Psyche spacecraft.

That paper-weight push never stops. Dawn's three ion engines ran for years and gave the
spacecraft a total speed change of about 11 km/s from roughly 425 kg of xenon, enough to orbit
two different bodies in the asteroid belt. With a chemical engine, that speed change would have
needed a spacecraft that was about 97 percent propellant.

[[SIM: the same trip, low Earth orbit to geostationary orbit, with a chemical engine and an
electric one. The reader sets power, exhaust speed and efficiency. Two bars: propellant used,
and time taken. What to notice: the chemical stage arrives in five hours and burns most of the
spacecraft; the electric one arrives in months and burns a fraction. Raising exhaust speed at
fixed power saves propellant but stretches the trip; more power shortens it.]]

So weak is not worse. Thrust buys time; exhaust speed buys mass. When time is cheap and every
kilogram costs, the ion engine wins by a mile. When you need to get off a planet or into orbit
before you fall, only high thrust will do.

### Beyond these

A nuclear thermal rocket heats hydrogen in a reactor instead of a flame. Because hydrogen is so
light and the reactor needs no oxygen, the exhaust can be about twice as fast as the best chemical
engine at a thrust large enough for crewed transfers. The United States ground-tested such engines
in the NERVA programme in the 1960s; a recent flight demonstration programme, DRACO, was ended
in 2025 before flying. A solar sail needs no propellant at all: sunlight reflecting from a huge
thin film gives a push far smaller than an ion engine's. Japan's IKAROS showed it working in
interplanetary space in 2010, and NASA's ACS3 tested light composite booms in Earth orbit in 2024.

### What you can now explain

In space, the nozzle can open wide, reliability and restart matter more than peak performance,
and with electric power you can trade thrust for exhaust speed. Next question: why do rockets
throw away pieces of themselves on the way up?

## 2. The one equation

$$
F=\frac{2\,\eta\,P}{v_e}
$$

- $F$: thrust (N). Readout.
- $P$: electrical power into the thruster (W). Slider, 1 to 30 kW.
- $v_e$: effective exhaust speed (m/s), $v_e=I_{sp}g_0$. Slider as $I_{sp}$, 1000 to 5000 s.
- $\eta$: total efficiency, the fraction of electrical power that ends up as jet kinetic power.
  Slider, 0.5 to 0.7.

And the ion speed behind it, $v=\sqrt{2qV/m}$ (charge $q$, accelerating voltage $V$, ion mass $m$).

## 3. Derivation layer

**Ion speed.** A singly charged ion (charge $q=e$) falling through potential difference $V$ gains
kinetic energy $qV=\tfrac12 m v^2$, so $v=\sqrt{2qV/m}$. Xenon, $m=131.293$ u: 300 V gives
21.0 km/s ($I_{sp}$ 2141 s); 1100 V gives 40.2 km/s (4100 s). Real $I_{sp}$ is lower (beam
divergence, doubly charged ions, propellant leaving un-ionised).

**Thrust at fixed power.** The jet carries kinetic power $P_j=\tfrac12\dot m v_e^2$ and thrust
$F=\dot m v_e$. Eliminating $\dot m$, $P_j=\tfrac12Fv_e$. With $P_j=\eta P$: $F=2\eta P/v_e$.

**Propellant and time.** Rocket equation (chapter 2): $m_p=m_0(1-e^{-\Delta v/v_e})$. Mass flow
$\dot m=F/v_e$ is constant at constant power, so burn time $t=m_p/\dot m=m_pv_e/F$:

$$t=\frac{m_0v_e^{2}}{2\eta P}\left(1-e^{-\Delta v/v_e}\right).$$

For $v_e\gg\Delta v$, $t\approx m_0v_e\Delta v/(2\eta P)$: time grows in proportion to $v_e$, while
propellant falls as $1/v_e$. That is the trade in one line.

**Impulsive transfer (chemical).** Hohmann transfer between circular orbits $r_0,r_1$ with
$\mu=GM$: transfer ellipse $a=(r_0+r_1)/2$; speeds from the vis-viva equation
$v^2=\mu(2/r-1/a)$. $\Delta v_1=v_p-v_0$, $\Delta v_2=v_1-v_a$. A plane change $\Delta i$ done
together with a burn: $\Delta v=\sqrt{v_a^2+v_b^2-2v_av_b\cos\Delta i}$. The best split puts most of
the plane change at apogee, where the speed is lowest.

**Low-thrust spiral.** With thrust much smaller than gravity, the orbit stays nearly circular and
the spacecraft spirals outward. Thrusting along the velocity, the speed change needed between
circular orbits is simply the difference of circular speeds, $\Delta v=v_0-v_1$ (counter-intuitively,
the spacecraft ends slower, the thrust having been spent climbing). Edelbaum (1961) gave the
optimal constant-acceleration solution including a plane change, steering the thrust out of plane
by a fixed angle on each half orbit:

$$\Delta v=\sqrt{v_0^2+v_1^2-2v_0v_1\cos\!\left(\tfrac{\pi}{2}\Delta i\right)}.$$

Assumptions: circular orbits throughout, constant acceleration magnitude, no eclipses, no drag or
oblateness. ($\Delta i$ in radians inside the cosine; for $\Delta i=0$ it reduces to $v_0-v_1$.)

## 4. Model for the simulation

### The trip (fixed)

- Start: circular orbit, altitude 400 km, inclination 28.5° (launch from Florida). $r_0=6778.137$ km.
- End: geostationary orbit, $r_1=42\,164$ km, inclination 0°.
- $\mu=398\,600.4418$ km³/s², $R_E=6378.137$ km (WGS-84/IERS values; `recalled, not re-read`,
  see Open questions), $g_0=9.80665$ m/s² (standard gravity, exact by definition).
- Initial mass in LEO $m_0$: slider 1000 to 10 000 kg, default 2000 kg.

### Derived Δv (all `derived`, script in appendix)

| Quantity | Value |
|---|---|
| $v_0$ (400 km circular) | 7.6686 km/s |
| $v_1$ (GEO circular) | 3.0747 km/s |
| Hohmann perigee speed / apogee speed | 10.0660 / 1.6182 km/s |
| Hohmann coplanar: $\Delta v_1$, $\Delta v_2$, total | 2.3975, 1.4565, **3.8540 km/s** |
| Hohmann, full 28.5° at apogee | 1.8241 at apogee, total 4.2215 km/s |
| Hohmann, best split (2.23° at perigee) | **4.1963 km/s** |
| Hohmann transfer time | 5.29 h |
| Low-thrust coplanar ($v_0-v_1$) | **4.5939 km/s** |
| Low-thrust with 28.5° (Edelbaum) | **5.8975 km/s** |

### Engine model

- Chemical: $m_p=m_0(1-e^{-\Delta v/(I_{sp}g_0)})$, time = transfer time 5.3 h (burns are minutes).
  $I_{sp}$ slider 220 to 465 s; presets: hydrazine monopropellant ≈220 s, storable hypergolic
  apogee engine ≈320 s, RL10 ≈465 s (presets `recalled, not re-read`; label them "typical").
- Electric: $v_e=I_{sp}g_0$, $F=2\eta P/v_e$, $m_p$ as above, $t=m_pv_e/F$. Sliders $P$ 1–30 kW,
  $I_{sp}$ 1000–5000 s, $\eta$ 0.5–0.7.
- Show thrust in millinewtons and as "weight of" an everyday object (100 mN ≈ 10 g on Earth).

### Numeric test cases ($m_0=2000$ kg; all `derived`)

| Case | Δv (km/s) | Thrust | Propellant (kg) | Time |
|---|---|---|---|---|
| Chemical, $I_{sp}$ 320 s, best-split Hohmann | 4.1963 | – | 1474.8 | 5.29 h |
| Chemical, $I_{sp}$ 465 s, best-split Hohmann | 4.1963 | – | 1203.1 | 5.29 h |
| Chemical, $I_{sp}$ 220 s, best-split Hohmann | 4.1963 | – | 1714.0 | 5.29 h |
| Chemical, $I_{sp}$ 320 s, coplanar Hohmann | 3.8540 | – | 1414.3 | 5.29 h |
| Electric, 10 kW, 2000 s, η 0.55, Edelbaum | 5.8975 | 560.8 mN | 519.4 | 210.2 d |
| Electric, 10 kW, 3000 s, η 0.65, Edelbaum | 5.8975 | 441.9 mN | 363.3 | 280.0 d |
| Electric, 30 kW, 5000 s, η 0.70, Edelbaum | 5.8975 | 856.6 mN | 226.6 | 150.2 d |
| Electric, 1 kW, 1000 s, η 0.50, Edelbaum | 5.8975 | 102.0 mN | 903.9 | 1006.1 d |
| Electric, 10 kW, 2000 s, η 0.55, coplanar | 4.5939 | 560.8 mN | 417.6 | 169.0 d |

Point of the comparison: even though the spiral needs 40 % more Δv than the Hohmann transfer,
the 10 kW Hall-like case uses about a third of the propellant of the hypergolic stage, and takes
about 950 times as long.

Sanity checks against real thrusters ($\eta=Fv_e/2P$, using the recalled figures in the fact
table): NSTAR 0.61, NEXT-C 0.70, AEPS 0.65, Starlink argon Hall thruster 0.50. All inside or at the
edge of the 0.5–0.7 slider range, which supports the range. Dawn: 425 kg of xenon for 11.49 km/s
from a launch mass of about 1218 kg implies an average effective $I_{sp}$ of about 2730 s; a
chemical engine at 320 s would need a mass ratio of 39.

## 5. What the model leaves out

- **Eclipses.** In low orbit a solar-powered spacecraft is in shadow up to about 40 % of each
  orbit and gets no thrust; real LEO-to-GEO spirals take longer than the formula says.
- **Radiation.** Spiralling slowly through the Van Allen belts degrades solar cells; real missions
  often let a chemical stage do the first part.
- **Power-system mass.** Solar arrays and power processing scale with $P$; the model treats them
  as free. That mass is what ultimately limits $P$ and makes very high $I_{sp}$ a poor choice.
- **Finite burns for chemical.** Burns of minutes are treated as instantaneous; costs a few
  percent for low-thrust upper stages.
- **Edelbaum's assumptions:** constant acceleration (in reality acceleration rises as propellant is
  used), near-circular orbits, no Earth oblateness or drag.
- **Efficiency is constant.** Real thruster efficiency falls at low $I_{sp}$ and varies with
  throttle level.

## 6. Prediction prompt

"An ion engine and a chemical engine each take the same 2-tonne spacecraft from low orbit to
geostationary orbit. Which uses less propellant?"
- (a) the chemical engine, because the ion engine is so weak it must burn for months
- (b) about the same, because the trip is the same
- (c) **the ion engine, by a factor of about three** (correct)
- (d) the ion engine, but only by a few percent

Why (a) is tempting: it feels as if burning for months must use more than burning for minutes;
but how much propellant a trip costs depends on exhaust speed, not on thrust or time.

## 7. Check-yourself questions

1. **At fixed power, you double the exhaust speed of an electric thruster. What happens to
   thrust?** It halves. Jet power is $\tfrac12Fv_e$; if power is fixed, $F$ must fall as $v_e$
   rises.
2. **Why do upper stages and spacecraft engines often accept a slower exhaust (hypergolic,
   pressure-fed) than a first-stage engine?** Because they must light reliably many times
   without help; propellants that ignite on contact, fed by gas pressure through two valves, have
   few parts that can fail and can sit in tanks for years. The cost is a lower $I_{sp}$.
3. **Why is a vacuum nozzle so much larger than a sea-level one?** With no outside pressure, there
   is no penalty for expanding the exhaust to very low pressure, and every bit of expansion turns
   more heat into speed; at sea level the same nozzle would overexpand and the flow would separate.

## 8. Fact table (chapter 10)

Many figures in this chapter could not be opened after page fetching was stopped. They are marked
`recalled, not re-read` with the document named. **None of those may be printed until checked.**

| Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|
| Merlin Vacuum thrust | 981 | kN | vacuum, current Falcon 9 page | [T1] | recalled, not re-read |
| Merlin Vacuum Isp | 348 | s | vacuum; given on older SpaceX Falcon 9 page | [T1] | recalled, not re-read |
| Merlin Vacuum expansion ratio | 165 | – | older SpaceX Falcon 9 page | [T1] | recalled, not re-read |
| Draco thrust / number | 400 N (90 lbf); 16 on Crew Dragon | – | SpaceX Dragon page | [T2] | recalled, not re-read |
| SuperDraco thrust / number | 71 kN (16,000 lbf); 8 | – | SpaceX Dragon page | [T2] | recalled, not re-read |
| RL10B-2 vacuum thrust, Isp, expansion ratio | 110 kN (24,750 lbf); 465.5 s; 280 | – | L3Harris RL10 data sheet | [T3] | recalled, not re-read |
| RL10C-1 vacuum thrust, Isp | ≈101.8 kN; ≈450 s | – | same | [T3] | recalled, not re-read |
| Apollo SPS thrust, Isp | 20,500 lbf (91.2 kN); ≈314 s | – | pressure-fed, Aerozine-50/N₂O₄, helium-pressurised | [T4] | recalled, not re-read |
| LM descent engine | ≈9,870 lbf max, throttleable ≈10–60 % plus full | – | Apollo Experience Report | [T5] | recalled, not re-read (do not print numbers) |
| LM ascent engine | ≈3,500 lbf, fixed thrust, pressure-fed hypergolic | – | Apollo Experience Report | [T5] | recalled, not re-read |
| MR-103 hydrazine thruster | ≈1 N (0.2 lbf); Isp ≈ 220 s | – | L3Harris monopropellant sheet | [T6] | recalled, not re-read |
| NSTAR (Deep Space 1) | 2.3 kW max input; 92 mN; Isp ≈3100 s | – | NASA Glenn / JPL DS1 | [T7] | recalled, not re-read |
| Dawn xenon and Δv | 425 kg xenon at launch; Δv ≈11.49 km/s | – | NASA Dawn quick facts / ion propulsion page | [T8] | recalled, not re-read |
| Dawn launch mass | ≈1218 | kg | NASA Dawn quick facts | [T8] | recalled, not re-read |
| NEXT-C | 6.9 kW max; 236 mN; Isp ≈4190 s; flew on DART | – | NASA Glenn NEXT-C fact sheet | [T9] | recalled, not re-read |
| AEPS | ≈12 kW class Hall thruster; ≈589 mN; Isp ≈2800 s; for Gateway's Power and Propulsion Element | – | NASA Glenn AEPS papers | [T10] | recalled, not re-read |
| Psyche thrusters | four SPT-140 Hall thrusters, xenon, ≈4.5 kW each max | – | JPL Psyche press kit | [T11] | recalled, not re-read |
| Starlink V2 mini argon Hall thruster | 170 mN; 2500 s; 4.2 kW | – | SpaceX posts, 27 Feb 2023 (reported by Via Satellite) | [T12] | recalled, not re-read; builder's claim; secondary |
| NERVA programme | ground-tested nuclear thermal engines in the 1960s; Isp ≈ 800+ s class | – | NASA NTRS NERVA summaries | [T13] | recalled, not re-read (print "about twice the best chemical") |
| DRACO ended | 2025, before flight | – | news reports of DARPA decision | [T14] | recalled; secondary |
| IKAROS | launched May 2010; first solar sail demonstrated in interplanetary space; ≈14 m square sail | – | JAXA project page | [T15] | recalled, not re-read |
| ACS3 | launched April 2024; ≈80 m² sail; composite booms | – | NASA ACS3 mission page | [T16] | recalled, not re-read |
| Xe ion speed at 300 / 1100 V | 21.0 / 40.2 km/s (Isp 2141 / 4100 s) | – | $\sqrt{2qV/m}$, CODATA $e$, $u$ | – | derived |
| LEO→GEO Δv values | see section 4 | km/s | 400 km, 28.5° to GEO | – | derived |
| Implied efficiencies | NSTAR 0.61, NEXT-C 0.70, AEPS 0.65, Starlink 0.50 | – | from recalled figures | – | derived (from unchecked inputs) |
| Dawn average Isp | ≈2730 | s | from recalled 425 kg / 11.49 km/s / 1218 kg | – | derived (from unchecked inputs) |
| Dawn-equivalent chemical mass ratio | 39 (≈97 % propellant) | – | at Isp 320 s | – | derived |

Prose figures that depend on recalled values and must be checked before printing: "about 3 km/s"
hypergolic and "4.5 km/s" RL10 exhaust (from Isp ≈320 s and 465 s), "2.3 kilowatts" and
"92 millinewtons", "about 11 km/s from roughly 425 kg", "sixteen Draco", "about one newton",
"1100 volts" (NSTAR beam voltage), "exit area well over a hundred times". The designer should
treat the prose numbers in sections 1 of this chapter as placeholders until [T1]–[T16] are read.

## 9. Sources (chapter 10)

All found by search after page fetching stopped; none of these was opened. URLs are the primary
documents' own.

- [T1] SpaceX, Falcon 9 vehicle page. https://www.spacex.com/vehicles/falcon-9
- [T2] SpaceX, Dragon vehicle page. https://www.spacex.com/vehicles/dragon
- [T3] L3Harris (Aerojet Rocketdyne), RL10 data sheet.
  https://www.l3harris.com/sites/default/files/2024-07/l3harris-ar-rl10-spec-sheet.pdf
- [T4] NASA, Apollo Experience Report: Service Propulsion Subsystem (candidate NTRS records found:
  https://ntrs.nasa.gov/citations/19730010173 and https://ntrs.nasa.gov/citations/19740022190;
  which one is the SPS report must be checked).
- [T5] NASA, Apollo Experience Report: Lunar Module Descent Propulsion System, TN D-7143 (candidate
  https://ntrs.nasa.gov/citations/19730011150), and LM-related report
  https://www.nasa.gov/wp-content/uploads/static/history/alsj/nasa-tnd-6846pt.1.pdf.
- [T6] L3Harris (Aerojet Rocketdyne), Monopropellant Rocket Engines data sheet.
  https://www.l3harris.com/sites/default/files/2025-10/l3harris-ar-monopropellant-rocket-engines.pdf
- [T7] JPL, "DS1 Primary Mission" report, https://www.jpl.nasa.gov/nmp/ds1/DS1_Primary_Mission.pdf;
  NASA Glenn, "Deep Space 1 validates the promise of ion thrusters",
  https://www.nasa.gov/feature/glenn/2019/deep-space-1-validates-the-promise-of-ion-thrusters
- [T8] NASA, Dawn quick facts and ion propulsion pages.
  https://science.nasa.gov/mission/dawn/toolkit/quick-facts ;
  https://science.nasa.gov/mission/dawn/technology/ion-propulsion/
- [T9] NASA Glenn, NEXT-C fact sheet (2021).
  https://ntrs.nasa.gov/api/citations/20210024276/downloads/NEXT-C_FactSheet_11_1_21_rev4%20(1).pdf
- [T10] NASA Glenn et al., AEPS overview paper, IEPC 2025.
  https://ntrs.nasa.gov/citations/20250008681
- [T11] JPL, Psyche press kit, spacecraft section.
  https://www.jpl.nasa.gov/press-kits/psyche/mission/spacecraft/ ; JPL, "Solar electric propulsion
  makes NASA's Psyche spacecraft go",
  https://www.jpl.nasa.gov/news/solar-electric-propulsion-makes-nasas-psyche-spacecraft-go/
- [T12] SpaceX posts on X, February 2023 (primary, not located); secondary: Via Satellite,
  "SpaceX Shares Details of Higher Bandwidth V2 Mini Starlink Satellites", 27 Feb 2023,
  https://www.satellitetoday.com/technology/2023/02/27/spacex-shares-details-of-higher-bandwidth-v2-mini-starlink-satellites/
- [T13] NASA NTRS NERVA summaries (candidates https://ntrs.nasa.gov/api/citations/19920001875/downloads/19920001875.pdf,
  https://ntrs.nasa.gov/citations/20140008771); Los Alamos LA-10062, https://nuke.fas.org/space/la-10062.pdf
  (hosted by FAS; the report itself is a Los Alamos primary document).
- [T14] Breaking Defense, "DARPA's DRACO nuclear propulsion project roars no more", June 2025,
  https://breakingdefense.com/2025/06/darpas-draco-nuclear-propulsion-project-roars-no-more/ (secondary).
- [T15] JAXA, IKAROS project page. https://global.jaxa.jp/projects/sas/ikaros/
- [T16] NASA, ACS3 mission page. https://www.nasa.gov/mission/acs3
- [T17] Edelbaum, T. N., "Propulsion Requirements for Controllable Satellites", *ARS Journal*
  31(8), 1079–1089, 1961 (doi 10.2514/8.5723). The formula is as I recall it from this paper; I
  could not open the paper. Bibliographic record seen:
  https://www.scilit.com/publications/5547db096b4f41e182dc055a542ad926
- [T18] NASA Glenn, "Rocket Thrust Summary" (read for chapter 9, [S8]) — thrust equation.

## 10. Open questions (chapter 10)

- **Everything in the fact table marked `recalled, not re-read` must be checked** against the
  named document. In particular: Merlin Vacuum Isp and expansion ratio (SpaceX has removed some
  figures from its current page; if the page no longer shows them, they cannot be printed);
  RL10 variant figures (print one named variant only); Dawn's Δv (NASA has used both "11.49" and
  "more than 11 km/s") and launch mass.
- Edelbaum's formula: confirm the form and the paper's page from the ARS Journal article or a NASA
  report that reproduces it (several NTRS candidates were found but not opened).
- $\mu$ and $R_E$: standard values (WGS-84 / IERS); the page needs a source document, e.g. the
  NASA Earth fact sheet (NSSDC) or NGA's WGS-84 standard. Not opened.
- Cold-gas thruster Isp: no source found; the prose says only "slow". Do not print a number.
- Starlink thruster figures are SpaceX's own claims (builder primary, as reported); treat as
  "SpaceX says".
- DRACO cancellation: only news coverage found. If a DARPA or NASA statement exists, cite it
  instead; otherwise mark "reported" on the page.

---

# Appendix: calculation scripts (run with Python 3, numpy, scipy)

### Chapter 9, grain test cases (`grain.py`)

```python
import math, numpy as np
from scipy import ndimage
g0=9.80665; inch=0.0254; psi=6894.757
rho=1771.4; n=0.34; a=0.368*inch/(625*psi)**n; cstar=1540.0
CfV=1.71; eps=7.31; pa=101325.0
def Pc_of(Ab,At): return (a*rho*cstar*Ab/At)**(1/(1-n))
def thrust(Pc,At,amb=pa): return max(CfV*Pc*At-amb*eps*At,0.0)
# Test A: round bore, inhibited ends
R=0.30; r0=0.15; L=2.0; At=math.pi*0.12**2/4
m=n/(1-n); C=a*(a*rho*cstar*2*math.pi*L/At)**m
tb=(R**(1-m)-r0**(1-m))/((1-m)*C)          # 13.32 s
# Test B: end burner sized for 4.0 MPa
Ab=math.pi*R**2; At_b=Ab*a*rho*cstar/(4.0e6)**(1-n)   # 0.001757 m2
# Test C: star via distance field
def burn_table(port_mask, case_mask, h):
    d=ndimage.distance_transform_edt(~port_mask)*h
    d[~case_mask]=np.inf
    dy=4*h; yb=np.arange(0,d[case_mask].max()+dy,dy)
    A=np.array([((d<=y)&case_mask).sum()*h*h for y in yb])
    return 0.5*(yb[1:]+yb[:-1]), np.diff(A)/dy, d
def star_mask(N,ri,rp,X,Y):
    th=np.arctan2(Y,X); rad=np.hypot(X,Y)
    phi=np.mod(th,2*math.pi/N); phi=np.where(phi>math.pi/N,2*math.pi/N-phi,phi)
    x1,y1=rp,0.0; x2,y2=ri*math.cos(math.pi/N),ri*math.sin(math.pi/N)
    dx,dy=x2-x1,y2-y1
    s=(x1*dy-y1*dx)/(np.cos(phi)*dy-np.sin(phi)*dx)
    return rad<=s
h=0.001; xs=np.arange(-R-0.01,R+0.01,h); X,Y=np.meshgrid(xs,xs)
case=np.hypot(X,Y)<=R
port=star_mask(8,0.08,0.20,X,Y); ys,P,d=burn_table(port,case,h)
At_c=math.pi*0.16**2/4; t=0; y=0; dt=0.002
while True:
    Ab=np.interp(y,ys,P,right=0.0)*L
    if Ab<=0.02*P[0]*L: break
    Pc=Pc_of(Ab,At_c); F=CfV*Pc*At_c
    y+=a*Pc**n*dt; t+=dt
```

### Chapter 10, trip and thruster test cases (`ch10.py`)

```python
import math
mu=398600.4418; Re=6378.137; g0=9.80665
q=1.602176634e-19; u=1.66053906660e-27
r0=Re+400.0; r1=42164.0; di=math.radians(28.5)
v0=math.sqrt(mu/r0); v1=math.sqrt(mu/r1)
a=(r0+r1)/2; vp=math.sqrt(mu*(2/r0-1/a)); va=math.sqrt(mu*(2/r1-1/a))
def comb(va_,vb,ang): return math.sqrt(va_**2+vb**2-2*va_*vb*math.cos(ang))
best=min(comb(v0,vp,math.radians(x))+comb(va,v1,di-math.radians(x)) for x in [k*0.01 for k in range(2851)])
dv_edelbaum=math.sqrt(v0**2+v1**2-2*v0*v1*math.cos(math.pi/2*di))
def electric(dv_kms,isp,P,eta,m0):
    ve=isp*g0; F=2*eta*P/ve; mp=m0*(1-math.exp(-dv_kms*1e3/ve)); return F, mp, mp*ve/F
def chemical(dv_kms,isp,m0): return m0*(1-math.exp(-dv_kms*1e3/(isp*g0)))
```
