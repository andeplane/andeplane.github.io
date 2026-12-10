/**
 * Every real-world figure in chapter 10, with its status and source.
 * Status and sources: docs/research/part-3-other-engines.md (chapter 10 fact table) and
 * docs/research/verified-addendum.md, which wins where it covers a figure.
 *
 * The page prints a fact only when its status is 'verified' or 'derived' (`shown`):
 * running text carries `data-fact="<id>"`, and text that needs a figure sits in an element
 * with `data-needs="<id>"`, hidden until the figure may be printed. `cite` holds numbers of
 * the page's sources list.
 */
export type Status = 'verified' | 'derived' | 'recalled' | 'unverified';

export interface Fact {
  text: string;
  status: Status;
  source: string;
  cite: number[];
}

export const shown = (fact: { status: Status }): boolean => fact.status === 'verified' || fact.status === 'derived';

/** Page source numbers (the order of the list at the end of space-engines/index.html). */
export const SRC = {
  dawnIon: 1, // NASA Science, "Dawn: Ion Propulsion"
  dawnKit: 2, // JPL, "Dawn Launch" press kit, 2007
  descanso: 3, // JPL DESCANSO, "Dawn Telecommunications"
  next: 4, // NASA Glenn, NEXT; Herman, Soulas and Patterson, NASA/TM-2008-215029
  starlink: 5, // SpaceX, posts on X, 26 February 2023
  sls: 6, // NASA, "Space Launch System RL10 Engine"
  ula: 7, // United Launch Alliance, Delta IV page
  spinoff: 8, // NASA Spinoff 2018, RL10
  falcon: 9, // SpaceX, Falcon User's Guide, 2021
  crs5: 10, // SpaceX CRS-5 Mission Press Kit
  dragon: 11, // SpaceX, Dragon page
  gilland: 12, // Gilland et al., NASA CR-191129
  niac: 13, // NASA NIAC report, NTRS 20170002796
} as const;

export const FACTS = {
  // ---------------------------------------------------------------- vacuum nozzles
  'mvac-ratio': { text: '165', status: 'verified', source: 'SpaceX Falcon User’s Guide, Sept. 2021, p. 8 (part-1 dossier, fact 4.5)', cite: [SRC.falcon] },
  'mvac-thrust': { text: '981 kN', status: 'recalled', source: 'SpaceX Falcon 9 page', cite: [] },
  'rl10-thrust': { text: '110 kN', status: 'verified', source: 'NASA, Space Launch System RL10 Engine: 24,750 lbf (RL10B-2)', cite: [SRC.sls] },
  'rl10-isp': { text: '465.5 s', status: 'verified', source: 'ULA Delta IV page (RL10B-2)', cite: [SRC.ula] },
  'rl10-stowed': { text: '2.2 m', status: 'derived', source: 'ULA Delta IV page: 86.5 in stowed', cite: [SRC.ula] },
  'rl10-deployed': { text: '4.2 m', status: 'derived', source: 'ULA Delta IV page: 163.5 in deployed', cite: [SRC.ula] },
  'rl10-ratio': { text: '285:1', status: 'unverified', source: 'not found in a primary source (verified addendum)', cite: [] },
  'rl10-original': { text: '424 s', status: 'verified', source: 'NASA Spinoff 2018: "has increased to about 465 seconds today"', cite: [SRC.spinoff] },
  // ----------------------------------------------------- engines that must restart
  'draco-thrust': { text: '400 N', status: 'verified', source: 'SpaceX CRS-5 press kit (NASA-hosted): 90 lbf each, NTO/MMH', cite: [SRC.crs5] },
  'draco-count': { text: '16', status: 'verified', source: 'SpaceX Dragon page', cite: [SRC.dragon] },
  'superdraco-count': { text: 'eight', status: 'verified', source: 'NASA Commercial Crew Program Press Kit (not used on the page)', cite: [] },
  'superdraco-thrust': { text: '71 kN', status: 'unverified', source: 'not verified (verified addendum)', cite: [] },
  'sps-thrust': { text: '91.2 kN, about 314 s', status: 'recalled', source: 'Apollo Experience Report: Service Propulsion Subsystem', cite: [] },
  'monoprop-thrust': { text: 'about 1 N', status: 'recalled', source: 'L3Harris monopropellant data sheet', cite: [] },
  // ------------------------------------------------------------------- Dawn
  'dawn-xenon': { text: '425 kg', status: 'verified', source: 'NASA Science, Dawn: Ion Propulsion; JPL Dawn Launch press kit', cite: [SRC.dawnIon, SRC.dawnKit] },
  'dawn-thrust': { text: '19 to 91 mN', status: 'verified', source: 'NASA Science, Dawn: Ion Propulsion', cite: [SRC.dawnIon] },
  'dawn-paper': { text: '“about the amount of force involved in holding a single piece of notebook paper in your hand”', status: 'verified', source: 'NASA Science, Dawn: Ion Propulsion (for 91 mN)', cite: [SRC.dawnIon] },
  'dawn-mass': { text: '1,217.7 kg', status: 'verified', source: 'JPL Dawn Launch press kit: 747.1 kg spacecraft, 425 kg xenon, 45.6 kg hydrazine', cite: [SRC.dawnKit] },
  'dawn-60mph': { text: 'four days', status: 'verified', source: 'NASA Science, Dawn: Ion Propulsion: 0 to 60 mph in 4 days', cite: [SRC.dawnIon] },
  'dawn-dv': { text: 'more than 11 km/s', status: 'verified', source: 'JPL DESCANSO, Dawn Telecommunications', cite: [SRC.descanso] },
  'dawn-xenon-share': { text: '35%', status: 'derived', source: '425 kg of 1,217.7 kg', cite: [SRC.dawnKit] },
  'dawn-grams': { text: '9.3 g', status: 'derived', source: '91 mN ÷ 9.80665 m/s²', cite: [] },
  'dawn-chem-ratio': { text: '11', status: 'derived', source: 'exp(11 km/s ÷ (465.5 s × g0)): RL10B-2 exhaust speed', cite: [] },
  'dawn-chem-share': { text: '91%', status: 'derived', source: '1 − 1/11.1', cite: [] },
  // ------------------------------------------------------------- other thrusters
  'nstar-voltage': { text: '1,100 V', status: 'recalled', source: 'NSTAR beam voltage, DS1 reports', cite: [] },
  'next-dart': { text: 'DART', status: 'verified', source: 'NASA Glenn, NTRS 20190025256: NEXT-C selected for DART', cite: [SRC.next] },
  'starlink-date': { text: '26 February 2023', status: 'verified', source: 'SpaceX posts on X, as quoted by SpaceNews', cite: [SRC.starlink] },
  'psyche-thrusters': { text: 'four SPT-140 Hall thrusters', status: 'recalled', source: 'JPL Psyche press kit', cite: [] },
  // ---------------------------------------------------------- the trip
  'edelbaum-nasa': { text: '5.86 km/s', status: 'verified', source: 'Gilland et al., NASA CR-191129, 1993, its LEO-to-GEO case', cite: [SRC.gilland] },
  'weeks-months': { text: 'from weeks to months', status: 'verified', source: 'NASA NIAC report, NTRS 20170002796', cite: [SRC.niac] },
} satisfies Record<string, Fact>;

export type FactId = keyof typeof FACTS;

export interface Thruster {
  id: 'nstar' | 'next' | 'starlink';
  name: string;
  /** Electrical power into the thruster, W. */
  power: number;
  /** Thrust, N. */
  thrust: number;
  /** Specific impulse, s. */
  isp: number;
  status: Status;
  source: string;
  cite: number[];
}

/**
 * Real thrusters at full power, plotted against F = 2ηP/v_e. NSTAR and NEXT: the published
 * maximum thrust and maximum specific impulse, taken as occurring together at full power.
 */
export const THRUSTERS: Thruster[] = [
  {
    id: 'nstar',
    name: 'NSTAR (Dawn)',
    power: 2.3e3,
    thrust: 0.092,
    isp: 3120,
    status: 'verified',
    source: 'NASA Glenn NEXT papers (NTRS 20080010688, 20140010484): NSTAR 0.5–2.3 kW, max thrust 91–92 mN, max Isp 3,120 s',
    cite: [SRC.next],
  },
  {
    id: 'next',
    name: 'NEXT',
    power: 6.9e3,
    thrust: 0.236,
    isp: 4190,
    status: 'verified',
    source: 'Herman, Soulas and Patterson, NASA/TM-2008-215029: 0.5–6.9 kW, 236 mN, 4,190 s, efficiency 0.71',
    cite: [SRC.next],
  },
  {
    id: 'starlink',
    name: 'Starlink argon Hall (SpaceX)',
    power: 4.2e3,
    thrust: 0.17,
    isp: 2500,
    status: 'verified',
    source: 'SpaceX, posts on X, 26 February 2023 (the builder’s own figures): 170 mN, 2,500 s, 4.2 kW',
    cite: [SRC.starlink],
  },
];
