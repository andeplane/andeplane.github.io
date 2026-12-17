/**
 * Every real-world figure and real-engine statement in chapter 6, with its status and
 * source. Sources and status: docs/research/part-2-engine-engineering.md (chapter 6 and
 * the chapter 5 fact table) and docs/research/verified-addendum.md, which wins where the
 * two differ.
 *
 * The page shows only entries whose status is 'verified' or 'derived' (`isShown`). The
 * others are kept here so that checking a document and flipping a status is all it takes
 * to show them.
 *
 * `sources` are the numbers of the page's sources list (cycles/index.html):
 *   1  Sobin and Bissell, Turbopump Systems for Liquid Rocket Engines, NASA, 1974
 *   2  Huzel and Huang, Design of Liquid Propellant Rocket Engines, NASA SP-125, 1967
 *   3  Bilstein, Stages to Saturn, NASA SP-4206, 1980, chapter 4
 *   4  NASA MSFC, "Waking a Giant", 2014, NTRS 20140011656
 *   5  NASA Faculty Fellowship Program report, MSFC, 2002, NTRS 20030093580
 *   6  NASA, Space Shuttle News Reference, 1981
 *   7  L3Harris, RS-25 Propulsion System specification sheet, 2024
 *   8  NASA, Space Shuttle Main Engine (SSME) Enhancements fact sheet
 *   9  SpaceX, post on X, 29 September 2019
 *   10 E. Musk, post on X, 13 May 2023
 *   11 E. Musk, post on X, 23 January 2026
 *   12 NASA, Space Launch System RL10 Engine
 *   13 United Launch Alliance, Delta IV page
 *   14 NASA Spinoff 2018
 * Entries that are not shown name the dossier's document in `checkIn` instead.
 */
import { LB, PSI, fahrenheitToKelvin } from './model.ts';

export type Status = 'verified' | 'derived' | 'recalled' | 'unverified';

export interface Fact {
  /** The sentence as the page prints it, numbers included. */
  text: string;
  status: Status;
  /** Numbers in the page's sources list. */
  sources: number[];
  /** For entries not yet shown: the document to check. */
  checkIn?: string;
}

export const isShown = (fact: { status: Status }): boolean => fact.status === 'verified' || fact.status === 'derived';

const MPa = (pascals: number, digits = 1): string => (pascals / 1e6).toFixed(digits);

// ------------------------------------------------------------ figures used in models

/** Rocketdyne J-2, from the 1974 turbopump monograph [1], p. 25. */
export const J2 = {
  chamberPressure: { value: 787 * PSI, status: 'verified' as Status, sources: [1] },
  /** Fuel pump discharge pressure over chamber pressure. */
  pumpRatio: { value: 1.6, status: 'verified' as Status, sources: [1] },
  turbineRatio: { value: 19, status: 'verified' as Status, sources: [1] },
};

/** Early RL10 (closed expander), from [1], p. 25. */
export const RL10_EARLY = {
  chamberPressure: { value: 400 * PSI, status: 'verified' as Status, sources: [1] },
  pumpRatio: { value: 2.5, status: 'verified' as Status, sources: [1] },
  turbineRatio: { value: 1.4, status: 'verified' as Status, sources: [1] },
};

/** RS-25 at 100 % power, 1981 [6], pp. 2-4, 2-12, 2-13. */
export const RS25_1981 = {
  chamberPressure: { value: 20.48e6, status: 'verified' as Status, sources: [6] },
  fuelPumpInlet: { value: 1.213e6, status: 'verified' as Status, sources: [6] },
  fuelPumpOutlet: { value: 42.817e6, status: 'verified' as Status, sources: [6] },
  oxPumpInlet: { value: 2.482e6, status: 'verified' as Status, sources: [6] },
  oxPumpOutlet: { value: 31.937e6, status: 'verified' as Status, sources: [6] },
  preburnerTemperature: { value: 1030, status: 'verified' as Status, sources: [6] },
};

/** RS-25 today: L3Harris specification sheet, July 2024 [7]. */
export const RS25_2024 = {
  chamberPressure: { value: 2994 * PSI, status: 'verified' as Status, sources: [7] },
};

/** F-1: turbine gas flow [3] and whole-engine flow [4]. */
export const F1 = {
  turbineGasFlow: { value: 77, status: 'verified' as Status, sources: [3] },
  engineFlow: { value: 5737 * LB, status: 'verified' as Status, sources: [4] },
  chamberPressure: { value: 982 * PSI, status: 'verified' as Status, sources: [4] },
};

/** Share of the F-1's propellant that drove the turbine and was thrown away. Derived. */
export const F1_DUMPED = { value: F1.turbineGasFlow.value / F1.engineFlow.value, status: 'derived' as Status, sources: [3, 4] };

// ---------------------------------------------------------------- printed statements

const f1Dumped = (100 * F1_DUMPED.value).toFixed(0);

export const FACTS = {
  // Cycles in general
  'sc-twice': { text: 'In staged combustion the pumps can have to deliver more than twice the chamber pressure.', status: 'verified', sources: [1] },
  'ceiling-1974': { text: 'A 1974 NASA monograph put the practical limit of staged combustion near 3,000 psi (21 MPa) of chamber pressure.', status: 'verified', sources: [1] },
  'booster-tanks': { text: 'Tanks of pump-fed boosters: typically 30 to 100 psi (0.2 to 0.7 MPa).', status: 'verified', sources: [2] },
  'pf-tanks': { text: 'Tanks of pressure-fed upper stages: typically 100 to 400 psi (0.7 to 2.8 MPa).', status: 'verified', sources: [2] },
  'j2s-tapoff': { text: 'The J-2S took its turbine gas from the main chamber and started with a solid-propellant cartridge.', status: 'verified', sources: [1] },

  // F-1, gas generator
  'f1-cycle': { text: 'F-1: gas generator cycle, kerosene and liquid oxygen.', status: 'verified', sources: [3, 4] },
  'f1-chamber': { text: `Chamber pressure: 982 psi (${MPa(F1.chamberPressure.value, 2)} MPa).`, status: 'verified', sources: [4] },
  'f1-flow': { text: `Whole engine: 5,737 lb (${Math.round(F1.engineFlow.value).toLocaleString('en-GB')} kg) of propellant every second.`, status: 'verified', sources: [4] },
  'f1-gg-exhaust': {
    text: `Gas leaves the gas generator at about 1,550 °F (${Math.round((fahrenheitToKelvin(1550) - 273.15) / 10) * 10} °C) and 920 psi (${MPa(920 * PSI)} MPa).`,
    status: 'verified',
    sources: [1],
  },
  'f1-turbine': { text: 'The turbine takes 77 kg of gas a second at about 1,500 °F (816 °C) and gives 55,000 horsepower (41 MW).', status: 'verified', sources: [3] },
  'f1-pumps': { text: 'One shaft carries the turbine and both pumps. Oxidizer pump: 24,811 US gallons a minute; fuel pump: 15,741.', status: 'verified', sources: [3] },
  'f1-dumped': { text: `77 kg/s of the engine's 2,602 kg/s: about ${f1Dumped} % of the propellant drives the turbine and never reaches the main chamber.`, status: 'derived', sources: [3, 4] },
  'f1-nozzle': { text: 'Cooled by the fuel down to an expansion ratio of 10:1; the extension beyond, to 16:1, is cooled by the gas-generator exhaust.', status: 'verified', sources: [5] },

  // J-2
  'j2-ratio': {
    text: `J-2 (gas generator): chamber 787 psi (${MPa(J2.chamberPressure.value, 2)} MPa); fuel pump outlet 1.6 times that, about ${MPa(J2.chamberPressure.value * J2.pumpRatio.value)} MPa.`,
    status: 'verified',
    sources: [1],
  },
  'j2-turbine-ratio': { text: 'J-2: the gas leaves the turbine at a nineteenth of the pressure it came in at.', status: 'verified', sources: [1] },

  // RS-25, fuel-rich staged combustion
  'rs25-fuel-pump-1981': { text: 'In 1981 it raised the hydrogen from 1.2 to 42.8 MPa (176 to 6,210 psi).', status: 'verified', sources: [6] },
  'rs25-ox-pump-1981': { text: 'In 1981 it raised the oxygen from 2.5 to 31.9 MPa (4,632 psi).', status: 'verified', sources: [6] },
  'rs25-fuel-pump-power': { text: 'Today: 71,140 horsepower (53.0 MW).', status: 'verified', sources: [7] },
  'rs25-ox-pump-power': { text: 'Today: 23,260 horsepower (17.3 MW).', status: 'verified', sources: [7] },
  'rs25-flows': { text: 'The high-pressure pumps deliver 440 kg (970 lb) of oxygen and 73 kg (162 lb) of hydrogen every second.', status: 'verified', sources: [8] },
  'rs25-preburners': { text: 'Both preburners run fuel-rich, with less oxygen than hydrogen by mass. Their gas is about 1,030 K (1,400 °F).', status: 'verified', sources: [6] },
  'rs25-chamber': { text: `Chamber pressure: 2,994 psi (${MPa(RS25_2024.chamberPressure.value, 2)} MPa).`, status: 'verified', sources: [7] },
  'rs25-chamber-1981': { text: 'In 1981, at 100 % power: about 20.5 MPa (2,970 psi).', status: 'verified', sources: [6] },
  'rs25-chamber-temp': { text: 'The propellants burn at more than 6,000 °F (3,315 °C).', status: 'verified', sources: [8] },
  'rs25-area-ratio': { text: 'Exit area 69 times the throat area.', status: 'verified', sources: [7] },
  'rs25-ratio': {
    text: `Pump outlet over chamber pressure, 1981: ${MPa(RS25_1981.fuelPumpOutlet.value)} ÷ ${MPa(RS25_1981.chamberPressure.value)} = ${(RS25_1981.fuelPumpOutlet.value / RS25_1981.chamberPressure.value).toFixed(1)}.`,
    status: 'derived',
    sources: [6],
  },
  'rs25-boost': { text: 'Low-pressure boost pumps feed the main pumps; the hydrogen that cools the nozzle and chamber is routed on to the preburners and a boost-pump turbine.', status: 'recalled', sources: [], checkIn: 'Space Shuttle News Reference (1981), pp. 2-12 and 2-13' },
  'rs25-coolant-share': { text: 'About 25 % of the hydrogen cools the main chamber liner.', status: 'recalled', sources: [], checkIn: 'Space Shuttle News Reference (1981), p. 2-9' },

  // Raptor, full-flow staged combustion
  'raptor-cycle': { text: 'SpaceX, September 2019: Raptor is a full-flow staged combustion engine burning methane and liquid oxygen.', status: 'verified', sources: [9] },
  'raptor-350': { text: 'Elon Musk, 13 May 2023: Raptor 3 reached 350 bar chamber pressure, with 269 t of thrust.', status: 'verified', sources: [10] },
  'raptor-330': { text: 'Elon Musk, 23 January 2026: "330 bar main chamber pressure".', status: 'verified', sources: [11] },
  'raptor-jacket': { text: 'Raptor cools its chamber with methane on the way to the fuel-rich preburner.', status: 'unverified', sources: [], checkIn: 'not published by SpaceX' },
  'raptor-first': { text: 'Raptor is the first full-flow staged combustion engine to fly.', status: 'unverified', sources: [], checkIn: 'no primary source found' },

  // RL10, closed expander
  'rl10-ratio': {
    text: `Early RL10: chamber 400 psi (${MPa(RL10_EARLY.chamberPressure.value, 2)} MPa); hydrogen pump outlet 2.5 times that, about ${MPa(RL10_EARLY.chamberPressure.value * RL10_EARLY.pumpRatio.value)} MPa.`,
    status: 'verified',
    sources: [1],
  },
  'rl10-turbine-ratio': { text: 'Early RL10: the turbine works across a pressure ratio of only 1.4.', status: 'verified', sources: [1] },
  'rl10-turbopump': { text: 'One turbine drives both pumps through gears; the hydrogen pump has two centrifugal stages.', status: 'verified', sources: [1] },
  'rl10-thrust': { text: 'Today\'s RL10B-2: 24,750 lbf (110 kN) of thrust.', status: 'verified', sources: [12] },
  'rl10-isp': { text: 'RL10B-2: specific impulse 465.5 s in vacuum.', status: 'verified', sources: [13] },
  'rl10-extension': { text: 'The RL10B-2\'s nozzle extension nearly doubles the engine\'s length when it is deployed.', status: 'verified', sources: [13] },
  'rl10-history': { text: 'The RL10\'s specific impulse has grown from 424 s to about 465 s.', status: 'verified', sources: [14] },

  // Engines held back until checked
  'rd180': { text: 'RD-180: oxygen-rich staged combustion, two chambers sharing one turbopump, about 26.7 MPa.', status: 'recalled', sources: [], checkIn: 'ULA, "RD-180 Engine: An Established Record of Performance and Reliability on Atlas Launch Vehicles"' },
  'be4': { text: 'BE-4: oxygen-rich staged combustion, liquefied natural gas and oxygen.', status: 'recalled', sources: [], checkIn: 'Blue Origin engines page' },
  'be3u': { text: 'BE-3U: open expander, hydrogen and oxygen.', status: 'recalled', sources: [], checkIn: 'Blue Origin engines page' },
  'be3pm': { text: 'BE-3PM: combustion tap-off, hydrogen and oxygen.', status: 'recalled', sources: [], checkIn: 'Blue Origin engines page' },
  'le5b': { text: 'LE-5B: expander bleed (open expander) cycle.', status: 'recalled', sources: [], checkIn: 'JAXA LE-5B engine page' },
  'rutherford': { text: 'Rutherford (Rocket Lab Electron): pumps driven by battery-powered electric motors.', status: 'recalled', sources: [], checkIn: 'Rocket Lab Electron page and battery-powered rocket announcement' },
  'electron-batteries': { text: 'Electron drops spent battery packs during flight.', status: 'recalled', sources: [], checkIn: 'Rocket Lab Electron page' },
  'lm-descent': { text: 'Apollo lunar module descent engine: pressure-fed.', status: 'recalled', sources: [], checkIn: 'Apollo Experience Report: Descent Propulsion System, NTRS 19730011150' },
  'vulcain2': { text: 'Vulcain 2: gas generator, about 11.5 MPa.', status: 'recalled', sources: [], checkIn: 'ESA Vulcain engine page' },
  'ipd': { text: 'Integrated Powerhead Demonstrator: US full-flow hydrogen engine, reached 100 % power in 2006.', status: 'recalled', sources: [], checkIn: 'NASA news release on the Integrated Powerhead Demonstrator, 2006' },
} satisfies Record<string, Fact>;

export type FactId = keyof typeof FACTS;

/** The facts among `ids` that the page may print, in order. */
export const shownFacts = (ids: FactId[]): Fact[] => ids.map((id) => FACTS[id] as Fact).filter(isShown);

/** An example engine for a cycle, shown only once its use of that cycle is verified. */
export interface Example {
  name: string;
  status: Status;
}
