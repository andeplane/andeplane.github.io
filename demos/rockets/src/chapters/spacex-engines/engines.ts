/**
 * Every real-world figure in chapter 8, with its status, its date and who says so.
 *
 * Status, as in the research dossiers (docs/research/part-2-spacex-engines.md, section 8;
 * docs/research/verified-addendum.md; docs/research/part-2-engine-engineering.md for the
 * Raptor cycle statements):
 *   verified   read in the primary source (for posts on X: the builder's own words)
 *   derived    computed here from verified figures; the arithmetic is in the code
 *   recalled   known from a named document but not re-read: kept, never shown
 *   unverified could not be confirmed: kept, never shown
 *
 * The page shows only `verified` and `derived` entries (`shown()` below). Flipping a
 * status here, after checking the source, is all it takes to show a figure.
 */
import { G0 } from '../../physics/constants.ts';
import { engineState, fitFromSeaLevelThrust, fitFromThrustPair, fitFromVacuumIsp, throttleForThrust, tonnesForce, vacuumVersion, type EngineModel } from './model.ts';

export type Status = 'verified' | 'derived' | 'recalled' | 'unverified';

/** What kind of statement a figure is, for the reader. */
export type Kind =
  /** A figure in a published document of the builder or of NASA. */
  | 'document'
  /** A statement by the builder in a post on X: the builder's own claim. */
  | 'claim'
  /** Arithmetic on other figures. */
  | 'derived';

/** The page's numbered sources list. The numbers must match `spacex-engines/index.html`. */
export const SOURCES = {
  fug: 1,
  raptor3Post: 2,
  raptorVersionsPost: 3,
  cyclePost2019: 4,
  muskIsp2019: 5,
  muskRvac2021: 6,
  musk300bar: 7,
  musk350bar: 8,
  muskRegen2024: 9,
  muskHeatShield2024: 10,
  musk330bar2026: 11,
  musk230tf: 12,
  muskRaptor4: 13,
  flight12: 14,
  flight13: 15,
  flight14: 16,
  faa2025: 17,
  rs25Sheet: 18,
  slsGuide: 19,
  f1Giant: 20,
  crs5Kit: 21,
  dragonPage: 22,
  ccpKit: 23,
  nistBoiling: 24,
  nasaDensities: 25,
  sp125: 26,
  schmucker: 27,
  atmosphere: 28,
} as const;
export type SourceId = keyof typeof SOURCES;

export interface Fact {
  /** In SI units (N, Pa, kg, s) or a plain number; null when the point is that none is published. */
  value: number | null;
  status: Status;
  kind: Kind;
  /** Who says so, as printed: "SpaceX", "Elon Musk (SpaceX)", "L3Harris". */
  who: string;
  /** Date of the statement or document, as printed. */
  date: string;
  sources: SourceId[];
  /** Printed with the figure: what exactly it is ("at sea level", "a test"). */
  note?: string;
}

export const shown = (fact: Fact | undefined): fact is Fact => fact !== undefined && (fact.status === 'verified' || fact.status === 'derived');

const LBF = 4.4482216152605; // N per pound-force, exact
const LB = 0.45359237; // kg per pound, exact
const PSI = 6894.757293168; // Pa per psi
const BAR = 1e5;

// --------------------------------------------------------------- sources of each kind

const FUG = { who: 'SpaceX, Falcon User’s Guide', date: 'March 2025', kind: 'document' as const, sources: ['fug' as const] };
const RAPTOR_POST = { who: 'SpaceX, post on X', date: '3 Aug 2024', kind: 'claim' as const };
const RS25 = { who: 'L3Harris, RS-25 sheet', date: 'July 2024', kind: 'document' as const, sources: ['rs25Sheet' as const] };
const F1 = { who: 'NASA Marshall', date: '2014', kind: 'document' as const, sources: ['f1Giant' as const] };

// ------------------------------------------------------------------------ the engines

export type EngineId = 'merlin1d' | 'mvac' | 'raptor1' | 'raptor2' | 'raptor3' | 'rvac' | 'draco' | 'rs25' | 'f1';

export interface EngineFacts {
  id: EngineId;
  name: string;
  /** Short context line: what it flies on. */
  role: string;
  builder: 'spacex' | 'other';
  /** Thrust in newtons; `where` says sea level or vacuum. */
  thrust: (Fact & { where: 'sea level' | 'vacuum' | 'not stated' })[];
  /** Main chamber pressure, Pa. */
  chamberPressure: Fact[];
  /** Engine mass, kg. */
  mass: Fact[];
  /** Specific impulse in vacuum, s. */
  ispVacuum: Fact[];
}

export const ENGINES: EngineFacts[] = [
  {
    id: 'merlin1d',
    name: 'Merlin 1D',
    role: 'Falcon 9 first stage, 9 per stage',
    builder: 'spacex',
    thrust: [{ value: 190_000 * LBF, status: 'verified', ...FUG, where: 'sea level', note: '190,000 lbf' }],
    chamberPressure: [
      { value: null, status: 'verified', ...FUG, note: 'not in SpaceX’s user’s guide' },
      // 9.7 MPa circulates in secondary sources; SpaceX does not publish it.
      { value: 9.7e6, status: 'unverified', kind: 'document', who: 'secondary sources only', date: '–', sources: [] },
    ],
    mass: [{ value: null, status: 'verified', ...FUG, note: 'not in SpaceX’s user’s guide' }],
    ispVacuum: [
      // SpaceX Falcon 9 web page, c. 2013–2016 (archived): 282 s sea level, 311 s vacuum. Not
      // re-read; not in the current user's guide. Not used anywhere on the page.
      { value: 311, status: 'recalled', kind: 'document', who: 'SpaceX, Falcon 9 page (archived)', date: 'c. 2015', sources: [] },
      { value: null, status: 'verified', ...FUG, note: 'not in SpaceX’s user’s guide' },
    ],
  },
  {
    id: 'mvac',
    name: 'Merlin Vacuum',
    role: 'Falcon 9 second stage',
    builder: 'spacex',
    thrust: [{ value: 220_500 * LBF, status: 'verified', ...FUG, where: 'vacuum', note: '220,500 lbf' }],
    chamberPressure: [],
    mass: [],
    ispVacuum: [
      // SpaceX Falcon 9 page (archived, c. 2016–2019): 348 s. Not re-read.
      { value: 348, status: 'recalled', kind: 'document', who: 'SpaceX, Falcon 9 page (archived)', date: 'c. 2017', sources: [] },
      { value: null, status: 'verified', ...FUG, note: 'not in SpaceX’s user’s guide' },
    ],
  },
  {
    id: 'raptor1',
    name: 'Raptor 1',
    role: 'Starship, first version',
    builder: 'spacex',
    thrust: [{ value: tonnesForce(185), status: 'verified', ...RAPTOR_POST, sources: ['raptorVersionsPost'], where: 'sea level', note: '185 tf' }],
    chamberPressure: [
      // ~268–269 bar record, Feb 2019, seen only in press reports.
      { value: 269 * BAR, status: 'unverified', kind: 'claim', who: 'Elon Musk (press reports)', date: 'Feb 2019', sources: [] },
    ],
    mass: [{ value: 2080, status: 'verified', ...RAPTOR_POST, sources: ['raptorVersionsPost'] }],
    ispVacuum: [{ value: 350, status: 'verified', ...RAPTOR_POST, sources: ['raptorVersionsPost', 'muskIsp2019'], note: 'sea-level engine, in vacuum' }],
  },
  {
    id: 'raptor2',
    name: 'Raptor 2',
    role: 'Starship, before V3',
    builder: 'spacex',
    thrust: [{ value: tonnesForce(230), status: 'verified', ...RAPTOR_POST, sources: ['raptorVersionsPost'], where: 'sea level', note: '230 tf' }],
    chamberPressure: [{ value: 300 * BAR, status: 'verified', kind: 'claim', who: 'Elon Musk, post on X', date: '3 Jan 2022', sources: ['musk300bar'], note: '“routinely”' }],
    mass: [{ value: 1630, status: 'verified', ...RAPTOR_POST, sources: ['raptorVersionsPost'] }],
    ispVacuum: [{ value: 347, status: 'verified', ...RAPTOR_POST, sources: ['raptorVersionsPost', 'muskIsp2019'], note: 'sea-level engine, in vacuum' }],
  },
  {
    id: 'raptor3',
    name: 'Raptor 3',
    role: 'Starship V3, flying since May 2026',
    builder: 'spacex',
    thrust: [{ value: tonnesForce(280), status: 'verified', ...RAPTOR_POST, sources: ['raptor3Post'], where: 'sea level', note: '280 tf, the stated rating' }],
    chamberPressure: [{ value: 350 * BAR, status: 'verified', kind: 'claim', who: 'Elon Musk, post on X', date: '13 May 2023', sources: ['musk350bar'], note: 'reached in a test' }],
    mass: [{ value: 1525, status: 'verified', ...RAPTOR_POST, sources: ['raptor3Post'] }],
    ispVacuum: [{ value: 350, status: 'verified', ...RAPTOR_POST, sources: ['raptor3Post', 'muskIsp2019'], note: 'sea-level engine, in vacuum' }],
  },
  {
    id: 'rvac',
    name: 'Raptor Vacuum',
    role: 'Starship upper stage',
    builder: 'spacex',
    // Not published for the current version (dossier 8.3: unverified, no figure found).
    thrust: [{ value: null, status: 'verified', kind: 'document', who: 'SpaceX', date: 'as of Dec 2026', sources: [], where: 'vacuum', note: 'no thrust published for the current version' }],
    chamberPressure: [],
    mass: [],
    ispVacuum: [{ value: 378, status: 'verified', kind: 'claim', who: 'Elon Musk, post on X', date: '28 Jun 2021', sources: ['muskRvac2021'], note: '“this version”' }],
  },
  {
    id: 'draco',
    name: 'Draco',
    role: 'Dragon, 16 per capsule',
    builder: 'spacex',
    thrust: [{ value: 90 * LBF, status: 'verified', kind: 'document', who: 'SpaceX, press kit', date: 'CRS-5 mission', sources: ['crs5Kit'], where: 'not stated', note: '90 lbf' }],
    chamberPressure: [],
    mass: [],
    ispVacuum: [],
  },
  {
    id: 'rs25',
    name: 'RS-25',
    role: 'Space Shuttle, SLS',
    builder: 'other',
    thrust: [{ value: 418_000 * LBF, status: 'verified', ...RS25, where: 'sea level', note: 'at 109 % power level' }],
    chamberPressure: [{ value: 2994 * PSI, status: 'verified', ...RS25, note: '2,994 psia' }],
    mass: [{ value: 7774 * LB, status: 'verified', ...RS25, note: 'dry' }],
    ispVacuum: [{ value: 452.3, status: 'verified', ...RS25 }],
  },
  {
    id: 'f1',
    name: 'F-1',
    role: 'Saturn V first stage',
    builder: 'other',
    thrust: [{ value: 1_522_000 * LBF, status: 'verified', ...F1, where: 'sea level', note: '1,522,000 lbf' }],
    chamberPressure: [{ value: 982 * PSI, status: 'verified', ...F1, note: '982 psia' }],
    mass: [{ value: 18_616 * LB, status: 'verified', ...F1 }],
    ispVacuum: [{ value: 304.1, status: 'verified', ...F1 }],
  },
];

export const engine = (id: EngineId): EngineFacts => {
  const found = ENGINES.find((item) => item.id === id);
  if (!found) throw new Error(`No engine ${id}`);
  return found;
};

/** The first figure of a list that may be shown, or a published gap, or nothing. */
export function pick<T extends Fact>(facts: T[]): T | undefined {
  return facts.find((fact) => shown(fact) && fact.value !== null) ?? facts.find((fact) => shown(fact));
}

// ------------------------------------------------------------- Raptor 3, two numbers

/** "We can only reliably get to around 230 t-F with Raptor 3." Elon Musk, post on X, 26 Oct 2026. */
export const RAPTOR3_RELIABLE: Fact = {
  value: tonnesForce(230),
  status: 'verified',
  kind: 'claim',
  who: 'Elon Musk, post on X',
  date: '26 Oct 2026',
  sources: ['musk230tf'],
  note: '“reliably … around 230 t-F”',
};

/** "Full-flow, staged combustion 330 bar main chamber pressure." Elon Musk, post on X, 23 Jan 2026. No version named. */
export const RAPTOR_2026_PRESSURE: Fact = {
  value: 330 * BAR,
  status: 'verified',
  kind: 'claim',
  who: 'Elon Musk, post on X',
  date: '23 Jan 2026',
  sources: ['musk330bar2026'],
  note: 'no version named',
};

/** Raptor 3 with the plumbing and protection the vehicle carries for it: 1,720 kg (SpaceX, 3 Aug 2024). */
export const RAPTOR3_INSTALLED: Fact = { value: 1720, status: 'verified', ...RAPTOR_POST, sources: ['raptor3Post'] };
/** Raptor 1 the same way: 3,630 kg (SpaceX, 3 Aug 2024). */
export const RAPTOR1_INSTALLED: Fact = { value: 3630, status: 'verified', ...RAPTOR_POST, sources: ['raptorVersionsPost'] };
/** Raptor 2 the same way: 2,875 kg. The search text was cut off before this value: recalled. */
export const RAPTOR2_INSTALLED: Fact = { value: 2875, status: 'recalled', ...RAPTOR_POST, sources: ['raptorVersionsPost'] };

/** Throttle ranges. */
export const THROTTLE = {
  /** Merlin 1D, sea level: 190,000 → 108,300 lbf (FUG Table 2-1). */
  merlin1dMin: { value: 108_300 * LBF, status: 'verified', ...FUG } as Fact,
  /** Merlin Vacuum: 220,500 → 140,679 lbf (FUG Table 2-1). */
  mvacMin: { value: 140_679 * LBF, status: 'verified', ...FUG } as Fact,
  /** RS-25: 67 % to 109 % of rated power level (L3Harris). */
  rs25Range: { value: 67 / 109, status: 'verified', ...RS25 } as Fact,
  /** Raptor: no range published. */
  raptor: { value: null, status: 'verified', ...RAPTOR_POST, sources: ['raptor3Post'], note: 'not published' } as Fact,
};

// ------------------------------------------------------------- vehicles and counts

export const VEHICLES = {
  falcon9: {
    engines: { value: 9, status: 'verified', ...FUG } as Fact,
    /** 1,710,000 lbf. FUG prints 7,605 kN on p. 9 and 7,686 kN in Table 2-1; 9 × 845 = 7,605. */
    liftoffThrust: { value: 1_710_000 * LBF, status: 'verified', ...FUG } as Fact,
    /** 3.66 m: the dossier's thrust-per-area row uses a 1.83 m radius from the user's guide. */
    diameter: { value: 3.66, status: 'verified', ...FUG } as Fact,
  },
  superHeavyV3: {
    engines: { value: 33, status: 'verified', kind: 'document', who: 'SpaceX, flight 12 to 14 pages', date: '2026', sources: ['flight12', 'flight14'] } as Fact,
    /** 9 m: FAA Tiered EA, Table ES.2 (for the upgraded booster; the dossier's prose uses it for Super Heavy). */
    diameter: { value: 9, status: 'verified', kind: 'document', who: 'FAA', date: 'April 2025', sources: ['faa2025'] } as Fact,
    /** No liftoff thrust for V3 published by SpaceX; press figures are secondary. */
    liftoffThrust: { value: null, status: 'unverified', kind: 'document', who: 'press only', date: '2026', sources: [] } as Fact,
  },
  starshipV3: {
    /** 3 sea-level and 3 vacuum Raptors (flight 12 and 14 pages). */
    engines: { value: 6, status: 'verified', kind: 'document', who: 'SpaceX, flight 12 and 14 pages', date: '2026', sources: ['flight12', 'flight14'] } as Fact,
  },
  /** FAA's "upgraded" Super Heavy: 35 engines, 103 MN; upgraded Starship 9 engines, 28.7 MN. */
  superHeavyUpgraded: {
    engines: { value: 35, status: 'verified', kind: 'document', who: 'FAA', date: 'April 2025', sources: ['faa2025'] } as Fact,
    thrust: { value: 103e6, status: 'verified', kind: 'document', who: 'FAA', date: 'April 2025', sources: ['faa2025'] } as Fact,
  },
  sls: {
    /** 8.8 million lbf, 39,144 kN: NASA SLS Reference Guide 2022. */
    thrust: { value: 39_144e3, status: 'verified', kind: 'document', who: 'NASA, SLS Reference Guide', date: '2022', sources: ['slsGuide'] } as Fact,
  },
  dragon: {
    dracos: { value: 16, status: 'verified', kind: 'document', who: 'SpaceX, Dragon page', date: '2026', sources: ['dragonPage'] } as Fact,
    superDracos: { value: 8, status: 'verified', kind: 'document', who: 'NASA, Commercial Crew press kit', date: '–', sources: ['ccpKit'] } as Fact,
    /** SuperDraco thrust (~71 kN, 16,000 lbf) is not verified. */
    superDracoThrust: { value: 16_000 * LBF, status: 'recalled', kind: 'document', who: 'SpaceX / NASA', date: '–', sources: [] } as Fact,
  },
};

// ---------------------------------------------------------------- derived figures

/** Thrust-to-weight at sea level from a thrust and a mass; null if either is not shown. */
export function thrustToWeightOf(thrust: Fact | undefined, mass: Fact | undefined): number | null {
  if (!shown(thrust) || !shown(mass) || thrust.value === null || mass.value === null) return null;
  return thrust.value / (mass.value * G0);
}

// ----------------------------------------------------------------- the model's engines

/**
 * Parameters of the sea-level-to-vacuum model (dossier section 4, method only). Nothing
 * here is fitted to a `recalled` figure. Where a builder publishes too little, the
 * missing inputs are assumptions, printed on the plate as such (`assumed`). Model outputs
 * are labelled on the page as model outputs, never as the builder's figures.
 */
export interface ModelEngine {
  id: 'f1' | 'rs25' | 'merlin1d' | 'mvac' | 'raptor3';
  name: string;
  model: EngineModel;
  /** Lowest throttle (fraction of full chamber pressure) the builder publishes, or null. */
  minThrottle: number | null;
  /** True for an engine with a single fixed power level: the throttle is locked at 100 %. */
  fixedThrottle?: boolean;
  /** How the minimum was obtained, for the note under the slider. */
  minNote: string;
  /** Points at which the builder publishes the engine running: [throttle, outside pressure]. */
  published: [number, number][];
  /** What the model rests on, printed on the plate. */
  basis: string;
}

const F_1_MODEL = fitFromThrustPair({
  gamma: 1.22, // effective constant for kerosene/oxygen; lowered by the fit if it would need η > 1
  pc: 982 * PSI, // NASA
  eps: 16, // NASA Faculty Fellowship report (verified addendum): 10:1 chamber plus extension to 16:1
  thrustSeaLevel: 1_522_000 * LBF, // NASA
  thrustVacuum: 1_748_200 * LBF, // NASA
  ispVacuum: 304.1, // NASA
});

const RS_25_MODEL = fitFromThrustPair({
  gamma: 1.25, // effective constant for hydrogen/oxygen
  pc: 2994 * PSI, // L3Harris
  eps: 69, // L3Harris
  thrustSeaLevel: 418_000 * LBF, // L3Harris, 109 % power level
  thrustVacuum: 512_300 * LBF, // L3Harris, 109 % power level
  ispVacuum: 452.3, // L3Harris
});

/** Assumptions for Merlin, which SpaceX publishes no chamber pressure or nozzle size for. */
export const MERLIN_ASSUMED = { pc: 97e5, eps: 16, eta: 0.98, gamma: 1.22 };

const MERLIN_1D_MODEL = fitFromSeaLevelThrust({
  ...MERLIN_ASSUMED, // ASSUMED, all four
  thrustSeaLevel: 190_000 * LBF, // SpaceX, FUG
});

const MVAC_MODEL = vacuumVersion(MERLIN_1D_MODEL, {
  eps: 165, // SpaceX, FUG
  eta: 1.0, // ASSUMED
  thrustVacuum: 220_500 * LBF, // SpaceX, FUG
});

const RAPTOR_3_MODEL = fitFromVacuumIsp({
  gamma: 1.2, // ASSUMED for methane/oxygen
  pc: 350e5, // Musk, 13 May 2023, a test (builder claim)
  eps: 34, // ASSUMED: no Raptor area ratio is published
  eta: 0.98, // ASSUMED
  ispVacuum: 350, // SpaceX, 3 Aug 2024, read as the vacuum value of the sea-level engine (Musk, 9 Sep 2019)
  thrustSeaLevel: tonnesForce(280), // SpaceX's rating, 3 Aug 2024
});

/** Throttle settings, in this model, of the lowest thrusts SpaceX publishes (derived). */
const MERLIN_1D_MIN = throttleForThrust(MERLIN_1D_MODEL, 108_300 * LBF, 101325);
const MVAC_MIN = throttleForThrust(MVAC_MODEL, 140_679 * LBF, 0);

export const MODEL_ENGINES: ModelEngine[] = [
  {
    id: 'f1',
    name: 'F-1',
    model: F_1_MODEL,
    minThrottle: 1,
    fixedThrottle: true,
    minNote: 'NASA: a single fixed power level, so the F-1 could not be throttled',
    published: [[1, 101325]],
    basis: 'Fitted to NASA’s published thrusts, chamber pressure, 16:1 nozzle and 304.1 s.',
  },
  {
    id: 'rs25',
    name: 'RS-25',
    model: RS_25_MODEL,
    minThrottle: 67 / 109,
    minNote: 'L3Harris: 67 % to 109 % power level (taken here as chamber pressure)',
    published: [[1, 101325]],
    basis: 'Fitted to L3Harris’s published thrusts, chamber pressure, 69:1 nozzle and 452.3 s.',
  },
  {
    id: 'merlin1d',
    name: 'Merlin 1D',
    model: MERLIN_1D_MODEL,
    minThrottle: MERLIN_1D_MIN,
    minNote: 'SpaceX’s lowest published setting, 482 kN at sea level',
    published: [
      [1, 101325],
      [MERLIN_1D_MIN, 101325],
    ],
    basis: 'Assumed: chamber pressure 97 bar, nozzle 16:1 (SpaceX publishes neither). Sized to SpaceX’s 845 kN. No specific impulse: none published.',
  },
  {
    id: 'mvac',
    name: 'Merlin Vacuum',
    model: MVAC_MODEL,
    minThrottle: MVAC_MIN,
    minNote: 'SpaceX’s lowest published setting, 626 kN in vacuum',
    published: [],
    basis: 'SpaceX’s 165:1 nozzle and 981 kN, on the assumed Merlin chamber (97 bar). No specific impulse: none published.',
  },
  {
    id: 'raptor3',
    name: 'Raptor 3',
    model: RAPTOR_3_MODEL,
    minThrottle: null,
    minNote: 'SpaceX has published no throttle range',
    published: [[1, 101325]],
    basis: 'Assumed: nozzle 34:1 (SpaceX publishes none). Fitted to SpaceX’s 280 tf rating and 350 s, at Musk’s 350 bar.',
  },
];

export const modelEngine = (id: ModelEngine['id']): ModelEngine => {
  const found = MODEL_ENGINES.find((item) => item.id === id);
  if (!found) throw new Error(`No model engine ${id}`);
  return found;
};

/** The lowest exit-to-outside pressure ratio, in this model, at which the builder publishes the engine running. */
export function publishedFloor(item: ModelEngine): number {
  let floor = Infinity;
  for (const [throttle, pa] of item.published) if (pa > 0) floor = Math.min(floor, engineState(item.model, throttle, pa).peOverPa);
  return floor;
}

/** Gain in thrust from sea level to vacuum, from a builder's two published thrusts (derived). */
export function publishedGain(id: 'f1' | 'rs25'): number {
  return VACUUM_THRUST[id].value! / engine(id).thrust[0].value! - 1;
}

/** Vacuum thrusts of the comparison engines, verified (addendum). */
export const VACUUM_THRUST: Record<'f1' | 'rs25', Fact> = {
  f1: { value: 1_748_200 * LBF, status: 'verified', ...F1 },
  rs25: { value: 512_300 * LBF, status: 'verified', ...RS25 },
};
