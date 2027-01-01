# Part II research dossier: chapters 5, 6, 7 (`pumps`, `cycles`, `cooling`)

Prepared 7 December 2026 for the "To Orbit" series. Read with `learning-path.md` and
`research/BRIEF.md`.

## How to read the status marks

Partway through this research the method changed: page fetching was stopped and only web
search was allowed, and the search tool returned titles and URLs without body text. Facts are
therefore marked in four ways:

- `verified`: I read it in the primary document (fetched before the change of method), or
  the primary source's own result title states it (used only for posts on x.com by SpaceX
  and Elon Musk, whose result titles carry the post text).
- `derived`: I computed it; the computation is shown.
- `recalled, not re-read`: I know the figure from the named primary document but could not
  see it in this session. The document, page or table is named so it can be checked. **The
  page must not print these until someone has checked them.**
- `unverified`: no primary source found. Do not print.

One source deviation must be noted up front. NTRS would not serve the PDF of NASA SP-125
(Huzel and Huang) to my fetcher. I read the identical scan hosted by the Reaction Research
Society (rrs.org), and I cite the NTRS record (which I did open) as the source. Page numbers
are the printed SP-125 page numbers as reported in the text layer; they may be off by one.

---

# Chapter 5 — `pumps`: How do you force propellant into a chamber at hundreds of atmospheres?

## 5.1 Core explanation (draft prose)

### Pressure is what makes an engine small

In chapter 4 the nozzle turned hot gas into fast gas. How much thrust a given nozzle makes
depends on how hard the gas pushes on the inside of the chamber. For a fixed thrust, the
throat area scales as one over the chamber pressure. Double the pressure and the throat
needs half the area. Ten times the pressure, a tenth of the area.

That is the first reason engineers chase chamber pressure: a smaller engine is a lighter
engine, and a lighter engine leaves more of the rocket for propellant and payload.

The second reason is quieter. At sea level the exhaust cannot be expanded below the
pressure of the surrounding air without trouble, so the useful pressure drop across the
nozzle is from chamber pressure down to about one atmosphere. A chamber at 10 bar can only
expand its gas by a factor of 10 at sea level. A chamber at 300 bar can expand it by 300.
More expansion turns more of the heat into directed speed. In my simple model of a hot
oxygen-burning exhaust, raising chamber pressure from 10 bar to 300 bar raises the
sea-level exhaust speed by about forty percent, and the throat needed for a meganewton of
thrust shrinks from a metre across to about fifteen centimetres.

[[SIM: Chamber-pressure slider from 10 to 300 bar with thrust fixed at 1 MN. Show the
throat drawn to scale, the sea-level expansion ratio, and sea-level exhaust speed. The
reader should notice that the throat shrinks fast at first and that the exhaust speed keeps
rising, but more slowly, as pressure climbs.]]

### Why not just pressurise the tanks?

The obvious way to get propellant into a high-pressure chamber is to push it there: fill
the tanks with high-pressure gas and let it shove the liquid through the injector. This
works. It is called a pressure-fed engine, and it is the simplest liquid engine there is.
No moving parts except valves.

The catch is the tank. The propellant has to be at a higher pressure than the chamber, so
the tank has to hold that pressure. The wall of a pressurised sphere must carry a stress
that grows with pressure and with radius, so its thickness grows the same way. Work it
through and something neat falls out: the mass of a spherical tank is proportional to the
pressure times the volume, and does not depend on how big or small the tank is otherwise.
A tank holding a cubic metre of propellant at 70 bar weighs about twenty-three times as
much as one holding the same propellant at 3 bar.

Here is a worked example with an aluminium alloy from NASA's design handbook. A 10 cubic
metre sphere at 3 bar needs a wall under a millimetre thick and weighs about 40 kg. The same
sphere at 70 bar needs a wall 16 mm thick and weighs about a tonne. At 300 bar, the
pressure a modern high-performance chamber runs at, the tank would weigh about 40 percent
as much as the propellant inside it. On top of that you have to carry the high-pressure gas
that does the pushing.

So pressure-fed engines live at low chamber pressure, a few bar to a few tens of bar, and
are used where simplicity matters more than mass: small thrusters, upper-stage and lander
engines that must light reliably every time. Booster engines go the other way. Their tanks
are big, thin-walled and kept at a few bar, and a machine inside the engine raises the
pressure: the turbopump.

[[SIM: Two tanks side by side, same propellant volume. A tank-pressure slider. Draw the
wall thickness to scale and show tank mass as a fraction of propellant mass. The reader
should notice that the mass line is straight: double the pressure, double the tank.]]

### What a pump does

A rocket pump is a centrifugal pump, the same family as the pump in a dishwasher. A spinning
wheel with curved vanes, the impeller, flings liquid outward. The liquid leaves the rim fast,
and a spiral casing slows it down, turning that speed into pressure.

The energy you must give the liquid is easy to state. Pushing a volume of liquid against a
pressure rise takes work equal to the pressure rise times the volume. So the power a pump
must deliver is the volume flow per second times the pressure rise. Divide by the pump's
efficiency, typically 60 to 85 percent for rocket pumps, and you have the shaft power.

This simple rule has a surprise in it. For the same mass flow and the same pressure rise,
the power is inversely proportional to the density of the liquid. Liquid hydrogen is about
sixteen times less dense than liquid oxygen. Pumping a kilogram of hydrogen to a given
pressure costs sixteen times as much power as pumping a kilogram of oxygen. That is why the
Space Shuttle main engine's hydrogen pump needed about three times the power of its oxygen
pump while moving about a seventh of the mass.

### The numbers are enormous

The Space Shuttle main engine had two high-pressure turbopumps. NASA's 1981 reference gives
the fuel pump about 46 megawatts (62,000 horsepower) at 35,000 rpm, raising liquid hydrogen
from about 12 bar to about 430 bar. The oxygen pump took about 16 megawatts at 29,000 rpm.
Each fits in a space you could put your arms around.

The F-1, the engine of the Saturn V first stage, had a single turbopump whose turbine NASA
rated at 55,000 brake horsepower, about 41 megawatts, moving roughly a tonne of kerosene and
two tonnes of oxygen every second.

A family car engine makes something like 100 kilowatts. One Shuttle fuel pump was worth
about 460 of them. And you can check this with the rule above: take NASA's flow and
pressure figures, divide by the density, and you get within 15 to 25 percent of the quoted
shaft power, the difference being the pump's efficiency.

[[SIM: Sliders for mass flow, pressure rise, liquid (oxygen, kerosene, methane, hydrogen)
and efficiency. Readout of shaft power in megawatts and in "car engines". Preset buttons
load the RS-25 fuel pump, RS-25 oxygen pump and J-2 pumps from NASA's figures and show the
model's answer next to NASA's. The reader should notice the hydrogen pump's power jump when
switching liquid.]]

### Why the tanks are still pressurised

If the pump does the work, why do booster tanks still hold a few bar? Because a pump can
only push liquid; it cannot pull it. At the inlet of a fast impeller the pressure drops
locally. If it drops below the liquid's vapour pressure, the liquid boils right there and
forms bubbles. The bubbles collapse violently further in. This is cavitation, and it
destroys head (the pressure the pump makes) and can damage the pump.

The margin between the pressure at the pump inlet and the vapour pressure is called the net
positive suction head. Every pump has a minimum it needs. The tanks are pressurised just
enough, together with the weight of the liquid column above the pump, to give it that
margin. Cryogenic propellants sit close to their boiling point, so this matters a lot.

Engineers fight cavitation with an inducer: a small, lightly loaded screw-like stage in
front of the main impeller that raises the pressure a little, gently, so the main impeller
sees liquid that will not boil. NASA's handbook says an inducer makes about 5 to 20 percent
of the total pressure rise. Some engines go further and put a whole low-pressure pump ahead
of the main one; the Shuttle engine had two of these boost pumps.

So the division of labour is: a few bar from the tank, a little more from the inducer or
boost pump, and hundreds of bar from the main pump.

### Power from where?

A pump that needs 46 megawatts needs a turbine that makes 46 megawatts, and a turbine needs
hot gas. Where that gas comes from, and where it goes afterwards, is the subject of the next
chapter.

## 5.2 The one equation

$$P_\text{shaft} = \frac{\dot m\,\Delta p}{\rho\,\eta}$$

- $P_\text{shaft}$: shaft power the turbine must deliver (W). Readout.
- $\dot m$: mass flow through the pump (kg/s). Slider.
- $\Delta p$: pressure rise across the pump, outlet minus inlet (Pa). Slider (set by the
  chamber pressure the reader chose, plus losses).
- $\rho$: liquid density (kg/m³). Set by the propellant buttons.
- $\eta$: pump efficiency, hydraulic power over shaft power (0 to 1). Slider.

$\dot m/\rho$ is the volume flow $Q$, so equivalently $P = Q\,\Delta p/\eta$.

Companion relation for the tank (show beside the tank simulation):

$$m_\text{tank} = \frac{3}{2}\,\frac{\rho_\text{wall}}{S}\,p\,V$$

## 5.3 Derivation layer

**Pump power.** Assume incompressible liquid, steady flow, and neglect changes in kinetic
and potential energy between inlet and outlet. A parcel of volume $V$ enters at $p_1$ and
leaves at $p_2$. The pump does flow work $(p_2-p_1)V$ on it. Per unit time, with $Q=\dot m/\rho$:

$$P_\text{hyd} = Q\,\Delta p = \frac{\dot m\,\Delta p}{\rho}.$$

Losses (hydraulic friction, disk friction, leakage, bearings) mean the shaft must supply
more: $P_\text{shaft}=P_\text{hyd}/\eta$. SP-125 writes this in US units as fluid horsepower
$\text{fhp}=\dot w\,\Delta H/550$ (eq. 6-13), with head $\Delta H = 144\,\Delta p/\rho$ in feet
(eq. 6-3) and $\eta = \text{fhp}/\text{bhp}$ (eq. 6-12) [1]. Head is the same physics: the
height of a column of the liquid whose weight would produce $\Delta p$. Because head is
inversely proportional to density, a hydrogen pump needs far more head (higher tip speed,
more stages) than an oxygen pump for the same $\Delta p$: SP-8107 lists the J-2 hydrogen
pump at 38,000 ft of head in seven axial stages against 2,185 ft for its one-stage oxygen
pump, for similar pressure rises [2].

**Tank mass.** A thin-walled sphere of radius $r$ and wall thickness $t$ under internal
pressure $p$: cut it in half. The pressure force on the cut, $p\pi r^2$, is carried by the
wall ring, $\sigma\, 2\pi r t$. So $\sigma = pr/(2t)$ and, setting $\sigma$ to the allowable
stress $S$,

$$t = \frac{p r}{2 S}$$

(SP-125 eq. 8-11, which also divides $S$ by a weld efficiency [1]). Mass of the shell:

$$m = \rho_w\,4\pi r^2 t = \rho_w\,4\pi r^2 \frac{p r}{2S} = \frac{3}{2}\frac{\rho_w}{S}\,p\,\underbrace{\tfrac{4}{3}\pi r^3}_{V}.$$

So $m \propto pV$, independent of $r$ for fixed $pV$. For a cylinder, $t=pr/S$ (SP-125 eq.
8-30), twice as thick for the same radius, and the mass per $pV$ is $2\rho_w/S$, a third
more than the sphere. The material enters only through the specific strength $S/\rho_w$.

**Chamber pressure and throat size.** From chapter 4, $F = C_F\,p_c\,A_t$, so at fixed
thrust $A_t \propto 1/(C_F p_c)$, and $C_F$ rises slowly with $p_c/p_a$. The ideal exhaust
speed for exit pressure $p_e$ is

$$v_e = \sqrt{\frac{2\gamma}{\gamma-1}\frac{R T_c}{M}\left[1-\left(\frac{p_e}{p_c}\right)^{(\gamma-1)/\gamma}\right]},$$

so at sea level, with $p_e$ held near 1 atm, a larger $p_c$ means a larger usable pressure
ratio.

## 5.4 Model for the simulation

**Pump power widget.**
- $P = \dot m\,\Delta p/(\rho\,\eta)$.
- Ranges: $\dot m$ 1 to 2,000 kg/s; $\Delta p$ 0.1 to 60 MPa; $\eta$ 0.5 to 0.9 (default
  0.75; SP-125 gives 60 to 85 percent overall for high-head rocket pumps [1, p. 195]).
- Densities (default, at normal boiling point; these are standard property values I did
  not re-read in this session, so mark the source as NIST Chemistry WebBook fluid data,
  `recalled, not re-read`): liquid hydrogen 70.8 kg/m³ (20.3 K); liquid oxygen 1141 kg/m³
  (90.2 K); liquid methane 422 kg/m³ (111.7 K); RP-1 about 810 kg/m³ (room temperature).
  The designer should check these against the NIST WebBook fluid pages before printing.
- "Car engines": divide by 100 kW and say it is a round number for a family car.

**Tank widget.**
- $m_\text{tank}/V = 1.5\,\rho_w\,p/S$.
- Default material: aluminium alloy 2014-T6 as listed in SP-125: yield up to 60,000 psi
  (414 MPa), ultimate up to 70,000 psi (483 MPa), density about 0.1 lb/in³ (2,770 kg/m³)
  [1, p. 335]. Allowable stress by SP-125 eqs. 8-6 and 8-7: $S=\min(F_y/1.33,\ F_u/1.65)$
  = min(311, 292.5) MPa = **292.5 MPa** (derived).
- Optional second material: stainless steel as in SP-125, yield up to 200,000 psi
  (1,379 MPa), ultimate up to 220,000 psi (1,517 MPa), 0.285 lb/in³ (7,890 kg/m³) [1, p.
  335]. Its $S/\rho$ is about the same as the aluminium's, which is itself a lesson.
- Pressure range 0.1 to 35 MPa. Show tank mass as a fraction of propellant mass, assuming
  mean propellant density 1,000 kg/m³ (a round figure for oxygen plus kerosene).
- Pressurant (optional): helium needed to fill the emptied tank at the end, density
  $pM/(RT)$ with $M$ = 4.0026 g/mol, $T$ = 290 K.

**Chamber pressure widget.** Use chapter 4's nozzle model with $\gamma=1.2$, $T_c=3500$ K,
$M=22$ g/mol (illustrative round values, not a real engine), exit pressure matched to 1 atm.

**Test cases (all `derived`, computed in Python, script reproduced in 7.9).**

| Case | Inputs | Model output | Source value | Agreement |
|---|---|---|---|---|
| RS-25 HPFTP (1981) | ṁ 67 kg/s; Δp = 42.817 − 1.213 = 41.604 MPa; ρ 70.8 | Hydraulic 39.4 MW; at η 0.75: 52.5 MW | 46.4 MW brake [3] | Implied η = 0.85. Model at η 0.75 is 13% high. Real LH₂ is compressed to roughly 75–80 kg/m³ at 400 bar, which cuts hydraulic power to 35–37 MW (implied η about 0.8). |
| RS-25 HPOTP main pump (1981) | ṁ 484 kg/s; Δp = 31.937 − 2.482 = 29.455 MPa; ρ 1141 | Hydraulic 12.5 MW; at η 0.75: 16.7 MW | 15.6 MW brake [3] | Implied η 0.80; model at 0.75 is 7% high. |
| J-2 LH₂ pump | 83.6 lbm/s = 37.9 kg/s; Δp 1,208 psi = 8.33 MPa; ρ 70.8 | Hydraulic 4.46 MW (5,980 hp) | 7,977 hp = 5.95 MW [2, Table IV] | Implied η 0.75. Model at η 0.75 matches to 1%. |
| J-2 LOX pump | 460.4 lbm/s = 208.8 kg/s; Δp 1,075 psi = 7.41 MPa; ρ 1141 | Hydraulic 1.36 MW (1,820 hp) | 2,358 hp = 1.76 MW [2, Table IV] | Implied η 0.77. |
| F-1 (consistency check only) | LOX 24,811 gal/min = 1.565 m³/s; RP-1 15,741 gal/min = 0.993 m³/s [4]; 55,000 bhp = 41.0 MW [4] | Pressure rise that makes 41.0 MW at η 0.70: 11.2 MPa (1,630 psi) | No sourced pump discharge pressure | Plausible (chamber 1,150 psi at injector face [4], plus injector and cooling-jacket drops). Do not present the 11.2 MPa as a fact. |
| Tank, 10 m³ sphere, 3 bar | 2014-T6, S 292.5 MPa | r 1.337 m, t 0.69 mm, m 43 kg | — | derived |
| Tank, 10 m³ sphere, 70 bar | same | t 16.0 mm, m 994 kg | — | derived |
| Tank mass per m³ | p = 0.3, 2, 7, 30 MPa | 4.3, 28.4, 99.4, 426 kg/m³ | — | derived |
| Chamber pressure, 1 MN, sea level | pc 10 / 30 / 70 / 100 / 200 / 300 bar | throat diameter 1.00 / 0.54 / 0.34 / 0.28 / 0.19 / 0.155 m; ideal sea-level v_e 2244 / 2617 / 2835 / 2914 / 3049 / 3118 m/s; expansion ratio 2.2 / 4.8 / 9.0 / 11.8 / 20.0 / 27.4 | — | derived, illustrative gas |

The best single unit test is the J-2 hydrogen pump: all inputs from one table, and the
model at a typical efficiency lands within 1 percent.

## 5.5 What the model leaves out

- **Compressibility of liquid hydrogen.** At hundreds of bar hydrogen is noticeably
  compressed, so a constant density overstates the work. Matters only for the hydrogen
  presets; say so on the page.
- **Where the losses go.** The lost power heats the liquid. For cryogens near boiling this
  matters for cavitation, not for the power figure.
- **Pressure drops downstream.** The pump must beat chamber pressure plus the drops across
  the injector, valves and (if the fuel cools the chamber) the cooling jacket. In staged
  combustion the turbine also sits in series (chapter 6). So pump discharge pressure is
  well above chamber pressure; SP-8107 notes it can exceed twice chamber pressure in a
  staged-combustion engine [2, p. 23].
- **Cavitation and NPSH** are described, not modelled.
- **Tank model**: membrane stress only, no weld efficiency, no buckling, no flight loads,
  no stiffness requirement. Real low-pressure tanks are often sized by loads and handling,
  not pressure, so below a few bar the model's tank is too light. Spheres only.
- **Pressurant system mass** (gas bottles, regulators) is not in the tank figure.

## 5.6 Prediction prompt

"You double the pressure in a propellant tank. What happens to the mass of the tank wall
needed to hold it?"

- A. About the same; the wall just has to be a bit stronger.
- B. It roughly doubles. **(correct)**
- C. It roughly quadruples.
- D. It depends on the tank's size, so you cannot say.

Why the wrong answer tempts: D feels careful, but for a fixed volume the size is fixed, and
even across sizes the tank mass depends only on pressure times volume; C tempts because
"pressure" feels like it should bite twice, once in force and once in stress.

## 5.7 Check-yourself questions

1. **A pump moves 100 kg/s of liquid oxygen through a 20 MPa rise. Another moves 100 kg/s
   of liquid hydrogen through the same rise. Which needs more power, and by roughly how
   much?** The hydrogen pump, by about 16 times. Power is volume flow times pressure rise,
   and the same mass of hydrogen is about sixteen times the volume.
2. **Why can't a booster simply use a pressure-fed design with a light tank?** Because the
   tank must hold more than chamber pressure, and tank mass grows in proportion to pressure
   times volume. At booster chamber pressures the tanks would weigh a large fraction of the
   propellant.
3. **If the pump does all the pressurising, why are a turbopump-fed rocket's tanks
   pressurised at all?** To keep the pressure at the pump inlet above the propellant's
   vapour pressure by a margin (the net positive suction head), so the liquid does not boil
   and cavitate at the impeller. It also keeps thin tanks rigid, though that is a separate
   reason.

## 5.8 Fact table (chapter 5)

| Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|
| RS-25 HPFTP speed | 35,000 | rpm | SSME, 1981 reference, rated power level | [3] p. 2-12 | verified |
| RS-25 HPFTP power | 46,435 kW (62,270 bhp) | kW | same | [3] p. 2-12 | verified |
| RS-25 HPFTP pressure rise | 1,213 to 42,817 kPa (176 to 6,210 psia) | kPa | same | [3] p. 2-12 | verified |
| RS-25 HPFTP flow | 67 (147 lb/s) | kg/s | same | [3] p. 2-13 | verified |
| RS-25 HPOTP speed | 29,057 | rpm | same | [3] p. 2-13 | verified |
| RS-25 HPOTP main pump power | 15,643 kW (20,977 bhp) | kW | same | [3] p. 2-13 | verified |
| RS-25 HPOTP main pump discharge / inlet | 31,937 / 2,482 (4,632 psia discharge) | kPa | same | [3] p. 2-13 | verified |
| RS-25 HPOTP main pump flow | 484 (1,066 lb/s) | kg/s | same | [3] p. 2-13 | verified |
| RS-25 LPFTP | 14,700 rpm, 1,790 kW (2,400 bhp) | — | same | [3] p. 2-12 | verified |
| RS-25 LPOTP | 5,150 rpm, 1,096 kW (1,470 bhp) | — | same | [3] p. 2-13 | verified |
| RS-25 chamber pressure | about 20,700 kPa (3,000 psi); 20,480 kPa (2,970 psia) in the summary table | kPa | 1981, rated power level (100%) | [3] pp. 2-4, 2-9 | verified |
| F-1 turbine power | 55,000 | bhp | Saturn V first stage | [4] "The F-1 turbopump" | verified (the source's metric conversion "410,000 W" is wrong; 55,000 hp = 41.0 MW, derived) |
| F-1 oxidizer pump rating | 24,811 gal/min (source also gives 102,230 L/min, which does not match; 24,811 gal/min = 93,920 L/min) | gal/min | | [4] | verified (US figure); metric figure inconsistent |
| F-1 fuel pump rating | 15,741 gal/min (57,392 L/min given; 15,741 gal/min = 59,590 L/min) | gal/min | | [4] | verified (US figure) |
| F-1 total propellant flow | about 1 t/s RP-1 and 2 t/s LOX | t/s | | [4] | verified |
| F-1 engine flow | 5,737 | lb/s (2,602 kg/s) | uprated F-1 | [5] | verified |
| F-1 GG gas to turbine | 77 kg/s at about 816 °C (1,500 °F) | | | [4] | verified |
| F-1 turbopump layout | both pumps and turbine on one shaft, turbine at fuel-pump end | | | [4]; [2] p. 31 | verified |
| F-1 turbopump failures in development | 11 (2 LOX impeller, 9 explosions) | | | [4] | verified |
| J-2 LH₂ pump | 7 axial stages + inducer; 83.6 lbm/s; 8,530 gpm; 27,130 rpm; Δp ≈ 1,208 psi; head 38,000 ft; 7,977 hp | | | [2] Table IV p. 19 | verified |
| J-2 LOX pump | 1 centrifugal stage; 460.4 lbm/s; 2,920 gpm; 8,753 rpm; Δp ≈ 1,075 psi; head 2,185 ft; 2,358 hp | | | [2] Table IV p. 19 | verified |
| Rocket pump efficiency | about 60–85 % overall | | high head, high speed | [1] p. 195 | verified |
| Inducer share of head | about 5–20 % | | | [1] pp. 210–211 | verified |
| Critical NPSH definition | NPSH at which head falls 2 % at rated speed and flow | | | [1] p. 191; [2] p. 15 | verified |
| Booster tank pressures (turbopump-fed) | 30–100 | psia (0.21–0.69 MPa) | | [1] p. 328 | verified |
| Upper-stage pressure-fed tank pressures | 100–400 | psia (0.69–2.76 MPa) | | [1] p. 331 | verified |
| Pre-packaged storable systems | 400–2,000 | psia | | [1] p. 328 | verified |
| Sphere thickness | t = p a /(2 S_w e_w) | | eq. 8-11 | [1] p. 337 | verified |
| Cylinder thickness | t = p a /(S_w e_w) | | eq. 8-30 | [1] p. 339 | verified |
| Allowable stress | S_w = F_y/1.33 or F_u/1.65, lower governs | | eqs. 8-6, 8-7 | [1] p. 336 | verified |
| Al alloys 6061-T6, 6066-T6, 2014-T6 | F_y up to 60,000 psi, F_u up to 70,000 psi, ρ ≈ 0.1 lb/in³ | | | [1] p. 335 | verified |
| Stainless 347, 17-7 PH, PH 15-7 Mo | F_y up to 200,000 psi, F_u up to 220,000 psi, ρ 0.285 lb/in³ | | | [1] p. 335 | verified |
| SP-125 A-1 example LOX pump | 12,420 gpm, 2,930 ft, 7,000 rpm, fhp 10,500, bhp 14,850 | | design example, not a real engine | [1] pp. 194–195 | verified |
| Staged combustion pump discharge | can exceed twice chamber pressure | | | [2] Table VI p. 23 | verified |

## 5.9 Calculation script (for reproducibility)

The Python used for every `derived` number in this dossier is reproduced in section 7.9.

---

# Chapter 6 — `cycles`: Where does the power for the pumps come from?

## 6.1 Core explanation (draft prose)

### One question with many answers

Chapter 5 ended with a pump that needs tens of megawatts. The pump is driven by a turbine on
the same shaft, and a turbine needs a stream of hot, high-pressure gas. Every liquid engine
has to answer two questions about that gas: where does it come from, and where does it go
afterwards?

Each answer is called an engine cycle. I find it easiest to think of them not as a list to
memorise but as a few choices:

- Burn a little propellant on the side to make turbine gas, or borrow heat from the engine?
- After the turbine, throw the gas away, or send it into the main chamber?
- Turn only part of the propellant into turbine gas, or all of it?

[[SIM: The animated plumbing diagram. A cycle selector along the top. Fuel lines in
red-orange, oxidizer in blue, hot gas in amber, with fuel-rich and oxygen-rich hot gas in
two shades of amber. A pressure readout at each node for the real engine named under the
selector. The reader should notice, cycle by cycle, which line leaves the engine without
passing through the main chamber.]]

### No pumps at all: pressure-fed

The simplest answer is to need no turbine. A tank of helium at high pressure pushes the
propellants straight into the chamber. As chapter 5 showed, this caps the chamber pressure
at a few bar to a few tens of bar, because the tanks have to hold more than that. In return
there is almost nothing to go wrong. The Apollo lunar module's engines, the Shuttle's
orbital manoeuvring engines and SpaceX's Draco and SuperDraco thrusters all work this way.
They usually burn hypergolic propellants, which ignite on contact, so lighting them is as
reliable as opening two valves.

### Burn a little on the side: the gas generator

The most direct way to make turbine gas is a small extra combustion chamber, the gas
generator. It burns a few percent of the propellant, deliberately at the wrong mixture
(usually with far too much fuel) so the gas comes out cool enough for turbine blades:
the F-1's turbine gas was about 820 °C, where the main chamber gas is over 3,000 °C. The gas spins the turbine and is then
dumped overboard through its own exhaust pipe, or into the nozzle wall.

This is an open cycle: the turbine gas never reaches the main chamber. It was expanded
through the turbine to near ambient pressure, so it has little left to give. The cost is a
few percent of efficiency, because propellant that went through the gas generator produced
very little thrust. The reward is that the pumps only have to beat the main chamber's
pressure, and the turbine and main chamber do not interfere with each other. That makes
the gas generator the easiest cycle to develop. The F-1, the J-2, Ariane's Vulcain and
SpaceX's Merlin all use it.

### Burn everything, twice: staged combustion

If dumping turbine gas wastes propellant, send it into the main chamber instead. Then the
side combustor is called a preburner. It burns at an extreme mixture, and its hot gas spins
the turbine and then flows on into the main injector, where it meets the rest of the
propellant and burns completely. Nothing is thrown away. This is a closed cycle.

The price is pressure. The turbine gas must still be above chamber pressure after it has
given up energy in the turbine. So the preburner must run well above the chamber, and the
pumps well above the preburner. In the Space Shuttle main engine, the chamber ran at about
200 bar and the hydrogen pump delivered about 430 bar. Pumps that strong, turbines that hot
and a chamber that pressurised made staged combustion engines the hardest to build. But a
high chamber pressure, no dumped gas, and a large nozzle for the size of engine give the
highest efficiency.

Which propellant should be in excess in the preburner? The Shuttle engine ran its two
preburners fuel-rich: hot hydrogen is gentle on metal. The Soviet engines, and their
descendant RD-180 that flew on Atlas, ran oxygen-rich: with kerosene, a fuel-rich preburner
makes soot that would clog the turbine, so the Soviets learned to tame hot oxygen-rich gas
instead, which needs special alloys and coatings because hot oxygen attacks most metals.
Blue Origin's BE-4 is an oxygen-rich staged combustion engine burning methane.

### Gasify everything: full-flow staged combustion

Staged combustion has a hidden awkwardness. One preburner drives both pumps, so one
propellant's pump is driven by gas rich in the other propellant. Somewhere on that shaft a
seal must keep, say, liquid oxygen away from fuel-rich gas, and a leak is a fire.

Full-flow staged combustion uses two preburners. A fuel-rich one takes all the fuel and a
little oxygen and drives the fuel pump. An oxygen-rich one takes all the oxygen and a little
fuel and drives the oxygen pump. Each turbopump touches only its own propellant. And since
all of both propellants passes through the turbines, there is more gas to share the work,
so the turbines can run cooler for the same power. Both streams arrive at the main injector
as gas, and gas meeting gas mixes and burns quickly.

This was tried by the Soviet Union in the 1960s and by NASA and the US Air Force in the
2000s, in a hydrogen test engine called the Integrated Powerhead Demonstrator. Neither
flew. SpaceX's Raptor, burning methane and oxygen, is the first full-flow engine to fly.

### Borrow heat: the expander

Hydrogen arrives at the engine at about 20 kelvin. If it cools the chamber walls first, it
leaves the cooling jacket as warm gas under high pressure, and that gas can drive a turbine
with no combustion at all. In a closed expander, like the RL10, the turbine gas then goes
into the main chamber. No gas generator, no preburner, and a very gentle environment for
the turbine.

There is a limit. The power comes from heat soaking through the chamber wall, and that
heat grows roughly with the wall's area, while the propellant needed grows with the volume
of gas the engine burns. Make the engine bigger and the area-to-volume ratio falls, so a
closed expander runs out of turbine power. The RL10 sits at about 110 kN of thrust. Japan's
LE-5B and Blue Origin's BE-3U open the cycle up: some of the warm hydrogen is bled through
the turbine and dumped, so it can have a big pressure drop and make more power.

### Tap the chamber: combustion tap-off

Another way to get turbine gas is to take it from the main chamber itself, through a port
near the injector where the gas is coolest. The J-2S, an experimental successor to the J-2,
and Blue Origin's BE-3 on New Shepard work this way. It saves a gas generator but couples
the turbine to the chamber it feeds, which makes starting and throttling delicate.

### Use a battery: electric pumps

Rocket Lab's Rutherford engine, on its small Electron launcher, drives its pumps with
electric motors fed by batteries. At small scale this removes the whole turbine and hot-gas
system. The cost is battery mass, which at large thrust levels would be far heavier than a
turbine and a few kilograms of turbine propellant. Electron even drops spent battery packs
during the flight.

### The central trade

Every cycle is a position on one trade. Open cycles throw away the turbine gas, losing a
few percent of efficiency, but let the pumps work at modest pressure. Closed cycles keep
everything, but the turbines sit between the pumps and the chamber, so the pumps must
deliver far more than chamber pressure, and that sets a ceiling on how high the chamber
pressure can go. Full-flow gives the most turbine gas to work with, so it can push the
ceiling highest.

## 6.2 The one equation

The equation this chapter earns is the turbine power balance, the pump power from chapter 5
on one side and the turbine on the other:

$$\sum_\text{pumps}\frac{\dot m_i\,\Delta p_i}{\rho_i\,\eta_{p,i}} \;=\; \eta_t\,\dot m_t\,c_p\,T_{t}\left[1-\left(\frac{p_{t,\text{out}}}{p_{t,\text{in}}}\right)^{(\gamma-1)/\gamma}\right]$$

- Left: pump power (chapter 5). The reader sets chamber pressure; pump $\Delta p$ follows.
- $\dot m_t$: turbine gas flow (kg/s). In open cycles this is the dumped flow, shown as the
  thrown-away fraction.
- $T_t$: turbine inlet temperature (K), limited by the blades (preburner/GG mixture slider).
- $c_p$, $\gamma$: properties of the turbine gas (fixed by cycle: hydrogen-rich, methane-rich,
  oxygen-rich, kerosene-rich).
- $p_{t,\text{in}}/p_{t,\text{out}}$: turbine pressure ratio. Open cycle: large (exhaust near
  ambient). Closed cycle: small, because $p_{t,\text{out}}$ must exceed chamber pressure.
- $\eta_t$: turbine efficiency.

This is SP-125's turbine available-energy relation (eq. 6-17, $\Delta H_t = c_p T_0[1-(p_e/p_0)^{(\gamma-1)/\gamma}]$) [1, p. 196] multiplied by flow and efficiency.

## 6.3 Derivation layer

**Turbine work.** Treat turbine gas as an ideal gas expanding adiabatically from $p_{in}$,
$T_t$ to $p_{out}$. The isentropic enthalpy drop per kilogram is
$\Delta h_s = c_p T_t [1-(p_{out}/p_{in})^{(\gamma-1)/\gamma}]$ (from $T\,p^{-(\gamma-1)/\gamma}$
constant along an isentrope). Actual work is $\eta_t \Delta h_s$.

**Why closed cycles are pressure-limited.** In a closed cycle the gas path is pump → preburner
→ turbine → main injector → chamber. So
$p_\text{pump,out} = p_c + \Delta p_\text{inj} + \Delta p_\text{turb} + \Delta p_\text{preburner inj} + \Delta p_\text{lines,cooling}$.
The turbine pressure drop needed is set by the pump power, which itself grows with
$p_\text{pump,out}$. Let $x = p_c$ and suppose the turbine pressure drop is a fraction of the
pump outlet pressure: the required pump outlet rises faster than linearly in $p_c$ and has a
vertical asymptote where the turbine gas, at maximum allowed temperature and all available
flow, can no longer supply the power. SP-8107 states this qualitatively: the required pump
discharge pressure "rises steeply" at high chamber pressure, and that monograph (1974)
placed the practical limit near 3,000 psi (about 21 MPa) for the cycle as then known [2,
pp. 21–25]. Full-flow raises the available turbine flow ($\dot m_t$ = all of each
propellant), which moves the asymptote out.

**Why open cycles lose Isp.** If a fraction $f$ of total flow goes through the gas generator
and leaves with effective exhaust speed $v_{gg} \ll v_e$, the engine's effective exhaust
speed is $(1-f)v_e + f\,v_{gg}$. With $f$ around 0.02–0.05 and $v_{gg}$ a fraction of $v_e$,
the loss is a few percent. (Illustrative; real engines recover some thrust from the dump.)

**Closed expander scaling.** Turbine power available $\propto$ heat picked up $\propto$ wall area
$\propto L^2$; power required $\propto$ flow $\propto$ thrust $\propto L^3$ at fixed chamber pressure
(for a geometrically similar engine). The ratio falls as $1/L$. A qualitative argument; the
crossover thrust depends on design.

## 6.4 Model for the simulation: per-cycle node-and-edge descriptions

Node types: `TF` fuel tank, `TO` oxidizer tank, `PF` fuel pump, `PO` oxidizer pump, `T`
turbine (`TF`/`TO` subscripts where two), `GG` gas generator, `PBF` fuel-rich preburner,
`PBO` oxidizer-rich preburner, `MC` main chamber with injector, `J` cooling jacket, `N`
nozzle, `NX` nozzle extension, `D` overboard dump, `HE` helium bottle, `M` electric motor,
`B` battery.

Fluid types: `LF` liquid fuel, `LO` liquid oxidizer, `GF` warm gaseous fuel (heated in jacket),
`HGF` fuel-rich hot gas, `HGO` oxidizer-rich hot gas, `CG` combustion gas (stoichiometric
region), `HE` helium.

Pressures are printed only where sourced. All others are left blank on purpose.

### Pressure-fed (example: Apollo LM descent engine, Draco)
- HE → TF (HE), HE → TO (HE)
- TF → MC (LF), TO → MC (LO)
- MC → N (CG); nozzle usually ablative or radiative, no jacket.
- Thrown away: nothing except the helium left in the tanks.
- Sourced pressures: none verified in this session. SP-125 gives typical upper-stage
  pressure-fed tank pressures of 100–400 psia [1, p. 331].

### Gas generator (example: F-1; also J-2, Vulcain 2, Merlin 1D)
- TF → PF (LF); TO → PO (LO)
- PF → J (LF) → MC (LF) [F-1: about 30 % of fuel bypasses the jacket straight to the injector
  [4]]
- PO → MC (LO)
- PF → GG (LF, small), PO → GG (LO, small)
- GG → T (HGF) — one turbine on the common shaft driving PF and PO [4]
- T → (F-1) heat exchanger → NX manifold → film along nozzle extension (HGF) [4]; (J-2,
  Vulcain, Merlin 1D) T → D (HGF) via exhaust duct.
- MC → N (CG)
- F-1 pressures/temperatures: chamber 1,150 psi (7.9 MPa) at injector face [4]; 982 psia
  (6.77 MPa) is the chamber pressure in the 2014 MSFC data [5] (probably a nozzle-stagnation
  figure for the uprated engine; see open questions); GG exhaust about 1,550 °F and 920 psia
  (6.3 MPa) [2, p. 81]; turbine inlet about 1,500 °F (816 °C) and 77 kg/s [4].
- J-2: chamber 787 psia (5.43 MPa); fuel pump discharge to chamber pressure ratio 1.6
  (implies about 1,260 psia, 8.7 MPa); turbine pressure ratio 19 [2, p. 25].

### Fuel-rich staged combustion (example: RS-25 / SSME)
- TF → LPFP (LF) → HPFP (LF)
- TO → LPOP (LO) → HPOP (LO)
- HPFP → J (LF, part of the hydrogen; [3] says about 25 % of hydrogen flow cools the main
  chamber liner through 390 channels) and → nozzle tubes (1,080 tubes) → back to preburners
  and to drive the low-pressure fuel turbine (GF). Exact split: see open questions.
- HPFP → PBF and PBO (LF/GF). Note: in the RS-25 both preburners are *fuel-rich*. "PBO" here
  is the oxidizer turbopump's preburner, not an oxygen-rich one.
- HPOP → MC (LO, main flow); HPOP → (preburner boost stage) → both preburners (LO, small).
- PBF → HP fuel turbine (HGF) → MC via hot-gas manifold (HGF)
- PBO → HP oxidizer turbine (HGF) → MC via hot-gas manifold (HGF)
- LPOP turbine driven by a tap of high-pressure liquid oxygen (LO) that rejoins the flow;
  LPFP turbine driven by warm hydrogen gas from the cooling circuit (GF). `recalled, not
  re-read`: check against [3] pp. 2-12/2-13 before drawing.
- MC → N (CG)
- Thrown away: nothing.
- Sourced pressures (1981, 100 % power) [3]: HPFTP inlet 1.213 MPa, discharge 42.817 MPa;
  HPOTP inlet 2.482 MPa, discharge 31.937 MPa; main chamber about 20.5–20.7 MPa;
  preburner gas about 1,030 K; main chamber gas about 3,590 K.

### Oxidizer-rich staged combustion (example: RD-180; also BE-4)
- TF → PF (LF); TO → PO (LO)
- PO → PBO (LO, all of it); PF → PBO (LF, small)
- PF → J (LF) → MC (LF)
- PBO → T (HGO) — single turbine driving both pumps on one shaft (RD-180; `recalled, not re-read`)
- T → MC (HGO)
- MC → N (CG)
- Thrown away: nothing.
- Pressures: RD-180 chamber pressure about 26.7 MPa (3,870 psia), `recalled, not re-read`,
  from the ULA/Pratt & Whitney paper [12]. Do not print until checked.
- RD-180 has two chambers sharing one turbopump (`recalled, not re-read` [12]).

### Full-flow staged combustion (example: Raptor; history: RD-270, IPD)
- TF → PF (LF); TO → PO (LO)
- PF → J (LF) → PBF (most of the fuel, as warm methane per design intent) — jacket routing on
  Raptor is not published by SpaceX: `unverified`, draw jacket as fuel-cooled with a note.
- PO → PBF (LO, small)
- PO → PBO (LO, all the rest); PF → PBO (LF, small)
- PBF → T_F (HGF) → MC (HGF)
- PBO → T_O (HGO) → MC (HGO)
- MC: gas-gas injection, HGF meets HGO.
- MC → N (CG)
- Thrown away: nothing.
- Pressures: builder claims only. Musk, 13 May 2023: Raptor 3 "achieved 350 bar chamber
  pressure" with 269 t of thrust [7]. Musk, 23 January 2026: "330 bar main chamber pressure"
  [8]. Print as "SpaceX says", with dates; both refer to the main chamber. Pump and
  preburner pressures: none published; leave blank.

### Closed expander (example: RL10)
- TF → PF (LF, two-stage centrifugal pump [2, p. 40])
- TO → PO (LO) — RL10 pumps are geared off one turbine [2, p. 38]
- PF → J (LF in, GF out: hydrogen boils in the jacket)
- J → T (GF) → MC (GF)
- PO → MC (LO)
- Thrown away: nothing (a small cooldown/bypass ignored).
- Sourced pressures (early RL10): chamber 400 psia (2.76 MPa); fuel pump discharge 2.5 ×
  chamber pressure (about 1,000 psia, 6.9 MPa, derived); turbine pressure ratio 1.4 [2, p. 25].

### Open (bleed) expander (examples: LE-5B, BE-3U)
- As closed expander, except T → D (GF) instead of T → MC. Part of the hydrogen is heated,
  spun through the turbine and dumped; the rest goes to the injector.
- Sourced pressures: none verified in this session. JAXA page for LE-5B [14] and Blue
  Origin engines page [13] are the sources to check.

### Combustion tap-off (examples: J-2S, BE-3/BE-3PM)
- TF → PF (LF) → J → MC; TO → PO (LO) → MC
- MC → (tap port near injector) → T (CG cooled by mixing at the wall region; SP-8107
  describes the tapped gas as relatively cool gas from near the injector face [2, pp.
  20–21])
- T → D (HG)
- J-2S tap-off and J-2S solid start cartridge: [2] pp. 20, 86–87, verified. BE-3 as tap-off:
  Blue Origin engines page [13], `recalled, not re-read`.

### Electric pump feed (example: Rutherford)
- B → M_F, B → M_O (electric power) → PF, PO (shafts)
- TF → PF (LF) → (Rutherford: regeneratively cooled chamber, `recalled, not re-read`) → MC
- TO → PO (LO) → MC
- MC → N (CG)
- Thrown away: nothing but battery mass (spent packs are jettisoned on Electron, `recalled,
  not re-read`, Rocket Lab [15]).

### Simulation model (quantitative part)

Keep the diagram qualitative except for three readouts, using the chapter 5 pump formula:

1. **Pump outlet pressure** = $p_c \times k_\text{cycle}$ with $k$ = 1.4 (pressure-fed tank
   above chamber: illustrative), 1.6 (gas generator, J-2 [2]), 2.1 (fuel-rich SC, RS-25:
   42.8/20.5 = 2.09, derived from [3]), 2.5 (closed expander, RL10 [2]).
2. **Pump power** from chapter 5.
3. **Thrown-away fraction** for open cycles: show as a slider 0–5 % with the Isp penalty
   $\Delta I/I \approx f(1 - v_{gg}/v_e)$, default $f$ = 3 %, $v_{gg}/v_e$ = 0.3: loss ≈ 2.1 %
   (derived, illustrative; label as illustrative).

Test cases:
- RS-25: $p_c$ = 20.48 MPa, k = 2.09 → pump outlet 42.8 MPa (matches [3] 42.817 MPa by
  construction).
- J-2: $p_c$ = 787 psia, k = 1.6 → 1,259 psia = 8.68 MPa (derived from [2]).
- RL10 (early): $p_c$ = 400 psia, k = 2.5 → 1,000 psia = 6.89 MPa (derived from [2]).

### Representative engines per cycle (for a side panel)

| Cycle | Engine | Chamber pressure | Isp | Status |
|---|---|---|---|---|
| Pressure-fed | Apollo LM descent engine | not verified | not verified | `recalled, not re-read` — Apollo Experience Report DPS [16] |
| Pressure-fed | Draco, SuperDraco | not stated by SpaceX that I could see | — | see part-2-spacex-engines dossier |
| Gas generator | F-1 | 1,150 psi injector face [4]; 982 psia [5] | 265.4 s SL / 304.1 s vac [5] | verified |
| Gas generator | J-2 | 787 psia [2] | not verified here | verified (pc) |
| Gas generator | Vulcain 2 | about 11.5 MPa | about 432 s vac | `recalled, not re-read` — ESA Vulcain page [17] |
| Fuel-rich SC | RS-25 (1981) | 20.48 MPa (2,970 psia) | 363.2 s SL / 455.2 s vac [3] | verified (source prints Isp as "N·s/kg" values 3562 and 4464, see 6.8) |
| Ox-rich SC | RD-180 | about 26.7 MPa | about 311 s SL / 338 s vac | `recalled, not re-read` [12] |
| Ox-rich SC | BE-4 | not published by Blue Origin as far as I know | — | `unverified` |
| Full-flow SC | Raptor 3 | 350 bar (claim, 2023); 330 bar (claim, 2026) | — | verified as builder claims [7, 8] |
| Closed expander | RL10 (early) | 400 psia [2] | — | verified (pc) |
| Closed expander | RL10C/B-2 | — | about 450–465 s vac | `recalled, not re-read` — L3Harris RL10 spec sheet [11] |
| Bleed expander | LE-5B | — | — | `recalled, not re-read` [14] |
| Tap-off | J-2S | — | — | verified as tap-off [2] |
| Electric pump | Rutherford | — | about 311 s SL / 343 s vac | `recalled, not re-read` [15] |

## 6.5 What the model leaves out

- Start-up: how a turbine spins up before there is gas (start tanks on the J-2 [2, p. 82],
  solid start cartridges on J-2S [2, pp. 86–87], tank-head start on the F-1 and RL10 [2, p.
  83], spin-start gas). Starting is where many cycles are hardest.
- Throttling and control valves.
- Heat exchangers for tank pressurisation (F-1 had one in the turbine exhaust path [4]).
- Real turbine gas properties and soot (kerosene-rich gas cokes; SP-125 notes turbine drive
  gas is usually fuel-rich [1, p. 197]).
- The fixed $k_\text{cycle}$ factor hides the real coupling: turbine pressure drop depends on
  power demand.

## 6.6 Prediction prompt

"In an engine that throws its turbine exhaust overboard, roughly how much of the engine's
efficiency does that cost?"

- A. Nothing; the gas has already done its job.
- B. A few percent. **(correct)**
- C. About a third.
- D. About half.

Why the wrong answer tempts: "dumping hot gas" sounds like a huge waste (C or D), but only a
few percent of the propellant goes through the gas generator, and it is the share of
propellant, not the temperature of the dump, that sets the loss.

## 6.7 Check-yourself questions

1. **Why does a staged-combustion engine need pumps that deliver much more than chamber
   pressure, while a gas-generator engine does not?** In staged combustion the turbine gas
   flows into the main chamber, so the pump must overcome chamber pressure plus the
   preburner and turbine pressure drops. In a gas generator engine the turbine exhausts to
   near ambient, out of the main flow path.
2. **Why can't an RL10-style closed expander simply be scaled up to a booster engine?** Its
   turbine power comes from heat through the chamber wall, which grows with area, while
   power needed grows with flow, which grows with volume. Scale up and the heat is not
   enough.
3. **What problem in a single-preburner engine does full-flow staged combustion remove?**
   The seal between a pump full of one propellant and a turbine driven by gas rich in the
   other. In full-flow, each turbopump sees only its own propellant.

## 6.8 Fact table (chapter 6)

| Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|
| Cycle definitions (GG, tap-off, expander, staged combustion) | as in prose | | 1974 monograph | [2] pp. 20–21 | verified |
| Staged combustion and expander: turbine discharge must exceed chamber pressure | | | | [2] p. 67 | verified |
| Required discharge pressure rises steeply at high pc; cycle then limited near 3,000 psi | | | 1974 view | [2] pp. 21–25 | verified |
| J-2 cycle, pc, ratios | GG; 787 psia; pump/chamber 1.6; turbine PR 19 | | | [2] p. 25 | verified |
| J-2S | tap-off, solid start cartridge | | | [2] pp. 20, 86–87 | verified |
| RL10 cycle, pc, ratios | expander; 400 psia; pump/chamber 2.5; turbine PR 1.4 | | early RL10 | [2] p. 25 | verified |
| RL10 turbopump | single, geared; two-stage centrifugal H₂ pump | | | [2] pp. 38, 40 | verified |
| F-1 GG exhaust | about 1,550 °F, 920 psia | | | [2] p. 81 | verified |
| F-1 turbine exhaust into nozzle extension, film cooling | | | | [4]; [5] | verified |
| F-1 regenerative cooling to ε 10, film-cooled extension to ε 16 | | | uprated F-1 | [5] | verified |
| F-1 thrust | 1,522,000 lbf SL; 1,748,200 lbf vac | lbf | uprated F-1 | [5]; [2] Table I | verified |
| F-1 Isp | 265.4 s SL; 304.1 s vac | s | | [5] | verified |
| RS-25 preburners | both fuel-rich, mixture below 1:1 O:H | | 1981 | [3] p. 2-6 | verified |
| RS-25 preburner gas temperature | about 1,030 K (1,400 °F) | K | | [3] p. 2-8 | verified |
| RS-25 main chamber gas temperature | about 3,590 K (6,000 °F) | K | | [3] p. 2-9 | verified |
| RS-25 thrust | 1,670 kN SL (375,000 lb); 2,100 kN vac (470,000 lb) | kN | 100 % RPL, 1981 | [3] p. 2-4 | verified |
| RS-25 Isp | 363.2 s SL, 455.2 s vac (source prints SI as 3,562 and 4,464 N·s/kg, labelled oddly) | s | 1981 | [3] p. 2-4 | verified (US values) |
| RS-25 mixture ratio | 6:1 O:H by mass | | | [3] pp. 2-4, 2-5 | verified |
| RS-25 throttle range | 65–109 % | | 1981 | [3] p. 2-5 | verified |
| Raptor cycle | full-flow staged combustion, methane and liquid oxygen | | SpaceX post, 29 Sep 2019 | [9] | verified (builder statement) |
| Raptor 3 chamber pressure | 350 bar, with 269 t thrust | bar | Musk post, 13 May 2023 | [7] | verified (builder claim) |
| Raptor chamber pressure | 330 bar "main chamber pressure" | bar | Musk post, 23 Jan 2026 | [8] | verified (builder claim) |
| IPD | first US full-flow staged combustion demonstrator, LOX/LH₂, reached 100 % power level (2006) | | | [10] | `recalled, not re-read` |
| RD-270 | Soviet full-flow engine, tested 1960s, never flew | | | none found | `unverified` — do not print details |
| RD-180 | ox-rich SC, two chambers, pc ≈ 26.7 MPa | | | [12] | `recalled, not re-read` |
| BE-4 | ox-rich SC, LNG/LOX, about 2,400 kN (550,000 lbf) SL | | | [13] | `recalled, not re-read` |
| BE-3PM | combustion tap-off, LH₂/LOX | | | [13] | `recalled, not re-read` |
| BE-3U | open expander, LH₂/LOX | | | [13] | `recalled, not re-read` |
| LE-5B | expander bleed cycle | | | [14] | `recalled, not re-read` |
| Rutherford | electric pump-fed, battery powered, 3D-printed chamber | | | [15] | `recalled, not re-read` |
| Electron | jettisons spent battery packs in flight | | | [15] | `recalled, not re-read` |

---

# Chapter 7 — `cooling`: Why doesn't the engine melt?

## 7.1 Core explanation (draft prose)

### The gas is hotter than anything you could build with

The gas in the Space Shuttle main engine's combustion chamber was about 3,600 kelvin. Copper
melts at about 1,360 K. Nickel superalloys melt somewhere around 1,600 K. There is no metal
you could make a chamber from that would survive simply sitting in that gas. And yet the
Shuttle engines ran for eight and a half minutes per flight and flew again.

The answer is that the wall never gets close to the gas temperature. It sits between a fire
and a river. Heat flows in from the hot side and is carried away on the cold side just as
fast, and the wall settles at a temperature in between. Cooling is the art of choosing where
in between.

### A wall between a fire and a river

Picture a slice through the chamber wall. On the inside, a thin layer of gas clings to the
wall, slowed by friction. Heat has to cross that layer. Then it crosses the metal by
conduction. Then it has to get into the coolant flowing in channels behind the wall.

Each step resists the flow of heat, like resistors in series. The heat flow is the same
through all three, so the temperature drops in proportion to each step's resistance. The
gas layer has by far the largest resistance, which is lucky: most of the 3,000-degree drop
happens in the gas, before the heat reaches the metal. The question is whether the
remaining drop across metal and coolant leaves the hot face of the metal below its limit.

[[SIM: A slice of chamber wall drawn to scale: amber gas on the left, metal in the middle,
coolant on the right, with a temperature profile across it and a red line at the material's
limit. Controls: coolant flow, wall material (copper alloy, stainless steel, nickel alloy),
wall thickness, gas temperature (via mixture), film cooling on or off. The reader should
notice that a thin copper wall runs cooler on the hot face than a nickel-alloy wall of the
same thickness, even though copper melts at a lower temperature.]]

### Why copper, which melts first?

This is the surprising part. The best chamber liners are copper alloys, which melt at a
lower temperature than steel. Copper conducts heat about fifteen to twenty times better than
a nickel alloy. A conductive wall barely resists the heat, so the hot face sits only slightly
above the cold face, which the coolant holds cold. A poorly conducting wall builds up a large
temperature difference across itself, so its hot face goes far above its cold face.

In my model, with the same gas and the same coolant, a 0.7 mm copper-alloy wall's hot face
settles near 860 K. Swap in a nickel alloy and the hot face goes past 2,000 K, beyond its
melting point. A wall needs to conduct heat well, more than it needs to take heat.

Copper alone is too weak when hot, so engine builders use strengthened alloys. The Shuttle
main engine's chamber liner was NARloy-Z, a copper alloy with silver and zirconium. NASA
Glenn developed GRCop-84 and GRCop-42, copper with chromium and niobium, which keep their
strength at higher temperatures and are now 3D printed into chamber liners.

### The throat is the hardest place

Heat does not arrive evenly along the engine. The gas-side heat transfer depends mostly on
how much gas sweeps past each square metre per second, the mass flux. In the throat the gas
is squeezed through the smallest area, so the mass flux is highest. NASA's design handbook
says it plainly: the critical cooling region is near the throat, where the heat flux is
highest. The standard correlation for this, from D. R. Bartz in 1957, makes the heat
transfer coefficient grow roughly as the mass flux to the power 0.8. Since mass flux
through the throat is proportional to chamber pressure, raising chamber pressure raises the
heat load too. The high-pressure engines of chapters 5 and 6 pay for their pressure here.

The handbook's own worked examples show the range. In its kerosene example engine, the
throat heat flux is about 5 megawatts per square metre. In its hydrogen example, about 31.
Its general range runs from under 1 to about 80 megawatts per square metre.

### Regenerative cooling: the fuel takes the heat back

The most important cooling method is to run one of the propellants through the wall before
it is burned. The heat that leaks out of the gas warms the propellant and comes back into
the chamber with it, so it is not lost. That is why it is called regenerative.

Older engines built the wall from hundreds of thin tubes brazed side by side, shaped to the
bell. The F-1's chamber and nozzle were made of nickel-alloy tubes, with fuel running down
one set and back up another. Modern engines cut channels into a copper liner and close them
with an outer jacket. The Shuttle engine's liner had 390 such channels, and its nozzle
was made of 1,080 tubes, all cooled by hydrogen.

Which propellant cools? Usually the fuel. Hydrogen is the best coolant there is: it has an
enormous heat capacity and arrives at 20 K. Kerosene is a poorer coolant, and if it gets too
hot it breaks down and leaves deposits (coking) inside the channels, which choke the flow.
Kerosene combustion also coats the gas side of the wall with soot. NASA's handbook describes
a kerosene chamber looking freshly painted black, and that soot layer actually insulates the
wall. Methane sits in between: a better coolant than kerosene and with much less of the
coking problem, one of the reasons it appears in chapter 8.

### Other ways to stay alive

Regenerative cooling is almost never used alone. The handbook notes that it is nearly
always supplemented by film cooling: injecting a little extra fuel at the edge of the
injector, or through slots in the wall, so the wall is bathed in a cooler, fuel-rich layer
rather than the full-temperature gas. In the simulation this simply lowers the temperature
of the gas the wall sees. The F-1 went further: its turbine exhaust, at about 800 °C, was fed
into a double-walled nozzle extension and let out through slots, so the outer part of the
bell sat in a blanket of relatively cool gas.

Ablative cooling lets the wall itself burn away slowly. A resin-filled composite chars, and
the char and the gas it gives off carry heat away. Simple and reliable, but the wall is
consumed, and the handbook limits it to low chamber pressures, up to about 300 psi (2 MPa).
The Apollo lunar module's engines used ablative chambers.

Radiative cooling lets a thin wall of refractory metal or carbon composite glow hot and
shed heat as light. It only works where the heat flux is low, which in practice means the
far part of a nozzle extension in vacuum. Large upper-stage nozzle extensions are cooled
this way.

Transpiration cooling seeps coolant through a porous wall, like sweat. It is very
effective and hard to build.

### Injectors, ignition and instability

Three more things decide whether a chamber survives. The injector sets how the propellants
meet. In the F-1, jets of fuel and oxygen crossed and smashed into each other. In the
Shuttle main engine, each of 600 elements was a sleeve of hydrogen around a stream of
oxygen. The pintle injector, a single central post spraying in a sheet, came from the lunar
module descent engine and is used in SpaceX's Merlin.

Ignition has to happen once, at the right instant. The F-1 used a slug of TEA-TEB, a liquid
that bursts into flame on contact with oxygen. The Shuttle engine used spark igniters. A
reusable engine that must relight in flight needs an ignition source that is not used up,
or enough of it on board.

Combustion instability is the scariest failure. If the burning couples to the sound waves
of the chamber, pressure swings grow in milliseconds and the heat transfer to the wall
multiplies until it burns through. The F-1 suffered this badly; NASA lost engines to it in
1962. Rocketdyne and NASA spent years on it: they set off small bombs inside running
engines to provoke instability on purpose, and changed the injector and the copper baffles
on its face until the engine recovered from a bomb in under a tenth of a second. NASA
approved the flight injector in January 1965. Sixty-five F-1 engines then flew on thirteen
Saturn Vs with no instability.

## 7.2 The one equation

$$q = \frac{T_{aw} - T_{co}}{\dfrac{1}{h_g} + \dfrac{t}{k} + \dfrac{1}{h_c}}$$

and then the hot-face temperature $T_{wg} = T_{aw} - q/h_g$.

- $q$: heat flux through the wall (W/m²). Readout.
- $T_{aw}$: adiabatic wall temperature of the gas (K); roughly the gas temperature. Set by
  mixture; reduced by film cooling.
- $T_{co}$: coolant bulk temperature (K). Set by propellant.
- $h_g$: gas-side heat transfer coefficient (W/m²K). Rises with chamber pressure; highest at
  the throat (position slider).
- $t$: wall thickness (m). Slider.
- $k$: wall thermal conductivity (W/m K). Set by material.
- $h_c$: coolant-side heat transfer coefficient (W/m²K). Rises with coolant flow.

## 7.3 Derivation layer

**Series resistances.** Steady, one-dimensional, flat wall (curvature neglected; the wall
is thin compared with the chamber radius). Three fluxes must be equal:
$q = h_g(T_{aw}-T_{wg})$, $q = k(T_{wg}-T_{wc})/t$, $q = h_c(T_{wc}-T_{co})$. Solve each for
the temperature difference and add: $T_{aw}-T_{co} = q(1/h_g + t/k + 1/h_c)$. This is
SP-125's approach (gas-side film, wall conduction, coolant-side film; eqs. 4-13 to 4-25 and
the sample calculations for the A-1 and A-2 chambers) [1, pp. 98–112].

**Why the throat (Bartz).** SP-125 eq. 4-13 is Bartz's correlation. Its form, which I could
not read cleanly in the scan (`recalled, not re-read`; check SP-125 p. 100–101 before
printing), is

$$h_g = \left[\frac{0.026}{D_t^{0.2}}\left(\frac{\mu^{0.2}c_p}{Pr^{0.6}}\right)_{ns}\left(\frac{p_c\,g}{c^*}\right)^{0.8}\left(\frac{D_t}{R}\right)^{0.1}\right]\left(\frac{A_t}{A}\right)^{0.9}\sigma .$$

The verified content of the scan: SP-125 gives the simpler form $h_g \propto (\rho' V)^{0.8}$ (eq.
4-11), states that $h_g$ varies with chamber pressure to the 0.8 power and inversely with
local diameter to about the 1.8 power [1, pp. 100–101]. Since $\rho V = \dot m/A$ and $A \propto
D^2$, $(\rho V)^{0.8} \propto D^{-1.6}$, plus a further $D^{-0.2}$ from the Reynolds-number
length scale gives $D^{-1.8}$. The minimum $D$ is at the throat, so $h_g$ peaks there. (In
the Bartz form the factor $(A_t/A)^{0.9}$ carries this.)

**Film cooling as reduced $T_{aw}$.** A film of coolant reduces the effective gas
temperature at the wall. Define film effectiveness $\eta_f = (T_{aw} - T_{aw,f})/(T_{aw} - T_{f})$
where $T_f$ is the film coolant temperature. SP-125 gives liquid-film efficiencies of about
30–70 % and gaseous-film about 25–65 % (Hatch and Papell, eq. 4-34) [1, pp. 115–117]. In
the simulation, $T_{aw,f} = T_{aw} - \eta_f(T_{aw} - T_f)$.

**Coolant flow.** For turbulent channel flow (Sieder-Tate / Dittus-Boelter type, SP-125 eq.
4-23 [1, p. 105]), $h_c \propto (\dot m/A_\text{channel})^{0.8}$. So halving coolant flow
multiplies $h_c$ by $0.5^{0.8} = 0.574$.

## 7.4 Model for the simulation

Equations as in 7.2 and 7.3. Parameter ranges and defaults:

| Parameter | Range | Default | Basis |
|---|---|---|---|
| $T_{aw}$ | 1,500–3,700 K | 3,500 K | RS-25 chamber gas about 3,590 K [3]; SP-125 examples 2,928 K and 3,148 K at throat [1] |
| $h_g$ at throat | 2,000–60,000 W/m²K | 30,000 | SP-125 examples: 1,970 (kerosene, with soot) / 7,950 (kerosene clean) / 15,300 (hydrogen, 1960s pressures) W/m²K, derived from [1]; higher-pressure engines higher (Bartz $p_c^{0.8}$). 30,000 is an illustrative modern value, not sourced. |
| $h_g$ position factor | 0.2–1 of throat value | — | $(A_t/A)^{0.9}$ |
| $h_c$ | 10,000–300,000 W/m²K | 150,000 | SP-125 A-2 hydrogen example implies 52,600 W/m²K (derived). 150,000 is illustrative for high-velocity channels, not sourced. |
| $t$ | 0.3–3 mm | 0.7 mm | illustrative; SP-125 tube walls 0.20 mm (A-2) and 0.51 mm (A-1) [1] |
| $k$ copper alloy | 250–350 W/m K | 300 | `recalled, not re-read`; check GRCop-84 handbook supplement [19] and NARloy-Z report [20] |
| $k$ stainless steel | 15–25 | 20 | `recalled, not re-read` |
| $k$ nickel alloy (Inconel 718/X-750) | 11–25 (rises with temperature) | 20 | `recalled, not re-read`; SP-125 A-2 implies 28.8 W/m K for its tube wall (derived) |
| $T_{co}$ | 20–600 K | 150 K | hydrogen 20 K at tank, warmer at throat after jacket pass; SP-125 A-2: 75 K; A-1 kerosene: 333 K [1] |
| Film effectiveness $\eta_f$ | 0–0.7 | 0 (off), 0.4 (on) | [1] pp. 115–117 |

Material limits (red line in the simulation). All `recalled, not re-read`; the designer must
not print numbers until checked against the named source:

| Material | Melting point | Practical hot-wall limit used in model | Source to check |
|---|---|---|---|
| Copper (pure) | 1,357.77 K (1,084.62 °C), the ITS-90 copper freezing point | — | ITS-90 text, NIST |
| NARloy-Z (Cu-3Ag-0.5Zr) | about 1,340 K | about 800 K | [20]; Halchak, NASA materials chapter [21] |
| GRCop-84 (Cu-8Cr-4Nb at.%) | near copper's; solidus about 1,350 K | about 1,000 K (NASA cites use to about 700–800 °C) | Ellis, NASA TM-2005-213566 [19] |
| GRCop-42 (Cu-4Cr-2Nb at.%) | similar | similar to GRCop-84, higher conductivity | [18] |
| Inconel 718 | about 1,530–1,610 K | about 1,000 K | Special Metals data sheet (not fetched) |
| Inconel X-750 | similar | SP-125 design wall 1,000 °F (811 K) with RP-1 [1, p. 110] | [1] verified for the design value |
| Niobium alloy C-103 (Nb-10Hf-1Ti) | about 2,620 K | about 1,600 K with silicide coating | no primary source found; `unverified` |
| Generic metal hot-gas wall | — | 1,500–1,800 °F (1,090–1,260 K) | [1] p. 105, verified |

Model test cases (`derived`, script in 7.9):

| Case | Inputs ($T_{aw}$, $h_g$, $k$, $t$, $h_c$, $T_{co}$) | $q$ (MW/m²) | $T_{wg}$ (K) | $T_{wc}$ (K) |
|---|---|---|---|---|
| A. SP-125 hydrogen example engine (A-2) at throat, reproduction | 2,928 K, 15,307, 28.8, 0.203 mm, 52,594, 75 K | 31.2 | 890 | 670 |
| B. Copper liner, hydrogen coolant | 3,500, 30,000, 300, 0.7 mm, 150,000, 150 | 79.1 | 862 | 678 |
| C. Same, nickel-alloy wall | 3,500, 30,000, 20, 0.7 mm, 150,000, 150 | 44.7 | 2,011 (melts) | 448 |
| D. Copper, film cooling (T_aw → 2,600 K) | 2,600, 30,000, 300, 0.7 mm, 150,000, 150 | 57.9 | 671 | 536 |
| E. Copper, coolant flow halved ($h_c$ × 0.574) | 3,500, 30,000, 300, 0.7 mm, 86,150, 150 | 70.9 | 1,138 | 973 |
| F. Copper, wall 2 mm | 3,500, 30,000, 300, 2 mm, 150,000, 150 | 71.8 | 1,107 | 629 |

Case A checks the model against NASA's own worked numbers: SP-125 gives for its A-2 throat
q = 19.10 Btu/in²·s (31.2 MW/m²), $T_{aw}$ = 5,270 °R (2,928 K), $T_{wg}$ = 1,600 °R
(889 K), $T_{wc}$ = 1,204 °R (669 K), $T_{co}$ = 135 °R (75 K), and gas-side coefficient
0.00520 Btu/in²·s·°F (15,307 W/m²K) [1, pp. 104, 111–112]. The coefficient implied by
$q/(T_{aw}-T_{wg})$ is 15,320 W/m²K, agreeing to 0.1 %. The coolant coefficient and wall
conductivity used in case A are derived from SP-125's temperatures, so case A is a
consistency check, not an independent prediction. For the kerosene example (A-1) SP-125
gives q = 3.00 Btu/in²·s (4.91 MW/m²), $T_{aw}$ = 5,667 °R (3,148 K), $T_{wg}$ = 1,188 °R
(660 K), $T_{co}$ = 600 °R (333 K), and $h_g$ with carbon deposit 0.00067 Btu/in²·s·°F
(1,972 W/m²K) against 0.0027 (7,948 W/m²K) clean; $q/(T_{aw}-T_{wg})$ = 1,972 W/m²K,
consistent [1, pp. 102, 110].

Lessons the cases are built to show: B vs C (conductivity wins); B vs E (coolant flow
matters a lot); B vs F (thin walls; a thicker wall is hotter, not safer); D (film cooling is
a powerful knob, paid for in Isp).

## 7.5 What the model leaves out

- **Axial variation**: the coolant heats up along the channel, so $T_{co}$ is not constant.
  A real design marches along the chamber. The model shows one station.
- **Fins and channel geometry**: milled channels have ribs that conduct heat sideways; the
  model is a flat slab.
- **Thermal stress and fatigue**: copper liners fail by cracking and "dog-house" bulging
  after many cycles, long before melting. Chamber life, not melting, is often the design
  limit for reusable engines. The model has no life calculation.
- **Soot and coking**: kerosene soot lowers $h_g$ (SP-125 A-1 example: by a factor of four
  at the throat [1, p. 102]); coking on the coolant side raises resistance. Not modelled
  except via the $h_g$ slider.
- **Radiation from the gas**: small compared with convection for oxygen-hydrogen and
  oxygen-hydrocarbon at these pressures (`recalled, not re-read`; SP-125 §4.4 discusses it).
- **Supercritical coolant behaviour**: near the critical point, coolant-side heat transfer
  can deteriorate sharply. Not modelled.
- **Transients and instability**: during combustion instability $h_g$ can rise many-fold;
  the steady model cannot show the burn-through.

## 7.6 Prediction prompt

"You can line a combustion chamber with copper (melts at about 1,085 °C, conducts heat very
well) or with a nickel superalloy (melts around 1,300 °C or more, conducts heat poorly).
Same thickness, same cooling. Which wall's hot face runs cooler?"

- A. The nickel alloy, because it can take more heat.
- B. The copper. **(correct)**
- C. They run at the same temperature; only the coolant matters.
- D. Neither; both melt.

Why the wrong answer tempts: "can take the heat" sounds like the property that matters, but
the hot-face temperature is set by how fast the wall passes heat to the coolant, and copper
passes it fifteen or more times faster.

(Melting points in this prompt are `recalled, not re-read`; verify before printing.)

## 7.7 Check-yourself questions

1. **Why is the throat, not the chamber, the hardest place to cool?** The gas-side heat
   transfer grows with mass flux, roughly as its 0.8 power, and the mass flux is highest
   where the area is smallest.
2. **A chamber's coolant flow is cut in half. Which temperature rises more: the coolant-side
   wall face or the gas-side wall face?** Both rise by about the same amount in absolute
   terms; the whole profile shifts up because the coolant resistance grows. In case E
   above both faces rise by roughly 280–300 K. The gas-side face is the one that matters
   because it is the hotter.
3. **Why does a reusable engine care which igniter it has?** An ignition source that is
   consumed (a TEA-TEB charge, a pyrotechnic) limits the number of starts; spark or torch
   igniters can relight as many times as the electrical and gas supply allow.

## 7.8 Fact table (chapter 7)

| Fact | Value | Unit | Context | Source | Status |
|---|---|---|---|---|---|
| Typical chamber heat flux range | 0.5–50 Btu/in²·s (0.82–82 MW/m², derived) | | | [1] p. 98 | verified |
| Heat flux highest near throat | "critical cooling region is near the throat" | | | [1] p. 105 | verified |
| h_g ∝ p_c^0.8, ∝ D^-1.8 | | | | [1] pp. 100–101 | verified |
| A-1 (LOX/RP-1) throat heat flux | 3.00 Btu/in²·s (4.91 MW/m²) | | SP-125 design example | [1] p. 110 | verified |
| A-2 (LOX/LH₂) throat heat flux | 19.10 Btu/in²·s (31.2 MW/m²) | | SP-125 design example | [1] p. 112 | verified |
| A-2 throat temperatures | T_aw 5,270 °R; T_wg 1,600 °R; T_wc 1,204 °R; T_co 135 °R | | | [1] pp. 111–112 | verified |
| A-1 throat temperatures | T_aw 5,667 °R; T_wg 1,188 °R; T_co 600 °R | | | [1] p. 110 | verified |
| A-1 h_g with soot / clean | 0.00067 / 0.0027 Btu/in²·s·°F | | | [1] p. 102 | verified |
| A-2 h_g at throat | 0.00520 Btu/in²·s·°F | | | [1] p. 104 | verified |
| A-1 tubes | Inconel X, 94 tubes, 0.855 in dia., 0.020 in wall, double pass, RP-1 coolant | | | [1] p. 110 | verified |
| A-2 tubes | 178 tubes, 0.185 in dia., 0.008 in wall, single pass, H₂ coolant | | | [1] p. 112 | verified |
| Metal hot-wall limit | about 1,500–1,800 °F | | | [1] p. 105 | verified |
| Design wall temp Inconel X with RP-1; H₂ mean wall | 1,000 °F | | | [1] pp. 110–111 | verified |
| Kerosene carbon deposit raises gas-side resistance | | | | [1] p. 101 | verified |
| Regen nearly always supplemented by film cooling | | | | [1] pp. 115–117 | verified |
| Film efficiency | liquid 30–70 %; gas 25–65 % | | | [1] pp. 115–117 | verified |
| Ablatives | mostly ≤ 300 psia chamber pressure | | | [1] pp. 118–120 | verified |
| Radiation cooling | nozzle extensions only | | | [1] pp. 120–121 | verified |
| RS-25 MCC coolant | H₂ through 390 channels in liner, about 25 % of H₂ flow (as reported by my reading of [3]; check) | | 1981 | [3] p. 2-9 | verified (390 channels); share needs a second look |
| RS-25 nozzle | 1,080 brazed tubes, H₂ cooled | | | [3] p. 2-10 | verified |
| RS-25 injector | 600 coaxial elements (oxidizer centre, fuel annulus) | | | [3] p. 2-9 | verified |
| RS-25 ignition | 3 igniter units, 2 spark igniters each (6) | | | [3] p. 2-8 | verified |
| RS-25 MCC liner material | NARloy-Z | | | [20], [21] | `recalled, not re-read` |
| F-1 tubes | Inconel X-750; 178 primary + 356 secondary; furnace brazed | | | [4] | verified |
| F-1 coolant routing | about 30 % fuel bypasses to injector; rest down 89 tubes and back up 89 | | | [4] | verified |
| F-1 injector | about 3,700 fuel and 2,600 ox orifices; copper baffles; impingement with 13 baffled compartments | | | [4]; [5] | verified |
| F-1 ignition | TEA-TEB | | | [5] | verified |
| F-1 instability | first total engine loss 28 Jun 1962; bomb tests; recovery from >1,600 ms to <100 ms; flight injector approved Jan 1965 | | | [4] | verified |
| F-1 flight record | 65 engines on 13 Saturn V launches 1967–1973, no instability | | NASA history article 2019 | [6] | verified |
| GRCop-84, GRCop-42 compositions and limits | see 7.4 | | | [18], [19] | `recalled, not re-read` |
| Merlin pintle injector; Merlin TEA-TEB | | | | see part-2-spacex-engines dossier | not researched here |
| LM descent engine pintle, ablative | | | | [16] | `recalled, not re-read` |
| Raptor ignition and injector | | | | none found | `unverified` |
| Merlin Vacuum niobium radiatively cooled extension | | | | none found in this session | `unverified` here (see chapter 8 dossier) |
| RL10B-2 carbon-carbon extendible nozzle | | | | [11] | `recalled, not re-read` |

## 7.9 Calculation script

Every `derived` number in this dossier comes from this script (Python 3, standard library):

```python
import math
hp=745.7; psi=6894.757; lbm=0.45359237; gal=3.785411784e-3
def P(m,dp,rho,eta=1): return m*dp/(rho*eta)
# pumps: (mass flow kg/s, pressure rise Pa, density kg/m3, source shaft power W)
for name,m,dp,rho,src in [("RS-25 HPFTP",67,(42817-1213)*1e3,70.8,46.435e6),
                          ("RS-25 HPOTP",484,(31937-2482)*1e3,1141,15.643e6),
                          ("J-2 LH2",83.6*lbm,1208*psi,70.8,7977*hp),
                          ("J-2 LOX",460.4*lbm,1075*psi,1141,2358*hp)]:
    ph=P(m,dp,rho); print(name, ph/1e6, src/1e6, ph/src, ph/0.75/1e6)
Qo=24811*gal/60; Qf=15741*gal/60; Pb=55000*hp          # F-1
for eta in (0.65,0.7,0.75): print(eta, eta*Pb/(Qo+Qf)/1e6, "MPa")
# tanks: SP-125 2014-T6 upper values
Fy=60000*psi; Fu=70000*psi; S=min(Fy/1.33,Fu/1.65); rho_m=0.1*lbm/0.0254**3
for p in (0.3e6,2e6,7e6,30e6): print(p, 1.5*rho_m*p/S, "kg per m3")
V=10; r=(3*V/(4*math.pi))**(1/3)
for p in (0.3e6,7e6): t=p*r/(2*S); print(p, t, rho_m*4*math.pi*r**2*t)
# chamber pressure (gamma 1.2, Tc 3500 K, M 22 g/mol, pe = 1 atm)
g=1.2; R=8.314462; T=3500; M=0.022; pa=101325
def eps(pr): return ((2/(g+1))**(1/(g-1))*pr**(1/g))/math.sqrt((g+1)/(g-1)*(1-(1/pr)**((g-1)/g)))
def cf(pr): return math.sqrt(2*g*g/(g-1)*(2/(g+1))**((g+1)/(g-1))*(1-(1/pr)**((g-1)/g)))
def ve(pr): return math.sqrt(2*g/(g-1)*R*T/M*(1-(1/pr)**((g-1)/g)))
for pc in (1e6,3e6,7e6,10e6,20e6,30e6):
    pr=pc/pa; At=1e6/(cf(pr)*pc); print(pc, eps(pr), ve(pr), math.sqrt(4*At/math.pi))
# wall
def wall(Taw,hg,k,t,hc,Tco):
    q=(Taw-Tco)/(1/hg+t/k+1/hc); return q,Taw-q/hg,Tco+q/hc
print(wall(5270*5/9,15307,28.8,0.008*0.0254,52594,135*5/9))
for c in [(3500,30000,300,7e-4,150000,150),(3500,30000,20,7e-4,150000,150),
          (2600,30000,300,7e-4,150000,150),(3500,30000,300,7e-4,150000*0.5**0.8,150),
          (3500,30000,300,2e-3,150000,150)]: print(wall(*c))
```

Unit conversions used: 1 Btu = 1,055.056 J; 1 in = 0.0254 m; 1 °R = 5/9 K; 1 hp = 745.7 W;
1 psi = 6,894.757 Pa; 1 US gal = 3.785411784 L.

---

# Sources (shared by chapters 5–7)

"Read" means I opened and read the document in this session. "Not read" means I found the
primary document's URL by search but could not open it after page fetching was stopped;
facts attributed to it are `recalled, not re-read`.

1. D. K. Huzel and D. H. Huang (Rocketdyne), *Design of Liquid Propellant Rocket Engines*,
   2nd ed., NASA SP-125, 1967. NTRS record (read): https://ntrs.nasa.gov/citations/19710019929 .
   Text read from the identical scan at https://rrs.org/wp-content/uploads/2014/01/Huzel-Huang-sp125.pdf
   because NTRS's PDF redirect was blocked to my fetcher. Used for: pump power, head, NPSH,
   inducers, efficiencies (ch. 6 of SP-125, pp. 185–225); tank pressures and wall thickness
   (ch. 8, pp. 328–340); cooling, Bartz, heat-flux examples, film, ablative, radiation
   cooling (§4.4, pp. 98–121); turbine energy (eq. 6-17).
2. A. J. Sobin and W. R. Bissell (Rocketdyne), ed. R. B. Keller Jr., *Turbopump Systems for
   Liquid Rocket Engines*, NASA Space Vehicle Design Criteria monograph, August 1974 (NASA
   SP-8107; the SP number was not legible in the text I read, `recalled`).
   https://ntrs.nasa.gov/api/citations/19750012398/downloads/19750012398.pdf (read, pp. 1–~90;
   some tables garbled). Used for: J-2 pump data (Table IV), cycle definitions, pump/chamber
   pressure ratios, NPSH, start systems, F-1 GG exhaust.
3. NASA, *Space Shuttle News Reference*, 1981.
   https://ntrs.nasa.gov/api/citations/19810022734/downloads/19810022734_Update.pdf (read,
   SSME section pp. 2-4 to 2-13). Used for: RS-25 turbopump power, speeds, pressures, flows,
   chamber pressure and temperature, preburners, cooling channels, injector, igniters,
   thrust, Isp.
4. R. E. Bilstein, *Stages to Saturn: A Technological History of the Apollo/Saturn Launch
   Vehicles*, NASA SP-4206, 1980, chapter 4.
   https://www.nasa.gov/wp-content/uploads/static/history/SP-4206/ch4.htm (read). Used for:
   F-1 turbopump, flows, chamber construction, turbine exhaust film cooling, injector,
   combustion instability history.
5. NASA Marshall Space Flight Center, F-1 engine presentation ("Waking a Giant"; title only
   partly visible to me; authors not captured), 2014, NTRS 20140011656.
   https://ntrs.nasa.gov/api/citations/20140011656/downloads/20140011656.pdf (read). Used for:
   F-1 thrust, Isp, chamber pressure, flow, TEA-TEB ignition, injector compartments, cooling
   to ε 10 and film-cooled extension to ε 16.
6. J. A. Harbaugh (NASA), "Solving Combustion Instability and Saving America's First Trips to
   the Moon", 12 July 2019.
   https://www.nasa.gov/history/solving-combustion-instability-and-saving-americas-first-trips-to-the-moon
   (read). Used for: F-1 instability story, 65 engines on 13 launches.
7. E. Musk, post on X, 13 May 2023 (date from post ID): Raptor V3 achieved 350 bar chamber
   pressure, 269 t thrust. https://x.com/elonmusk/status/1657249739925258240 (post text seen in
   search result title). Builder claim.
8. E. Musk, post on X, 23 January 2026 (date from post ID): "Full-flow, staged combustion 330
   bar main chamber pressure". https://x.com/elonmusk/status/2014599611948675140 (post text
   seen in search result title). Builder claim.
9. SpaceX, post on X, 29 September 2019: Raptor is a full-flow staged combustion engine on
   cryogenic methane and liquid oxygen. https://x.com/SpaceX/status/1178128488697618432 (post
   text seen in search result title).
10. NASA, "New Rocket Engine Combustion Cycle Technology Testing Reaches 100 Percent Power
    Level" (Integrated Powerhead Demonstrator), 2006.
    https://www.nasa.gov/news-release/new-rocket-engine-combustion-cycle-technology-testing-reaches-100-power-level/
    (not read). Also AFRL: https://www.af.mil/News/Article-Display/Article/130391/rocket-technology-testing-reaches-100-percent-operation (not read).
11. L3Harris (Aerojet Rocketdyne), RL10 spec sheet, 2024.
    https://l3harris.com/sites/default/files/2024-07/l3harris-ar-rl10-spec-sheet.pdf (not read).
12. United Launch Alliance, "RD-180 Engine: An Established Record of Performance and
    Reliability on Atlas Launch Vehicles".
    https://www.ulalaunch.com/docs/default-source/evolution/rd-180-engine-an-established-record-of-performance-and-reliability-on-atlas-launch-vehicles.pdf (not read).
13. Blue Origin, Engines page. https://www.blueorigin.com/engines (not read).
14. JAXA, LE-5B engine page. https://www.rocket.jaxa.jp/rocket/engine/le5b/ (not read).
15. Rocket Lab, Electron page https://rocketlabcorp.com/launch/electron/ and "Rocket Lab
    Reveals First Battery-Powered Rocket for Commercial Launches to Space"
    https://rocketlabcorp.com/updates/rocket-lab-reveals-first-battery-powered-rocket-for-commercial-launches-to-space/ (not read).
16. NASA, Apollo Experience Report: Descent Propulsion System, NTRS 19730011150.
    https://ntrs.nasa.gov/citations/19730011150 (not read).
17. ESA, Vulcain engine page.
    https://www.esa.int/Enabling_Support/Space_Transportation/Launch_vehicles/Vulcain_engine (not read).
18. NASA, "Progress in Additively Manufactured Copper-Alloy GRCop-84, GRCop-42, and
    Bimetallic Combustion Chambers for Liquid Rocket Engines", 2019, NTRS 20190033380.
    https://ntrs.nasa.gov/api/citations/20190033380/downloads/20190033380.pdf (not read).
19. D. L. Ellis (NASA Glenn), "GRCop-84: A High-Temperature Copper Alloy for High-Heat-Flux
    Applications", NASA TM-2005-213566, NTRS 20050123582.
    https://ntrs.nasa.gov/api/citations/20050123582/downloads/20050123582.pdf (not read).
    Also D. L. Ellis, Aerospace Structural Materials Handbook Supplement: GRCop-84,
    https://ntrs.nasa.gov/api/citations/20020070630/downloads/20020070630.pdf (not read).
20. NASA, "Conventionally Cast and Forged Copper Alloy for High-Heat-Flux Thrust Chambers",
    NTRS 19870007469. https://ntrs.nasa.gov/api/citations/19870007469/downloads/19870007469.pdf (not read).
21. J. A. Halchak et al., "Materials for Liquid Propulsion Systems" (chapter 12), NTRS
    20160008869. https://ntrs.nasa.gov/api/citations/20160008869/downloads/20160008869.pdf (not read).
22. D. T. Harrje and F. H. Reardon (eds.), *Liquid Propellant Rocket Combustion Instability*,
    NASA SP-194, 1972. https://ntrs.nasa.gov/citations/19720026079 (not read). The place to
    deepen 7.1's instability section.

# Open questions and conflicts

1. **F-1 metric conversions in SP-4206 are wrong in places.** "410,000 W (55,000 brake
   horsepower)": 55,000 hp is 41.0 MW. "102,230 L/min (24,811 gal/min)": 24,811 US gal/min
   is 93,920 L/min. "57,392 L/min (15,741 gal/min)": 15,741 gal/min is 59,590 L/min. "79,000
   N/cm² (1,150 psi)": 1,150 psi is 793 N/cm² (7.93 MPa). Print the US customary figures,
   converted by us.
2. **F-1 chamber pressure.** 1,150 psi "at the injector face" [4] against 982 psia [5]. The
   gap is consistent with injector-end versus nozzle-stagnation pressure and with the
   uprated F-1 in [5], but neither source says so in what I read. Print 1,150 psi with
   "at the injector" if one number is needed; flag the other in a note.
3. **RS-25 chamber pressure** appears as 20,480 kPa (2,970 psia) and "about 20,700 kPa (3,000
   psi)" in the same reference [3]. Print "about 20.5 MPa (2,970 psia) at 100 % power, 1981
   engine". Later RS-25 versions run at 104.5–111 % and higher pressure; not researched here.
4. **RS-25 coolant share.** My reading of [3] gave "about 25 % of total hydrogen flow"
   through the 390 liner channels; I am not confident in that share. Check p. 2-9 before
   printing. The full RS-25 hydrogen routing (nozzle tubes, low-pressure fuel turbine drive,
   preburner feeds) and the oxygen preburner boost pump are `recalled, not re-read`.
5. **SSME throat heat flux.** I did not find a primary figure in this session. NASA copper
   liner reports (e.g. [20], and NASA TP-3431 at
   https://ntrs.nasa.gov/api/citations/19940029886/downloads/19940029886.pdf) are the places
   to look. Do not print an SSME heat flux until checked.
6. **Raptor chamber pressure:** 350 bar (Raptor 3 test milestone, May 2023 [7]) vs 330 bar
   (Jan 2026 [8], stated as a characteristic of the engine). Likely peak test versus
   nominal, but SpaceX has not said so in anything I saw. The chapter 8 dossier should
   reconcile; for chapter 6, print "SpaceX says above 300 bar" or quote both with dates.
7. **SP-8107 number**: the fetched text did not show it; the title, authors and date match.
8. **Bartz equation form** (7.3) is from memory; the scan was garbled at eq. 4-13. Check
   against SP-125 pp. 100–101 before printing the full form. The scaling statements are
   verified.
9. **Material properties** (melting points, conductivities, use limits for NARloy-Z,
   GRCop-84/42, Inconel 718, C-103) are all `recalled, not re-read`. C-103 has no primary
   source found at all.
10. **Liquid densities** used in the pump model are standard values, `recalled, not re-read`;
    check against NIST Chemistry WebBook fluid data.
11. **History in ch. 6 prose not yet sourced in this session**: RD-270 (Soviet 1960s full-flow,
    never flew: no primary source found); IPD dates; "Raptor is the first full-flow engine
    to fly"; Soviet origin of oxygen-rich staged combustion and the soot reasoning; RD-180
    shared turbopump; BE-4 cycle; BE-3 tap-off; BE-3U and LE-5B open expanders; Rutherford
    battery packs jettisoned; Draco and SuperDraco pressure-fed hypergolic; Shuttle OMS
    AJ10. These are all well known and in the named primary sources [10]–[17], but were not
    re-read.
12. **Prose figures in ch. 7 not verified in this session:** Shuttle main engine burn of
    "eight and a half minutes"; copper melting 1,360 K; nickel alloys "around 1,600 K";
    copper conducting "fifteen to twenty times" better than nickel alloys; NARloy-Z
    composition; GRCop being 3D printed into liners; methane coking less than kerosene;
    pintle injector on Merlin; lunar module ablative chambers; RL10 "about 110 kN".
13. **Merlin turbopump power**: no primary source exists as far as I could find; do not
    print one.

# Summary for the designer

**Solid (`verified`):** the pump-power and tank-mass physics and every RS-25 (1981) and J-2
turbopump figure; SP-125's tank pressures, wall formulas and alloy strengths; SP-125's
cooling material (heat-flux range, throat as the hottest point, $p_c^{0.8}$ scaling, the
two worked throat examples, film and ablative limits); the F-1 turbopump, chamber
construction, turbine-exhaust film cooling, TEA-TEB, injector and the combustion
instability story (with corrected metric conversions); cycle definitions and pressure ratios
from SP-8107; Raptor's cycle and chamber pressures as dated SpaceX/Musk claims. The model
test cases reproduce NASA's numbers: J-2 hydrogen pump within 1 % at η 0.75, RS-25 pumps
with implied efficiencies 0.80–0.85, SP-125's hydrogen throat example to 0.1 %.

**Shaky:** everything marked `recalled, not re-read` — material temperature limits and
conductivities, liquid densities, the Bartz equation's exact form, and the figures for
RD-180, BE-4, BE-3, RL10 (modern), LE-5B, Vulcain 2, Rutherford, the LM descent engine,
Draco, IPD.

**Do not print:** RD-270 details; C-103 figures; any SSME throat heat flux; any Merlin
turbopump power; BE-4 chamber pressure; the RS-25 "25 % coolant share" until rechecked; the
F-1 11.2 MPa pump pressure rise (a model consistency check, not a fact); SP-4206's metric
conversions as printed; and any `recalled, not re-read` figure until someone checks it
against the named document.
