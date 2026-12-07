/**
 * Every real-world figure in chapter 9, with its status and source.
 * Status and sources: docs/research/part-3-other-engines.md, chapter 9, fact table.
 *
 * The page prints a fact only when its status is 'verified' or 'derived' (`shown`).
 * Running text that depends on a fact carries `data-fact="<id>"` (filled with `text`) or
 * sits inside an element with `data-needs="<id>"`, which stays hidden until the fact can
 * be shown. Flipping a status here is all it takes to print a figure.
 *
 * `cite` holds the numbers of the page's sources list.
 */
export type Status = 'verified' | 'derived' | 'recalled' | 'unverified';

export interface Fact {
  /** The figure as it is printed. */
  text: string;
  status: Status;
  /** The document, and where in it. */
  source: string;
  /** Entries of the page's sources list. */
  cite: number[];
}

export const shown = (fact: Fact): boolean => fact.status === 'verified' || fact.status === 'derived';

/** Page source numbers (the order of the list at the end of solid-boosters/index.html). */
export const SRC = {
  factSheet: 1, // NASA, Space Shuttle Propulsion Systems fact sheet, 2005
  haer: 2, // HAER TX-116, Part V, SRB and RSRM
  rsrm2: 3, // Thiokol, RSRM-II (STS-35) ballistics final report, TWR-17550-10
  rsrm9: 4, // Thiokol, RSRM-9 ballistics final report, TWR-17548-10
  jpl: 5, // JPL 79-29, Alternate Propellant Program
  reload: 6, // Atlantic Research Corp., NASA Reload Program final report
  sls: 7, // NASA, SLS Solid Rocket Booster reference page
  glenn: 8, // NASA Glenn, Solid Rocket Engine; Rocket Thrust Summary
  notes: 9, // Niemeyer, Rocket Propulsion course notes (derivation only)
  rs25: 10, // L3Harris RS-25 specification sheet (verified addendum)
  rogers: 11, // Rogers Commission report (not yet read: hidden, so it is last)
} as const;

export const FACTS = {
  // ----------------------------------------------------------------- the propellant
  'ap-share': { text: '69.6%', status: 'verified', source: 'JPL 79-29, Table 2-1 (TP-H1148 baseline)', cite: [SRC.jpl] },
  'al-share': { text: '16%', status: 'verified', source: 'JPL 79-29, Table 2-1; NASA fact sheet 2005', cite: [SRC.jpl] },
  'fe-share': { text: '0.4%', status: 'verified', source: 'JPL 79-29, Table 2-1 (HAER gives 0.7 %, which does not sum to 100 %)', cite: [SRC.jpl] },
  'binder-share': { text: '14%', status: 'verified', source: 'JPL 79-29, Table 2-1 (PBAN and epoxy)', cite: [SRC.jpl] },
  'binder-split': { text: 'PBAN 12.04%, epoxy 1.96%', status: 'recalled', source: 'NSTS 1988 News Reference Manual, SRB section', cite: [] },
  density: { text: '1,771 kg/m³', status: 'verified', source: 'JPL 79-29, Table 3-1: 1.7714 g/cm³', cite: [SRC.jpl] },
  'flame-temperature': { text: '3,515 K', status: 'verified', source: 'JPL 79-29, Table 3-1, at 690 N/cm²', cite: [SRC.jpl] },
  'burn-rate': { text: '9.35 mm/s', status: 'verified', source: 'RSRM-9 and RSRM-II reports: 0.368 in/s at 625 psia, 60 °F', cite: [SRC.rsrm2, SRC.rsrm9] },
  'burn-rate-pressure': { text: '4.31 MPa', status: 'verified', source: 'RSRM reports: 625 psia', cite: [SRC.rsrm2, SRC.rsrm9] },
  exponent: { text: 'about a third', status: 'verified', source: 'ARC NASA Reload Program: n = 0.3401 for a PBAN propellant with 86 % solids and 16 % Al (similar, not the RSRM itself)', cite: [SRC.reload] },
  // ------------------------------------------------------------------ the booster
  'propellant-mass': { text: '502 tonnes', status: 'verified', source: 'RSRM-9 report, Tables 3.13–3.14: 1,106,106 lb before firing', cite: [SRC.rsrm9] },
  segments: { text: 'four', status: 'verified', source: 'HAER TX-116, p. 364', cite: [SRC.haer] },
  'web-pressure': { text: '4.56 MPa', status: 'verified', source: 'RSRM nominal prediction, web-average 660.8 psia', cite: [SRC.rsrm2, SRC.rsrm9] },
  'max-pressure': { text: '6.3 MPa', status: 'verified', source: 'RSRM nominal maximum 914 to 918 psia, at ignition', cite: [SRC.rsrm2, SRC.rsrm9] },
  'web-time': { text: '111.7 s', status: 'verified', source: 'RSRM-9 report, Table 3.4', cite: [SRC.rsrm9] },
  'action-time': { text: '123.4 s', status: 'verified', source: 'RSRM-9 report, Table 3.4', cite: [SRC.rsrm9] },
  'max-thrust': { text: '13.6 MN', status: 'verified', source: 'RSRM reports: maximum sea-level thrust 3.06 to 3.07 million lbf per motor', cite: [SRC.rsrm2, SRC.rsrm9] },
  'isp-vac': { text: '267 to 268 s', status: 'verified', source: 'RSRM reports: delivered vacuum Isp 267.1 to 268.4 s', cite: [SRC.rsrm2, SRC.rsrm9] },
  'thrust-share': { text: 'about 80%', status: 'verified', source: 'NASA fact sheet 2005; HAER p. 337', cite: [SRC.factSheet, SRC.haer] },
  'star-points': { text: 'eleven-point star', status: 'verified', source: 'HAER TX-116, p. 365 (forward segment)', cite: [SRC.haer] },
  'star-burnout': { text: 'about 50 seconds', status: 'verified', source: 'HAER TX-116, p. 382', cite: [SRC.haer] },
  'thrust-cut': { text: 'about one third', status: 'recalled', source: 'NSTS 1988 News Reference Manual, SRB section', cite: [] },
  'rise-time': { text: '0.2 s', status: 'verified', source: 'HAER TX-116, p. 382', cite: [SRC.haer] },
  throat: { text: '54 inches', status: 'verified', source: 'HAER TX-116, p. 366 (exit 146 in)', cite: [SRC.haer] },
  expansion: { text: '7.3', status: 'derived', source: '(146/54)², HAER TX-116, p. 366', cite: [SRC.haer] },
  swivel: { text: '3.5°', status: 'verified', source: 'NASA fact sheet 2005 (the flexible bearing could tilt 8°: HAER p. 366)', cite: [SRC.factSheet] },
  'rs25-isp': { text: '452 s', status: 'verified', source: 'L3Harris RS-25 spec sheet, July 2024: vacuum Isp 452.3 s (verified addendum)', cite: [SRC.rs25] },
  // ---------------------------------------------------------------------- SLS
  'sls-thrust': { text: '16 MN', status: 'verified', source: 'NASA SLS booster page: 3.6 million lbf', cite: [SRC.sls] },
  'sls-burn': { text: '126 seconds', status: 'verified', source: 'NASA SLS booster page', cite: [SRC.sls] },
  'sls-segments': { text: 'five', status: 'verified', source: 'NASA SLS booster page', cite: [SRC.sls] },
  'sls-more': { text: '25%', status: 'verified', source: 'NASA SLS booster page: 25 % more propellant than the Shuttle booster', cite: [SRC.sls] },
  'sls-flow': { text: 'about six tons', status: 'verified', source: 'NASA SLS booster page: "about 6 tons per second"', cite: [SRC.sls] },
  'sls-share': { text: 'more than 75%', status: 'verified', source: 'NASA SLS booster page', cite: [SRC.sls] },
  // --------------------------------------------------------------- not yet checked
  challenger: {
    text: '28 January 1986: a seal in the aft field joint of the right booster failed; breakup at about 73 s',
    status: 'recalled',
    source: 'Rogers Commission, Report, Vol. 1, Ch. IV, "The Cause of the Accident" (found, not read)',
    cite: [SRC.rogers],
  },
  p120c: { text: 'P120C, about 142 t, Vega-C first stage and Ariane 6 booster', status: 'recalled', source: 'ESA P120C pages (found, not read)', cite: [] },
} satisfies Record<string, Fact>;

export type FactId = keyof typeof FACTS;
