/**
 * Every real-world figure chapter 3 uses, with its source and the status the research
 * gave it (docs/research/part-1-first-principles.md, chapter 3, and
 * docs/research/verified-addendum.md, which wins where they differ).
 *
 * The page shows a figure only when `shown` says so: status 'verified' or 'derived'.
 * One exception, granted in docs/chapter-briefs.md for this table only: the theoretical
 * propellant table (`TEXTBOOK`) may be shown while it is 'recalled', labelled on the
 * plate as textbook theoretical values, rounded. `textbookLabel()` writes that label, and
 * it changes by itself once every row is verified.
 */
export type Status = 'verified' | 'derived' | 'recalled' | 'unverified';

export interface Fact {
  value: number;
  status: Status;
  source: string;
  note?: string;
}

export const shown = (...facts: Fact[]): boolean => facts.every((fact) => fact.status === 'verified' || fact.status === 'derived');

const LB = 0.45359237;
const FT3 = 0.028316846592; // m³ in a cubic foot, exact
const SA503 = 'NASA MSFC, Saturn V Flight Manual SA-503 (MSFC-MAN-503), 1968';
const DENSITY = 'NASA Marshall, "Rocket Propulsion Fundamentals" / "Liquid Propulsion Systems" course material, NTRS 20140002716 (rounded values)';
const BOILING = 'NIST Technical Note 2126, "Heats of Combustion and Related Properties of Pure Substances", 2020';

export const FACTS = {
  // Liquid densities used in propulsion work, kg/m³ (verified addendum).
  densityHydrogen: { value: 70, status: 'verified', source: DENSITY },
  densityMethane: { value: 420, status: 'verified', source: DENSITY },
  densityKerosene: { value: 810, status: 'verified', source: DENSITY, note: 'RP-1' },
  densityOxygen: { value: 1140, status: 'verified', source: DENSITY },
  // Normal boiling points, K (verified addendum).
  boilHydrogen: { value: 20.37, status: 'verified', source: BOILING },
  boilOxygen: { value: 90.19, status: 'verified', source: BOILING },
  boilMethane: { value: 111.67, status: 'verified', source: BOILING },
  // Real engines' mixture ratios (oxidizer mass over fuel mass).
  rs25Mixture: { value: 6.03, status: 'verified', source: 'L3Harris (Aerojet Rocketdyne), RS-25 Propulsion System specification sheet, July 2024' },
  rs25FlameCelsius: { value: 3315, status: 'verified', source: 'NASA, "Space Shuttle Main Engine (SSME) Enhancements" fact sheet', note: 'propellants burn "at temperatures exceeding 6,000 degrees Fahrenheit (3,315 degrees Celsius)"' },
  j2Mixture: { value: 4.866, status: 'verified', source: 'NASA MSFC, Saturn V Launch Vehicle Flight Evaluation Report AS-507, Apollo 12 Mission, 1970, Table 7-1', note: 'S-IVB first burn' },
  // Saturn V second stage, S-II (SA-503).
  siiHydrogenTank: { value: 37_737 * FT3, status: 'verified', source: `${SA503}, fig. 5-1, p. 5-2`, note: 'LH2 tank volume 37,737 ft³' },
  siiOxygenTank: { value: 12_745.5 * FT3, status: 'verified', source: `${SA503}, fig. 5-1, p. 5-2`, note: 'LOX tank volume 12,745.5 ft³' },
  siiHydrogenMass: { value: 150_487 * LB, status: 'verified', source: `${SA503}, fig. 2-22`, note: 'usable LH2' },
  siiOxygenMass: { value: 785_247 * LB, status: 'verified', source: `${SA503}, fig. 2-22`, note: 'usable LOX' },
} as const satisfies Record<string, Fact>;

export type PropellantId = 'kerosene' | 'methane' | 'hydrogen';

export interface Propellant {
  id: PropellantId;
  name: string;
  /** Mixture ratio, oxidizer mass over fuel mass, at which the row was computed. */
  mixture: Fact;
  /** Chamber (flame) temperature, K. */
  flame: Fact;
  /** Mean molar mass of the exhaust, kg/mol. */
  molarMass: Fact;
  /** Ratio of specific heats of the exhaust. */
  gamma: Fact;
  /** Density of the liquid fuel, kg/m³. */
  fuelDensity: Fact;
}

/**
 * Theoretical performance with liquid oxygen at 1,000 psia chamber pressure, expanded to
 * 1 atm, shifting equilibrium, at each propellant's best mixture for exhaust speed.
 * Recalled from a standard tabulation of NASA CEA results (Sutton and Biblarz, Rocket
 * Propulsion Elements, 9th ed., Table 5-5); not re-read. Dossier O3.1: regenerate with
 * NASA CEA at these conditions and replace, then set the statuses to 'verified'.
 * The hydrogen molar mass was corrected to about 10.0 g/mol in the dossier's consistency check.
 */
const TABLE = 'recalled: Sutton and Biblarz Table 5-5 (CEA results), dossier 3.4; regenerate with NASA CEA';
const recalled = (value: number): Fact => ({ value, status: 'recalled', source: TABLE });

export const TEXTBOOK: Propellant[] = [
  { id: 'kerosene', name: 'Kerosene', mixture: recalled(2.56), flame: recalled(3676), molarMass: recalled(0.0226), gamma: recalled(1.24), fuelDensity: FACTS.densityKerosene },
  { id: 'methane', name: 'Methane', mixture: recalled(3.2), flame: recalled(3526), molarMass: recalled(0.0196), gamma: recalled(1.2), fuelDensity: FACTS.densityMethane },
  { id: 'hydrogen', name: 'Hydrogen', mixture: recalled(4.02), flame: recalled(2999), molarMass: recalled(0.01), gamma: recalled(1.26), fuelDensity: FACTS.densityHydrogen },
];

/** The table's conditions: chamber pressure 1,000 psia expanded to 1 atm (14.696 psia). */
export const TABLE_PRESSURE_RATIO = 14.696 / 1000;

/** The plate may show the textbook table even while recalled (brief, chapter 3). */
export const SHOW_TEXTBOOK_TABLE = true;

/** The words that must sit on the plate next to the table's values. */
export function textbookLabel(): string {
  const all = TEXTBOOK.flatMap((p) => [p.mixture, p.flame, p.molarMass, p.gamma]);
  return shown(...all) ? 'Theoretical values from NASA CEA' : 'Textbook theoretical values, rounded';
}

/** Rounding used for table values while they are only recalled. */
export const roundTemperature = (kelvin: number): number => Math.round(kelvin / 100) * 100;
export const roundMolarMass = (kgPerMol: number): number => Math.round(kgPerMol * 1000);
