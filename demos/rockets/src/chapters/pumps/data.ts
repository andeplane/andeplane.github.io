/**
 * Every real-world figure used in chapter 5, with its status and source.
 *
 * Status follows the research dossier (docs/research/part-2-engine-engineering.md, ch. 5,
 * and docs/research/verified-addendum.md, which wins where the two overlap):
 *   verified  read in the primary document
 *   derived   computed from verified figures (the computation is in the comment)
 *   recalled  known from the named document but not re-read: never shown
 *   unverified  no primary source: never shown
 *
 * The page shows only `verified` and `derived` entries (`shown()`), so flipping a status
 * here is all it takes to bring a figure onto the page.
 */

export type Status = 'verified' | 'derived' | 'recalled' | 'unverified';

export interface Fact<T = number> {
  value: T;
  status: Status;
  source: string;
}

export const shown = (fact: { status: Status }): boolean => fact.status === 'verified' || fact.status === 'derived';

const HP = 745.69987; // watts in one mechanical horsepower
const LBM = 0.45359237; // kilograms in a pound, exact
const PSI = 6894.757293; // pascals in a pound per square inch
const LB_PER_IN3 = LBM / 0.0254 ** 3; // kg/m³ in one lb/in³

const SP125 = 'Huzel and Huang, NASA SP-125 (1967)';
const SP8107 = 'Sobin and Bissell, NASA SP-8107 (1974), Table IV';
const NEWS81 = 'NASA, Space Shuttle News Reference (1981), pp. 2-12, 2-13';
const L3H = 'L3Harris, RS-25 Propulsion System specification sheet (July 2024)';
const MSFC_PROP = 'NASA Marshall, Rocket Propulsion Fundamentals, NTRS 20140002716';

// ------------------------------------------------------------------ liquids

export type LiquidId = 'oxygen' | 'kerosene' | 'methane' | 'hydrogen';

export interface Liquid {
  id: LiquidId;
  name: string;
  /** Short label for buttons. */
  short: string;
  /** Oxidizer or fuel: decides the colour. */
  kind: 'ox' | 'fuel';
  /** Liquid density used in propulsion work, kg/m³. */
  density: Fact;
}

/** Rounded liquid densities "used in propulsion work" (addendum: 0.07, 0.42, 0.81, 1.14 g/ml). */
export const LIQUIDS: Record<LiquidId, Liquid> = {
  oxygen: { id: 'oxygen', name: 'liquid oxygen', short: 'Oxygen', kind: 'ox', density: { value: 1140, status: 'verified', source: MSFC_PROP } },
  kerosene: { id: 'kerosene', name: 'kerosene (RP-1)', short: 'Kerosene', kind: 'fuel', density: { value: 810, status: 'verified', source: MSFC_PROP } },
  methane: { id: 'methane', name: 'liquid methane', short: 'Methane', kind: 'fuel', density: { value: 420, status: 'verified', source: MSFC_PROP } },
  hydrogen: { id: 'hydrogen', name: 'liquid hydrogen', short: 'Hydrogen', kind: 'fuel', density: { value: 70, status: 'verified', source: MSFC_PROP } },
};

// ------------------------------------------------------------------ real pumps

export interface PumpCase {
  id: string;
  /** Button label. */
  label: string;
  /** Sentence-case name for the plate. */
  name: string;
  liquid: LiquidId;
  /** Mass flow through the pump, kg/s. */
  massFlow: Fact;
  /** Outlet minus inlet pressure, Pa. */
  pressureRise: Fact;
  /** Shaft (brake) power the builder or NASA gives, W. */
  power: Fact;
  /** Shaft speed, rpm, where known. */
  rpm?: Fact;
  /** Who says so, for the plate. */
  credit: string;
}

/**
 * The J-2 (Saturn V upper stages) pumps, SP-8107 Table IV p. 19: hydrogen pump 83.6 lbm/s,
 * Δp about 1,208 psi, 7,977 hp, 27,130 rpm; oxygen pump 460.4 lbm/s, Δp about 1,075 psi,
 * 2,358 hp, 8,753 rpm. All inputs from one table.
 *
 * The RS-25 high-pressure pumps at rated power level, 1981 reference: hydrogen 67 kg/s
 * (147 lb/s) from 1,213 to 42,817 kPa, 46,435 kW, 35,000 rpm; oxygen main pump 484 kg/s
 * from 2,482 to 31,937 kPa, 15,643 kW, 29,057 rpm.
 */
export const PUMPS: PumpCase[] = [
  {
    id: 'j2-h2',
    label: 'J-2 hydrogen',
    name: 'J-2 hydrogen pump',
    liquid: 'hydrogen',
    massFlow: { value: 83.6 * LBM, status: 'verified', source: SP8107 },
    pressureRise: { value: 1208 * PSI, status: 'verified', source: SP8107 },
    power: { value: 7977 * HP, status: 'verified', source: SP8107 },
    rpm: { value: 27130, status: 'verified', source: SP8107 },
    credit: 'NASA SP-8107',
  },
  {
    id: 'j2-o2',
    label: 'J-2 oxygen',
    name: 'J-2 oxygen pump',
    liquid: 'oxygen',
    massFlow: { value: 460.4 * LBM, status: 'verified', source: SP8107 },
    pressureRise: { value: 1075 * PSI, status: 'verified', source: SP8107 },
    power: { value: 2358 * HP, status: 'verified', source: SP8107 },
    rpm: { value: 8753, status: 'verified', source: SP8107 },
    credit: 'NASA SP-8107',
  },
  {
    id: 'rs25-h2',
    label: 'RS-25 hydrogen',
    name: 'RS-25 high-pressure hydrogen pump (1981)',
    liquid: 'hydrogen',
    massFlow: { value: 67, status: 'verified', source: NEWS81 },
    pressureRise: { value: (42817 - 1213) * 1000, status: 'verified', source: NEWS81 },
    power: { value: 46435e3, status: 'verified', source: NEWS81 },
    rpm: { value: 35000, status: 'verified', source: NEWS81 },
    credit: 'NASA, 1981',
  },
  {
    id: 'rs25-o2',
    label: 'RS-25 oxygen',
    name: 'RS-25 high-pressure oxygen pump (1981)',
    liquid: 'oxygen',
    massFlow: { value: 484, status: 'verified', source: NEWS81 },
    pressureRise: { value: (31937 - 2482) * 1000, status: 'verified', source: NEWS81 },
    power: { value: 15643e3, status: 'verified', source: NEWS81 },
    rpm: { value: 29057, status: 'verified', source: NEWS81 },
    credit: 'NASA, 1981',
  },
];

/** RS-25 figures from other documents, for the running text. */
export const RS25 = {
  /** 1981 reference: hydrogen pump inlet and outlet pressure, Pa. */
  fuelInlet: { value: 1213e3, status: 'verified', source: NEWS81 } as Fact,
  fuelOutlet: { value: 42817e3, status: 'verified', source: NEWS81 } as Fact,
  /** Builder's 2024 sheet: 2,994 psia. */
  chamberPressure: { value: 2994 * PSI, status: 'verified', source: L3H } as Fact,
  /** Builder's 2024 sheet: high-pressure turbopump power, 71,140 hp and 23,260 hp. */
  fuelPumpPower2024: { value: 71140 * HP, status: 'verified', source: L3H } as Fact,
  oxPumpPower2024: { value: 23260 * HP, status: 'verified', source: L3H } as Fact,
};

/** F-1 (Saturn V first stage). */
export const F1 = {
  /** Turbine rated at 55,000 bhp (Bilstein, Stages to Saturn, ch. 4). The source's "410,000 W" is wrong; 55,000 hp = 41.0 MW. */
  turbinePower: { value: 55000 * HP, status: 'verified', source: 'Bilstein, Stages to Saturn, NASA SP-4206, ch. 4' } as Fact,
  /** 982 psia (Waking a Giant, 2014). */
  chamberPressure: { value: 982 * PSI, status: 'verified', source: 'NASA MSFC, Waking a Giant (2014)' } as Fact,
  /** Engine mixture ratio, oxidizer to fuel by mass (Waking a Giant, 2014). */
  mixtureRatio: { value: 2.27, status: 'verified', source: 'NASA MSFC, Waking a Giant (2014)' } as Fact,
};

// ------------------------------------------------------------------ tanks

export interface TankMaterial {
  id: 'aluminium' | 'steel';
  name: string;
  /** Upper values in SP-125 p. 335, Pa. */
  yieldStrength: Fact;
  ultimateStrength: Fact;
  /** kg/m³. */
  density: Fact;
}

/**
 * SP-125 p. 335: aluminium alloys 6061-T6, 6066-T6, 2014-T6, yield up to 60,000 psi,
 * ultimate up to 70,000 psi, about 0.1 lb/in³; stainless steels 347, 17-7 PH, PH 15-7 Mo,
 * yield up to 200,000 psi, ultimate up to 220,000 psi, 0.285 lb/in³.
 */
export const TANK_MATERIALS: Record<TankMaterial['id'], TankMaterial> = {
  aluminium: {
    id: 'aluminium',
    name: 'Aluminium alloy',
    yieldStrength: { value: 60000 * PSI, status: 'verified', source: `${SP125}, p. 335` },
    ultimateStrength: { value: 70000 * PSI, status: 'verified', source: `${SP125}, p. 335` },
    density: { value: 0.1 * LB_PER_IN3, status: 'verified', source: `${SP125}, p. 335` },
  },
  steel: {
    id: 'steel',
    name: 'Stainless steel',
    yieldStrength: { value: 200000 * PSI, status: 'verified', source: `${SP125}, p. 335` },
    ultimateStrength: { value: 220000 * PSI, status: 'verified', source: `${SP125}, p. 335` },
    density: { value: 0.285 * LB_PER_IN3, status: 'verified', source: `${SP125}, p. 335` },
  },
};

/** SP-125 p. 328: turbopump-fed booster tanks, 30 to 100 psia. */
export const BOOSTER_TANK_PRESSURE = { value: [30 * PSI, 100 * PSI] as [number, number], status: 'verified' as Status, source: `${SP125}, p. 328` };
/** SP-125 p. 331: pressure-fed upper-stage tanks, 100 to 400 psia. */
export const PRESSURE_FED_TANK_PRESSURE = { value: [100 * PSI, 400 * PSI] as [number, number], status: 'verified' as Status, source: `${SP125}, p. 331` };
/** SP-125 p. 195: overall efficiency of high-head rocket pumps, about 60 to 85 percent. */
export const PUMP_EFFICIENCY_RANGE = { value: [0.6, 0.85] as [number, number], status: 'verified' as Status, source: `${SP125}, p. 195` };
/** SP-125 pp. 210 to 211: an inducer makes about 5 to 20 percent of the pump's head. */
export const INDUCER_SHARE = { value: [0.05, 0.2] as [number, number], status: 'verified' as Status, source: `${SP125}, pp. 210-211` };

// ------------------------------------------------------------------ assumptions of the page's own models

/** A round number for the engine of a family car, W. Not a sourced figure; the page says so. */
export const CAR_ENGINE = 100e3;

/**
 * The illustrative hot gas of experiment 5.1 (dossier 5.4): γ 1.2, 3,500 K, 22 g/mol. Round
 * values of the right size for an oxygen-burning engine, not any real engine.
 */
export const MODEL_GAS = { gamma: 1.2, chamberTemperature: 3500, molarMass: 0.022 };

/** Pump-fed tank pressure in experiment 5.1: 3 bar, inside SP-125's 30 to 100 psia. */
export const PUMP_FED_TANK = 3e5;

/** The engine of experiment 5.1 makes 1 MN at sea level. */
export const MODEL_THRUST = 1e6;

/** Default pump efficiency in the experiments: inside SP-125's 60 to 85 percent. */
export const DEFAULT_EFFICIENCY = 0.75;
