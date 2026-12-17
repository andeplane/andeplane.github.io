/**
 * The rockets flown in chapters 11 and 12, as model inputs for `ascent.ts`.
 *
 * Status of the numbers (docs/research/part-4-to-orbit.md, sections 11.4 and 12.4):
 *
 * Falcon-9-class. SpaceX publishes no stage masses, propellant loads or specific impulse
 * for Falcon 9 (its user's guide gives mass-to-orbit "on request" and no stage masses,
 * S1 p. 11). So this rocket is an ESTIMATE, checked only indirectly: in the dossier's
 * model its expendable payload to a 200 km perigee (24.2 t) lands near SpaceX's
 * 22,800 kg to low Earth orbit (S2), and its first-stage burn (145.7 s) near the user's
 * guide sample MECO at T+145 s (S1 p. 66). Sourced: sea-level thrust of the first stage,
 * 7,686 kN (S1 p. 7); second-stage thrust 981 kN (S1 p. 9, S2); diameter 3.66 m (S1 p. 9).
 * Estimates: every mass, both specific impulses (282/311 s and 348 s, "recalled, not
 * re-read" in the dossier), the drag coefficient 0.5 and the fairing (1.9 t, dropped
 * above 110 km). The first stage's vacuum thrust is 7,686 kN × 311/282 (derived).
 *
 * Saturn V, Apollo 11 (AS-506). Masses: Saturn V Launch Vehicle Flight Evaluation Report
 * AS-506, Sec. 20 (S6), as the dossier reads them; S-IC thrust 7,648,000 lbf at sea
 * level rising to about 9,160,000 lbf near centre-engine cut-off, S-II 1,140,000 lbf,
 * S-IVB 203,000 lbf: Saturn V Flight Manual SA-503 (S7). S-IC flow and specific impulse
 * are derived from those; the J-2 specific impulse of 421 s is recalled, not re-read, and
 * the S-II dry/propellant split is an estimate. Used here as a test of the model (it
 * reproduces the flight report's S-IC cut-off to 2 % and the parking-orbit insertion
 * time to 4 s); the page does not fly it.
 */
import { G0 } from '../../physics/constants.ts';
import type { Vehicle } from './ascent.ts';

/** Newtons in a pound-force, as the dossier's script uses it. */
const LBF = 4.4482216;

export const FALCON_SEA_LEVEL_THRUST = 7686e3; // N, S1 p. 7, verified
export const FALCON_UPPER_THRUST = 981e3; // N, S1 p. 9 and S2, verified
export const FALCON_DIAMETER = 3.66; // m, S1 p. 9, verified

export interface FalconOptions {
  payload?: number;
  stage1Prop?: number;
  stage1Dry?: number;
  stage1SeaLevelThrust?: number;
  stage1IspSeaLevel?: number;
  stage1IspVacuum?: number;
  stage2Prop?: number;
  stage2Dry?: number;
  stage2Thrust?: number;
  stage2Isp?: number;
  /** Fraction of the first stage's propellant kept back for flying it home. */
  reserve?: number;
}

/** The estimated defaults (dossier 11.4 and 12.4). */
export const FALCON_DEFAULTS: Required<FalconOptions> = {
  payload: 15000,
  stage1Prop: 405000,
  stage1Dry: 25600,
  stage1SeaLevelThrust: FALCON_SEA_LEVEL_THRUST,
  stage1IspSeaLevel: 282,
  stage1IspVacuum: 311,
  stage2Prop: 114000,
  stage2Dry: 4000,
  stage2Thrust: FALCON_UPPER_THRUST,
  stage2Isp: 348,
  reserve: 0,
};

/** A Falcon-9-class two-stage rocket (estimate; see the header). */
export function falcon9Class(options: FalconOptions = {}): Vehicle {
  const o = { ...FALCON_DEFAULTS, ...options };
  const held = o.reserve * o.stage1Prop;
  return {
    name: 'Falcon-9-class',
    payload: o.payload,
    fairing: 1900,
    fairingAltitude: 110e3,
    cd: 0.5,
    area: Math.PI * (FALCON_DIAMETER / 2) ** 2,
    separationCoast: 7,
    stages: [
      {
        name: 'stage 1',
        dry: o.stage1Dry + held,
        prop: o.stage1Prop - held,
        vacuumThrust: (o.stage1SeaLevelThrust * o.stage1IspVacuum) / o.stage1IspSeaLevel,
        ispSeaLevel: o.stage1IspSeaLevel,
        ispVacuum: o.stage1IspVacuum,
      },
      { name: 'stage 2', dry: o.stage2Dry, prop: o.stage2Prop, vacuumThrust: o.stage2Thrust, ispSeaLevel: o.stage2Isp, ispVacuum: o.stage2Isp },
    ],
  };
}

/** Saturn V as flown on Apollo 11, three stages (see the header for the status of each number). */
export function saturnVAs506(): { vehicle: Vehicle; flow: number; ispSeaLevel: number; ispVacuum: number } {
  const flow = 2071716 / (135.2 + 0.8 * (161.6 - 135.2)); // kg/s, five F-1s, derived
  const ispSeaLevel = (7648000 * LBF) / (flow * G0);
  const ispVacuum = (9160000 * LBF) / (flow * G0); // an upper bound: the real flow rose in flight
  const j2Isp = 421;
  return {
    flow,
    ispSeaLevel,
    ispVacuum,
    vehicle: {
      name: 'Saturn V (Apollo 11)',
      payload: 48320,
      fairing: 0,
      fairingAltitude: 1e9,
      cd: 0.5,
      area: Math.PI * (10.06 / 2) ** 2,
      separationCoast: 3,
      stages: [
        { name: 'S-IC', dry: 167666, prop: 2071716, vacuumThrust: flow * G0 * ispVacuum, ispSeaLevel, ispVacuum, steps: [[135.2, 0.8]] },
        { name: 'S-II', dry: 55126, prop: 438000, vacuumThrust: 1140000 * LBF, ispSeaLevel: 200, ispVacuum: j2Isp, steps: [[298.3, 0.8]] },
        { name: 'S-IVB', dry: 11273, prop: 106907, vacuumThrust: 203000 * LBF, ispSeaLevel: 200, ispVacuum: j2Isp },
      ],
    },
  };
}

/** The guidance the dossier verified to reach orbit with the default rocket (TEST 1). */
export const DEFAULT_GUIDANCE = { kickSpeed: 60, kickAngleDeg: 3.5, upperPitch0Deg: 10, upperPitch1Deg: 5 } as const;
