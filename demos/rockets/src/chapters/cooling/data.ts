/**
 * Every real-world figure used in chapter 7, with its status and source.
 *
 * Status follows the research dossier (docs/research/part-2-engine-engineering.md, ch. 7)
 * and docs/research/verified-addendum.md, which wins where the two overlap:
 *   verified    read in the primary document
 *   derived     computed from verified figures (the computation is in the comment)
 *   recalled    known from the named document but not re-read: never shown
 *   unverified  no primary source: never shown
 *
 * The page shows only `verified` and `derived` entries (`shown()`). A wall material is
 * offered in the experiments only when both its conductivity and its temperature limit can
 * be shown, so flipping a status here is all it takes to add one.
 */

export type Status = 'verified' | 'derived' | 'recalled' | 'unverified';

export interface Fact<T = number> {
  value: T;
  status: Status;
  source: string;
}

export const shown = (fact: { status: Status }): boolean => fact.status === 'verified' || fact.status === 'derived';

const BTU = 1055.056; // joules
const INCH = 0.0254; // metres
const RANKINE = 5 / 9; // kelvin per degree Rankine
export const celsius = (kelvin: number): number => kelvin - 273.15;
const fromCelsius = (c: number): number => c + 273.15;
const fromFahrenheit = (f: number): number => ((f - 32) * 5) / 9 + 273.15;

const SP125 = 'Huzel and Huang, NASA SP-125 (1967)';
const ELLIS = 'Ellis, GRCop-84, NASA/TM-2005-213566';
const ELLIS_KELLER = 'Ellis and Keller, Thermophysical Properties of GRCop-84, NASA/CR-2000-210055';
const GRADL = 'Gradl et al., GRCop-42 Development and Hot-fire Testing (2019)';
const NARLOY = 'NASA TP, Conventionally Cast and Forged Copper Alloy for High-Heat-Flux Thrust Chambers, NTRS 19870007469';

// ------------------------------------------------------------------ wall materials

export interface WallMaterial {
  id: string;
  name: string;
  /** Short label for buttons. */
  short: string;
  /** Thermal conductivity used by the model, W/(m·K). */
  conductivity: Fact;
  /** The range the source gives, for the text, W/(m·K). */
  conductivityRange?: Fact<[number, number]>;
  /** Hot-face temperature the material is used or demonstrated to, K. */
  limit: Fact;
  /** What the limit is, in a few words, for the plate. */
  limitMeaning: string;
}

export const MATERIALS: WallMaterial[] = [
  {
    id: 'grcop84',
    name: 'GRCop-84 copper alloy',
    short: 'GRCop-84',
    // Ellis: 305 to 320 W/m·K over a liner's operating range; the model takes the lower end.
    conductivity: { value: 305, status: 'verified', source: ELLIS },
    conductivityRange: { value: [305, 320], status: 'verified', source: ELLIS },
    // "usable for high-heat-flux applications up to about 700 °C"
    limit: { value: fromCelsius(700), status: 'verified', source: ELLIS },
    limitMeaning: 'usable to about 700 °C',
  },
  {
    id: 'grcop42',
    name: 'GRCop-42 copper alloy',
    short: 'GRCop-42',
    // 5 to 8 percent above GRCop-84 (Gradl et al.): 305 × 1.05 = 320 at the lower end.
    conductivity: { value: 305 * 1.05, status: 'derived', source: `${GRADL}; ${ELLIS}` },
    conductivityRange: { value: [305 * 1.05, 320 * 1.08], status: 'derived', source: `${GRADL}; ${ELLIS}` },
    // Sustained peak wall temperatures up to 1,340 °F (727 °C) demonstrated.
    limit: { value: fromFahrenheit(1340), status: 'verified', source: GRADL },
    limitMeaning: 'run to 727 °C in tests',
  },
  {
    id: 'tube',
    name: '1960s tube alloy (SP-125 example)',
    short: 'Tube alloy',
    // SP-125's hydrogen example engine (A-2) at the throat: q 31.2 MW/m² through a 0.008 in
    // wall from 1,600 °R to 1,204 °R, so k = q·t/ΔT = 31.2e6 × 0.203e-3 / 220 = 28.8 W/m·K.
    // The handbook's numbers are verified; the conductivity is derived from them.
    conductivity: { value: 28.8, status: 'derived', source: `${SP125}, pp. 111-112` },
    // SP-125 p. 105: metal hot-gas walls are limited to about 1,500 to 1,800 °F; the lower end.
    limit: { value: fromFahrenheit(1500), status: 'verified', source: `${SP125}, p. 105` },
    limitMeaning: 'SP-125: metal walls to about 1,500 °F',
  },
  {
    id: 'copper',
    name: 'Pure copper',
    short: 'Copper',
    conductivity: { value: 397, status: 'verified', source: ELLIS_KELLER },
    // Melting point 1,357.77 K (ITS-90 copper point) is recalled, and pure copper softens
    // long before it melts; no verified working limit. Hidden until one is checked.
    limit: { value: 1357.77, status: 'recalled', source: 'ITS-90 text, NIST (not re-read)' },
    limitMeaning: 'melting point',
  },
  {
    id: 'narloy',
    name: 'NARloy-Z copper alloy',
    short: 'NARloy-Z',
    conductivity: { value: 300, status: 'recalled', source: `${NARLOY} (not re-read)` },
    limit: { value: 800, status: 'recalled', source: 'Halchak et al., NTRS 20160008869 (not read)' },
    limitMeaning: 'practical hot-wall limit',
  },
  {
    id: 'inconel718',
    name: 'Inconel 718 nickel alloy',
    short: 'Inconel 718',
    conductivity: { value: 20, status: 'recalled', source: 'Special Metals data sheet (not fetched)' },
    limit: { value: 1000, status: 'recalled', source: 'Special Metals data sheet (not fetched)' },
    limitMeaning: 'practical hot-wall limit',
  },
  {
    id: 'stainless',
    name: 'Stainless steel',
    short: 'Steel',
    conductivity: { value: 20, status: 'recalled', source: 'dossier 7.4 (no source read)' },
    limit: { value: 1000, status: 'unverified', source: 'none' },
    limitMeaning: 'practical hot-wall limit',
  },
];

/** The materials the page may offer: conductivity and limit both printable. */
export const shownMaterials = (): WallMaterial[] => MATERIALS.filter((m) => shown(m.conductivity) && shown(m.limit));

export const PURE_COPPER_CONDUCTIVITY = MATERIALS.find((m) => m.id === 'copper')!.conductivity;

/** GRCop-84 in a typical hydrogen-fuelled engine: hot wall at 400 to 600 °C (Ellis). */
export const GRCOP_HOT_WALL_IN_SERVICE = { value: [fromCelsius(400), fromCelsius(600)] as [number, number], status: 'verified' as Status, source: ELLIS };

// ------------------------------------------------------------------ heat flux, measured and worked

const BTU_IN2_S = BTU / (INCH * INCH); // W/m² in one Btu/(in²·s)
const BTU_IN2_S_F = BTU_IN2_S * 1.8; // W/(m²·K) in one Btu/(in²·s·°F)

export const HEAT_FLUX = {
  /** NASA TP-3431: SSME-class chambers, 100 Btu/in²·s at the throat, gas at 3,315 °C and 20 MPa. */
  ssmeThroat: { value: 100 * BTU_IN2_S, status: 'verified', source: 'NASA TP-3431 (1994)' } as Fact,
  /** SP-125 p. 98: typical chamber heat flux 0.5 to 50 Btu/in²·s. */
  typical: { value: [0.5 * BTU_IN2_S, 50 * BTU_IN2_S] as [number, number], status: 'verified', source: `${SP125}, p. 98` } as Fact<[number, number]>,
  /** SP-125 example engine A-1 (oxygen and kerosene) at the throat, 3.00 Btu/in²·s. */
  keroseneExample: { value: 3.0 * BTU_IN2_S, status: 'verified', source: `${SP125}, p. 110` } as Fact,
  /** SP-125 example engine A-2 (oxygen and hydrogen) at the throat, 19.10 Btu/in²·s. */
  hydrogenExample: { value: 19.1 * BTU_IN2_S, status: 'verified', source: `${SP125}, p. 112` } as Fact,
};

/** SP-125's hydrogen example engine (A-2) at the throat, pp. 104, 111-112. All verified. */
export const SP125_A2 = {
  gasTemperature: { value: 5270 * RANKINE, status: 'verified', source: `${SP125}, p. 111` } as Fact,
  hotFace: { value: 1600 * RANKINE, status: 'verified', source: `${SP125}, p. 112` } as Fact,
  coldFace: { value: 1204 * RANKINE, status: 'verified', source: `${SP125}, p. 112` } as Fact,
  coolant: { value: 135 * RANKINE, status: 'verified', source: `${SP125}, p. 112` } as Fact,
  gasSide: { value: 0.0052 * BTU_IN2_S_F, status: 'verified', source: `${SP125}, p. 104` } as Fact,
  wall: { value: 0.008 * INCH, status: 'verified', source: `${SP125}, p. 112` } as Fact,
  heatFlux: { value: 19.1 * BTU_IN2_S, status: 'verified', source: `${SP125}, p. 112` } as Fact,
};

/** SP-125 kerosene example (A-1) gas-side coefficient with soot and clean, p. 102. */
export const SP125_A1_SOOT = {
  sooted: { value: 0.00067 * BTU_IN2_S_F, status: 'verified', source: `${SP125}, p. 102` } as Fact,
  clean: { value: 0.0027 * BTU_IN2_S_F, status: 'verified', source: `${SP125}, p. 102` } as Fact,
};

/** SP-125 pp. 115-117: film-cooling efficiency, liquid films about 30 to 70 percent. */
export const FILM_EFFICIENCY = { value: [0.3, 0.7] as [number, number], status: 'verified' as Status, source: `${SP125}, pp. 115-117` };

/** RS-25 gas: "temperatures exceeding 6,000 degrees Fahrenheit (3,315 degrees Celsius)". */
export const RS25_GAS = { value: fromCelsius(3315), status: 'verified' as Status, source: 'NASA, SSME Enhancements fact sheet' };

// ------------------------------------------------------------------ the page's own model settings

/**
 * Illustrative settings of the wall experiment (dossier 7.4). Not a particular engine:
 * round values of the right size for a modern hydrogen-cooled chamber at the throat.
 */
export const MODEL = {
  /** Gas temperature at the wall without film cooling, K. Below the RS-25's 3,588 K. */
  gasTemperature: 3500,
  /** Coolant temperature, K (hydrogen warmed on its way along the channels). */
  coolantTemperature: 150,
  /** Gas-side coefficient at the throat, W/(m²·K). */
  gasSide: 30000,
  /** Coolant-side coefficient at the design flow, W/(m²·K). */
  coolantSide: 150000,
  /** Wall thickness, m. */
  wall: 0.7e-3,
};
