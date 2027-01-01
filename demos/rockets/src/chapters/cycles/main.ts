/**
 * Chapter 6, "Where does the power for the pumps come from?": two experiments.
 *
 *   plumbing  one engine drawn six ways, with flowing pipes: what drives the turbine,
 *             and where its gas goes afterwards
 *   ladder    pump outlet pressure against chamber pressure for an open and a closed
 *             cycle: the closed cycle has a ceiling
 */
import { initChapter } from '../../shell/chapter.ts';
import { actions, button, choice, plateParts, readout, slider } from '../../ui/controls.ts';
import { fixed } from '../../ui/format.ts';
import { FONT, STAGE, alpha } from '../../ui/palette.ts';
import { drawPlot, plotScales } from '../../ui/plot.ts';
import { createStage, reducedMotion } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { CYCLES, cycleById, type CycleId, type PartId } from './cycles.ts';
import { FLUID_NAMES, createDiagram, fluidStyle, pipeWidth, type Fluid } from './diagram.ts';
import { F1_DUMPED, J2, RL10_EARLY, RS25_1981, isShown, shownFacts } from './facts.ts';
import {
  calibrateEnergyScale,
  closedCeiling,
  closedCurve,
  closedPumpOutlet,
  dumpLoss,
  openPumpOutlet,
  type Balance,
} from './model.ts';
import './cycles.css';

const chapter = initChapter('cycles');

/** Dumped gas speed over main exhaust speed: an illustrative value, said so on the page. */
const DUMP_SPEED_RATIO = 0.3;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
};

const cite = (sources: number[]): HTMLElement => {
  const sup = document.createElement('sup');
  sup.className = 'cite';
  sources.forEach((n, i) => {
    if (i) sup.append(', ');
    const link = document.createElement('a');
    link.href = `#src-${n}`;
    link.textContent = String(n);
    sup.append(link);
  });
  return sup;
};

// ------------------------------------------------------- 6.1 the plumbing diagram
{
  const { stage, controls, readouts } = plateParts('plumbing');
  stage.classList.add('cy-stage');

  let cycleId: CycleId = 'pressure';
  let selected: PartId | null = null;
  let userRunning = !reducedMotion();
  let onScreen = true;
  const visited = new Set<CycleId>();

  const switchRow = make('div', 'cy-switch', stage);
  const body = make('div', 'cy-body', stage);
  const summary = make('div', 'cy-summary', body);
  const figure = make('div', 'cy-figure', body);
  const card = make('div', 'cy-card', body);
  card.setAttribute('aria-live', 'polite');

  const diagram = createDiagram(figure, (part) => {
    selected = selected === part ? null : part;
    diagram.select(selected);
    showCard();
  });
  diagram.svg.setAttribute('aria-label', stage.dataset.label ?? 'Plumbing diagram of a rocket engine');
  const legend = make('ul', 'cy-legend', figure);

  choice(switchRow, {
    label: 'Engine cycle',
    options: CYCLES.map((cycle) => ({ id: cycle.id, label: cycle.short })),
    value: cycleId,
    onChange: (id) => setCycle(id),
  });

  const thrownOut = readout(readouts, { label: 'Thrown away', unit: '% of propellant', tone: 'hot' });
  const lossOut = readout(readouts, { label: 'Specific impulse lost', unit: '%' });
  const ratioOut = readout(readouts, { label: 'Pumps deliver', unit: '× chamber' });

  const share = slider(controls, {
    label: 'Gas generator share of the propellant',
    min: 0,
    max: 6,
    step: 0.1,
    value: Math.round(1000 * F1_DUMPED.value) / 10,
    unit: '%',
    tone: 'hot',
    onInput: () => showNumbers(),
  });
  const row = actions(controls);
  const runButton = button(row, { label: 'Pause flow', onClick: () => setRunning(!userRunning) });

  const setRunning = (running: boolean) => {
    userRunning = running;
    runButton.textContent = running ? 'Pause flow' : 'Play flow';
    runButton.setAttribute('aria-pressed', String(!running));
    diagram.setRunning(userRunning && onScreen);
  };
  new IntersectionObserver((entries) => {
    onScreen = entries.some((entry) => entry.isIntersecting);
    diagram.setRunning(userRunning && onScreen);
  }).observe(diagram.svg);

  const swatch = (fluid: Fluid): SVGSVGElement => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 30 12');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('cy-swatch');
    const style = fluidStyle(fluid);
    const line = (stroke: string, width: number, dash?: string) => {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M 1 6 H 29');
      path.setAttribute('stroke', stroke);
      path.setAttribute('stroke-width', String(width));
      if (dash) path.setAttribute('stroke-dasharray', dash);
      svg.append(path);
    };
    if (fluid === 'EL') line(STAGE.ink, 2, '3 3');
    else {
      line(style.edge, pipeWidth.main.edge);
      if (style.core) line(style.core, pipeWidth.main.core);
    }
    return svg;
  };

  const showSummary = () => {
    const cycle = cycleById(cycleId);
    summary.textContent = '';
    const name = make('p', 'cy-name', summary);
    name.textContent = cycle.name;
    if (cycle.example && isShown(cycle.example)) {
      const example = make('span', 'cy-example', name);
      example.textContent = `Example: ${cycle.example.name}`;
    }
    const list = make('dl', 'cy-facts', summary);
    for (const [term, text] of [
      ['Turbine driven by', cycle.drivenBy],
      ['Turbine gas goes', cycle.exhaust],
    ]) {
      const item = make('div', '', list);
      make('dt', '', item).textContent = term;
      make('dd', '', item).textContent = text;
    }
    const changed = make('p', 'cy-changed', summary);
    make('strong', '', changed).textContent = cycle.id === 'pressure' ? 'Start here. ' : 'What changed. ';
    changed.append(cycle.changed);

    legend.textContent = '';
    for (const fluid of diagram.fluids()) {
      const item = make('li', '', legend);
      item.append(swatch(fluid));
      make('span', '', item).textContent = FLUID_NAMES[fluid];
    }
  };

  const showCard = () => {
    const cycle = cycleById(cycleId);
    card.textContent = '';
    const info = selected ? cycle.cards[selected] : undefined;
    if (!selected || !info) {
      card.classList.add('cy-card-empty');
      make('p', 'cy-hint', card).textContent = 'Tap any part of the diagram to see what it does here.';
      return;
    }
    card.classList.remove('cy-card-empty');
    const close = make('button', 'cy-close', card);
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    close.addEventListener('click', () => {
      selected = null;
      diagram.select(null);
      showCard();
    });
    make('p', 'cy-card-title', card).textContent = info.title;
    make('p', 'cy-card-text', card).textContent = info.text;
    const facts = shownFacts(info.facts ?? []);
    if (facts.length) {
      const list = make('ul', 'cy-card-facts', card);
      for (const fact of facts) {
        const item = make('li', '', list);
        item.append(fact.text);
        if (fact.sources.length) item.append(cite(fact.sources));
      }
    }
  };

  const showNumbers = () => {
    const cycle = cycleById(cycleId);
    share.setDisabled(!cycle.open);
    share.element.classList.toggle('cy-disabled', !cycle.open);
    const dumped = cycle.open ? share.value / 100 : 0;
    thrownOut.set(fixed(100 * dumped, 1));
    lossOut.set(fixed(100 * dumpLoss(dumped, DUMP_SPEED_RATIO), 1));
    if (cycle.ratio && isShown(cycle.ratio)) ratioOut.set(fixed(cycle.ratio.value, 1), `× chamber, ${cycle.ratio.engine}`);
    else ratioOut.set('–', cycle.id === 'pressure' ? 'no pumps' : 'not published');
  };

  const setCycle = (id: CycleId) => {
    cycleId = id;
    const cycle = cycleById(id);
    const tag = cycle.chamberTag && isShown(cycle.chamberTag) ? cycle.chamberTag.text : null;
    diagram.setCycle(id, { propellants: cycle.propellants, chamberTag: tag });
    if (selected && !cycle.cards[selected]) selected = null;
    diagram.select(selected);
    showSummary();
    showCard();
    showNumbers();
    if (id === 'gg') chapter.reveal('dump');
    visited.add(id);
    if (visited.size === CYCLES.length) {
      track('Experiment Outcome', { chapter: 'cycles', experiment: 'plumbing', outcome: 'saw-all-cycles' });
      visited.add('done' as CycleId);
    }
  };

  setCycle(cycleId);
  setRunning(userRunning);
}

// ------------------------------------------------- 6.2 pump pressure against chamber
{
  const { stage: stageElement, controls, readouts } = plateParts('ladder');
  const MPA = 1e6;
  const GAMMA = 1.4;
  /** Valves, cooling passages and injectors: pump outlet over chamber pressure without a turbine in the line (J-2). */
  const LOSSES = J2.pumpRatio.value;
  /** The model's one free constant, set so that the 1981 RS-25 lies on the closed curve. */
  const E_REF = calibrateEnergyScale(RS25_1981.chamberPressure.value, RS25_1981.fuelPumpOutlet.value, LOSSES, GAMMA);
  const T_REF = RS25_1981.preburnerTemperature.value;

  let chamber = 15 * MPA;
  let flow = 1;
  let temperature = T_REF;
  let reportedCeiling = false;

  const balance = (): Balance => ({ energyScale: E_REF * flow * (temperature / T_REF), losses: LOSSES, gamma: GAMMA });

  const openOut = readout(readouts, { label: 'Open cycle: pumps deliver', unit: 'MPa' });
  const closedOut = readout(readouts, { label: 'Closed cycle: pumps deliver', unit: 'MPa' });
  const ceilingOut = readout(readouts, { label: 'Closed-cycle ceiling', unit: 'MPa chamber', tone: 'ok' });

  const X_MAX = 40;
  const Y_MAX = 140;

  /** Real engines as dots, only where every figure behind the dot may be printed. */
  const engines = [
    { name: 'J-2', open: true, pc: J2.chamberPressure, ratio: J2.pumpRatio },
    { name: 'RL10', open: false, pc: RL10_EARLY.chamberPressure, ratio: RL10_EARLY.pumpRatio },
    { name: 'RS-25', open: false, pc: RS25_1981.chamberPressure, ratio: { value: RS25_1981.fuelPumpOutlet.value / RS25_1981.chamberPressure.value, status: RS25_1981.fuelPumpOutlet.status } },
  ].filter((engine) => isShown(engine.pc) && isShown(engine.ratio));

  const show = () => {
    const b = balance();
    const ceiling = closedCeiling(b);
    const closed = closedPumpOutlet(chamber, b);
    openOut.set(fixed(openPumpOutlet(chamber, LOSSES) / MPA, 1));
    closedOut.set(closed === null ? 'none' : fixed(closed / MPA, 1), closed === null ? 'is enough' : 'MPa');
    ceilingOut.set(ceiling.chamberPressure / MPA > 99.5 ? '> 99' : fixed(ceiling.chamberPressure / MPA, 1));
    if (closed === null && !reportedCeiling) {
      reportedCeiling = true;
      track('Experiment Outcome', { chapter: 'cycles', experiment: 'ladder', outcome: 'hit-ceiling' });
    }
    stage.redraw();
  };

  slider(controls, {
    label: 'Chamber pressure',
    min: 1,
    max: X_MAX,
    step: 0.5,
    value: chamber / MPA,
    unit: 'MPa',
    onInput: (value) => {
      chamber = value * MPA;
      show();
    },
  });
  slider(controls, {
    label: 'Gas through the turbines, × the RS-25',
    min: 0.5,
    max: 4,
    step: 0.1,
    value: flow,
    format: (value) => `× ${value.toFixed(1)}`,
    onInput: (value) => {
      flow = value;
      show();
    },
  });
  slider(controls, {
    label: 'Turbine inlet temperature',
    min: 600,
    max: 1200,
    step: 10,
    value: temperature,
    unit: 'K',
    tone: 'hot',
    onInput: (value) => {
      temperature = value;
      show();
    },
  });

  const stage = createStage(stageElement, {
    aspect: 1.55,
    narrowAspect: 0.92,
    draw(ctx, w, h) {
      ctx.fillStyle = STAGE.bg;
      ctx.fillRect(0, 0, w, h);
      const narrow = w < 560;
      const b = balance();
      const ceiling = closedCeiling(b);
      const rect = { x: 6, y: 8, w: w - 14, h: h - 12 };
      const options = {
        xLabel: 'chamber pressure (MPa)',
        yLabel: 'pump outlet pressure (MPa)',
        xRange: [0, X_MAX] as [number, number],
        yRange: [0, Y_MAX] as [number, number],
        compact: narrow,
      };
      const curve = closedCurve(b, 200).map(([pc, pd]) => [pc / MPA, pd / MPA] as [number, number]);
      drawPlot(ctx, rect, {
        ...options,
        series: [
          { points: [[0, 0], [X_MAX, LOSSES * X_MAX]], color: STAGE.metalLight, width: 2, dashed: true },
          { points: curve, color: STAGE.ink, width: 2.5 },
        ],
        marker: { x: chamber / MPA, color: alpha(STAGE.ink, 0.5), dots: true },
      });
      const scale = plotScales(rect, options);
      const size = narrow ? 11 : 12;
      ctx.save();
      ctx.font = `${size}px ${FONT.sans}`;
      ctx.textBaseline = 'middle';

      // The ceiling.
      const pcMax = ceiling.chamberPressure / MPA;
      if (pcMax < X_MAX) {
        const x = Math.round(scale.x(pcMax)) + 0.5;
        ctx.strokeStyle = STAGE.bad;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x, scale.inner.y);
        ctx.lineTo(x, scale.inner.y + scale.inner.h);
        ctx.stroke();
        ctx.setLineDash([]);
        const top = Math.min(Y_MAX, ceiling.pumpOutlet / MPA);
        ctx.fillStyle = STAGE.bad;
        ctx.beginPath();
        ctx.arc(scale.x(pcMax), scale.y(top), 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.textAlign = x > scale.inner.x + scale.inner.w * 0.6 ? 'right' : 'left';
        ctx.fillText('ceiling', x + (ctx.textAlign === 'right' ? -6 : 6), scale.inner.y + 10);
      }

      // Curve names: the open line labelled below itself, the closed curve to its upper left.
      ctx.fillStyle = STAGE.metalLight;
      ctx.textAlign = 'left';
      const openX = X_MAX * 0.55;
      ctx.fillText('open cycle', scale.x(openX), scale.y(LOSSES * openX) + 16);
      ctx.fillStyle = STAGE.ink;
      const labelPc = Math.min(pcMax, X_MAX) * 0.8;
      const labelPd = (closedPumpOutlet(labelPc * MPA, b) ?? 0) / MPA;
      ctx.textAlign = 'right';
      ctx.fillText('closed cycle', scale.x(labelPc) - 10, Math.max(scale.inner.y + 24, scale.y(labelPd) - 6));

      // Real engines.
      for (const engine of engines) {
        const pc = engine.pc.value / MPA;
        const pd = pc * engine.ratio.value;
        const x = scale.x(pc);
        const y = scale.y(pd);
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = STAGE.bg;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = STAGE.ink;
        ctx.stroke();
        if (!engine.open) {
          ctx.fillStyle = STAGE.ink;
          ctx.fill();
        }
        ctx.fillStyle = STAGE.ink;
        if (engine.name === 'RL10') {
          ctx.textAlign = 'right';
          ctx.fillText('RL10', x - 2, y - 14);
        } else if (engine.name === 'J-2') {
          ctx.textAlign = 'left';
          ctx.fillText('J-2', x + 8, y + 8);
        } else {
          ctx.textAlign = 'right';
          ctx.fillText(engine.name, x - 8, y - 12);
        }
      }
      ctx.restore();
    },
  });
  show();
}

// ------------------------------------------------------- figures in the running text
{
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-fact="${name}"]`)) element.textContent = text;
  };
  set('f1-dumped', `${fixed(100 * F1_DUMPED.value, 0)} %`);
  const e = calibrateEnergyScale(RS25_1981.chamberPressure.value, RS25_1981.fuelPumpOutlet.value, J2.pumpRatio.value, 1.4);
  set('energy-scale', `${fixed(Math.round(e / 1e7) * 10, 0)} MPa`);
  set('ceiling-ref', `${fixed(closedCeiling({ energyScale: e, losses: J2.pumpRatio.value, gamma: 1.4 }).chamberPressure / 1e6, 0)} MPa`);
}
