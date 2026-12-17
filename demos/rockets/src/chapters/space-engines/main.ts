/**
 * Chapter 10, "What changes when the engine only ever runs in vacuum?": two experiments.
 *
 *   trip   low orbit to geostationary orbit with a chemical engine and an ion engine
 *   power  at fixed power, more exhaust speed means less thrust: F = 2ηP/v_e
 */
import { G0, R_EARTH_EQUATOR } from '../../physics/constants.ts';
import { thrustCoefficient } from '../../physics/nozzle.ts';
import { initChapter } from '../../shell/chapter.ts';
import { label } from '../../ui/art.ts';
import { actions, button, plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, duration, fixed, sig } from '../../ui/format.ts';
import { FONT, STAGE, alpha } from '../../ui/palette.ts';
import { drawPlot, niceTicks, plotScales, type Rect } from '../../ui/plot.ts';
import { createStage, reducedMotion } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { FACTS, THRUSTERS, shown, type FactId } from './facts.ts';
import {
  GEO_RADIUS,
  LEO_RADIUS,
  chemicalTrip,
  edelbaum,
  electricThrust,
  electricTrip,
  hohmann,
  impliedEfficiency,
  spiral,
  transferPosition,
  vacuumShare,
  voltageFor,
} from './model.ts';

const chapter = initChapter('space-engines');

/**
 * Two paths that are neither fuel, oxidizer nor hot gas: the chemical stage drawn in the
 * stage's ink, the ion engine in violet (the glow of a xenon beam).
 */
const CHEM = STAGE.ink;
const ION = '#c4a0ff';
const DAY = 86400;
const YEAR = 365.25 * DAY;

// ---------------------------------------------------------------- 10.1 the trip
{
  const { stage: stageElement, controls, readouts } = plateParts('trip');
  const M0 = 2000; // kg in low orbit
  const DRAWN_TURNS = 6;
  const T_START = 600; // s: the left edge of the time axis
  const PLAY = 7; // s of real time for the whole trip

  let chemIsp = 320;
  let power = 10e3;
  let ionIsp = 2000;
  let efficiency = 0.55;
  let clock = 0; // s since leaving low orbit
  let playing = false;
  let last = 0;
  let revealed = false;

  const transfer = hohmann();
  const ionDv = edelbaum();
  let chem = chemicalTrip(transfer, chemIsp, M0);
  let ion = electricTrip(ionDv, ionIsp, power, efficiency, M0);
  let path = spiral(ion.time);
  const end = () => Math.max(ion.time, chem.time) * 1.15;
  /** The time axis reaches past the slower arrival, and always past a year. */
  const axisEnd = () => Math.max(2 * YEAR, end() * 1.6);

  const chemPropOut = readout(readouts, { label: 'Chemical: propellant', unit: 'kg' });
  const chemTimeOut = readout(readouts, { label: 'Chemical: trip' });
  const ionThrustOut = readout(readouts, { label: 'Ion engine: thrust', unit: 'mN', tone: 'ok' });
  const ionPropOut = readout(readouts, { label: 'Ion engine: propellant', unit: 'kg' });
  const ionTimeOut = readout(readouts, { label: 'Ion engine: trip' });
  const ratioOut = readout(readouts, { label: 'Ion uses, of the chemical propellant', unit: '%' });

  const recompute = () => {
    chem = chemicalTrip(transfer, chemIsp, M0);
    ion = electricTrip(ionDv, ionIsp, power, efficiency, M0);
    path = spiral(ion.time);
    clock = Math.min(clock, end());
    show();
  };

  slider(controls, {
    label: 'Chemical engine: specific impulse',
    min: 220,
    max: 465,
    step: 1,
    value: chemIsp,
    unit: 's',
    tone: 'hot',
    onInput: (value) => {
      chemIsp = value;
      recompute();
    },
  });
  slider(controls, {
    label: 'Ion engine: electrical power',
    min: 1,
    max: 30,
    step: 0.1,
    value: power / 1e3,
    unit: 'kW',
    log: true,
    format: (value) => sig(value, 2),
    onInput: (value) => {
      power = value * 1e3;
      recompute();
    },
  });
  slider(controls, {
    label: 'Ion engine: specific impulse',
    min: 1000,
    max: 5000,
    step: 50,
    value: ionIsp,
    unit: 's',
    tone: 'hot',
    format: (value) => fixed(value, 0),
    onInput: (value) => {
      ionIsp = value;
      recompute();
    },
  });
  slider(controls, {
    label: 'Ion engine: efficiency',
    min: 0.5,
    max: 0.7,
    step: 0.01,
    value: efficiency,
    onInput: (value) => {
      efficiency = value;
      recompute();
    },
  });
  // The clock runs on a logarithmic scale: hours and years in one sweep.
  const clockSlider = slider(controls, {
    label: 'Time since leaving low orbit',
    min: 0,
    max: 1,
    step: 0.001,
    value: 0,
    format: (value) => (value <= 0 ? '0' : duration(T_START * Math.pow(end() / T_START, value))),
    onInput: (value) => {
      playing = false;
      clock = value <= 0 ? 0 : T_START * Math.pow(end() / T_START, value);
      show();
    },
  });
  const row = actions(controls);
  const flyButton = button(row, { label: 'Fly both', primary: true, onClick: () => fly() });
  button(row, {
    label: 'Start over',
    onClick: () => {
      playing = false;
      clock = 0;
      show();
    },
  });

  const position = () => (clock <= 0 ? 0 : Math.log(clock / T_START) / Math.log(end() / T_START));

  const fly = () => {
    if (playing) {
      playing = false;
      show();
      return;
    }
    if (clock >= end() * 0.999) clock = 0;
    if (reducedMotion()) {
      clock = end();
      show();
      return;
    }
    playing = true;
    last = 0;
    requestAnimationFrame(frame);
    show();
  };

  const frame = (now: number) => {
    if (!playing) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const next = clamp(position() + dt / PLAY, 0, 1);
    clock = T_START * Math.pow(end() / T_START, Math.max(next, 1e-6));
    if (next >= 1) {
      clock = end();
      playing = false;
    }
    show();
    if (playing) requestAnimationFrame(frame);
  };

  const show = () => {
    chemPropOut.set(fixed(chem.propellant, 0));
    chemTimeOut.set(duration(chem.time));
    ionThrustOut.set(sig(ion.thrust * 1e3, 3));
    ionPropOut.set(fixed(ion.propellant, 0));
    ionTimeOut.set(duration(ion.time));
    ratioOut.set(fixed((100 * ion.propellant) / chem.propellant, 0));
    clockSlider.value = position();
    flyButton.textContent = playing ? 'Pause' : clock >= end() * 0.999 ? 'Fly again' : clock > 0 ? 'Carry on' : 'Fly both';
    if (clock >= ion.time && clock > 0) {
      chapter.reveal('trip');
      if (!revealed) {
        revealed = true;
        track('Experiment Outcome', { chapter: 'space-engines', experiment: 'trip', outcome: 'ion-arrived' });
      }
    }
    stage.redraw();
  };

  /** Where the ion spacecraft is at time t: radius and the angle it is drawn at. */
  const ionAt = (t: number): { r: number; angle: number } => {
    const total = path[path.length - 1];
    const turnsTotal = total.turns;
    const i = Math.min(path.length - 1, Math.max(0, Math.floor((t / ion.time) * (path.length - 1))));
    const p = path[i];
    return { r: p.r, angle: (2 * Math.PI * DRAWN_TURNS * p.turns) / turnsTotal };
  };

  const drawOrbits = (ctx: CanvasRenderingContext2D, box: Rect, narrow: boolean) => {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const scale = (Math.min(box.w, box.h) / 2 - 10) / GEO_RADIUS;
    const P = (r: number, angle: number): [number, number] => [cx + r * scale * Math.cos(angle), cy - r * scale * Math.sin(angle)];

    // Geostationary orbit and low orbit.
    ctx.strokeStyle = STAGE.soft;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, GEO_RADIUS * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Earth, to scale, with low orbit 400 km above it.
    ctx.fillStyle = '#1c3344';
    ctx.beginPath();
    ctx.arc(cx, cy, R_EARTH_EQUATOR * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = STAGE.metalLight;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, LEO_RADIUS * scale, 0, Math.PI * 2);
    ctx.stroke();

    // The planned paths, faint.
    const ellipse = (upTo: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const t = (upTo * i) / 120;
        const p = transferPosition(t, transfer);
        const [x, y] = P(p.r, p.angle);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    };
    const spiralPath = (upTo: number) => {
      ctx.beginPath();
      const n = path.length - 1;
      const last = Math.min(n, Math.floor((upTo / ion.time) * n));
      for (let i = 0; i <= last; i++) {
        const p = path[i];
        const [x, y] = P(p.r, (2 * Math.PI * DRAWN_TURNS * p.turns) / path[n].turns);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    };
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = alpha(ION, 0.28);
    spiralPath(ion.time);
    ctx.stroke();
    ctx.strokeStyle = alpha(CHEM, 0.3);
    ellipse(transfer.time);
    ctx.stroke();

    // The paths flown so far.
    if (clock > 0) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = ION;
      spiralPath(Math.min(clock, ion.time));
      ctx.stroke();
      ctx.strokeStyle = CHEM;
      ellipse(Math.min(clock, transfer.time));
      ctx.stroke();
    }

    // The two burns of the chemical stage, as flashes of exhaust where they happen.
    const burn = (x: number, y: number, done: boolean) => {
      ctx.fillStyle = done ? STAGE.hot : alpha(STAGE.hot, 0.35);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    };
    const [px, py] = P(LEO_RADIUS, 0);
    const [ax, ay] = P(GEO_RADIUS, Math.PI);
    burn(px, py, clock > 0);
    burn(ax, ay, clock >= transfer.time);

    // The two spacecraft.
    const craft = (x: number, y: number, color: string) => {
      ctx.fillStyle = color;
      ctx.strokeStyle = STAGE.bg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    const c = transferPosition(Math.min(clock, transfer.time), transfer);
    const i = ionAt(Math.min(clock, ion.time));
    craft(...P(i.r, i.angle), ION);
    craft(...P(c.r, c.angle), CHEM);

    // Labels.
    label(ctx, 'geostationary', box.x + 2, box.y + 12, { color: STAGE.soft, size: 11 });
    label(ctx, narrow ? 'Earth to scale' : 'Earth and orbits to scale', box.x + box.w - 2, box.y + 12, { color: STAGE.soft, size: 11, align: 'right' });
    const turns = path[path.length - 1].turns;
    label(ctx, `spiral drawn with ${DRAWN_TURNS} of its ${fixed(turns, 0)} turns`, box.x + box.w - 2, box.y + box.h - 2, { color: alpha(ION, 0.9), size: 11, align: 'right' });
  };

  const xTicks: [number, string][] = [
    [3600, '1 h'],
    [DAY, '1 day'],
    [30.44 * DAY, '1 month'],
    [YEAR, '1 year'],
    [10 * YEAR, '10 years'],
  ];

  const drawTimePlot = (ctx: CanvasRenderingContext2D, rect: Rect, narrow: boolean) => {
    const inner = { x: rect.x + (narrow ? 42 : 50), y: rect.y + 30, w: rect.w - (narrow ? 50 : 60), h: rect.h - 66 };
    const X = (t: number) => inner.x + (Math.log(Math.max(t, T_START) / T_START) / Math.log(axisEnd() / T_START)) * inner.w;
    const Y = (m: number) => inner.y + inner.h - (m / M0) * inner.h;
    ctx.save();
    ctx.font = `${narrow ? 11 : 12}px ${FONT.sans}`;
    ctx.lineWidth = 1;
    ctx.strokeStyle = STAGE.line;
    ctx.fillStyle = STAGE.soft;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const m of niceTicks(0, M0, 4)) {
      const y = Math.round(Y(m)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(inner.x, y);
      ctx.lineTo(inner.x + inner.w, y);
      ctx.stroke();
      ctx.fillText(m >= 1000 ? `${m / 1000}k` : String(m), inner.x - 6, y);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let lastRight = -Infinity;
    for (const [t, text] of xTicks) {
      if (t > axisEnd()) continue;
      const x = Math.round(X(t)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, inner.y);
      ctx.lineTo(x, inner.y + inner.h);
      ctx.stroke();
      // Skip a tick label that would run into the one before it.
      const half = ctx.measureText(text).width / 2;
      if (x - half < lastRight + 8 || x + half > rect.x + rect.w) continue;
      ctx.fillText(text, x, inner.y + inner.h + 6);
      lastRight = x + half;
    }
    ctx.textBaseline = 'bottom';
    ctx.fillText(inner.w < 420 ? 'time since leaving low orbit' : 'time since leaving low orbit (each grid step is a longer span)', inner.x + inner.w / 2, rect.y + rect.h - 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('propellant used (kg)', rect.x + 2, rect.y + 2);
    // Axes.
    ctx.strokeStyle = STAGE.soft;
    ctx.beginPath();
    ctx.moveTo(inner.x + 0.5, inner.y);
    ctx.lineTo(inner.x + 0.5, inner.y + inner.h + 0.5);
    ctx.lineTo(inner.x + inner.w, inner.y + inner.h + 0.5);
    ctx.stroke();
    // The whole spacecraft, as a reference line.
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(inner.x, Y(M0) + 0.5);
    ctx.lineTo(inner.x + inner.w, Y(M0) + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    label(ctx, 'the whole spacecraft', inner.x + inner.w - 4, Y(M0) - 5, { color: STAGE.soft, size: 11, align: 'right' });

    if (clock <= 0) {
      label(ctx, 'Press “Fly both”', inner.x + inner.w / 2, inner.y + inner.h * 0.6, { color: STAGE.soft, size: 12, align: 'center' });
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(inner.x, inner.y - 2, inner.w, inner.h + 4);
    ctx.clip();
    // Chemical: the first burn at the start, the second at apogee.
    const tc = Math.min(clock, chem.time);
    ctx.strokeStyle = CHEM;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(X(T_START), Y(0));
    ctx.lineTo(X(T_START), Y(chem.first));
    ctx.lineTo(X(tc), Y(chem.first));
    if (clock >= chem.time) ctx.lineTo(X(chem.time), Y(chem.propellant));
    ctx.stroke();
    // Ion: propellant goes out at a steady rate the whole way.
    const ti = Math.min(clock, ion.time);
    ctx.strokeStyle = ION;
    ctx.beginPath();
    for (let k = 0; k <= 160; k++) {
      const t = T_START * Math.pow(ti / T_START, k / 160);
      const x = X(t);
      const y = Y(ion.flow * t);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
    // Arrivals.
    const arrive = (t: number, m: number, color: string, text: string, below: boolean) => {
      const x = X(t);
      const y = Y(m);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      const right = x > inner.x + inner.w * 0.6;
      label(ctx, text, x + (right ? -8 : 8), y + (below ? 16 : -8), { color, size: 11, align: right ? 'right' : 'left', backed: true });
    };
    if (clock >= chem.time) arrive(chem.time, chem.propellant, CHEM, `arrives after ${duration(chem.time)}`, false);
    if (clock >= ion.time) arrive(ion.time, ion.propellant, ION, `arrives after ${duration(ion.time)}`, ion.propellant < chem.propellant);
    // The clock.
    const x = Math.round(X(clock)) + 0.5;
    if (clock < axisEnd()) {
      ctx.strokeStyle = STAGE.soft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, inner.y);
      ctx.lineTo(x, inner.y + inner.h);
      ctx.stroke();
    }
  };

  const stage = createStage(stageElement, {
    aspect: 2.0,
    narrowAspect: 0.56,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      let orbitBox: Rect;
      let plotBox: Rect;
      let keyY: number;
      if (narrow) {
        const size = Math.min(w - 16, h * 0.52);
        orbitBox = { x: (w - size) / 2, y: 6, w: size, h: size };
        keyY = size + 22;
        plotBox = { x: 4, y: keyY + 40, w: w - 8, h: h - keyY - 44 };
      } else {
        const size = h - 56;
        orbitBox = { x: 12, y: 8, w: size, h: size };
        keyY = size + 26;
        plotBox = { x: size + 30, y: 10, w: w - size - 40, h: h - 20 };
      }
      drawOrbits(ctx, orbitBox, narrow);
      // Key under the drawing.
      const kx = narrow ? 12 : 14;
      const key = (y: number, color: string, text: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(kx, y - 4);
        ctx.lineTo(kx + 16, y - 4);
        ctx.stroke();
        label(ctx, text, kx + 22, y, { color, size: 11 });
      };
      key(keyY, CHEM, `chemical: two burns, Δv ${fixed(transfer.total / 1000, 2)} km/s`);
      key(keyY + 17, ION, `ion engine: spiral, Δv ${fixed(ionDv / 1000, 2)} km/s`);
      drawTimePlot(ctx, plotBox, narrow);
    },
  });
  show();
}

// ------------------------------------------------- 10.2 more exhaust speed, less thrust
{
  const { stage: stageElement, controls, readouts } = plateParts('power');
  let power = 5e3;
  let isp = 2000;
  let efficiency = 0.6;
  let reported = false;

  const thrustOut = readout(readouts, { label: 'Thrust', unit: 'mN', tone: 'ok' });
  const gramsOut = readout(readouts, { label: 'The weight of', unit: 'g' });
  const flowOut = readout(readouts, { label: 'Propellant used per day', unit: 'kg' });
  const voltOut = readout(readouts, { label: 'Voltage for a xenon ion', unit: 'V', tone: 'hot' });

  const show = () => {
    const ve = isp * G0;
    const thrust = electricThrust(power, efficiency, ve);
    thrustOut.set(sig(thrust * 1e3, 3));
    gramsOut.set(sig((thrust / G0) * 1e3, 3));
    flowOut.set(sig((thrust / ve) * DAY, 3));
    voltOut.set(fixed(voltageFor(ve), 0));
    if (isp >= 4500 && !reported) {
      reported = true;
      track('Experiment Outcome', { chapter: 'space-engines', experiment: 'power', outcome: 'high-isp' });
    }
    stage.redraw();
  };

  slider(controls, {
    label: 'Electrical power',
    min: 1,
    max: 30,
    step: 0.1,
    value: power / 1e3,
    unit: 'kW',
    log: true,
    format: (value) => sig(value, 2),
    onInput: (value) => {
      power = value * 1e3;
      show();
    },
  });
  slider(controls, {
    label: 'Specific impulse (exhaust speed)',
    min: 1000,
    max: 5000,
    step: 50,
    value: isp,
    unit: 's',
    tone: 'hot',
    format: (value) => fixed(value, 0),
    onInput: (value) => {
      isp = value;
      show();
    },
  });
  slider(controls, {
    label: 'Efficiency',
    min: 0.5,
    max: 0.7,
    step: 0.01,
    value: efficiency,
    onInput: (value) => {
      efficiency = value;
      show();
    },
  });

  const perKw = (eta: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let s = 1000; s <= 5000; s += 50) out.push([s, electricThrust(1e3, eta, s * G0) * 1e3]);
    return out;
  };
  const low = perKw(0.5);
  const high = perKw(0.7);
  const thrusters = THRUSTERS.filter((t) => shown(t));

  const stage = createStage(stageElement, {
    aspect: 2.3,
    narrowAspect: 0.7,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const plot: Rect = narrow ? { x: 4, y: 8, w: w - 8, h: h * 0.64 } : { x: 8, y: 10, w: w * 0.6, h: h - 20 };
      const bars: Rect = narrow ? { x: 14, y: h * 0.64 + 22, w: w - 28, h: h * 0.36 - 30 } : { x: w * 0.6 + 34, y: 30, w: w * 0.4 - 52, h: h - 60 };
      const options = {
        xLabel: 'specific impulse (s)',
        yLabel: 'thrust per kilowatt (mN/kW)',
        xRange: [1000, 5000] as [number, number],
        yRange: [0, 150] as [number, number],
        compact: narrow,
      };
      const scale = plotScales(plot, options);
      // The band real thrusters fall in: efficiency 0.5 to 0.7.
      ctx.fillStyle = alpha(STAGE.ok, 0.08);
      ctx.beginPath();
      low.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(scale.x(x), scale.y(y)) : ctx.lineTo(scale.x(x), scale.y(y))));
      for (let i = high.length - 1; i >= 0; i--) ctx.lineTo(scale.x(high[i][0]), scale.y(high[i][1]));
      ctx.closePath();
      ctx.fill();
      drawPlot(ctx, plot, {
        ...options,
        series: [
          { points: low, color: alpha(STAGE.ok, 0.5), width: 1, dashed: true },
          { points: high, color: alpha(STAGE.ok, 0.5), width: 1, dashed: true },
          { points: perKw(efficiency), color: STAGE.ok, width: 2.5 },
        ],
        marker: { x: isp, color: STAGE.soft, dots: false },
      });
      label(ctx, 'efficiency 0.7', scale.x(1050), scale.y(electricThrust(1e3, 0.7, 1050 * G0) * 1e3) - 6, { color: alpha(STAGE.ok, 0.8), size: 11 });
      // Real thrusters, each at its own full power, per kilowatt.
      for (const t of thrusters) {
        const x = scale.x(t.isp);
        const y = scale.y(((t.thrust * 1e3) / t.power) * 1e3);
        ctx.fillStyle = STAGE.ink;
        ctx.strokeStyle = STAGE.bg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const eta = impliedEfficiency(t.power, t.thrust, t.isp);
        const above = t.id !== 'nstar';
        const name = narrow ? t.name.replace(' argon Hall', '') : t.name;
        label(ctx, name, x + 2, y + (above ? -24 : 18), { color: STAGE.ink, size: 11, align: 'center', backed: true });
        label(ctx, `η ${fixed(eta, 2)}`, x + 2, y + (above ? -10 : 32), { color: STAGE.soft, size: 11, align: 'center', backed: true });
      }
      // Where the sliders are.
      const here = electricThrust(1e3, efficiency, isp * G0) * 1e3;
      ctx.fillStyle = STAGE.ok;
      ctx.beginPath();
      ctx.arc(scale.x(isp), scale.y(here), 5, 0, Math.PI * 2);
      ctx.fill();

      // Bars: thrust and propellant use, against their values at 1,000 s.
      const ratio = 1000 / isp;
      const rows: [string, number, string][] = [
        ['thrust', ratio, STAGE.ok],
        ['propellant used per day', ratio * ratio, STAGE.ink],
      ];
      label(ctx, narrow ? 'At the same power, compared with 1,000 s:' : 'At the same power,', bars.x, bars.y, { color: STAGE.soft, size: 11 });
      if (!narrow) label(ctx, 'compared with 1,000 s:', bars.x, bars.y + 15, { color: STAGE.soft, size: 11 });
      const top = bars.y + (narrow ? 14 : 34);
      const rowH = narrow ? 44 : 58;
      rows.forEach(([name, value, color], i) => {
        const y = top + i * rowH;
        ctx.fillStyle = STAGE.raised;
        ctx.fillRect(bars.x, y + 18, bars.w, 14);
        ctx.fillStyle = color;
        ctx.fillRect(bars.x, y + 18, Math.max(1, bars.w * value), 14);
        label(ctx, `${name}: ${fixed(value * 100, 0)}%`, bars.x, y + 12, { color, size: 12 });
      });
      label(ctx, 'thrust falls as 1/v; propellant falls as 1/v²', bars.x, top + 2 * rowH + 8, { color: STAGE.soft, size: 11 });
    },
  });
  show();
}

// ------------------------------------------------------- figures in the running text
{
  const facts = FACTS as Record<string, (typeof FACTS)[FactId]>;
  for (const element of document.querySelectorAll<HTMLElement>('[data-fact]')) {
    const fact = facts[element.dataset.fact ?? ''];
    if (!fact) throw new Error(`Unknown fact "${element.dataset.fact}"`);
    element.textContent = shown(fact) ? fact.text : '';
  }
  for (const element of document.querySelectorAll<HTMLElement>('[data-needs]')) {
    const ids = (element.dataset.needs ?? '').split(/\s+/).filter(Boolean);
    element.hidden = !ids.every((id) => facts[id] && shown(facts[id]));
  }
  for (const element of document.querySelectorAll<HTMLElement>('[data-fact]')) {
    const fact = facts[element.dataset.fact ?? ''];
    if (!shown(fact)) (element.closest('[data-needs], p, li, tr') as HTMLElement | null)?.setAttribute('hidden', '');
  }

  // The model's own numbers quoted in the text.
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-model="${name}"]`)) element.textContent = text;
  };
  const transfer = hohmann();
  const chem = chemicalTrip(transfer, 320, 2000);
  const ion = electricTrip(edelbaum(), 2000, 10e3, 0.55, 2000);
  set('dv-chem', `${fixed(transfer.total / 1000, 2)} km/s`);
  set('dv-ion', `${fixed(edelbaum() / 1000, 2)} km/s`);
  set('chem-prop', `${fixed(chem.propellant, 0)} kg`);
  set('ion-prop', `${fixed(ion.propellant, 0)} kg`);
  set('ion-days', `${fixed(ion.time / DAY, 0)} days`);
  set('chem-hours', `${fixed(chem.time / 3600, 1)} hours`);
  set('ion-thrust', `${fixed(ion.thrust * 1e3, 0)} mN`);
  set('rl10-ve', `${fixed((465.5 * G0) / 1000, 2)} km/s`);
  set('xe-1100', `${fixed(Math.sqrt((2 * 1.602176634e-19 * 1100) / (131.293 * 1.6605390666e-27)) / 1000, 0)} km/s`);

  // Vacuum nozzles: how much of the most any nozzle could give, for a gas with γ = 1.2.
  const body = document.querySelector<HTMLElement>('#nozzle-table tbody');
  if (body) {
    for (const ratio of [10, 20, 40, 80, 165, 320]) {
      const share = vacuumShare(thrustCoefficient(1.2, ratio, 0), 1.2);
      const row = document.createElement('tr');
      row.innerHTML = `<td class="n">${ratio}</td><td class="n">${fixed(share * 100, 1)}%</td>`;
      body.append(row);
    }
  }
}
