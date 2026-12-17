/**
 * The six cycles of experiment 6.1: what is in each one, what the reader is told about
 * each part, and which figures go with it. The drawing itself is in `diagram.ts`; the
 * figures, with their status and sources, in `facts.ts`.
 */
import { F1_DUMPED, J2, RL10_EARLY, RS25_1981, type Example, type FactId, type Status } from './facts.ts';

export type CycleId = 'pressure' | 'gg' | 'staged' | 'fullflow' | 'expander' | 'electric';

/** Parts of the drawing that can be tapped. */
export type PartId =
  | 'tankF'
  | 'tankO'
  | 'helium'
  | 'pumpF'
  | 'pumpO'
  | 'turbine'
  | 'turbineF'
  | 'turbineO'
  | 'motorF'
  | 'motorO'
  | 'gg'
  | 'preburnerF'
  | 'preburnerO'
  | 'battery'
  | 'jacket'
  | 'chamber'
  | 'nozzle'
  | 'dump';

export interface Card {
  title: string;
  text: string;
  facts?: FactId[];
}

export interface Ratio {
  /** Pump outlet over chamber pressure. */
  value: number;
  engine: string;
  status: Status;
}

export interface Cycle {
  id: CycleId;
  /** On the switch button. */
  short: string;
  name: string;
  drivenBy: string;
  exhaust: string;
  /** What is new compared with the cycle before it in the switcher. */
  changed: string;
  example: Example | null;
  /** Under the tank names; blank where the cycle is drawn without an example engine. */
  propellants: [string, string];
  /** Share of all the propellant thrown away without passing through the main chamber. */
  dumped: number;
  /** Whether the reader can set the dumped share (open cycles). */
  open: boolean;
  ratio: Ratio | null;
  /** Fact shown as a tag beside the main chamber. */
  chamberTag?: { text: string; status: Status };
  /** The oxidizer-side preburner's mixture, where there is one. */
  preburnerO?: 'fuel' | 'ox';
  cards: Partial<Record<PartId, Card>>;
}

const nozzle: Card = {
  title: 'Nozzle',
  text: 'Turns the pressure and heat of the gas into speed, as in chapter 4.',
};

const tankNote = 'With pumps, the tanks need only enough pressure to feed the pumps without the liquid boiling at their inlets.';

export const CYCLES: Cycle[] = [
  {
    id: 'pressure',
    short: 'Pressure-fed',
    name: 'Pressure-fed',
    drivenBy: 'Nothing: there are no pumps. Helium at high pressure pushes both propellants out of their tanks.',
    exhaust: 'There is no turbine gas. Only the helium left in the tanks is wasted.',
    changed: 'The starting point: no pumps and no turbine at all.',
    example: null,
    propellants: ['', ''],
    dumped: 0,
    open: false,
    ratio: null,
    cards: {
      helium: {
        title: 'Helium bottle',
        text: 'Gas stored at a pressure well above the tanks. It flows into the tanks as they empty and keeps them above the chamber pressure.',
      },
      tankF: { title: 'Fuel tank', text: 'It must hold more than the chamber pressure, so its walls are thick and heavy (chapter 5).', facts: ['pf-tanks', 'booster-tanks'] },
      tankO: { title: 'Oxidizer tank', text: 'Like the fuel tank, it must be at a higher pressure than the chamber.', facts: ['pf-tanks'] },
      chamber: { title: 'Main chamber', text: 'Fed straight from the tanks, so its pressure must stay below theirs. That keeps it low.' },
      nozzle,
    },
  },
  {
    id: 'gg',
    short: 'Gas generator',
    name: 'Gas generator',
    drivenBy: 'A small side chamber, the gas generator, burning a few percent of the propellant with far too much fuel.',
    exhaust: 'Overboard, without passing through the main chamber. On the F-1 it was spread over the nozzle extension as a cooling film.',
    changed: 'Pumps on one shaft with a turbine, and a gas generator to drive it.',
    example: { name: 'F-1, Saturn V first stage', status: 'verified' },
    propellants: ['kerosene', 'oxygen'],
    dumped: F1_DUMPED.value,
    open: true,
    ratio: { value: J2.pumpRatio.value, engine: 'J-2', status: J2.pumpRatio.status },
    chamberTag: { text: '6.77 MPa', status: 'verified' },
    cards: {
      tankF: { title: 'Fuel tank (kerosene)', text: tankNote, facts: ['booster-tanks'] },
      tankO: { title: 'Oxidizer tank (liquid oxygen)', text: tankNote },
      pumpF: { title: 'Fuel pump', text: 'Driven by the turbine, on the same shaft as the oxidizer pump.', facts: ['f1-pumps'] },
      pumpO: { title: 'Oxidizer pump', text: 'On the same shaft as the fuel pump and the turbine.', facts: ['f1-pumps'] },
      turbine: { title: 'Turbine', text: 'Spun by the gas generator\'s gas. Its exhaust goes overboard, so it can expand the gas a long way and take a lot of work from each kilogram.', facts: ['f1-turbine', 'j2-turbine-ratio'] },
      gg: { title: 'Gas generator', text: 'Burns a trickle of fuel and oxidizer at a fuel-rich mixture, so that the gas comes out cool enough for the turbine blades.', facts: ['f1-gg-exhaust'] },
      dump: {
        title: 'Turbine exhaust',
        text: 'Its pressure was spent in the turbine, so it could not get into the main chamber. The F-1 led it into the nozzle extension, where it cooled the wall and left with the plume.',
        facts: ['f1-dumped', 'f1-nozzle'],
      },
      chamber: { title: 'Main chamber', text: 'The pumps need only beat this pressure by enough to push through the valves, cooling passages and injector.', facts: ['f1-chamber', 'f1-flow', 'j2-ratio'] },
      nozzle: { title: 'Nozzle and extension', text: nozzle.text, facts: ['f1-nozzle'] },
    },
  },
  {
    id: 'staged',
    short: 'Staged combustion',
    name: 'Staged combustion',
    drivenBy: 'Two preburners, both fuel-rich, each driving its own turbopump.',
    exhaust: 'Into the main chamber, where it burns with the rest of the oxygen. Nothing is thrown away.',
    changed: 'The side chambers become preburners, and their gas goes on into the main chamber instead of overboard.',
    example: { name: 'RS-25, Space Shuttle main engine', status: 'verified' },
    propellants: ['hydrogen', 'oxygen'],
    dumped: 0,
    open: false,
    ratio: { value: RS25_1981.fuelPumpOutlet.value / RS25_1981.chamberPressure.value, engine: 'RS-25', status: 'derived' },
    chamberTag: { text: '20.6 MPa', status: 'verified' },
    preburnerO: 'fuel',
    cards: {
      tankF: { title: 'Hydrogen tank', text: 'The RS-25 has low-pressure boost pumps between the tanks and the main pumps. They are left out of this drawing.' },
      tankO: { title: 'Oxygen tank', text: 'The boost pumps are left out here too.' },
      pumpF: { title: 'Hydrogen pump', text: 'It must deliver far more than the chamber pressure: the gas still has to get through a preburner and a turbine on its way to the chamber.', facts: ['rs25-fuel-pump-1981', 'rs25-fuel-pump-power', 'rs25-ratio'] },
      pumpO: { title: 'Oxygen pump', text: 'Most of its oxygen goes straight to the main injector; a little feeds the preburners.', facts: ['rs25-ox-pump-1981', 'rs25-ox-pump-power', 'rs25-flows'] },
      preburnerF: { title: 'Fuel preburner', text: 'Burns hydrogen with a little oxygen. Its gas drives the hydrogen pump\'s turbine.', facts: ['rs25-preburners'] },
      preburnerO: { title: 'Oxidizer preburner', text: 'Also fuel-rich: it is named for the pump it drives, the oxygen pump. Hot hydrogen-rich gas is gentle on metal.', facts: ['rs25-preburners'] },
      turbineF: { title: 'Hydrogen pump turbine', text: 'Its exhaust must still be above chamber pressure to get into the main injector, so it works across a small pressure ratio.', facts: ['sc-twice'] },
      turbineO: { title: 'Oxygen pump turbine', text: 'Driven by fuel-rich gas, next to a pump full of liquid oxygen: a seal on the shaft keeps the two apart.' },
      chamber: { title: 'Main chamber', text: 'Here the fuel-rich turbine gas meets the rest of the oxygen and burns completely.', facts: ['rs25-chamber', 'rs25-chamber-1981', 'rs25-chamber-temp'] },
      nozzle: { title: 'Nozzle', text: nozzle.text, facts: ['rs25-area-ratio'] },
    },
  },
  {
    id: 'fullflow',
    short: 'Full flow',
    name: 'Full-flow staged combustion',
    drivenBy: 'A fuel-rich preburner drives the fuel pump; an oxygen-rich one drives the oxygen pump. All the propellant passes through a turbine.',
    exhaust: 'Into the main chamber, as two hot gases. Nothing is thrown away.',
    changed: 'The oxidizer preburner now takes all the oxygen and runs oxygen-rich.',
    example: { name: 'Raptor, SpaceX', status: 'verified' },
    propellants: ['methane', 'oxygen'],
    dumped: 0,
    open: false,
    ratio: null,
    chamberTag: { text: '330–350 bar\nSpaceX says', status: 'verified' },
    preburnerO: 'ox',
    cards: {
      tankF: { title: 'Methane tank', text: tankNote, facts: ['raptor-cycle'] },
      tankO: { title: 'Oxygen tank', text: tankNote },
      pumpF: { title: 'Methane pump', text: 'SpaceX has not published its pump pressures.' },
      pumpO: { title: 'Oxygen pump', text: 'All of its oxygen goes through the oxygen-rich preburner and turbine.' },
      preburnerF: { title: 'Fuel-rich preburner', text: 'Takes all the methane and a little oxygen. Its gas drives the methane pump\'s turbine.', facts: ['raptor-cycle'] },
      preburnerO: { title: 'Oxygen-rich preburner', text: 'Takes all the oxygen and a little methane. Hot oxygen-rich gas attacks most metals, so this side needs special materials.' },
      turbineF: { title: 'Methane pump turbine', text: 'Driven by methane-rich gas, next to a pump full of methane. No seal has to keep oxygen away from fuel.' },
      turbineO: { title: 'Oxygen pump turbine', text: 'Driven by oxygen-rich gas, next to a pump full of oxygen. With all the propellant to share the work, the turbines can run cooler.' },
      chamber: { title: 'Main chamber', text: 'Both streams arrive as gas, and gas meeting gas mixes and burns quickly. SpaceX\'s statements on the pressure:', facts: ['raptor-350', 'raptor-330'] },
      nozzle,
    },
  },
  {
    id: 'expander',
    short: 'Expander',
    name: 'Expander',
    drivenBy: 'Hydrogen warmed in the cooling jacket around the chamber. No combustion at all.',
    exhaust: 'Into the main chamber. Nothing is thrown away.',
    changed: 'No preburner: heat soaking through the chamber wall drives the turbine.',
    example: { name: 'RL10, an upper-stage engine', status: 'verified' },
    propellants: ['hydrogen', 'oxygen'],
    dumped: 0,
    open: false,
    ratio: { value: RL10_EARLY.pumpRatio.value, engine: 'RL10', status: RL10_EARLY.pumpRatio.status },
    chamberTag: { text: '2.76 MPa', status: 'verified' },
    cards: {
      tankF: { title: 'Hydrogen tank', text: tankNote },
      tankO: { title: 'Oxygen tank', text: tankNote },
      pumpF: { title: 'Hydrogen pump', text: 'Its hydrogen goes through the cooling jacket and the turbine before it reaches the chamber.', facts: ['rl10-ratio', 'rl10-turbopump'] },
      pumpO: { title: 'Oxygen pump', text: 'Geared to the same turbine as the hydrogen pump.', facts: ['rl10-turbopump'] },
      jacket: { title: 'Cooling jacket', text: 'Cold liquid hydrogen flows through passages in the chamber wall, keeps the wall alive, and leaves as warm gas at high pressure. Chapter 7 is about this wall.' },
      turbine: { title: 'Turbine', text: 'Driven by warm hydrogen, not by burning gas: a gentle life for the blades. Its exhaust must still get into the chamber, so it can only take a small pressure drop.', facts: ['rl10-turbine-ratio', 'j2-turbine-ratio'] },
      chamber: { title: 'Main chamber', text: 'The heat its wall gives the hydrogen is all the turbine gets. A bigger engine has less wall for each kilogram of propellant, so a closed expander runs out of turbine power as it grows.', facts: ['rl10-ratio', 'rl10-thrust', 'rl10-isp'] },
      nozzle: { title: 'Nozzle', text: nozzle.text, facts: ['rl10-extension'] },
    },
  },
  {
    id: 'electric',
    short: 'Electric',
    name: 'Electric pumps',
    drivenBy: 'Electric motors, one for each pump, fed by a battery.',
    exhaust: 'There is no turbine gas. Nothing is thrown away, but the flat battery is carried to the end of the burn.',
    changed: 'Motors and a battery take the place of the turbines and preburners.',
    example: { name: 'Rutherford, Rocket Lab', status: 'recalled' },
    propellants: ['', ''],
    dumped: 0,
    open: false,
    ratio: null,
    cards: {
      tankF: { title: 'Fuel tank', text: tankNote },
      tankO: { title: 'Oxidizer tank', text: tankNote },
      pumpF: { title: 'Fuel pump', text: 'The same kind of pump, now turned by a motor.' },
      pumpO: { title: 'Oxidizer pump', text: 'Turned by its own motor.' },
      motorF: { title: 'Electric motor', text: 'No hot gas anywhere near the pumps, and nothing to light before they spin.' },
      motorO: { title: 'Electric motor', text: 'One for each pump, so each can run at its own speed.' },
      battery: {
        title: 'Battery',
        text: 'It must hold the pumps\' power for the whole burn. A turbine\'s propellant is used up as it works; a battery\'s mass stays on board when it is flat. That cost grows with the pumps\' power and the length of the burn.',
      },
      chamber: { title: 'Main chamber', text: 'Fed by the pumps; all the propellant burns here.' },
      nozzle,
    },
  },
];

export const cycleById = (id: CycleId): Cycle => CYCLES.find((cycle) => cycle.id === id)!;
