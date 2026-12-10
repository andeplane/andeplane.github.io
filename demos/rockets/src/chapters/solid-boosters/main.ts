/**
 * Chapter 9, "How does a rocket with no pumps and no valves work?": two experiments.
 *
 *   grain    the cross-section of a motor burns back; the thrust curve draws itself
 *   balance  gas made against gas leaving: the chamber pressure settles, or runs away
 */
import { initChapter } from '../../shell/chapter.ts';
import { arrow, label } from '../../ui/art.ts';
import { actions, button, choice, plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, fixed, sig } from '../../ui/format.ts';
import { STAGE, alpha } from '../../ui/palette.ts';
import { drawPlot, plotScales, type Rect } from '../../ui/plot.ts';
import { createStage, reducedMotion } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { FACTS, shown, type FactId } from './facts.ts';
import {
  PROPELLANT,
  burnGrain,
  gasLeaving,
  gasMade,
  makeGrain,
  march,
  pressureAfterChange,
  settledPressure,
  throatFor,
  throatForGrain,
  type Burn,
  type Grain,
  type PortShape,
} from './model.ts';

const chapter = initChapter('solid-boosters');

/** Solid propellant: fuel and oxidizer mixed in one rubbery solid, so neither fuel nor ox colour. */
const PROPELLANT_RGB: [number, number, number] = [138, 132, 118];
const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
const BG = rgb(STAGE.bg);
const HOT = rgb(STAGE.hot);
const GAS = mix(BG, HOT, 0.17);
const EMPTY = rgb(STAGE.raised);
const RING = mix(GAS, rgb(STAGE.soft), 0.42);
const GLOW = mix(PROPELLANT_RGB, HOT, 0.55);

/** A round step for a time axis or for the rings: 1, 2 or 5 times a power of ten. */
const niceStep = (span: number, count: number): number => {
  const raw = span / count;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / power;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * power;
};

// --------------------------------------------------------------- 9.1 burn a grain
{
  const { stage: stageElement, controls, readouts } = plateParts('grain');

  const CASE_RADIUS = 0.3; // m
  const LENGTH = 2.0; // m, ends inhibited
  const CELL = 0.0025; // m: a 250 × 250 grid, computed once per shape
  const DESIGN_PRESSURE = 4.56e6; // Pa: the Shuttle booster's web-average chamber pressure
  const PLAYBACK = 7; // seconds of real time for one burn

  type Kind = 'round' | 'star' | 'slots' | 'end';
  let kind: Kind = 'round';
  let points = 8;
  let depth = 0.12; // m, from the valley (or bore) out to the tips (or slot ends)

  interface Setup {
    name: string;
    kind: Kind;
    grain: Grain | null;
    throat: number;
    burn: Burn;
    /** Web burned (m) at each sample, and time, for interpolation. */
    ts: Float64Array;
    ws: Float64Array;
    ringStep: number;
    rings: Uint8Array | null;
    peak: number;
    /** The reader has lit this one: only then is it worth keeping as the dashed curve. */
    seen: boolean;
  }

  const shapeOf = (): PortShape | null => {
    if (kind === 'round') return { kind: 'round', radius: 0.15 };
    if (kind === 'star') return { kind: 'star', points, valley: 0.08, tip: 0.08 + depth };
    if (kind === 'slots') return { kind: 'slots', bore: 0.08, slots: points, width: 0.024, reach: 0.08 + depth };
    return null;
  };
  const nameOf = (): string => {
    if (kind === 'round') return 'round bore';
    if (kind === 'star') return `${points}-point star`;
    if (kind === 'slots') return `${points} slots`;
    return 'end burner';
  };

  const build = (): Setup => {
    const shape = shapeOf();
    let grain: Grain | null = null;
    let throat: number;
    let burn: Burn;
    if (shape) {
      grain = makeGrain(shape, CASE_RADIUS, CELL, 8);
      throat = throatForGrain(grain, LENGTH, DESIGN_PRESSURE);
      burn = burnGrain(grain, LENGTH, throat, { dt: 0.01, stopPressure: 0.3e6 });
    } else {
      const face = Math.PI * CASE_RADIUS * CASE_RADIUS;
      throat = throatFor(face, DESIGN_PRESSURE);
      burn = march({ area: () => face, throat, webEnd: LENGTH, dt: 0.05 });
    }
    const ts = Float64Array.from(burn.samples, (s) => s.t);
    const ws = Float64Array.from(burn.samples, (s) => s.w);
    // The last sample is the burnout marker (zero area); keep its web where it ended.
    if (ws.length > 1) ws[ws.length - 1] = Math.max(ws[ws.length - 1], ws[ws.length - 2]);
    const ringStep = niceStep(burn.time, 9);
    let rings: Uint8Array | null = null;
    if (grain) {
      // Where the burning surface was at each whole ring time: marked once per shape.
      const ringWebs: number[] = [];
      for (let t = ringStep; t < burn.time; t += ringStep) ringWebs.push(webAt(ts, ws, t));
      rings = new Uint8Array(grain.distance.length);
      const half = grain.cell * 0.6;
      for (let k = 0; k < rings.length; k++) {
        const d = grain.distance[k];
        if (d <= 0) continue;
        for (const rw of ringWebs) {
          if (Math.abs(d - rw) < half) {
            rings[k] = 1;
            break;
          }
        }
      }
    }
    const peak = Math.max(...burn.samples.map((s) => s.thrustVac));
    return { name: nameOf(), kind, grain, throat, burn, ts, ws, ringStep, rings, peak, seen: false };
  };

  const webAt = (ts: Float64Array, ws: Float64Array, t: number): number => {
    if (t <= 0) return 0;
    const n = ts.length;
    if (t >= ts[n - 1]) return ws[n - 1];
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (ts[mid] <= t) lo = mid;
      else hi = mid;
    }
    return ws[lo] + ((ws[hi] - ws[lo]) * (t - ts[lo])) / (ts[hi] - ts[lo]);
  };
  const sampleAt = (setup: Setup, t: number) => {
    const samples = setup.burn.samples;
    const n = samples.length;
    if (t >= setup.burn.time) return samples[n - 1];
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].t <= t) lo = mid;
      else hi = mid;
    }
    return samples[lo];
  };

  let setup = build();
  let ghost: Setup | null = null;
  let t = 0;
  let lit = false;
  let playing = false;
  let lastFrame = 0;
  const finished = new Set<Kind>();

  const timeOut = readout(readouts, { label: 'Time since ignition', unit: 's' });
  const pressureOut = readout(readouts, { label: 'Chamber pressure', unit: 'MPa', tone: 'hot' });
  const thrustOut = readout(readouts, { label: 'Thrust in vacuum', unit: 'kN', tone: 'ok' });
  const areaOut = readout(readouts, { label: 'Burning surface', unit: 'm²' });
  const leftOut = readout(readouts, { label: 'Propellant left', unit: '%' });

  choice<Kind>(controls, {
    label: 'Shape of the hole',
    options: [
      { id: 'round', label: 'Round bore' },
      { id: 'star', label: 'Star' },
      { id: 'slots', label: 'Slots' },
      { id: 'end', label: 'End burner' },
    ],
    value: kind,
    onChange: (id) => {
      kind = id;
      rebuild();
    },
  });
  const pointsSlider = slider(controls, {
    label: 'Points',
    min: 4,
    max: 12,
    step: 1,
    value: points,
    onInput: (value) => {
      points = value;
      rebuild();
    },
  });
  const depthSlider = slider(controls, {
    label: 'Depth of the points',
    min: 4,
    max: 16,
    step: 1,
    value: depth * 100,
    unit: 'cm',
    onInput: (value) => {
      depth = value / 100;
      rebuild();
    },
  });
  const timeSlider = slider(controls, {
    label: 'Time since ignition',
    min: 0,
    max: 1,
    step: 0.001,
    value: 0,
    unit: 's',
    tone: 'hot',
    format: (value) => fixed(value * setup.burn.time, 1),
    onInput: (value) => {
      lit = true;
      playing = false;
      t = value * setup.burn.time;
      show();
    },
  });
  const row = actions(controls);
  const lightButton = button(row, { label: 'Light it', primary: true, onClick: () => toggle() });
  button(row, {
    label: 'Start over',
    onClick: () => {
      playing = false;
      lit = false;
      t = 0;
      show();
    },
  });

  const pointsName = pointsSlider.element.querySelector('.ctl-name')!;
  const depthName = depthSlider.element.querySelector('.ctl-name')!;
  const timeName = timeSlider.element.querySelector('.ctl-name')!;

  const labelControls = () => {
    const shaped = kind === 'star' || kind === 'slots';
    for (const control of [pointsSlider, depthSlider]) {
      control.setDisabled(!shaped);
      control.element.style.opacity = shaped ? '' : '0.4';
    }
    pointsName.textContent = kind === 'slots' ? 'Slots' : 'Points of the star';
    depthName.textContent = kind === 'slots' ? 'Depth of the slots' : 'Depth of the points';
    const speed = setup.burn.time / PLAYBACK;
    timeName.textContent = speed > 1.3 && !reducedMotion() ? `Time (played ${fixed(speed, 0)}× faster)` : 'Time';
  };

  // Rebuilding the grid takes a few tens of milliseconds: do it at most once a frame.
  let pending = 0;
  const rebuild = () => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      const previous = setup;
      setup = build();
      if (previous.seen && previous.name !== setup.name) ghost = previous;
      playing = false;
      lit = false;
      t = 0;
      labelControls();
      show();
    });
  };

  const toggle = () => {
    if (playing) {
      playing = false;
      show();
      return;
    }
    if (!lit || t >= setup.burn.time) t = 0;
    lit = true;
    if (reducedMotion()) {
      t = setup.burn.time;
      show();
      return;
    }
    playing = true;
    lastFrame = 0;
    requestAnimationFrame(frame);
    show();
  };

  const frame = (now: number) => {
    if (!playing) return;
    const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0;
    lastFrame = now;
    t = Math.min(setup.burn.time, t + (dt * setup.burn.time) / PLAYBACK);
    if (t >= setup.burn.time) playing = false;
    show();
    if (playing) requestAnimationFrame(frame);
  };

  const show = () => {
    const s = sampleAt(setup, t);
    const done = lit && t >= setup.burn.time;
    if (lit) setup.seen = true;
    const burning = lit && !done;
    timeOut.set(lit ? fixed(t, 1) : '0.0');
    pressureOut.set(burning ? fixed(s.pc / 1e6, 2) : '0.00');
    const thrustNow = burning ? s.thrustVac : 0;
    thrustOut.set(thrustNow >= 1e4 ? fixed(thrustNow / 1e3, 0) : fixed(thrustNow / 1e3, 1));
    areaOut.set(burning ? sig(s.area, 3) : lit ? '0' : sig(setup.burn.samples[0].area, 3));
    const total = setup.burn.propellant;
    // Propellant burned so far, from the burn record (the model's mass flow, integrated).
    let used = 0;
    const samples = setup.burn.samples;
    for (let i = 1; i < samples.length && samples[i].t <= t; i++) used += samples[i - 1].flow * (samples[i].t - samples[i - 1].t);
    const loaded = setup.grain ? setup.grain.propellantArea * LENGTH * PROPELLANT.density : Math.PI * CASE_RADIUS ** 2 * LENGTH * PROPELLANT.density;
    leftOut.set(lit ? fixed(clamp(100 * (1 - (done ? total : used) / loaded), 0, 100), 0) : '100');
    timeSlider.value = setup.burn.time > 0 ? t / setup.burn.time : 0;
    lightButton.textContent = playing ? 'Pause' : done ? 'Burn again' : lit && t > 0 ? 'Carry on' : 'Light it';
    if (kind === 'round' && lit && t >= 0.75 * setup.burn.time) chapter.reveal('bore');
    if (done && !finished.has(kind)) {
      finished.add(kind);
      track('Experiment Outcome', { chapter: 'solid-boosters', experiment: 'grain', outcome: `burned-${kind}` });
    }
    stage.redraw();
  };

  // The cross-section is painted cell by cell from the distance field: one comparison
  // per cell per frame, never a new distance field.
  let image: ImageData | null = null;
  const offscreen = document.createElement('canvas');
  const offscreenContext = offscreen.getContext('2d')!;

  const paintSection = (grain: Grain, rings: Uint8Array, w: number, burning: boolean, scale: number) => {
    const n = grain.size;
    if (!image || image.width !== n) {
      offscreen.width = n;
      offscreen.height = n;
      image = offscreenContext.createImageData(n, n);
    }
    const data = image.data;
    const cell = grain.cell;
    const band = Math.max(1.6 * cell, 2.2 / scale);
    const distance = grain.distance;
    const port = burning ? GAS : EMPTY;
    // The edge is drawn with partial cells so it is smooth, not stepped: a cell straddling
    // the surface is coloured by how much of it lies on each side.
    const edge = lit ? w : 0;
    for (let k = 0, p = 0; k < distance.length; k++, p += 4) {
      const d = distance[k];
      if (d < 0) {
        data[p + 3] = 0;
        continue;
      }
      // Signed distance from the surface: negative in the burned part. Port cells (d = 0)
      // carry no distance inside the port, so they count as a full cell in.
      const s = d === 0 ? -cell - edge : d - edge;
      let c: [number, number, number];
      if (s <= -cell / 2) c = rings[k] && lit ? RING : port;
      else if (s >= cell / 2) c = PROPELLANT_RGB;
      else c = mix(port, PROPELLANT_RGB, s / cell + 0.5);
      if (burning) {
        if (s <= 0 && s > -band) c = mix(c, HOT, Math.min(1, (band + s) / cell));
        else if (s > 0 && s < band * 0.8) c = mix(c, GLOW, 1 - s / (band * 0.8));
      }
      data[p] = c[0];
      data[p + 1] = c[1];
      data[p + 2] = c[2];
      data[p + 3] = 255;
    }
    offscreenContext.putImageData(image, 0, 0);
  };

  const drawSection = (ctx: CanvasRenderingContext2D, box: Rect) => {
    const burning = lit && t < setup.burn.time;
    const w = lit ? webAt(setup.ts, setup.ws, t) : 0;
    if (setup.grain && setup.rings) {
      const grain = setup.grain;
      const size = Math.min(box.w, box.h);
      const scale = (size - 8) / (2 * CASE_RADIUS); // px per metre
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      paintSection(grain, setup.rings, w, burning, scale);
      const span = grain.size * grain.cell * scale;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.beginPath();
      ctx.arc(cx, cy, CASE_RADIUS * scale, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(offscreen, cx - span / 2, cy - span / 2, span, span);
      ctx.restore();
      ctx.strokeStyle = STAGE.metalLight;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, CASE_RADIUS * scale + 1.5, 0, Math.PI * 2);
      ctx.stroke();
      label(ctx, 'seen end-on', box.x, box.y + 12, { color: STAGE.soft, size: 11 });
      return;
    }
    // End burner, seen from the side: it burns from its back face toward the front.
    const nozzleLen = Math.min(box.w * 0.16, 40);
    const caseW = box.w - nozzleLen - 6;
    const caseH = Math.min(box.h * 0.55, (caseW * 2 * CASE_RADIUS) / LENGTH);
    const x0 = box.x + 2;
    const y0 = box.y + (box.h - caseH) / 2;
    const scale = caseW / LENGTH;
    const face = x0 + (LENGTH - w) * scale;
    ctx.fillStyle = `rgb(${PROPELLANT_RGB.join(',')})`;
    ctx.fillRect(x0, y0, face - x0, caseH);
    ctx.fillStyle = burning ? `rgb(${GAS.join(',')})` : `rgb(${EMPTY.join(',')})`;
    ctx.fillRect(face, y0, x0 + caseW - face, caseH);
    if (lit) {
      ctx.strokeStyle = `rgb(${RING.join(',')})`;
      ctx.lineWidth = 1;
      for (let tr = setup.ringStep; tr < Math.min(t, setup.burn.time); tr += setup.ringStep) {
        const x = Math.round(x0 + (LENGTH - webAt(setup.ts, setup.ws, tr)) * scale) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y0 + caseH);
        ctx.stroke();
      }
    }
    if (burning) {
      ctx.fillStyle = STAGE.hot;
      ctx.fillRect(face - 1.5, y0, 3, caseH);
    }
    ctx.strokeStyle = STAGE.metalLight;
    ctx.lineWidth = 3;
    ctx.strokeRect(x0, y0, caseW, caseH);
    // Nozzle.
    const nx = x0 + caseW;
    const cy = y0 + caseH / 2;
    const throat = Math.max(2, Math.sqrt(setup.throat / Math.PI) * scale);
    ctx.beginPath();
    ctx.moveTo(nx, cy - caseH * 0.32);
    ctx.lineTo(nx + nozzleLen * 0.35, cy - throat);
    ctx.lineTo(nx + nozzleLen, cy - throat * 2.7);
    ctx.moveTo(nx, cy + caseH * 0.32);
    ctx.lineTo(nx + nozzleLen * 0.35, cy + throat);
    ctx.lineTo(nx + nozzleLen, cy + throat * 2.7);
    ctx.stroke();
    if (burning) {
      const plume = ctx.createLinearGradient(nx + nozzleLen, 0, box.x + box.w + 10, 0);
      plume.addColorStop(0, alpha(STAGE.hot, 0.7));
      plume.addColorStop(1, alpha(STAGE.hot, 0));
      ctx.fillStyle = plume;
      ctx.fillRect(nx + nozzleLen, cy - throat * 2.7, box.x + box.w - nx - nozzleLen + 6, throat * 5.4);
    }
    label(ctx, 'seen from the side', box.x, y0 - 30, { color: STAGE.soft, size: 11 });
    label(ctx, 'front', x0, y0 - 10, { color: STAGE.soft, size: 11 });
    label(ctx, 'nozzle', nx + nozzleLen, y0 - 10, { color: STAGE.soft, size: 11, align: 'right' });
    label(ctx, 'no hole: only the back face burns', box.x, y0 + caseH + 22, { color: STAGE.soft, size: 11 });
  };

  const drawLegend = (ctx: CanvasRenderingContext2D, x: number, y: number, width: number) => {
    const items: [string, string][] = [
      [`rgb(${PROPELLANT_RGB.join(',')})`, 'propellant'],
      [STAGE.hot, 'burning surface'],
      [`rgb(${RING.join(',')})`, `surface every ${setup.ringStep >= 1 ? fixed(setup.ringStep, 0) : sig(setup.ringStep, 1)} s`],
    ];
    let cx = x;
    let cy = y;
    ctx.save();
    ctx.font = `11px 'B612', sans-serif`;
    for (const [color, text] of items) {
      const itemWidth = 16 + ctx.measureText(text).width + 14;
      if (cx + itemWidth > x + width && cx > x) {
        cx = x;
        cy += 17;
      }
      ctx.fillStyle = color;
      ctx.fillRect(cx, cy - 8, 10, 10);
      label(ctx, text, cx + 15, cy + 1, { color: STAGE.soft, size: 11 });
      cx += itemWidth;
    }
    ctx.restore();
  };

  const curve = (s: Setup, upTo: number): [number, number][] => {
    const out: [number, number][] = [];
    for (const sample of s.burn.samples) {
      if (sample.t > upTo) break;
      out.push([sample.t, sample.thrustVac / 1e3]);
    }
    if (upTo >= s.burn.time) out.push([s.burn.time, 0]);
    else if (out.length) out.push([upTo, sampleAt(s, upTo).thrustVac / 1e3]);
    return out;
  };

  const stage = createStage(stageElement, {
    aspect: 1.9,
    narrowAspect: 0.6,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      let sectionBox: Rect;
      let plotBox: Rect;
      let legendY: number;
      if (narrow) {
        const size = Math.min(w - 24, h * 0.5);
        sectionBox = { x: (w - size) / 2, y: 10, w: size, h: size };
        legendY = size + 30;
        plotBox = { x: 6, y: legendY + 34, w: w - 12, h: h - legendY - 38 };
      } else {
        const size = h - 52;
        sectionBox = { x: 16, y: 12, w: size, h: size };
        legendY = h - 20;
        plotBox = { x: size + 34, y: 12, w: w - size - 46, h: h - 24 };
      }
      drawSection(ctx, sectionBox);
      drawLegend(ctx, narrow ? 12 : 16, legendY, narrow ? w - 24 : sectionBox.w + 4);

      // A much longer dashed curve (the end burner) is cut off rather than squashing this one.
      const tMax = Math.max(setup.burn.time, Math.min(ghost?.burn.time ?? 0, 2.2 * setup.burn.time));
      const ghostCut = ghost !== null && ghost.burn.time > tMax * 1.02;
      const fMax = Math.max(setup.peak, ghost?.peak ?? 0) / 1e3;
      const yTop = niceStep(fMax * 1.12, 4) * Math.ceil((fMax * 1.12) / niceStep(fMax * 1.12, 4));
      const series = [];
      if (ghost) series.push({ points: curve(ghost, Infinity), color: STAGE.soft, width: 1.5, dashed: true, label: `before: ${ghost.name}` });
      series.push({ points: lit ? curve(setup, t) : [], color: STAGE.ok, width: 2.5, fill: true, label: setup.name });
      drawPlot(ctx, plotBox, {
        xLabel: 'time since ignition (s)',
        yLabel: 'thrust in vacuum (kN)',
        xRange: [0, tMax * 1.02],
        yRange: [0, yTop],
        series,
        marker: lit && t < setup.burn.time ? { x: t, color: STAGE.soft } : undefined,
        compact: narrow,
      });
      if (ghostCut && ghost) {
        const scales = plotScales(plotBox, { xRange: [0, 1], yRange: [0, 1], compact: narrow, xLabel: 'x', yLabel: 'y' });
        label(ctx, `dashed curve runs on to ${fixed(ghost.burn.time, 0)} s →`, scales.inner.x + scales.inner.w - 4, scales.inner.y + scales.inner.h - 8, { color: STAGE.soft, size: 11, align: 'right', backed: true });
      }
      if (!lit) {
        const scales = plotScales(plotBox, { xRange: [0, 1], yRange: [0, 1], compact: narrow, xLabel: 'x', yLabel: 'y' });
        label(ctx, 'Press “Light it”', scales.inner.x + scales.inner.w / 2, scales.inner.y + scales.inner.h * 0.55, { color: STAGE.soft, size: 12, align: 'center' });
      }
    },
  });
  labelControls();
  show();
}

// ------------------------------------------------------- 9.2 the pressure balance
{
  const { stage: stageElement, controls, readouts } = plateParts('balance');

  const P0 = 5e6; // Pa, the motor's normal running pressure
  const LIMIT = 10e6; // Pa, what its case is built to hold (chosen for this experiment)
  // Time the chamber's gas takes to be replaced, s: chosen so that at n = 0.34 the motor
  // settles with the 0.08 s time constant the dossier derives for its teaching motors.
  const TAU0 = 0.08 * (1 - 0.34);
  const WINDOW = 1.5; // s of model time shown
  const PLAY = 2.4; // s of real time to draw it
  const P_MAX = 15; // MPa, plot range

  let n = 0.34;
  let change = 10; // percent change in burning area
  let trace: [number, number][] = [];
  let outcome: 'settles' | 'bursts' | 'goes out' = 'settles';
  let endTime = WINDOW;
  let drawn = 0; // model time drawn so far
  let last = 0;
  let animating = false;
  const reported = new Set<string>();

  const nOut = readout(readouts, { label: 'Pressure exponent n' });
  const ampOut = readout(readouts, { label: 'Pressure change', unit: '%', tone: 'hot' });
  const newOut = readout(readouts, { label: 'Steady pressure afterwards', unit: 'MPa', tone: 'hot' });
  const outcomeOut = readout(readouts, { label: 'The motor' });

  const compute = () => {
    const s = 1 + change / 100;
    trace = pressureAfterChange(P0, s, n, TAU0, WINDOW, 900);
    outcome = 'settles';
    endTime = WINDOW;
    for (const [time, p] of trace) {
      if (p >= LIMIT) {
        outcome = 'bursts';
        endTime = time;
        break;
      }
      if (p <= 0.1 * P0) {
        outcome = 'goes out';
        endTime = time;
        break;
      }
    }
    trace = trace.filter(([time]) => time <= endTime);
  };

  const show = () => {
    const s = 1 + change / 100;
    const settled = settledPressure(P0, s, n);
    nOut.set(fixed(n, 2));
    const final = trace[trace.length - 1][1];
    if (settled !== null && outcome !== 'goes out') {
      // n < 1: there is a steady pressure, even if the case cannot hold it.
      ampOut.set(`${settled >= P0 ? '+' : ''}${fixed(100 * (settled / P0 - 1), 0)}`, '%');
      newOut.set(fixed(settled / 1e6, 2), 'MPa');
    } else if (outcome === 'settles') {
      ampOut.set(`${final >= P0 ? '+' : ''}${fixed(100 * (final / P0 - 1), 0)}`, '%');
      newOut.set(fixed(final / 1e6, 2), 'MPa');
    } else if (outcome === 'bursts') {
      ampOut.set('runs away', '');
      newOut.set('none steady', '');
    } else {
      ampOut.set('−100', '%');
      newOut.set('0', 'MPa');
    }
    const finishedDrawing = drawn >= endTime;
    outcomeOut.set(!finishedDrawing ? '…' : outcome === 'settles' ? (Math.abs(change) < 0.5 ? 'runs steadily' : 'settles') : outcome === 'bursts' ? 'case bursts' : 'goes out');
    if (finishedDrawing && outcome !== 'settles' && !reported.has(outcome)) {
      reported.add(outcome);
      track('Experiment Outcome', { chapter: 'solid-boosters', experiment: 'balance', outcome: outcome === 'bursts' ? 'case-burst' : 'went-out' });
    }
    stage.redraw();
  };

  const run = () => {
    compute();
    if (reducedMotion()) {
      drawn = endTime;
      show();
      return;
    }
    drawn = 0;
    last = 0;
    if (!animating) {
      animating = true;
      requestAnimationFrame(frame);
    }
    show();
  };

  const frame = (now: number) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    drawn = Math.min(endTime, drawn + (dt * WINDOW) / PLAY);
    show();
    if (drawn < endTime) requestAnimationFrame(frame);
    else animating = false;
  };

  slider(controls, {
    label: 'Pressure exponent n (how much faster it burns when squeezed)',
    min: 0.2,
    max: 1.2,
    step: 0.01,
    value: n,
    tone: 'hot',
    onInput: (value) => {
      n = value;
      run();
    },
  });
  slider(controls, {
    label: 'Change in burning area',
    min: -20,
    max: 20,
    step: 1,
    value: change,
    unit: '%',
    format: (value) => `${value > 0 ? '+' : ''}${fixed(value, 0)}`,
    onInput: (value) => {
      change = value;
      run();
    },
  });
  const row = actions(controls);
  button(row, { label: 'Run it again', onClick: run });

  const pressureAt = (time: number): number => {
    let p = P0;
    for (const [tt, pp] of trace) {
      if (tt > time) break;
      p = pp;
    }
    return p;
  };

  const stage = createStage(stageElement, {
    aspect: 2.1,
    narrowAspect: 0.66,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const s = 1 + change / 100;
      const left: Rect = narrow ? { x: 6, y: 8, w: w - 12, h: h * 0.5 - 12 } : { x: 8, y: 10, w: w * 0.5 - 14, h: h - 20 };
      const right: Rect = narrow ? { x: 6, y: h * 0.5 + 6, w: w - 12, h: h * 0.5 - 12 } : { x: w * 0.5 + 6, y: 10, w: w * 0.5 - 14, h: h - 20 };

      // Left: gas made and gas leaving, against chamber pressure.
      const made: [number, number][] = [];
      const before: [number, number][] = [];
      for (let i = 0; i <= 120; i++) {
        const p = (P_MAX * 1e6 * i) / 120;
        made.push([p / 1e6, gasMade(p, P0, s, n)]);
        before.push([p / 1e6, gasMade(p, P0, 1, n)]);
      }
      const leaving: [number, number][] = [
        [0, 0],
        [P_MAX, gasLeaving(P_MAX * 1e6, P0)],
      ];
      const yMax = 3.2;
      const options = {
        xLabel: 'chamber pressure (MPa)',
        yLabel: narrow ? 'gas flow (× normal)' : 'gas flow, as a multiple of normal',
        xRange: [0, P_MAX] as [number, number],
        yRange: [0, yMax] as [number, number],
        compact: narrow,
      };
      const scale = plotScales(left, options);
      // The region the case cannot hold.
      ctx.fillStyle = alpha(STAGE.bad, 0.1);
      ctx.fillRect(scale.x(LIMIT / 1e6), scale.inner.y, scale.inner.x + scale.inner.w - scale.x(LIMIT / 1e6), scale.inner.h);
      drawPlot(ctx, left, {
        ...options,
        series: [
          ...(Math.abs(change) >= 0.5 ? [{ points: before, color: STAGE.soft, width: 1.2, dashed: true }] : []),
          { points: leaving, color: STAGE.ok, width: 2 },
          { points: made, color: STAGE.hot, width: 2.5 },
        ],
      });
      label(ctx, 'made by the burning surface', scale.inner.x + 8, scale.inner.y + 14, { color: STAGE.hot, size: 12, backed: true });
      label(ctx, 'leaving through the throat', scale.inner.x + 8, scale.inner.y + 31, { color: STAGE.ok, size: 12, backed: true });
      label(ctx, 'case bursts', scale.x(LIMIT / 1e6) + 6, scale.inner.y + scale.inner.h - 44, { color: STAGE.bad, size: 11, backed: true });
      // Which way the pressure is pushed, all along the axis.
      const ay = scale.inner.y + scale.inner.h - 26;
      for (let p = 0.75; p < P_MAX; p += 1.5) {
        const diff = gasMade(p * 1e6, P0, s, n) - gasLeaving(p * 1e6, P0);
        if (Math.abs(diff) < 0.02) continue;
        const x = scale.x(p);
        const dir = diff > 0 ? 1 : -1;
        arrow(ctx, x - dir * 7, ay, x + dir * 7, ay, alpha(diff > 0 ? STAGE.hot : STAGE.ok, 0.85), 1.6);
      }
      // Where the motor is now.
      const now = pressureAt(drawn);
      if (now <= P_MAX * 1e6) {
        ctx.fillStyle = STAGE.ink;
        ctx.beginPath();
        ctx.arc(scale.x(now / 1e6), scale.y(Math.min(yMax, gasLeaving(now, P0))), 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      const settled = settledPressure(P0, s, n);
      if (settled !== null && settled < P_MAX * 1e6 && n < 1) {
        ctx.strokeStyle = STAGE.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(scale.x(settled / 1e6), scale.y(gasLeaving(settled, P0)), 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Right: the chamber pressure after the change.
      const shown = trace.filter(([time]) => time <= drawn).map(([time, p]): [number, number] => [time, Math.min(p, P_MAX * 1e6) / 1e6]);
      drawPlot(ctx, right, {
        xLabel: 'time after the change (s)',
        yLabel: 'chamber pressure (MPa)',
        xRange: [0, WINDOW],
        yRange: [0, P_MAX],
        series: [{ points: shown, color: STAGE.hot, width: 2.5 }],
        hLines: [
          { y: LIMIT / 1e6, color: STAGE.bad, label: 'what the case can hold' },
          { y: P0 / 1e6, color: STAGE.soft },
        ],
        compact: narrow,
      });
      const rs = plotScales(right, { xRange: [0, WINDOW], yRange: [0, P_MAX], compact: narrow, xLabel: 'x', yLabel: 'y' });
      // "before", on the side of the line the curve does not go.
      const rising = trace[trace.length - 1][1] >= P0;
      label(ctx, 'before', rs.inner.x + rs.inner.w - 4, rs.y(P0 / 1e6) + (rising ? 15 : -5), { color: STAGE.soft, size: 11, align: 'right' });
      if (drawn >= endTime && outcome === 'bursts') {
        const x = rs.x(endTime);
        const y = rs.y(LIMIT / 1e6);
        ctx.strokeStyle = STAGE.bad;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x - 7, y - 7);
        ctx.lineTo(x + 7, y + 7);
        ctx.moveTo(x + 7, y - 7);
        ctx.lineTo(x - 7, y + 7);
        ctx.stroke();
        label(ctx, 'burst', x + (x > rs.inner.x + rs.inner.w - 60 ? -12 : 12), y + 18, { color: STAGE.bad, size: 12, align: x > rs.inner.x + rs.inner.w - 60 ? 'right' : 'left', backed: true });
      }
      if (drawn >= endTime && outcome === 'goes out') {
        label(ctx, 'flame out', rs.x(endTime) + 8, rs.y(0.5) - 6, { color: STAGE.soft, size: 12 });
      }
    },
  });
  run();
}

// ------------------------------------------------------- figures in the running text
{
  const facts = FACTS as Record<string, (typeof FACTS)[FactId]>;
  for (const element of document.querySelectorAll<HTMLElement>('[data-fact]')) {
    const fact = facts[element.dataset.fact ?? ''];
    if (!fact) throw new Error(`Unknown fact "${element.dataset.fact}"`);
    element.textContent = shown(fact) ? fact.text : '';
  }
  // Anything that needs a fact stays hidden until every fact it needs may be printed.
  for (const element of document.querySelectorAll<HTMLElement>('[data-needs]')) {
    const ids = (element.dataset.needs ?? '').split(/\s+/).filter(Boolean);
    element.hidden = !ids.every((id) => facts[id] && shown(facts[id]));
  }
  // A sentence with a figure that may not be printed is hidden with its figure.
  for (const element of document.querySelectorAll<HTMLElement>('[data-fact]')) {
    const fact = facts[element.dataset.fact ?? ''];
    if (!shown(fact)) (element.closest('[data-needs], p, li, tr') as HTMLElement | null)?.setAttribute('hidden', '');
  }
  // The model's own numbers quoted in the text.
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-model="${name}"]`)) element.textContent = text;
  };
  const rise = (n: number) => 100 * (Math.pow(1.1, 1 / (1 - n)) - 1);
  set('rise-034', `${fixed(rise(0.34), 0)}%`);
  set('rise-09', `${fixed(rise(0.9), 0)}%`);
}
