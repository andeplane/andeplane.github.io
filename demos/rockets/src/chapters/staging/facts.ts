/**
 * Real-world figures for chapter 11, each with its status and source, as the dossier
 * (docs/research/part-4-to-orbit.md, section 11.8) records them. The page prints a figure
 * only if its status is 'verified', 'derived' or 'model' (see `printable` in
 * ../to-orbit/facts.ts); flipping a status here is all it takes to show one.
 *
 * Source keys are the dossier's: S1 Falcon User's Guide (Sept 2021); S2 SpaceX Falcon 9
 * vehicle page; S6 Saturn V Launch Vehicle Flight Evaluation Report AS-506 (Apollo 11);
 * S7 Saturn V Flight Manual SA-503; S12 SpaceX Capabilities & Services (not opened);
 * S13 Soyuz User's Manual (not opened); S16 Starship Flight 2 page (not opened).
 */
import { G0 } from '../../physics/constants.ts';
import type { Fact } from '../to-orbit/facts.ts';

const LBF = 4.4482216152605;

/** Apollo 11 (AS-506) masses, kg, from S6 Sec. 20 as the dossier reads them. */
export const SATURN_V = {
  liftoffMass: 2899008, // Table 20-1, at holddown release
  stages: [
    { name: 'S-IC', total: 2278688, dry: 130522 }, // Tables 20-1, 20-9
    { name: 'S-II', total: 479964, dry: 36158 }, // Table 20-3 (total read from a scan)
    { name: 'S-IVB', total: 119119, dry: 11273 }, // Table 20-5
  ],
  /** S-IC sea-level thrust, S7 Sec. II: 7,648,000 lbf. */
  liftoffThrust: 7648000 * LBF,
} as const;

export const saturnLiftoffThrustToWeight = SATURN_V.liftoffThrust / (SATURN_V.liftoffMass * G0);

export const FACTS: Fact[] = [
  { id: 'f9-thrust', label: 'Falcon 9 first-stage sea-level thrust', text: '7,686 kN', source: 'S1 p. 7', status: 'verified' },
  { id: 'f9-upper-thrust', label: 'Falcon 9 second-stage thrust (vacuum)', text: '981 kN', source: 'S1 p. 9; S2', status: 'verified' },
  { id: 'f9-diameter', label: 'Falcon 9 diameter', text: '3.66 m', source: 'S1 p. 9', status: 'verified' },
  { id: 'f9-leo', label: 'Falcon 9 payload to low Earth orbit (orbit not stated)', text: '22,800 kg', source: 'S2', status: 'verified' },
  { id: 'f9-maxq', label: 'Falcon 9 sample timelines, max-Q', text: '67 to 74 seconds', source: 'S1 p. 66', status: 'verified' },
  { id: 'f9-meco', label: 'Falcon 9 sample timelines, MECO', text: '145 and 147 seconds', source: 'S1 p. 66', status: 'verified' },
  { id: 'f9-separation', label: 'Falcon 9 stage separation', text: 'latches and four pneumatic pushers', source: 'S1 p. 9', status: 'verified' },
  { id: 'f9-mass-on-request', label: 'Falcon mass-to-orbit figures', text: 'on request', source: 'S1 p. 11', status: 'verified' },
  { id: 'sv-liftoff-mass', label: 'Saturn V liftoff mass, Apollo 11', text: '2,899 tonnes', source: 'S6 Table 20-1', status: 'verified' },
  { id: 'sv-sic-total', label: 'S-IC mass at ignition', text: '2,279 tonnes', source: 'S6 Table 20-9', status: 'verified' },
  { id: 'sv-sic-dry', label: 'S-IC dry mass', text: '131 tonnes', source: 'S6 Table 20-1', status: 'verified' },
  { id: 'sv-sic-fraction', label: 'S-IC structure fraction', text: '5.7%', source: 'derived from S6', status: 'derived' },
  { id: 'sv-sii-fraction', label: 'S-II structure fraction', text: '7.5%', source: 'derived from S6', status: 'derived' },
  { id: 'sv-sivb-fraction', label: 'S-IVB structure fraction', text: '9.5%', source: 'derived from S6', status: 'derived' },
  { id: 'sv-thrust', label: 'S-IC sea-level thrust', text: '34,020 kN', source: 'S7 Sec. II (7,648,000 lbf)', status: 'verified' },
  { id: 'sv-weight', label: 'Saturn V weight at liftoff', text: '28,430 kN', source: 'derived from S6', status: 'derived' },
  { id: 'sv-tw', label: 'Saturn V liftoff thrust-to-weight', text: '1.2', source: 'derived from S6, S7', status: 'derived' },
  { id: 'sv-cutoff-g', label: 'S-IC centre-engine cut-off limits acceleration to', text: '3.98 g', source: 'S7 Sec. II', status: 'verified' },
  { id: 'sv-max-g', label: 'Apollo 11 maximum acceleration, S-IC burn', text: '3.94 g', source: 'S6 Table 4-1', status: 'verified' },
  { id: 'sv-sivb-g', label: 'Apollo 11 maximum acceleration, S-IVB first burn', text: '0.69 g', source: 'S6 Table 4-1', status: 'verified' },
  { id: 'sv-maxq', label: 'Apollo 11 max-Q', text: '35.2 kPa', source: 'S6 Table 4-1', status: 'verified' },
  { id: 'sv-maxq-time', label: 'Apollo 11 max-Q time', text: '83 seconds', source: 'S6 Table 4-1', status: 'verified' },
  { id: 'sv-maxq-alt', label: 'Apollo 11 max-Q altitude', text: '13.6 km', source: 'S6 Table 4-1', status: 'verified' },
  { id: 'sv-ullage', label: 'Saturn V separation used ullage rockets and retrorockets', text: 'ullage rockets', source: 'S7 Sec. I', status: 'verified' },
  { id: 'soyuz-hot', label: 'Soyuz upper stage lit before separation (hot staging)', text: 'Soyuz', source: 'S13 (not opened)', status: 'recalled' },
  { id: 'starship-hot', label: 'Starship hot staging, first flown 18 Nov 2023', text: 'Starship', source: 'S16 (not opened)', status: 'recalled' },
  { id: 'f9-gto-reuse', label: 'Falcon 9 GTO payload reusable vs expendable', text: '5.5 t against 8.3 t', source: 'S12 (not opened)', status: 'recalled' },
];
