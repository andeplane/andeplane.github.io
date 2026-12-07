/**
 * Experiment 8.2: Merlin and Raptor, choice by choice. Each row is one design choice:
 * what each engine does, and, when opened, what that buys and what it costs, with the
 * chapter it comes from. Figures come from engines.ts; every statement here is backed by
 * a verified source (numbers in brackets are the page's sources list) or is physics from
 * earlier chapters.
 */
import { fixed } from '../../ui/format.ts';
import { RAPTOR1_INSTALLED, RAPTOR3_INSTALLED, RAPTOR_2026_PRESSURE, SOURCES, THROTTLE, engine, shown, type SourceId } from './engines.ts';

const cite = (...ids: SourceId[]): string =>
  `<sup class="cite">${ids.map((id) => `<a href="#src-${SOURCES[id]}">${SOURCES[id]}</a>`).join(', ')}</sup>`;

/** Whole numbers with commas, as in the running text. */
export const commas = (value: number, decimals = 0): string => fixed(value, decimals).replace(/\u202f/g, ',');
const kN = (newtons: number | null): string => (newtons === null ? '–' : `${commas(newtons / 1e3)}\u00a0kN`);
const bar = (pascal: number | null): string => (pascal === null ? '–' : `${commas(pascal / 1e5)}\u00a0bar`);
const kg = (fact: { value: number | null }): string => `${commas(fact.value ?? NaN)}\u00a0kg`;

export interface CardCell {
  /** HTML. */
  text: string;
  /** Second line: who says so, or a qualifier. HTML. */
  small?: string;
  /** Nothing published: shown in a muted style. */
  missing?: boolean;
}

export interface CardRow {
  id: string;
  label: string;
  merlin: CardCell;
  raptor: CardCell;
  /** Opened panel: three paragraphs of HTML. */
  whyMerlin: string;
  whyRaptor: string;
  both: string;
}

const merlin = engine('merlin1d');
const raptor2 = engine('raptor2');
const raptor3 = engine('raptor3');
const mvac = engine('mvac');
const rvac = engine('rvac');
const merlinThrust = merlin.thrust[0].value;
const merlinMin = THROTTLE.merlin1dMin.value;
const share = merlinThrust && merlinMin ? fixed((100 * merlinMin) / merlinThrust, 0) : '–';
const rvacIsp = rvac.ispVacuum[0];

export const CARD_ROWS: CardRow[] = [
  {
    id: 'propellant',
    label: 'Propellant',
    merlin: { text: 'Kerosene (RP-1) and liquid oxygen', small: `SpaceX, 2025 ${cite('fug')}` },
    raptor: { text: 'Methane and liquid oxygen', small: `SpaceX, 2019 ${cite('cyclePost2019')}` },
    whyMerlin:
      '<b>Buys</b><p>A dense fuel, 810 kg per cubic metre, that stays liquid at room temperature, so the tanks are compact and easy to handle.</p><b>Costs</b><p>Heavier exhaust molecules, so a slower exhaust. Soot on hot walls and deposits in hot cooling channels, which matter when an engine flies again and again.</p>',
    whyRaptor:
      '<b>Buys</b><p>More water vapour and less carbon dioxide in the exhaust, so a lighter gas and a faster exhaust. It boils at 111.67 K, close to oxygen’s 90.19 K, so both tanks are cold in the same way.</p><b>Costs</b><p>At 420 kg per cubic metre the fuel tank must be about twice as big for the same mass, and kept cold.</p>',
    both: `Hot and light makes fast exhaust: <a href="~/combustion/">chapter 3</a>. Soot and coking: <a href="~/cooling/">chapter 7</a>. ${cite('nistBoiling', 'nasaDensities')}`,
  },
  {
    id: 'cycle',
    label: 'Driving the pumps',
    merlin: { text: 'Gas generator: a small stream burns, spins the turbine and is dumped', small: `SpaceX, 2025 ${cite('fug')}` },
    raptor: { text: 'Full-flow staged combustion: two preburners, all propellant through the turbines', small: `SpaceX, 2019; Musk, 2026 ${cite('cyclePost2019', 'musk330bar2026')}` },
    whyMerlin:
      '<b>Buys</b><p>Simplicity. The turbine never sits at the main chamber’s pressure, and pump and chamber barely depend on each other.</p><b>Costs</b><p>The turbine gas is thrown overboard without passing through the main chamber, so the turbine power you can afford, and with it the chamber pressure, is limited.</p>',
    whyRaptor:
      '<b>Buys</b><p>Nothing is thrown away. Each turbine gets all of its propellant, so it can run cooler for the same power, and each pump is driven by gas made mostly of the propellant it pumps.</p><b>Costs</b><p>Two preburners, one of them full of hot oxygen-rich gas that attacks metal, and every part at very high pressure.</p>',
    both: 'What drives the turbine, and where its gas goes: <a href="~/cycles/">chapter 6</a>.',
  },
  {
    id: 'pressure',
    label: 'Chamber pressure',
    merlin: { text: 'Not published', small: `not in SpaceX’s user’s guide ${cite('fug')}`, missing: true },
    raptor: {
      text: `${bar(raptor2.chamberPressure[0].value)} (Raptor 2), ${bar(raptor3.chamberPressure[0].value)} in a Raptor 3 test, ${shown(RAPTOR_2026_PRESSURE) ? bar(RAPTOR_2026_PRESSURE.value) : '–'} in 2026`,
      small: `Musk, 2022, 2023, 2026: builder’s claims ${cite('musk300bar', 'musk350bar', 'musk330bar2026')}`,
    },
    whyMerlin:
      '<b>Note</b><p>SpaceX does not publish it. In a gas-generator engine every extra bar of chamber pressure needs more turbine power, paid for with propellant that is thrown overboard, so the design leans toward moderate pressure, moderate pump power and a moderate heat load.</p>',
    whyRaptor:
      '<b>Buys</b><p>Thrust is chamber pressure times throat area times the nozzle’s factor, so more pressure means more thrust from the same throat, more engines under one booster, and a sea-level bell that can expand the gas further before it meets the air.</p><b>Costs</b><p>Far more pump power, and more heat into every wall.</p>',
    both: 'Why pumps, and how much power: <a href="~/pumps/">chapter 5</a>. The heat: <a href="~/cooling/">chapter 7</a>.',
  },
  {
    id: 'cooling',
    label: 'Cooling',
    merlin: { text: 'Fuel flows through channels milled into a copper-alloy liner', small: `SpaceX, 2025 ${cite('fug')}` },
    raptor: { text: 'Propellant cools the exposed parts; no heat shield around the engine', small: `Musk, 2024 ${cite('muskRegen2024', 'muskHeatShield2024')}` },
    whyMerlin: '<b>Buys</b><p>A proven way to keep the chamber below its melting point, with fuel that has to flow to the injector anyway.</p><b>Costs</b><p>Hot kerosene can leave deposits in the channels.</p>',
    whyRaptor: `<b>Buys</b><p>Raptor 3 carries its secondary plumbing inside the engine, so the vehicle needs no heat shield or fire suppression around it: ${kg(RAPTOR3_INSTALLED)} with everything the vehicle carries for it, against ${kg(RAPTOR1_INSTALLED)} for Raptor 1.</p><b>Costs</b><p>A more intricate engine body, with more of its parts cooled by propellant.</p>`,
    both: `Regenerative cooling: <a href="~/cooling/">chapter 7</a>. ${cite('raptor3Post', 'raptorVersionsPost')}`,
  },
  {
    id: 'injector',
    label: 'Injector and ignition',
    merlin: { text: 'A pintle injector; TEA-TEB igniters on Merlin Vacuum', small: `SpaceX, 2025 ${cite('fug')}` },
    raptor: { text: 'Not published', small: 'no primary source found', missing: true },
    whyMerlin:
      '<b>Buys</b><p>A single central post that sprays propellant outward in a sheet. SpaceX says it gives inherent combustion stability. TEA-TEB burns on contact with oxygen, so the engine can relight without a spark.</p><b>Costs</b><p>A fluid that ignites in air has to be carried, and handled with care.</p>',
    whyRaptor: '<b>Note</b><p>SpaceX has not published how Raptor injects or lights its propellants, so this page does not guess.</p>',
    both: 'Injectors, ignition and combustion instability: <a href="~/cooling/">chapter 7</a>.',
  },
  {
    id: 'throttle',
    label: 'Throttle range',
    merlin: { text: `${kN(merlinThrust)} down to ${kN(merlinMin)} at sea level, ${share}%`, small: `SpaceX, 2025 ${cite('fug')}` },
    raptor: { text: 'Not published', small: 'no range given by SpaceX', missing: true },
    whyMerlin: '<b>Buys</b><p>One engine can land a nearly empty booster, as long as the burn brings speed and height to zero together.</p><b>Costs</b><p>Lower down the range the air takes a larger share of the thrust, and the exit pressure falls toward the point where the flow leaves the wall.</p>',
    whyRaptor: '<b>Note</b><p>Super Heavy also sets its thrust by how many engines it lights: its landing burn on flight 14 ran on 11 engines, then 5, then 3.</p>',
    both: `See it in experiment 8.3 below. ${cite('flight14')}`,
  },
  {
    id: 'vacuum',
    label: 'Vacuum version',
    merlin: { text: `Merlin Vacuum: 165:1 nozzle, ${kN(mvac.thrust[0].value)} in vacuum`, small: `SpaceX, 2025 ${cite('fug')}` },
    raptor: {
      text: shown(rvacIsp) && rvacIsp.value !== null ? `Raptor Vacuum: ${fixed(rvacIsp.value, 0)}\u00a0s; thrust not published` : 'Raptor Vacuum: not published',
      small: `Musk, 2021: builder’s claim ${cite('muskRvac2021')}`,
    },
    whyMerlin: '<b>Buys</b><p>The same chamber with a bell 165 times the throat area turns more of the heat into speed where there is no air.</p><b>Costs</b><p>At sea level that bell would tear its flow off the wall.</p>',
    whyRaptor: '<b>Buys</b><p>The same idea: Starship carries three vacuum Raptors beside three sea-level ones.</p><b>Costs</b><p>Two kinds of engine to build and test.</p>',
    both: `Why the bell is shaped as it is: <a href="~/nozzle/">chapter 4</a>. ${cite('flight14')}`,
  },
];
