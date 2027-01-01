/**
 * Chapter 11, "Why do rockets drop pieces of themselves?": two experiments.
 *
 *   split    the same rocket as one stage or cut in two, and where to cut
 *   budget   build a two-stage rocket, fly it with chapter 12's integrator, and see where
 *            its ideal Δv went: gravity, drag, steering, and what is left
 */
import { G0 } from '../../physics/constants.ts';
import { initChapter } from '../../shell/chapter.ts';
import { arrow, label } from '../../ui/art.ts';
import { actions, button, choice, plateParts, readout, slider, type Slider } from '../../ui/controls.ts';
import { fixed } from '../../ui/format.ts';
import { STAGE, alpha } from '../../ui/palette.ts';
import { drawPlot, type Rect } from '../../ui/plot.ts';
import { createStage } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { Ascent, liftoffMass, liftoffThrustToWeight, thrustAndFlow, type Vehicle } from '../to-orbit/ascent.ts';
import { fillFacts } from '../to-orbit/facts.ts';
import { classify } from '../to-orbit/model.ts';
import { FALCON_DEFAULTS, falcon9Class, type FalconOptions } from '../to-orbit/vehicles.ts';
import { FACTS, saturnLiftoffThrustToWeight } from './facts.ts';
import { bestSplit, budget, chooseSteering, climbingShare, split, thrustToWeight, type Budget } from './model.ts';

const chapter = initChapter('staging');
fillFacts(FACTS);

/** Run a generator a few milliseconds per animation frame; returns a function that cancels it. */
function runJob<T>(job: Generator<void, T>, done: (value: T) => void): () => void {
  let cancelled = false;
  const tick = () => {
    if (cancelled) return;
    const end = performance.now() + 7;
    while (performance.now() < end) {
      const step = job.next();
      if (step.done) {
        done(step.value);
        return;
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => {
    cancelled = true;
  };
}

/** Speed in km/s with two decimals. */
const kms = (speed: number) => fixed(speed / 1000, 2);

/**
 * A rocket drawn side-on, stages stacked, each stage's length in proportion to its mass
 * (all stages have the same diameter, so length goes with volume). Bottom-centre at (x, y).
 */
function drawStack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  pxPerTonne: number,
  stages: { mass: number; structure: number }[],
  payloadTonnes: number,
): { tops: number[]; nose: number } {
  const tops: number[] = [];
  let base = y;
  for (let i = 0; i < stages.length; i++) {
    const length = Math.max(2, stages[i].mass * pxPerTonne);
    const top = base - length;
    // Tanks: oxidizer above fuel, as in a kerosene rocket; a band of structure at the bottom.
    const structure = Math.max(1.5, Math.min(length * 0.5, stages[i].structure * pxPerTonne));
    const tank = length - structure;
    ctx.fillStyle = alpha(STAGE.ox, 0.8);
    ctx.fillRect(x - width / 2, top, width, tank * 0.55);
    ctx.fillStyle = alpha(STAGE.fuel, 0.8);
    ctx.fillRect(x - width / 2, top + tank * 0.55, width, tank * 0.45);
    ctx.fillStyle = STAGE.metal;
    ctx.fillRect(x - width / 2, base - structure, width, structure);
    ctx.strokeStyle = STAGE.metalLight;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x - width / 2 + 0.5, top + 0.5, width - 1, length - 1);
    tops.push(top);
    base = top - (i < stages.length - 1 ? 2 : 0);
  }
  // Payload under a fairing: a fixed shape whose height shows the payload's share a little.
  const fairing = Math.max(width * 1.1, payloadTonnes * pxPerTonne + width * 0.6);
  ctx.fillStyle = STAGE.metalLight;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, base);
  ctx.lineTo(x - width / 2, base - fairing * 0.55);
  ctx.quadraticCurveTo(x - width / 2, base - fairing, x, base - fairing - 2);
  ctx.quadraticCurveTo(x + width / 2, base - fairing, x + width / 2, base - fairing * 0.55);
  ctx.lineTo(x + width / 2, base);
  ctx.closePath();
  ctx.fill();
  // Engines.
  ctx.fillStyle = STAGE.metal;
  ctx.beginPath();
  ctx.moveTo(x - width * 0.3, y);
  ctx.lineTo(x - width * 0.45, y + 8);
  ctx.lineTo(x + width * 0.45, y + 8);
  ctx.lineTo(x + width * 0.3, y);
  ctx.closePath();
  ctx.fill();
  return { tops, nose: base - fairing - 2 };
}

// ------------------------------------------------------ figures for the prose (11.1)
const STAGE_MASS = 548600; // kg: 519 t of propellant and 29.6 t of structure (estimate, dossier 11.1)
const STRUCTURE = 29600 / STAGE_MASS;
const PAYLOAD = 15000;
const ISP_LOW = 311; // s, estimate ("recalled, not re-read"), labelled on the page
const ISP_VACUUM = 348; // s, estimate
const rocketFor = (vacuumUpper: boolean) => ({ stageMass: STAGE_MASS, structure: STRUCTURE, payload: PAYLOAD, ve1: ISP_LOW * G0, ve2: (vacuumUpper ? ISP_VACUUM : ISP_LOW) * G0 });
const ONE_STAGE = split(rocketFor(false), 1).total;
const BEST_SAME = bestSplit(rocketFor(false));
const BEST_VACUUM = bestSplit(rocketFor(true));
{
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-calc="${name}"]`)) element.textContent = text;
  };
  set('one-stage', `${kms(ONE_STAGE)} km/s`);
  set('best-same', `${kms(BEST_SAME.split.total)} km/s`);
  set('best-same-gain', `${fixed((100 * (BEST_SAME.split.total - ONE_STAGE)) / ONE_STAGE, 0)}%`);
  set('best-same-share', `${fixed(100 * BEST_SAME.share, 0)}%`);
  set('best-vacuum', `${kms(BEST_VACUUM.split.total)} km/s`);
  set('best-vacuum-upper', `${fixed(100 * (1 - BEST_VACUUM.share), 0)}%`);
  set('best-same-upper', `${fixed(100 * (1 - BEST_SAME.share), 0)}%`);
  set('sv-tw-calc', fixed(saturnLiftoffThrustToWeight, 2));
  set('f9-tw', fixed(liftoffThrustToWeight(falcon9Class()), 2));
  set('share-12', `${fixed(100 * climbingShare(1.2), 0)}%`);
  set('share-14', `${fixed(100 * climbingShare(1.4), 0)}%`);
}

/** The ideal Δv the default rocket burned on its way to orbit in experiment 11.2, once flown. */
let neededByDefault: number | null = null;
const whenDefaultFlown: (() => void)[] = [];

// ------------------------------------------------------------ 11.1 cut it in two
{
  const { stage: stageElement, controls, readouts } = plateParts('split');
  let upperShare = 0; // fraction of the stage mass in the upper stage
  let vacuum = false;

  const s1Out = readout(readouts, { label: 'Stage 1 adds', unit: 'km/s' });
  const s2Out = readout(readouts, { label: 'Stage 2 adds', unit: 'km/s' });
  const totalOut = readout(readouts, { label: 'Ideal Δv', unit: 'km/s', tone: 'ok' });
  const gainOut = readout(readouts, { label: 'Against one stage' });

  const curve = (vac: boolean): [number, number][] => {
    const points: [number, number][] = [];
    for (let k = 0; k <= 120; k++) {
      const share = (0.6 * k) / 120;
      points.push([100 * share, split(rocketFor(vac), 1 - share).total / 1000]);
    }
    return points;
  };
  const curves = { same: curve(false), vacuum: curve(true) };

  const show = () => {
    const now = split(rocketFor(vacuum), 1 - upperShare);
    s1Out.set(kms(now.dv1));
    s2Out.set(upperShare > 0 ? kms(now.dv2) : '–');
    totalOut.set(kms(now.total));
    const gain = (now.total - ONE_STAGE) / ONE_STAGE;
    gainOut.set(`${gain >= 0 ? '+' : '−'}${fixed(Math.abs(100 * gain), 0)}`, '%');
    if (gain >= 0.2) chapter.reveal('cut');
    stage.redraw();
  };

  slider(controls, {
    label: "Upper stage's share of the rocket",
    min: 0,
    max: 60,
    step: 0.5,
    value: 0,
    format: (value) => (value === 0 ? 'no cut' : `${fixed(value, 1)}%`),
    onInput: (value) => {
      upperShare = value / 100;
      show();
    },
  });
  choice<'same' | 'vacuum'>(controls, {
    label: 'Upper-stage engine',
    options: [
      { id: 'same', label: `Same as below (${ISP_LOW} s)` },
      { id: 'vacuum', label: `Built for vacuum (${ISP_VACUUM} s)` },
    ],
    value: 'same',
    onChange: (id) => {
      vacuum = id === 'vacuum';
      show();
    },
  });

  const stage = createStage(stageElement, {
    aspect: 2.4,
    narrowAspect: 1.15,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const column = narrow ? 92 : 190;
      const now = split(rocketFor(vacuum), 1 - upperShare);
      // The rocket: same total length whatever the cut.
      const top = 30;
      const bottom = h - 22;
      const pxPerTonne = (bottom - top - 40) / ((STAGE_MASS + PAYLOAD) / 1000);
      const width = narrow ? 24 : 34;
      const x = narrow ? 30 : 60;
      const stages = upperShare > 0
        ? [
            { mass: now.stage1 / 1000, structure: (STRUCTURE * now.stage1) / 1000 },
            { mass: now.stage2 / 1000, structure: (STRUCTURE * now.stage2) / 1000 },
          ]
        : [{ mass: STAGE_MASS / 1000, structure: (STRUCTURE * STAGE_MASS) / 1000 }];
      const { tops } = drawStack(ctx, x, bottom, width, pxPerTonne, stages, PAYLOAD / 1000);
      const tx = x + width / 2 + 6;
      if (upperShare > 0) {
        label(ctx, 'stage 2', tx, tops[1] + 12, { color: STAGE.ink, size: 11 });
        label(ctx, `${fixed(now.stage2 / 1000, 0)} t`, tx, tops[1] + 26, { color: STAGE.soft, size: 11 });
        // The cut.
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = STAGE.ink;
        ctx.beginPath();
        ctx.moveTo(x - width / 2 - 6, tops[0] - 1);
        ctx.lineTo(x + width / 2 + 6, tops[0] - 1);
        ctx.stroke();
        ctx.restore();
        label(ctx, 'stage 1', tx, tops[0] + 16, { color: STAGE.ink, size: 11 });
        label(ctx, `${fixed(now.stage1 / 1000, 0)} t`, tx, tops[0] + 30, { color: STAGE.soft, size: 11 });
      } else {
        label(ctx, 'one', tx, tops[0] + 16, { color: STAGE.ink, size: 11 });
        label(ctx, 'stage', tx, tops[0] + 30, { color: STAGE.ink, size: 11 });
      }
      label(ctx, 'payload 15 t', x - width / 2, top - 12, { color: STAGE.soft, size: 11 });

      // The curve: ideal Δv against where the cut is.
      const rect: Rect = { x: column, y: 8, w: w - column - 6, h: h - 12 };
      const needed = neededByDefault;
      drawPlot(ctx, rect, {
        xLabel: narrow ? 'upper stage share (%)' : "upper stage's share of the rocket (%)",
        yLabel: 'ideal Δv (km/s)',
        xRange: [0, 60],
        yRange: [7, 11],
        series: [
          { points: vacuum ? curves.same : curves.vacuum, color: alpha(STAGE.soft, 0.55), width: 1.5, dashed: true },
          { points: vacuum ? curves.vacuum : curves.same, color: STAGE.ok, width: 2.5 },
        ],
        marker: { x: 100 * upperShare, color: STAGE.ink, dots: false },
        hLines: [
          { y: ONE_STAGE / 1000, color: STAGE.soft, label: 'one stage' },
          ...(needed ? [{ y: needed / 1000, color: STAGE.ink, label: narrow ? 'flight to orbit used' : 'what the flight to orbit in 11.2 used' }] : []),
        ],
        compact: narrow,
      });
      // The dot on the curve.
      const sx = rect.x + (narrow ? 40 : 52) + ((100 * upperShare) / 60) * (rect.w - (narrow ? 40 : 52) - 10);
      const padTop = 22;
      const padBottom = narrow ? 34 : 40;
      const innerH = rect.h - padTop - padBottom;
      const sy = rect.y + padTop + innerH - ((now.total / 1000 - 7) / 4) * innerH;
      ctx.fillStyle = STAGE.ok;
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    },
  });
  whenDefaultFlown.push(() => stage.redraw());
  show();
}

// ----------------------------------------------------------- 11.2 the budget
{
  const { stage: stageElement, controls, readouts } = plateParts('budget');
  const options: Required<FalconOptions> = { ...FALCON_DEFAULTS };
  let vehicle: Vehicle = falcon9Class(options);
  let books: Budget | null = null;
  let computing = false;
  let cancel: (() => void) | null = null;
  let first = true;
  const reported = new Set<string>();

  const twOut = readout(readouts, { label: 'Liftoff thrust ÷ weight' });
  const idealOut = readout(readouts, { label: 'Ideal Δv burned', unit: 'km/s' });
  const lostOut = readout(readouts, { label: 'Lost on the way', unit: 'km/s' });
  const upperOut = readout(readouts, { label: 'Stage 2 thrust ÷ weight' });

  const outcome = document.createElement('div');
  outcome.setAttribute('aria-live', 'polite');
  Object.assign(outcome.style, {
    padding: '0.65rem 0.9rem 0.7rem',
    borderTop: '1px solid var(--stage-line)',
    fontFamily: 'var(--serif)',
    fontSize: '1rem',
    lineHeight: '1.45',
    color: 'var(--stage-ink)',
    minHeight: '4.4rem',
  });
  const outcomeTitle = document.createElement('strong');
  outcomeTitle.style.fontFamily = 'var(--sans)';
  const outcomeText = document.createElement('span');
  outcome.append(outcomeTitle, ' ', outcomeText);
  stageElement.after(outcome);

  const showStatic = () => {
    const tw = liftoffThrustToWeight(vehicle);
    twOut.set(fixed(tw, 2), tw > 1 ? `${fixed(100 * climbingShare(tw), 0)}% into speed` : 'cannot lift');
    const upper = vehicle.stages[1];
    const upperMass = upper.dry + upper.prop + vehicle.payload + vehicle.fairing;
    upperOut.set(fixed(thrustToWeight(thrustAndFlow(upper, 0, 0)[0], upperMass), 2));
  };

  const fly = () => {
    cancel?.();
    vehicle = falcon9Class(options);
    showStatic();
    computing = true;
    outcomeTitle.textContent = 'Flying it…';
    outcomeTitle.style.color = 'var(--stage-ink)';
    outcomeText.textContent = 'choosing the steering that suits this rocket.';
    stage.redraw();
    const v = vehicle;
    const job = (function* () {
      const chosen = yield* chooseSteering(v);
      const flight = new Ascent(v, { kickSpeed: 60, ...chosen, dt: 0.05, recordEvery: 0 });
      while (flight.advance(1500)) yield;
      return { chosen, flown: flight.result() };
    })();
    cancel = runJob(job, ({ chosen, flown }) => {
      computing = false;
      books = budget(v, flown);
      const named = classify(flown);
      outcomeTitle.textContent = `${named.title}.`;
      outcomeTitle.style.color = named.kind === 'orbit' ? 'var(--stage-ok)' : STAGE.bad;
      const steer = named.kind === 'pad' ? '' : ` Steering used: pitch-over ${fixed(chosen.kickAngleDeg, 1)}°, second stage from ${fixed(chosen.upperPitch0Deg, 0)}° to ${fixed(chosen.upperPitch1Deg, 0)}° above the horizon.`;
      outcomeText.textContent = `${named.why}${steer}`;
      const stuck = named.kind === 'pad';
      idealOut.set(stuck ? '–' : kms(books.ideal));
      lostOut.set(stuck ? '–' : kms(books.gravity + books.drag + books.steering));
      if (first) {
        first = false;
        neededByDefault = books.ideal;
        for (const callback of whenDefaultFlown) callback();
      } else if (!reported.has(named.kind)) {
        reported.add(named.kind);
        track('Experiment Outcome', { chapter: 'staging', experiment: 'budget', outcome: named.kind });
      }
      stage.redraw();
    });
  };

  const sliders: Slider[] = [];
  const add = (key: keyof FalconOptions, label: string, min: number, max: number, step: number, unit: string, scale: number, extra = false) => {
    const control = slider(controls, {
      label,
      min,
      max,
      step,
      value: (options[key] as number) / scale,
      unit,
      onInput: (value) => {
        (options[key] as number) = value * scale;
        if (key === 'stage1IspVacuum') options.stage1IspSeaLevel = (value * FALCON_DEFAULTS.stage1IspSeaLevel) / FALCON_DEFAULTS.stage1IspVacuum;
        fly();
      },
    });
    (control as Slider & { key?: string; scale?: number }).key = key;
    (control as Slider & { key?: string; scale?: number }).scale = scale;
    if (extra) control.element.style.display = 'none';
    sliders.push(control);
    return control;
  };
  add('payload', 'Payload', 0, 40, 0.5, 't', 1000);
  add('stage1SeaLevelThrust', 'Stage 1 thrust at sea level', 2000, 12000, 50, 'kN', 1000);
  add('stage1Prop', 'Stage 1 propellant', 100, 800, 5, 't', 1000);
  add('stage2Prop', 'Stage 2 propellant', 20, 200, 1, 't', 1000);
  choice<'few' | 'all'>(controls, {
    label: 'Controls',
    options: [
      { id: 'few', label: 'The main four' },
      { id: 'all', label: 'All of them' },
    ],
    value: 'few',
    onChange: (id) => {
      for (const control of sliders.slice(4)) control.element.style.display = id === 'few' ? 'none' : '';
    },
  });
  add('stage1Dry', 'Stage 1 structure', 5, 60, 0.5, 't', 1000, true);
  add('stage1IspVacuum', 'Stage 1 specific impulse, vacuum (estimate)', 250, 380, 1, 's', 1, true);
  add('stage2Dry', 'Stage 2 structure', 1, 15, 0.1, 't', 1000, true);
  add('stage2Thrust', 'Stage 2 thrust', 200, 3000, 10, 'kN', 1000, true);
  add('stage2Isp', 'Stage 2 specific impulse (estimate)', 300, 460, 1, 's', 1, true);
  add('reserve', 'Stage 1 propellant kept for landing', 0, 20, 1, '%', 0.01, true);
  const row = actions(controls);
  button(row, {
    label: 'Back to the Falcon-9-class estimate',
    onClick: () => {
      Object.assign(options, FALCON_DEFAULTS);
      for (const control of sliders) {
        const c = control as Slider & { key: keyof FalconOptions; scale: number };
        c.value = (options[c.key] as number) / c.scale;
      }
      fly();
    },
  });

  const stage = createStage(stageElement, {
    aspect: 2.2,
    narrowAspect: 0.84,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const column = narrow ? 100 : 200;

      // ---- the rocket, with thrust and weight at liftoff
      const top = 30;
      const bottom = h - 52;
      const maxTonnes = 800 + 60 + 200 + 15 + 40 + 2;
      const pxPerTonne = (bottom - top - 24) / maxTonnes;
      const width = narrow ? 18 : 30;
      const x = narrow ? column / 2 - 2 : 90;
      const s1 = vehicle.stages[0];
      const s2 = vehicle.stages[1];
      drawStack(
        ctx,
        x,
        bottom,
        width,
        pxPerTonne,
        [
          { mass: (s1.dry + s1.prop) / 1000, structure: s1.dry / 1000 },
          { mass: (s2.dry + s2.prop) / 1000, structure: s2.dry / 1000 },
        ],
        vehicle.payload / 1000,
      );
      const thrust = thrustAndFlow(s1, 101325, 0)[0];
      const weight = liftoffMass(vehicle) * G0;
      const pxPerNewton = (bottom - top) / 13e6;
      const ax = x - width / 2 - (narrow ? 12 : 22);
      const bx = x + width / 2 + (narrow ? 12 : 22);
      arrow(ctx, ax, bottom, ax, bottom - Math.min(thrust * pxPerNewton, bottom - top + 10), STAGE.ok, 3);
      arrow(ctx, bx, bottom - Math.min(weight * pxPerNewton, bottom - top + 10), bx, bottom, STAGE.bad, 3);
      // Names and values under the rocket, thrust on the left and weight on the right.
      label(ctx, 'thrust', 4, bottom + 26, { color: STAGE.ok, size: 11 });
      label(ctx, `${fixed(thrust / 1e6, 1)} MN`, 4, bottom + 40, { color: STAGE.ok, size: 11 });
      label(ctx, 'weight', column - 6, bottom + 26, { color: STAGE.bad, size: 11, align: 'right' });
      label(ctx, `${fixed(weight / 1e6, 1)} MN`, column - 6, bottom + 40, { color: STAGE.bad, size: 11, align: 'right' });

      // ---- the budget, as a waterfall
      const left = column + 4;
      const right = w - (narrow ? 10 : 24);
      const b = books;
      const padded = liftoffThrustToWeight(vehicle) <= 1;
      const maxV = Math.max(12000, b ? b.ideal + b.unused + 300 : 0);
      const at = (v: number) => left + ((right - left) * Math.max(0, v)) / maxV;
      const rows = 6;
      const rowTop = 10;
      const rowH = (h - rowTop - 52) / rows;
      const barH = Math.min(16, rowH * 0.36);
      ctx.save();
      if (computing) ctx.globalAlpha = 0.35;
      if (b && !padded) {
        const lost = b.gravity + b.drag + b.steering;
        const values = [
          { name: narrow ? 'ideal Δv' : 'ideal Δv: stage 1 + stage 2', from: 0, to: b.ideal, color: STAGE.metalLight, text: `${kms(b.ideal)} km/s` },
          { name: 'gravity', from: b.ideal - b.gravity, to: b.ideal, color: STAGE.bad, text: `−${kms(b.gravity)}` },
          { name: 'drag', from: b.ideal - b.gravity - b.drag, to: b.ideal - b.gravity, color: STAGE.bad, text: `−${kms(b.drag)}` },
          { name: 'steering', from: b.ideal - lost, to: b.ideal - b.gravity - b.drag, color: STAGE.bad, text: `−${kms(b.steering)}` },
          { name: "Earth's turning, free", from: Math.min(b.ideal - lost, b.final), to: Math.max(b.ideal - lost, b.final), color: alpha(STAGE.ok, 0.55), text: `${b.earth >= 0 ? '+' : '−'}${kms(Math.abs(b.earth))}` },
          { name: 'speed at the end', from: 0, to: b.final, color: STAGE.ok, text: `${kms(b.final)} km/s` },
        ];
        values.forEach((row, i) => {
          const y = rowTop + i * rowH + rowH - barH - 4;
          label(ctx, row.name, left, y - 5, { color: STAGE.soft, size: 11 });
          ctx.font = '11px B612, sans-serif';
          label(ctx, row.text, left + ctx.measureText(row.name).width + 8, y - 5, { color: STAGE.ink, size: 11 });
          const x0 = at(row.from);
          const x1 = Math.max(at(row.to), x0 + 1.5);
          ctx.fillStyle = row.color;
          ctx.fillRect(x0, y, x1 - x0, barH);
          if (i === 0) {
            // Stage 2's part, and what was left in the tank.
            ctx.fillStyle = STAGE.ink;
            ctx.fillRect(at(b.stages[0]), y, at(b.ideal) - at(b.stages[0]), barH);
            if (b.unused > 1) {
              ctx.strokeStyle = alpha(STAGE.ink, 0.7);
              ctx.setLineDash([3, 3]);
              ctx.strokeRect(at(b.ideal) + 0.5, y + 0.5, at(b.ideal + b.unused) - at(b.ideal), barH - 1);
              ctx.setLineDash([]);
            }
          }
          // Waterfall connector.
          if (i > 0 && i < 5) {
            ctx.strokeStyle = alpha(STAGE.soft, 0.5);
            ctx.setLineDash([2, 3]);
            ctx.beginPath();
            const cx = Math.round(at(i === 4 ? b.ideal - lost : row.to)) + 0.5;
            ctx.moveTo(cx, y - rowH + barH);
            ctx.lineTo(cx, y);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        });
        // What a circle needs at the end height.
        const nx = Math.round(at(b.needed)) + 0.5;
        const y5 = rowTop + 5 * rowH + rowH - barH - 4;
        ctx.strokeStyle = STAGE.ink;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(nx, y5 - 4);
        ctx.lineTo(nx, y5 + barH + 4);
        ctx.stroke();
        ctx.setLineDash([]);
        label(ctx, `a circle needs ${kms(b.needed)}`, Math.min(nx, right), y5 + barH + 16, { color: STAGE.ink, size: 11, align: nx > right - 80 ? 'right' : 'center' });
        if (b.unused > 1 && !narrow) label(ctx, 'dashed: left in the tank', right, rowTop + 2, { color: STAGE.soft, size: 11, align: 'right', baseline: 'top' });
      }
      ctx.restore();
      if (padded && !computing) {
        label(ctx, 'Thrust below weight:', (left + right) / 2, h / 2 - 10, { color: STAGE.bad, size: 13, align: 'center' });
        label(ctx, 'it never leaves the pad.', (left + right) / 2, h / 2 + 10, { color: STAGE.bad, size: 13, align: 'center' });
      }
      if (computing || !b) label(ctx, 'flying…', (left + right) / 2, h / 2, { color: STAGE.ink, size: 13, align: 'center', backed: true });
      // Axis.
      const axisY = h - 14;
      ctx.strokeStyle = STAGE.line;
      ctx.beginPath();
      ctx.moveTo(left, axisY - 10);
      ctx.lineTo(right, axisY - 10);
      ctx.stroke();
      const tick = narrow ? 4000 : 2000;
      for (let v = 0; v <= maxV - tick * 0.6; v += tick) label(ctx, `${v / 1000}`, at(v), axisY + 2, { color: STAGE.soft, size: 11, align: v === 0 ? 'left' : 'center' });
      label(ctx, 'km/s', right, axisY + 2, { color: STAGE.soft, size: 11, align: 'right', backed: true });
    },
  });
  showStatic();
  fly();
}
