/**
 * Real-world figures used in chapter 4, each with its status and source. Status follows
 * the dossiers (docs/research/part-1-first-principles.md, chapter 4) and the verified
 * addendum (docs/research/verified-addendum.md), which wins where both cover a figure.
 *
 * The page shows only entries whose status is 'verified' or 'derived' (`shown()`), so
 * changing a status here is all it takes to show or hide a figure.
 */
export type Status = 'verified' | 'derived' | 'recalled' | 'unverified';

export interface RealNozzle {
  id: string;
  engine: string;
  /** The stage it powers, in the page's words. */
  role: string;
  /** Exit area over throat area. */
  areaRatio: number;
  areaRatioStatus: Status;
  /** Area ratio of the thrust chamber's own bell, before a nozzle extension, if it has one. */
  innerRatio?: number;
  /** Chamber pressure, Pa, or null where none is verified. */
  chamberPressure: number | null;
  chamberPressureStatus: Status;
  /** Numbers of the entries in the page's sources list. */
  sources: number[];
  /** Where the figures come from. */
  note: string;
}

const PSI = 6894.757; // Pa

export const NOZZLES: RealNozzle[] = [
  {
    id: 'f1',
    engine: 'F-1',
    role: 'Saturn V first stage',
    // Thrust chamber bell to 10:1, then a nozzle extension to 16:1: Saturn V Flight Manual
    // SA-503 (MSFC-MAN-503), p. 4-4; Biggs, "Rocketdyne F-1 Saturn V First Stage Engine"
    // (NTRS 20100027316), p. 20. Chamber pressure 982 psia (the nozzle stagnation
    // pressure): NASA MSFC, "Waking a Giant" (NTRS 20140011656).
    areaRatio: 16,
    areaRatioStatus: 'verified',
    innerRatio: 10,
    chamberPressure: 982 * PSI,
    chamberPressureStatus: 'verified',
    sources: [5, 6],
    note: 'SA-503 flight manual p. 4-4; Waking a Giant',
  },
  {
    id: 'rs25',
    engine: 'RS-25',
    role: 'Space Shuttle; SLS core stage',
    // L3Harris, "RS-25 Propulsion System" specification sheet, July 2024: area ratio 69:1,
    // chamber pressure 2,994 psia.
    areaRatio: 69,
    areaRatioStatus: 'verified',
    chamberPressure: 2994 * PSI,
    chamberPressureStatus: 'verified',
    sources: [7],
    note: 'L3Harris RS-25 specification sheet, 2024',
  },
  {
    id: 'mvac',
    engine: 'Merlin Vacuum',
    role: 'Falcon 9 second stage',
    // SpaceX, Falcon User's Guide, September 2021, p. 8: fixed nozzle, 165:1 expansion.
    // SpaceX does not publish its chamber pressure.
    areaRatio: 165,
    areaRatioStatus: 'verified',
    chamberPressure: null,
    chamberPressureStatus: 'unverified',
    sources: [8],
    note: "SpaceX Falcon User's Guide, 2021, p. 8",
  },
  {
    id: 'rl10b2',
    engine: 'RL10B-2',
    role: 'Delta IV upper stage',
    // 285:1 with the extension deployed is recalled from the L3Harris RL10 sheet; the
    // addendum could not find it in a primary source. Do not print.
    areaRatio: 285,
    areaRatioStatus: 'unverified',
    chamberPressure: null,
    chamberPressureStatus: 'unverified',
    sources: [],
    note: 'not found in a primary source',
  },
];

/** Shown on the page: 'verified' or 'derived'. */
export const printable = (status: Status): boolean => status === 'verified' || status === 'derived';

/** Real nozzles whose area ratio may be printed. */
export const shownNozzles = (): RealNozzle[] => NOZZLES.filter((nozzle) => printable(nozzle.areaRatioStatus));

/** The real nozzle with exactly this area ratio, if it may be printed. */
export const nozzleWithRatio = (ratio: number): RealNozzle | undefined => shownNozzles().find((nozzle) => nozzle.areaRatio === ratio);

/**
 * Flow separation (verified addendum): NASA SP-8120 (1976), early practice assumed
 * separation at 0.4 of ambient; NASA TM-77396 (Schmucker): real nozzles separate when the
 * wall pressure falls to 20 to 50 percent of the outside pressure, and 40 percent, the
 * Summerfield criterion, is a conservative design value.
 */
export const SEPARATION = { criterion: 0.4, low: 0.2, high: 0.5, status: 'verified' as Status } as const;
