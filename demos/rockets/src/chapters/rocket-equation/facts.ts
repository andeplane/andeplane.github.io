/**
 * Every real-world figure chapter 2 uses, with its source and the status the research
 * gave it (docs/research/part-1-first-principles.md, chapter 2 fact table, and
 * docs/research/verified-addendum.md, which wins where they differ).
 *
 * The page shows a figure only when its status is 'verified' or 'derived' (see `shown`).
 * To print a figure that is still 'recalled', check it in the named document and change
 * its status here; nothing else needs to change.
 */
import { G0 } from '../../physics/constants.ts';

export type Status = 'verified' | 'derived' | 'recalled' | 'unverified';

export interface Fact {
  /** In SI units: kg, m/s, s. */
  value: number;
  status: Status;
  /** Where it was read, as the dossier gives it. */
  source: string;
  note?: string;
}

export const shown = (...facts: Fact[]): boolean => facts.every((fact) => fact.status === 'verified' || fact.status === 'derived');

const LB = 0.45359237; // kg in a pound (mass), exact
const FT = 0.3048; // m in a foot, exact

const SA503 = 'NASA MSFC, Saturn V Flight Manual SA-503 (MSFC-MAN-503), 1968';
const AS507 = 'NASA MSFC, Saturn V Launch Vehicle Flight Evaluation Report AS-507, Apollo 12 Mission, 1970, p. xxv';
const TMX52398 = 'Zimmerman, "Launch Vehicles", NASA TM X-52398, 1966-67, pp. 7-13';

export const FACTS = {
  // ------------------------------------------------ the whole Saturn V, Apollo 12 (AS-507)
  apollo12Liftoff: { value: 6_484_620 * LB, status: 'verified', source: AS507, note: 'vehicle mass at S-IC ignition, 6,484,620 lbm' },
  apollo12Orbit: { value: 300_003 * LB, status: 'verified', source: AS507, note: 'mass at orbit insertion: S-IVB with its TLI propellant, IU and spacecraft, 300,003 lbm' },

  // ------------------------------------------------ the first stage, S-IC, SA-503 (Apollo 8)
  sicGross: { value: 4_792_200 * LB, status: 'verified', source: `${SA503}, p. 1-6, p. 4-1`, note: 'gross weight at ignition, "approximately" 4,792,200 lb' },
  sicDry: { value: 305_100 * LB, status: 'verified', source: `${SA503}, p. 1-6, p. 4-1`, note: 'dry weight, "approximately" 305,100 lb' },
  sicPropellant: { value: (3_099_262 + 1_328_084) * LB, status: 'verified', source: `${SA503}, fig. 2-21`, note: 'propellant consumed: LOX 3,099,262 lb + RP-1 1,328,084 lb (sum derived)' },
  sicHeight: { value: 138.03 * FT, status: 'verified', source: 'Orloff, Apollo by the Numbers, NASA SP-2000-4029, key facts (Apollo 11)' },
  sicDiameter: { value: 33 * FT, status: 'verified', source: 'Orloff, Apollo by the Numbers, NASA SP-2000-4029, key facts (Apollo 11)' },

  // ------------------------------------------------ second and third stages, SA-503
  siiGross: { value: 1_034_900 * LB, status: 'verified', source: `${SA503}, p. 1-6, p. 5-1` },
  siiDry: { value: 88_400 * LB, status: 'verified', source: `${SA503}, p. 1-6, p. 5-1`, note: 'without the S-IC/S-II interstage (98,659 lb with it)' },
  sivbGross: { value: 262_300 * LB, status: 'verified', source: `${SA503}, p. 1-6, p. 6-1` },
  sivbDry: { value: 33_142 * LB, status: 'verified', source: `${SA503}, p. 1-6, p. 6-1`, note: 'whether this includes the aft interstage is unclear (dossier O2.2)' },

  // ------------------------------------------------ what orbit asks for
  orbitSpeed: { value: 25_750 * FT, status: 'verified', source: TMX52398, note: 'circular orbital speed at 100 statute miles, 25,750 ft/s' },
  launchIdeal: { value: 30_000 * FT, status: 'verified', source: TMX52398, note: 'ideal velocity a typical launch to orbit needs, about 30,000 ft/s' },
  launchLosses: { value: 4_000 * FT, status: 'verified', source: TMX52398, note: 'losses "about 4000 ft/s" in the text' },
  eastBonus: { value: 1_550 * FT, status: 'verified', source: 'MacKay and Weber, Performance Charts for Multistage Rocket Boosters, NASA TN D-582, 1961', note: 'due-east launch from Cape Canaveral' },
  singleStageIsp: { value: 390, status: 'verified', source: TMX52398, note: 'worked single-stage example: Isp 390 s needs a weight ratio of 11.0, "no weight for payload"' },
  singleStageRatio: { value: 11.0, status: 'verified', source: TMX52398 },

  // ------------------------------------------------ two real exhaust speeds (vacuum)
  f1VacuumSpeed: { value: 304.1 * G0, status: 'verified', source: 'NASA MSFC, "Waking a Giant: Bringing the Saturn F-1 Engine Back to Life", 2014', note: 'F-1 vacuum specific impulse 304.1 s (verified addendum)' },
  rs25VacuumSpeed: { value: 452.3 * G0, status: 'verified', source: 'L3Harris (Aerojet Rocketdyne), RS-25 Propulsion System specification sheet, July 2024', note: 'RS-25 vacuum specific impulse 452.3 s (verified addendum)' },

  // ------------------------------------------------ history
  tsiolkovskyYear: { value: 1903, status: 'recalled', source: 'dossier O2.3: no primary copy of the 1903 paper was read' },
} as const satisfies Record<string, Fact>;

/** Structure share of a stage: empty mass over full mass (derived from verified weights). */
export const structureShare = (dry: Fact, gross: Fact): number => dry.value / gross.value;

/** The Saturn V stages as examples of structure share, for experiment 2.3. */
export const SATURN_STAGES = [
  { name: 'S-IC', role: 'first stage, kerosene', dry: FACTS.sicDry, gross: FACTS.sicGross },
  { name: 'S-II', role: 'second stage, hydrogen', dry: FACTS.siiDry, gross: FACTS.siiGross },
  { name: 'S-IVB', role: 'third stage, hydrogen', dry: FACTS.sivbDry, gross: FACTS.sivbGross },
] as const;
