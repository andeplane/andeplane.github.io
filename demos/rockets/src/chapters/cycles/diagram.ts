/**
 * The plumbing diagram of experiment 6.1, drawn as SVG.
 *
 * One engine, laid out tall so that it reads at 320 px: tanks at the top, pumps and
 * turbines on a shaft below them, the gas generator or preburners above the turbines,
 * the chamber and nozzle at the bottom. Every part keeps its place from cycle to cycle;
 * switching cycles only fades parts and pipes in and out, so the reader sees what
 * changed. Flow is shown by dashes moving along each pipe (`stroke-dashoffset`), paused
 * on request and for readers who ask for reduced motion.
 *
 * Coordinates are in a 360 × 556 view box. At 320 CSS pixels wide that is a scale of
 * 0.89, so text is set at 12.5 units (11 px) and every tap target is at least 52 units
 * (46 px) square.
 */
import { STAGE, alpha, heat } from '../../ui/palette.ts';
import type { CycleId, PartId } from './cycles.ts';

const NS = 'http://www.w3.org/2000/svg';
export const VIEW = { w: 360, h: 556 };

type Attrs = Record<string, string | number>;
function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, parent?: Element): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  parent?.append(node);
  return node;
}

// ------------------------------------------------------------------- geometry

const CX = 180;
const TANK = { y: 12, w: 80, h: 88 };
const TANK_F = 50;
const TANK_O = 310;
const SHAFT_Y = 152;
const PUMP_R = 19;
const SLOT_Y = 72;
const INJECTOR = { x0: 148, x1: 212, y0: 280, y1: 294 };
const THROAT_Y = 372;
const EXIT_Y = 482;

/** Half-width of the chamber and nozzle at height y: chamber, cosine converging section, bell. */
export function halfWidth(y: number): number {
  if (y <= 336) return 30;
  if (y <= THROAT_Y) {
    const t = (y - 336) / (THROAT_Y - 336);
    return 12 + 18 * (0.5 + 0.5 * Math.cos(Math.PI * t));
  }
  const t = Math.min(1, (y - THROAT_Y) / (EXIT_Y - THROAT_Y));
  return 12 + 62 * (1 - (1 - t) * (1 - t));
}

/** Orthogonal path through points, with rounded corners. */
function route(points: [number, number][], radius = 9): string {
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    if (i === points.length - 1) {
      d += ` L ${x} ${y}`;
      break;
    }
    const [px, py] = points[i - 1];
    const [nx, ny] = points[i + 1];
    const inLength = Math.hypot(x - px, y - py);
    const outLength = Math.hypot(nx - x, ny - y);
    const r = Math.min(radius, inLength / 2, outLength / 2);
    const ax = x - ((x - px) / inLength) * r;
    const ay = y - ((y - py) / inLength) * r;
    const bx = x + ((nx - x) / outLength) * r;
    const by = y + ((ny - y) / outLength) * r;
    d += ` L ${ax} ${ay} Q ${x} ${y} ${bx} ${by}`;
  }
  return d;
}

const wallPath = (side: -1 | 1, from: number, to: number, inset = 0): string => {
  const points: string[] = [];
  const step = from < to ? 3 : -3;
  for (let y = from; step > 0 ? y <= to : y >= to; y += step) {
    points.push(`${(CX + side * (halfWidth(y) - inset)).toFixed(2)} ${y}`);
  }
  return `M ${points.join(' L ')}`;
};

// --------------------------------------------------------------------- fluids

export type Fluid = 'LF' | 'LO' | 'GF' | 'HGF' | 'HGO' | 'HE' | 'EL' | 'CG';

interface FluidStyle {
  edge: string;
  core?: string;
  dash: string;
  gas: boolean;
}

const DARK = alpha(STAGE.bg, 0.55);
const FLUIDS: Record<Fluid, FluidStyle> = {
  LF: { edge: STAGE.fuel, dash: DARK, gas: false },
  LO: { edge: STAGE.ox, dash: DARK, gas: false },
  GF: { edge: STAGE.fuel, core: '#2c1a17', dash: alpha(STAGE.fuel, 0.9), gas: true },
  HGF: { edge: STAGE.fuel, core: STAGE.hot, dash: DARK, gas: true },
  HGO: { edge: STAGE.ox, core: STAGE.hot, dash: DARK, gas: true },
  HE: { edge: STAGE.metalLight, dash: DARK, gas: true },
  EL: { edge: STAGE.ink, dash: STAGE.bg, gas: true },
  CG: { edge: STAGE.hot, dash: DARK, gas: true },
};

/** What the legend calls each fluid. */
export const FLUID_NAMES: Record<Fluid, string> = {
  LF: 'Liquid fuel',
  LO: 'Liquid oxidizer',
  GF: 'Warm hydrogen gas',
  HGF: 'Hot gas, fuel-rich',
  HGO: 'Hot gas, oxygen-rich',
  HE: 'Helium',
  EL: 'Electric power',
  CG: 'Burning gas and exhaust',
};

type Size = 'main' | 'small';
const WIDTH: Record<Size, { edge: number; core: number }> = {
  main: { edge: 7, core: 3.4 },
  small: { edge: 4, core: 1.8 },
};

// ---------------------------------------------------------------------- pipes

interface PipeSpec {
  d: string;
  fluid: Fluid;
  size?: Size;
  cycles: CycleId[];
  /** No direction arrow (very short pipes). */
  plain?: boolean;
}

const ALL: CycleId[] = ['pressure', 'gg', 'staged', 'fullflow', 'expander', 'electric'];
const PUMPED: CycleId[] = ['gg', 'staged', 'fullflow', 'expander', 'electric'];

const JACKET_Y = 440;
const jacketInlet: [number, number] = [CX - halfWidth(JACKET_Y) - 6, JACKET_Y];
const ringY = 428;
const ringRx = halfWidth(ringY) + 5;

/** Pipes in drawing order: later ones pass over earlier ones where they cross. */
const PIPES: Record<string, PipeSpec> = {
  'f-in': { d: route([[TANK_F, 100], [TANK_F, 133]]), fluid: 'LF', cycles: ALL, plain: true },
  'o-in': { d: route([[TANK_O, 100], [TANK_O, 133]]), fluid: 'LO', cycles: ALL, plain: true },
  'f-bypass': { d: route([[TANK_F, 132], [TANK_F, 172]]), fluid: 'LF', cycles: ['pressure'], plain: true },
  'o-bypass': { d: route([[TANK_O, 132], [TANK_O, 172]]), fluid: 'LO', cycles: ['pressure'], plain: true },
  'he-f': { d: route([[160, 40], [90, 40]]), fluid: 'HE', size: 'small', cycles: ['pressure'] },
  'he-o': { d: route([[200, 40], [270, 40]]), fluid: 'HE', size: 'small', cycles: ['pressure'] },
  'f-main': { d: route([[TANK_F, 171], [TANK_F, 287], [INJECTOR.x0, 287]]), fluid: 'LF', cycles: ['pressure', 'gg', 'electric'] },
  'o-main': { d: route([[TANK_O, 171], [TANK_O, 287], [INJECTOR.x1, 287]]), fluid: 'LO', cycles: ['pressure', 'gg', 'staged', 'expander', 'electric'] },
  // Gas generator
  'f-gg': { d: route([[66, 141], [100, 141], [100, SLOT_Y], [156, SLOT_Y]]), fluid: 'LF', size: 'small', cycles: ['gg'] },
  'o-gg': { d: route([[294, 141], [260, 141], [260, SLOT_Y], [204, SLOT_Y]]), fluid: 'LO', size: 'small', cycles: ['gg'] },
  'gg-t': { d: route([[CX, 87], [CX, 134]]), fluid: 'HGF', cycles: ['gg'], plain: true },
  'film-l': { d: wallPath(-1, ringY + 4, EXIT_Y, 4), fluid: 'HGF', size: 'small', cycles: ['gg'], plain: true },
  'film-r': { d: wallPath(1, ringY + 4, EXIT_Y, 4), fluid: 'HGF', size: 'small', cycles: ['gg'], plain: true },
  ring: {
    d: `M ${CX - ringRx} ${ringY} A ${ringRx} 5 0 1 0 ${CX + ringRx} ${ringY} A ${ringRx} 5 0 1 0 ${CX - ringRx} ${ringY}`,
    fluid: 'HGF',
    size: 'small',
    cycles: ['gg'],
    plain: true,
  },
  dump: { d: route([[CX, 170], [CX, 236], [272, 236], [272, ringY], [CX + ringRx, ringY]]), fluid: 'HGF', cycles: ['gg'] },
  // Staged combustion and full flow
  'f-pbf': { d: route([[66, 141], [100, 141], [100, SLOT_Y], [114, SLOT_Y]]), fluid: 'LF', cycles: ['staged', 'fullflow'] },
  'f-pbo-main': { d: route([[100, SLOT_Y], [100, 30], [224, 30], [224, 57]]), fluid: 'LF', cycles: ['staged'] },
  'f-pbo-small': { d: route([[100, SLOT_Y], [100, 30], [224, 30], [224, 57]]), fluid: 'LF', size: 'small', cycles: ['fullflow'] },
  'o-pbo-main': { d: route([[294, 141], [260, 141], [260, SLOT_Y], [246, SLOT_Y]]), fluid: 'LO', cycles: ['fullflow'] },
  'o-pbo-small': { d: route([[294, 141], [260, 141], [260, SLOT_Y], [246, SLOT_Y]]), fluid: 'LO', size: 'small', cycles: ['staged'] },
  'o-pbf-small': { d: route([[260, SLOT_Y], [260, 22], [136, 22], [136, 57]]), fluid: 'LO', size: 'small', cycles: ['staged', 'fullflow'] },
  'pbf-tf': { d: route([[136, 87], [136, 134]]), fluid: 'HGF', cycles: ['staged', 'fullflow'], plain: true },
  'pbo-to-f': { d: route([[224, 87], [224, 134]]), fluid: 'HGF', cycles: ['staged'], plain: true },
  'pbo-to-o': { d: route([[224, 87], [224, 134]]), fluid: 'HGO', cycles: ['fullflow'], plain: true },
  'tf-mc': { d: route([[136, 170], [136, 246], [166, 246], [166, INJECTOR.y0]]), fluid: 'HGF', cycles: ['staged', 'fullflow'] },
  'to-mc-f': { d: route([[224, 170], [224, 246], [194, 246], [194, INJECTOR.y0]]), fluid: 'HGF', cycles: ['staged'] },
  'to-mc-o': { d: route([[224, 170], [224, 246], [194, 246], [194, INJECTOR.y0]]), fluid: 'HGO', cycles: ['fullflow'] },
  // Expander
  'f-jacket': { d: route([[TANK_F, 171], [TANK_F, JACKET_Y], jacketInlet]), fluid: 'LF', cycles: ['expander'] },
  jacket: { d: `${wallPath(-1, JACKET_Y, 296, -6)} L ${CX - 36} 290`, fluid: 'GF', cycles: ['expander'] },
  'j-t': { d: route([[CX - 36, 291], [CX - 36, 230], [170, 230], [170, 170]]), fluid: 'GF', cycles: ['expander'] },
  't-mc': { d: route([[190, 170], [190, INJECTOR.y0]]), fluid: 'GF', cycles: ['expander'] },
  // Electric
  'wire-f': { d: route([[155, SLOT_Y], [136, SLOT_Y], [136, 135]]), fluid: 'EL', size: 'small', cycles: ['electric'] },
  'wire-o': { d: route([[205, SLOT_Y], [224, SLOT_Y], [224, 135]]), fluid: 'EL', size: 'small', cycles: ['electric'] },
  // Burning gas: down the chamber and out of the nozzle, in every cycle.
  core: { d: route([[CX, 300], [CX, 540]]), fluid: 'CG', size: 'small', cycles: ALL, plain: true },
};

// ---------------------------------------------------------------------- parts

interface PartSpec {
  cycles: CycleId[];
  /** Tap target, centred on (x, y). */
  hit: { x: number; y: number; w: number; h: number };
  label: string;
}

const box = (x: number, y: number, w = 52, h = 52) => ({ x: x - w / 2, y: y - h / 2, w, h });

export const PARTS: Record<PartId, PartSpec> = {
  tankF: { cycles: ALL, hit: { x: 6, y: 6, w: 88, h: 98 }, label: 'Fuel tank' },
  tankO: { cycles: ALL, hit: { x: 266, y: 6, w: 88, h: 98 }, label: 'Oxidizer tank' },
  helium: { cycles: ['pressure'], hit: box(CX, 46, 56, 60), label: 'Helium bottle' },
  pumpF: { cycles: PUMPED, hit: box(TANK_F, SHAFT_Y), label: 'Fuel pump' },
  pumpO: { cycles: PUMPED, hit: box(TANK_O, SHAFT_Y), label: 'Oxidizer pump' },
  turbine: { cycles: ['gg', 'expander'], hit: box(CX, SHAFT_Y), label: 'Turbine' },
  turbineF: { cycles: ['staged', 'fullflow'], hit: box(136, SHAFT_Y), label: 'Fuel pump turbine' },
  turbineO: { cycles: ['staged', 'fullflow'], hit: box(224, SHAFT_Y), label: 'Oxidizer pump turbine' },
  motorF: { cycles: ['electric'], hit: box(136, SHAFT_Y), label: 'Fuel pump motor' },
  motorO: { cycles: ['electric'], hit: box(224, SHAFT_Y), label: 'Oxidizer pump motor' },
  gg: { cycles: ['gg'], hit: box(CX, SLOT_Y, 60, 52), label: 'Gas generator' },
  preburnerF: { cycles: ['staged', 'fullflow'], hit: box(136, SLOT_Y), label: 'Fuel-side preburner' },
  preburnerO: { cycles: ['staged', 'fullflow'], hit: box(224, SLOT_Y), label: 'Oxidizer-side preburner' },
  battery: { cycles: ['electric'], hit: box(CX, SLOT_Y, 60, 52), label: 'Battery' },
  chamber: { cycles: ALL, hit: { x: 144, y: 276, w: 72, h: 92 }, label: 'Main chamber' },
  nozzle: { cycles: ALL, hit: { x: 104, y: 372, w: 152, h: 114 }, label: 'Nozzle' },
  jacket: { cycles: ['expander'], hit: { x: 72, y: 376, w: 64, h: 72 }, label: 'Cooling jacket' },
  dump: { cycles: ['gg'], hit: { x: 246, y: 250, w: 110, h: 150 }, label: 'Turbine exhaust, thrown away' },
};

// -------------------------------------------------------------------- drawing

function drawPipe(parent: Element, spec: PipeSpec): SVGGElement {
  const style = FLUIDS[spec.fluid];
  const size = WIDTH[spec.size ?? 'main'];
  const group = el('g', { class: 'cy-el cy-pipe' }, parent);
  const common = { d: spec.d, fill: 'none', 'stroke-linecap': 'butt', 'stroke-linejoin': 'round' };
  if (spec.fluid === 'EL') {
    el('path', { ...common, class: 'cy-casing', 'stroke-width': 6 }, group);
    el('path', { ...common, stroke: alpha(STAGE.ink, 0.35), 'stroke-width': 2 }, group);
    el('path', { ...common, stroke: STAGE.ink, 'stroke-width': 2, class: 'cy-flow cy-wire' }, group);
    return group;
  }
  el('path', { ...common, class: 'cy-casing', 'stroke-width': size.edge + 4 }, group);
  el('path', { ...common, stroke: style.edge, 'stroke-width': size.edge }, group);
  if (style.core) el('path', { ...common, stroke: style.core, 'stroke-width': size.core }, group);
  el('path', { ...common, stroke: style.dash, 'stroke-width': style.core ? size.core : size.edge - 2, class: `cy-flow${style.gas ? ' cy-gas' : ''}` }, group);
  return group;
}

/** A small arrowhead half-way along a pipe, so that a still picture shows the direction. */
function addArrow(group: SVGGElement, spec: PipeSpec): void {
  if (spec.plain || spec.fluid === 'EL') return;
  const path = group.querySelector('path')!;
  const length = path.getTotalLength();
  if (!(length > 30)) return;
  const at = length * 0.5;
  const a = path.getPointAtLength(at - 2);
  const b = path.getPointAtLength(at + 2);
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const s = spec.size === 'small' ? 4 : 5;
  el('path', {
    d: `M ${-s} ${-s} L ${s} 0 L ${-s} ${s} Z`,
    transform: `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${angle})`,
    fill: STAGE.ink,
    class: 'cy-casing',
    'stroke-width': 1.2,
  }, group);
}

function text(parent: Element, content: string, x: number, y: number, options: { anchor?: 'start' | 'middle' | 'end'; cls?: string; fill?: string } = {}): SVGTextElement {
  const node = el('text', { x, y, 'text-anchor': options.anchor ?? 'middle', class: options.cls ?? 'cy-label' }, parent);
  if (options.fill) node.setAttribute('fill', options.fill);
  node.textContent = content;
  return node;
}

function pump(parent: Element, x: number, y: number): void {
  el('circle', { cx: x, cy: y, r: PUMP_R, fill: STAGE.raised, stroke: STAGE.metalLight, 'stroke-width': 2.2 }, parent);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.3;
    const x0 = x + 4 * Math.cos(a);
    const y0 = y + 4 * Math.sin(a);
    const x1 = x + 14 * Math.cos(a + 0.7);
    const y1 = y + 14 * Math.sin(a + 0.7);
    el('path', { d: `M ${x0} ${y0} Q ${x + 12 * Math.cos(a)} ${y + 12 * Math.sin(a)} ${x1} ${y1}`, fill: 'none', stroke: STAGE.metalLight, 'stroke-width': 1.6, 'stroke-linecap': 'round' }, parent);
  }
  el('circle', { cx: x, cy: y, r: 3.2, fill: STAGE.metalLight }, parent);
}

function turbine(parent: Element, x: number, y: number): void {
  el('path', { d: `M ${x - 20} ${y - 13} L ${x + 20} ${y - 18} L ${x + 20} ${y + 18} L ${x - 20} ${y + 13} Z`, fill: STAGE.raised, stroke: STAGE.metalLight, 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, parent);
  for (let k = -2; k <= 2; k++) {
    const bx = x + k * 7;
    el('path', { d: `M ${bx - 3} ${y - 11} L ${bx + 3} ${y + 11}`, stroke: STAGE.metalLight, 'stroke-width': 1.6, 'stroke-linecap': 'round' }, parent);
  }
}

function motor(parent: Element, x: number, y: number): void {
  el('circle', { cx: x, cy: y, r: 17, fill: STAGE.raised, stroke: STAGE.ink, 'stroke-width': 2 }, parent);
  text(parent, 'M', x, y + 4.5, { cls: 'cy-label cy-strong' });
}

/** A small combustion chamber: amber inside, edged with the propellant it has too much of. */
function burner(parent: Element, x: number, y: number, w: number, rich: 'fuel' | 'ox'): SVGRectElement {
  el('rect', { x: x - w / 2, y: y - 15, width: w, height: 30, rx: 9, fill: alpha(STAGE.hot, 0.85), stroke: rich === 'fuel' ? STAGE.fuel : STAGE.ox, 'stroke-width': 4 }, parent);
  const flame = el('rect', { x: x - w / 2 + 6, y: y - 7, width: w - 12, height: 14, rx: 5, fill: heat(1400), opacity: 0.85 }, parent);
  return flame;
}

function tank(parent: Element, x: number, colour: string, name: string): SVGTextElement {
  const left = x - TANK.w / 2;
  el('rect', { x: left, y: TANK.y, width: TANK.w, height: TANK.h, rx: 18, fill: STAGE.raised, stroke: STAGE.metalLight, 'stroke-width': 2.2 }, parent);
  // The liquid: lower two thirds, with a flat surface.
  const surface = TANK.y + TANK.h * 0.36;
  el('path', {
    d: `M ${left + 2.2} ${surface} H ${left + TANK.w - 2.2} V ${TANK.y + TANK.h - 18} Q ${left + TANK.w - 2.2} ${TANK.y + TANK.h - 2.2} ${left + TANK.w - 18} ${TANK.y + TANK.h - 2.2} H ${left + 18} Q ${left + 2.2} ${TANK.y + TANK.h - 2.2} ${left + 2.2} ${TANK.y + TANK.h - 18} Z`,
    fill: alpha(colour, 0.22),
  }, parent);
  el('line', { x1: left + 2.2, x2: left + TANK.w - 2.2, y1: surface, y2: surface, stroke: colour, 'stroke-width': 1.5 }, parent);
  text(parent, name, x, TANK.y + 22, { cls: 'cy-label cy-strong', fill: colour });
  return text(parent, '', x, TANK.y + 62, { cls: 'cy-label cy-ink' });
}

function chamber(parent: Element): void {
  const defs = el('defs', {}, parent);
  const fire = el('linearGradient', { id: 'cy-fire', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: '0', 'stop-color': heat(3400) }, fire);
  el('stop', { offset: '0.4', 'stop-color': heat(2900) }, fire);
  el('stop', { offset: '1', 'stop-color': heat(2350) }, fire);
  const plume = el('linearGradient', { id: 'cy-plume', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: '0', 'stop-color': heat(2350), 'stop-opacity': 0.5 }, plume);
  el('stop', { offset: '1', 'stop-color': heat(2350), 'stop-opacity': 0 }, plume);

  // Plume.
  el('path', { d: `M ${CX - halfWidth(EXIT_Y)} ${EXIT_Y} L ${CX + halfWidth(EXIT_Y)} ${EXIT_Y} L ${CX + halfWidth(EXIT_Y) - 22} ${VIEW.h} L ${CX - halfWidth(EXIT_Y) + 22} ${VIEW.h} Z`, fill: 'url(#cy-plume)' }, parent);
  // Inside of the chamber and nozzle.
  const top = INJECTOR.y1;
  const right: string[] = [];
  const left: string[] = [];
  for (let y = top; y <= EXIT_Y; y += 3) {
    right.push(`${CX + halfWidth(y)} ${y}`);
    left.unshift(`${CX - halfWidth(y)} ${y}`);
  }
  el('path', { d: `M ${right.join(' L ')} L ${left.join(' L ')} Z`, fill: 'url(#cy-fire)', opacity: 0.82 }, parent);
  // Walls.
  el('path', { d: wallPath(-1, top, EXIT_Y), fill: 'none', stroke: STAGE.metalLight, 'stroke-width': 3, 'stroke-linejoin': 'round' }, parent);
  el('path', { d: wallPath(1, top, EXIT_Y), fill: 'none', stroke: STAGE.metalLight, 'stroke-width': 3, 'stroke-linejoin': 'round' }, parent);
}

// ----------------------------------------------------------------- the diagram

export interface Diagram {
  readonly svg: SVGSVGElement;
  setCycle(id: CycleId, details: { propellants: [string, string]; chamberTag: string | null }): void;
  select(part: PartId | null): void;
  setRunning(running: boolean): void;
  /** Fluids drawn in the current cycle, for the legend. */
  fluids(): Fluid[];
}

export function createDiagram(parent: HTMLElement, onTap: (part: PartId) => void): Diagram {
  const svg = el('svg', { viewBox: `0 0 ${VIEW.w} ${VIEW.h}`, class: 'cy-svg', role: 'group' });
  parent.append(svg);

  const layers = {
    structure: el('g', {}, svg),
    shafts: el('g', {}, svg),
    pipes: el('g', {}, svg),
    parts: el('g', {}, svg),
    labels: el('g', {}, svg),
    rings: el('g', {}, svg),
    hits: el('g', {}, svg),
  };
  const byCycle: { node: Element; cycles: CycleId[] }[] = [];
  const add = (node: Element, cycles: CycleId[]) => {
    node.classList.add('cy-el');
    byCycle.push({ node, cycles });
    return node;
  };

  // Chamber, nozzle, injector.
  chamber(layers.structure);

  // Shafts, behind the pumps and turbines.
  const shaft = (x0: number, x1: number, cycles: CycleId[]) =>
    add(el('line', { x1: x0, x2: x1, y1: SHAFT_Y, y2: SHAFT_Y, stroke: STAGE.metal, 'stroke-width': 5, 'stroke-linecap': 'round' }, layers.shafts), cycles);
  shaft(TANK_F + 10, TANK_O - 10, ['gg', 'expander']);
  shaft(TANK_F + 10, 136, ['staged', 'fullflow', 'electric']);
  shaft(224, TANK_O - 10, ['staged', 'fullflow', 'electric']);

  // Pipes.
  const pipeFluids: { cycles: CycleId[]; fluid: Fluid }[] = [];
  for (const spec of Object.values(PIPES)) {
    const group = drawPipe(layers.pipes, spec);
    addArrow(group, spec);
    add(group, spec.cycles);
    pipeFluids.push({ cycles: spec.cycles, fluid: spec.fluid });
  }

  // Injector, over the pipes that end on it.
  el('rect', { x: INJECTOR.x0, y: INJECTOR.y0, width: INJECTOR.x1 - INJECTOR.x0, height: INJECTOR.y1 - INJECTOR.y0, rx: 3, fill: STAGE.raised, stroke: STAGE.metalLight, 'stroke-width': 2.2 }, layers.parts);
  for (let x = INJECTOR.x0 + 8; x < INJECTOR.x1 - 4; x += 8) el('line', { x1: x, x2: x, y1: INJECTOR.y1 - 1, y2: INJECTOR.y1 + 4, stroke: STAGE.metalLight, 'stroke-width': 1.4 }, layers.parts);

  // Parts.
  const fuelSub = tank(layers.parts, TANK_F, STAGE.fuel, 'Fuel');
  const oxSub = tank(layers.parts, TANK_O, STAGE.ox, 'Oxidizer');

  const helium = add(el('g', {}, layers.parts), PARTS.helium.cycles);
  el('circle', { cx: CX, cy: 40, r: 20, fill: STAGE.raised, stroke: STAGE.metalLight, 'stroke-width': 2.2 }, helium);
  text(helium, 'He', CX, 44.5, { cls: 'cy-label cy-strong' });

  for (const [x, cycles] of [[TANK_F, PUMPED], [TANK_O, PUMPED]] as const) {
    const g = add(el('g', {}, layers.parts), cycles);
    pump(g, x, SHAFT_Y);
  }
  const single = add(el('g', {}, layers.parts), PARTS.turbine.cycles);
  turbine(single, CX, SHAFT_Y);
  for (const x of [136, 224]) {
    const g = add(el('g', {}, layers.parts), PARTS.turbineF.cycles);
    turbine(g, x, SHAFT_Y);
    const m = add(el('g', {}, layers.parts), PARTS.motorF.cycles);
    motor(m, x, SHAFT_Y);
  }
  const gg = add(el('g', {}, layers.parts), PARTS.gg.cycles);
  burner(gg, CX, SLOT_Y, 48, 'fuel');
  const pbF = add(el('g', {}, layers.parts), PARTS.preburnerF.cycles);
  burner(pbF, 136, SLOT_Y, 44, 'fuel');
  // The oxidizer-side preburner is fuel-rich in the RS-25 and oxygen-rich in full flow.
  const pbOFuel = add(el('g', {}, layers.parts), ['staged']);
  burner(pbOFuel, 224, SLOT_Y, 44, 'fuel');
  const pbOOx = add(el('g', {}, layers.parts), ['fullflow']);
  burner(pbOOx, 224, SLOT_Y, 44, 'ox');
  const battery = add(el('g', {}, layers.parts), PARTS.battery.cycles);
  el('rect', { x: CX - 25, y: SLOT_Y - 14, width: 50, height: 28, rx: 4, fill: STAGE.raised, stroke: STAGE.ink, 'stroke-width': 2 }, battery);
  el('rect', { x: CX + 25, y: SLOT_Y - 6, width: 4, height: 12, rx: 1, fill: STAGE.ink }, battery);
  text(battery, '− +', CX, SLOT_Y + 4.5, { cls: 'cy-label cy-strong' });

  // Labels.
  const label = (content: string, x: number, y: number, cycles: CycleId[], anchor: 'start' | 'middle' | 'end' = 'middle') => add(text(layers.labels, content, x, y, { anchor }), cycles);
  label('pump', 24, 192, PUMPED);
  label('pump', 336, 192, PUMPED);
  label('turbine', 204, 180, ['gg', 'expander'], 'start');
  label('turbine', 112, 180, ['staged', 'fullflow'], 'end');
  label('turbine', 248, 180, ['staged', 'fullflow'], 'start');
  label('motor', 112, 180, ['electric'], 'end');
  label('motor', 248, 180, ['electric'], 'start');
  label('gas generator', CX, 48, ['gg']);
  label('preburners', CX, 116, ['staged', 'fullflow']);
  label('battery', CX, 48, ['electric']);
  label('helium', CX, 76, ['pressure']);
  label('main', 134, 316, ALL, 'end');
  label('chamber', 134, 331, ALL, 'end');
  label('nozzle', 96, 474, ALL, 'end');
  label('cooling', 122, 400, ['expander'], 'end');
  label('jacket', 122, 415, ['expander'], 'end');
  label('turbine gas,', 280, 330, ['gg'], 'start');
  label('thrown away', 280, 346, ['gg'], 'start');
  const tag = text(layers.labels, '', 134, 349, { anchor: 'end', cls: 'cy-label cy-tag' });
  const tag2 = text(layers.labels, '', 134, 364, { anchor: 'end', cls: 'cy-label cy-tag' });

  // Tap targets, with a ring that shows the selection.
  const hits = new Map<PartId, { hit: SVGGElement; ring: SVGRectElement }>();
  for (const [id, spec] of Object.entries(PARTS) as [PartId, PartSpec][]) {
    const ring = el('rect', { x: spec.hit.x + 1, y: spec.hit.y + 1, width: spec.hit.w - 2, height: spec.hit.h - 2, rx: 8, class: 'cy-ring' }, layers.rings);
    const hit = el('g', { class: 'cy-hit', role: 'button', tabindex: 0, 'aria-label': spec.label }, layers.hits);
    el('rect', { x: spec.hit.x, y: spec.hit.y, width: spec.hit.w, height: spec.hit.h, rx: 8, fill: 'transparent' }, hit);
    hit.addEventListener('click', () => onTap(id));
    hit.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onTap(id);
      }
    });
    hit.addEventListener('focus', () => ring.classList.add('cy-focus'));
    hit.addEventListener('blur', () => ring.classList.remove('cy-focus'));
    hits.set(id, { hit, ring });
  }

  let current: CycleId = 'pressure';
  return {
    svg,
    setCycle(id, details) {
      current = id;
      for (const { node, cycles } of byCycle) {
        const on = cycles.includes(id);
        node.classList.toggle('cy-off', !on);
        node.setAttribute('aria-hidden', String(!on));
      }
      for (const [part, { hit }] of hits) {
        const on = PARTS[part].cycles.includes(id);
        hit.classList.toggle('cy-off', !on);
        hit.setAttribute('tabindex', on ? '0' : '-1');
        hit.setAttribute('aria-hidden', String(!on));
      }
      fuelSub.textContent = details.propellants[0];
      oxSub.textContent = details.propellants[1];
      const [first, second] = (details.chamberTag ?? '').split('\n');
      tag.textContent = first ?? '';
      tag2.textContent = second ?? '';
    },
    select(part) {
      for (const [id, { ring, hit }] of hits) {
        ring.classList.toggle('cy-selected', id === part);
        hit.setAttribute('aria-pressed', String(id === part));
      }
    },
    setRunning(running) {
      svg.classList.toggle('cy-paused', !running);
    },
    fluids() {
      const seen = new Set<Fluid>();
      for (const { cycles, fluid } of pipeFluids) if (cycles.includes(current)) seen.add(fluid);
      return (Object.keys(FLUIDS) as Fluid[]).filter((fluid) => seen.has(fluid));
    },
  };
}

export const fluidStyle = (fluid: Fluid): FluidStyle => FLUIDS[fluid];
export const pipeWidth = WIDTH;
