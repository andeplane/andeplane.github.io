/**
 * Chapter 12, "What does it take to stay up?": three experiments.
 *
 *   cannon   Newton's cannonball: throw sideways from a 400 km tower until it never lands
 *   height   energy to lift a kilogram against energy to put it in orbit
 *   launch   the finale: fly a Falcon-9-class rocket to orbit, or see why it fell back
 */
import { R_EARTH } from '../../physics/constants.ts';
import { initChapter } from '../../shell/chapter.ts';
import { arrow, label } from '../../ui/art.ts';
import { actions, button, choice, plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, fixed } from '../../ui/format.ts';
import { STAGE, alpha } from '../../ui/palette.ts';
import { drawPlot, plotScales, type Rect } from '../../ui/plot.ts';
import { createStage, reducedMotion } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { Ascent, apsides, OMEGA, type FlightResult, type Sample } from './ascent.ts';
import { FACTS, fillFacts } from './facts.ts';
import {
  circularPeriod,
  circularSpeed,
  classify,
  escapeSpeed,
  gravity,
  gravityFraction,
  liftEnergy,
  orbitEnergy,
  orbitKinetic,
  pathAhead,
  throwFromTower,
  throwTrack,
  type OutcomeKind,
} from './model.ts';
import { DEFAULT_GUIDANCE, falcon9Class } from './vehicles.ts';
import {
  drawEarth,
  drawHeightRing,
  drawPath,
  drawRocket,
  ease,
  emptyBounds,
  fit,
  grow,
  near,
  projector,
  wholeEarth,
  type Camera,
} from './view.ts';

const chapter = initChapter('to-orbit');
fillFacts(FACTS);

// Figures in the running text that the page computes itself (derived from the Earth
// Fact Sheet's GM and radius).
{
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-calc="${name}"]`)) element.textContent = text;
  };
  set('g400', `${fixed(gravity(400e3), 2)} m/s²`);
  set('g400-percent', `${fixed(100 * gravityFraction(400e3), 0)}%`);
  set('v200', `${fixed(circularSpeed(R_EARTH + 200e3) / 1000, 2)} km/s`);
  set('v400', `${fixed(circularSpeed(R_EARTH + 400e3) / 1000, 2)} km/s`);
  set('esc400', `${fixed(escapeSpeed(R_EARTH + 400e3) / 1000, 2)} km/s`);
  set('p200', `${fixed(circularPeriod(200e3) / 60, 0)} minutes`);
  set('p400', `${fixed(circularPeriod(400e3) / 60, 0)} minutes`);
  set('lift200', `${fixed(liftEnergy(200e3) / 1e6, 1)} MJ`);
  set('orbit200', `${fixed(orbitEnergy(200e3) / 1e6, 1)} MJ`);
  set('ratio200', fixed(orbitEnergy(200e3) / liftEnergy(200e3), 0));
}

const clock = (seconds: number): string => {
  const s = Math.max(0, Math.round(seconds));
  if (s >= 3600) return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const kmText = (metres: number) => fixed(metres / 1000, 0);

/** A distance on a scale bar: a round number of kilometres about `target` pixels long. */
function scaleBar(ctx: CanvasRenderingContext2D, camera: Camera, x: number, y: number, target = 70): void {
  const metres = target / camera.scale;
  const power = Math.pow(10, Math.floor(Math.log10(metres)));
  const step = [1, 2, 5, 10].map((k) => k * power).reduce((best, v) => (Math.abs(v - metres) < Math.abs(best - metres) ? v : best));
  const px = step * camera.scale;
  ctx.save();
  ctx.strokeStyle = STAGE.soft;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 4);
  ctx.lineTo(x, y);
  ctx.lineTo(x + px, y);
  ctx.lineTo(x + px, y - 4);
  ctx.stroke();
  ctx.restore();
  label(ctx, `${fixed(step / 1000, 0)} km`, x + px + 6, y + 1, { color: STAGE.soft, size: 11, baseline: 'middle' });
}

// ------------------------------------------------------------- 12.1 the cannonball
{
  const { stage: stageElement, controls, readouts } = plateParts('cannon');
  const TOWER = 400e3;
  const R = R_EARTH + TOWER;

  let speed = 5000;
  let track_: { t: number; x: number; y: number }[] = [];
  let shot = throwFromTower(speed, TOWER);
  let elapsed = 0; // wall seconds since the throw
  let factor = 1; // model seconds per wall second
  let camera: Camera | null = null;
  let target: Camera = { cx: 0, cy: R, scale: 1e-4 };
  let reportedOrbit = false;

  const landsOut = readout(readouts, { label: 'Lands', tone: 'ok' });
  const timeOut = readout(readouts, { label: 'Time in flight' });
  const circleOut = readout(readouts, { label: 'A circle here needs', unit: 'km/s' });
  const gravityOut = readout(readouts, { label: 'Gravity at the top', unit: 'm/s²' });
  circleOut.set(fixed(circularSpeed(R) / 1000, 2));
  gravityOut.set(fixed(gravity(TOWER), 2), `m/s², ${fixed(100 * gravityFraction(TOWER), 0)}%`);

  const duration = () => (track_.length ? track_[track_.length - 1].t : 0);

  const throwIt = () => {
    shot = throwFromTower(speed, TOWER);
    track_ = throwTrack(speed, TOWER, { dt: speed < 3000 ? 1 : 4, maxRadius: 5 * R_EARTH, maxTime: 40000 });
    const d = duration();
    // Shown faster than real time, by a factor chosen so each throw takes a few seconds.
    const wall = shot.outcome === 'lands' ? clamp(d / 250, 1.6, 6) : 8;
    factor = Math.max(1, d / wall);
    // With reduced motion the whole path is shown at once, as a still picture.
    elapsed = reducedMotion() ? d / factor + 1 : 0;
    if (shot.outcome === 'lands') landsOut.set(fixed(shot.range / 1000, 0), 'km away');
    else landsOut.set('Never', shot.outcome === 'orbit' ? 'in orbit' : 'escapes');
    if (shot.outcome === 'escapes') timeOut.set('for ever', '');
    else timeOut.set(fixed(d / 60, d < 600 ? 1 : 0), shot.outcome === 'orbit' ? 'min a turn' : 'min');
    // Frame the whole path and the tower, never closer than 1,500 km across.
    const bounds = emptyBounds();
    grow(bounds, 0, R_EARTH - 50e3);
    grow(bounds, 0, R + 60e3);
    for (const point of track_) grow(bounds, point.x, point.y);
    target = fit(bounds, viewRect(), { margin: 0.08, minSpan: 1500e3 });
    if (!camera || reducedMotion()) camera = target;
    if (shot.outcome !== 'lands') {
      chapter.reveal('gravity');
      if (!reportedOrbit && shot.outcome === 'orbit') {
        reportedOrbit = true;
        track('Experiment Outcome', { chapter: 'to-orbit', experiment: 'cannon', outcome: 'orbit' });
      }
    }
    stage.setRunning(!reducedMotion());
    stage.redraw();
  };

  slider(controls, {
    label: 'Sideways speed of the throw',
    min: 0.5,
    max: 11,
    step: 0.01,
    value: speed / 1000,
    unit: 'km/s',
    tone: 'ok',
    onInput: (value) => {
      speed = value * 1000;
      throwIt();
    },
  });
  const row = actions(controls);
  button(row, { label: 'Throw again', primary: true, onClick: throwIt });

  const viewRect = (): Rect => ({ x: 0, y: 0, w: stage.width || 320, h: stage.height || 280 });

  const stage = createStage(stageElement, {
    aspect: 1.9,
    narrowAspect: 1.0,
    onRunningChange: (running) => {
      if (running && elapsed * factor >= duration()) elapsed = 0;
    },
    step(dt) {
      elapsed += dt;
      if (camera) camera = ease(camera, target, dt, 2.5);
      if (elapsed * factor >= duration() + 0.6 * factor && camera && near(camera, target)) stage.setRunning(false);
    },
    draw(ctx, w, h) {
      const rect: Rect = { x: 0, y: 0, w, h };
      if (!camera) camera = target;
      const cam = camera;
      const to = projector(cam, rect);
      drawEarth(ctx, cam, rect);

      // The tower, to scale, 400 km tall.
      const [bx, by] = to(0, R_EARTH);
      const [tx, ty] = to(0, R);
      const half = Math.max(2, 40e3 * cam.scale);
      ctx.fillStyle = STAGE.metal;
      ctx.beginPath();
      ctx.moveTo(bx - half * 2.4, by);
      ctx.lineTo(tx - half * 0.35, ty);
      ctx.lineTo(tx + half * 0.35, ty);
      ctx.lineTo(bx + half * 2.4, by);
      ctx.closePath();
      ctx.fill();

      // The path: all of it faintly, the part flown so far strongly.
      const now = Math.min(elapsed * factor, duration());
      const colour = shot.outcome === 'lands' ? STAGE.ink : STAGE.ok;
      const all: [number, number][] = track_.map((p) => [p.x, p.y]);
      drawPath(ctx, cam, rect, all, { color: alpha(colour, 0.35), width: 1.5, dash: [4, 5] });
      let k = 0;
      while (k < track_.length - 1 && track_[k + 1].t <= now) k++;
      const flown = all.slice(0, k + 1);
      let ball: [number, number] = all[0] ?? [0, R];
      if (k < track_.length - 1) {
        const a = track_[k];
        const b = track_[k + 1];
        const u = (now - a.t) / (b.t - a.t);
        ball = [a.x + u * (b.x - a.x), a.y + u * (b.y - a.y)];
        flown.push(ball);
      } else if (all.length) ball = all[all.length - 1];
      drawPath(ctx, cam, rect, flown, { color: colour, width: 2.5 });

      // The ball, and gravity pulling it toward the centre.
      const [px, py] = to(ball[0], ball[1]);
      const r = Math.hypot(ball[0], ball[1]);
      const g = gravity(r - R_EARTH) / gravity(0);
      if (px > -20 && px < w + 20 && py > -20 && py < h + 20) {
        const len = 28 * g;
        arrow(ctx, px, py, px - (ball[0] / r) * len, py + (ball[1] / r) * len, STAGE.metalLight, 2);
        ctx.fillStyle = STAGE.ink;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Labels.
      const narrow = stage.narrow;
      label(ctx, '400 km tower', tx + 8, ty + 4, { color: STAGE.soft, size: 11, backed: true });
      if (shot.outcome === 'lands' && now >= duration()) {
        const [lx, ly] = to(all[all.length - 1][0], all[all.length - 1][1]);
        ctx.strokeStyle = STAGE.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx - 5, ly - 5);
        ctx.lineTo(lx + 5, ly + 5);
        ctx.moveTo(lx + 5, ly - 5);
        ctx.lineTo(lx - 5, ly + 5);
        ctx.stroke();
      }
      label(ctx, 'arrow: gravity on the ball', 10, h - 30, { color: STAGE.metalLight, size: 11, backed: true });
      label(ctx, narrow ? `To scale, no air. ${fixed(factor, 0)}× faster.` : `Earth and tower to scale, no air. Shown ${fixed(factor, 0)}× faster.`, 10, h - 12, { color: STAGE.soft, size: 11, backed: true });
      if (!narrow) scaleBar(ctx, cam, w - 150, h - 14);
      else scaleBar(ctx, cam, 10, h - 52, 60);
    },
  });
  throwIt();
}

// ----------------------------------------------------- 12.2 height against speed
{
  const { stage: stageElement, controls, readouts } = plateParts('height');
  let altitude = 200e3;

  const speedOut = readout(readouts, { label: 'Speed for a circle', unit: 'km/s', tone: 'ok' });
  const periodOut = readout(readouts, { label: 'Once round takes', unit: 'min' });
  const gravityOut = readout(readouts, { label: 'Gravity there', unit: '% of ground' });
  const ratioOut = readout(readouts, { label: 'Orbit costs', unit: '× the lift' });

  const show = () => {
    speedOut.set(fixed(circularSpeed(R_EARTH + altitude) / 1000, 2));
    periodOut.set(fixed(circularPeriod(altitude) / 60, 1));
    gravityOut.set(fixed(100 * gravityFraction(altitude), 0));
    ratioOut.set(fixed(orbitEnergy(altitude) / liftEnergy(altitude), 1));
    stage.redraw();
  };

  slider(controls, {
    label: 'Height',
    min: 100,
    max: 1000,
    step: 10,
    value: altitude / 1000,
    unit: 'km',
    onInput: (value) => {
      altitude = value * 1000;
      show();
    },
  });

  const stage = createStage(stageElement, {
    aspect: 3.3,
    narrowAspect: 0.95,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      // A to-scale picture of the planet and the orbit, on the left (top on a phone).
      const pic: Rect = narrow ? { x: 0, y: 0, w, h: h * 0.42 } : { x: 0, y: 0, w: h, h };
      const cam = wholeEarth(pic, R_EARTH * 1.18);
      drawEarth(ctx, cam, pic);
      drawHeightRing(ctx, cam, pic, altitude, STAGE.ok);
      label(ctx, 'to scale', pic.x + 8, pic.y + pic.h - 8, { color: STAGE.soft, size: 11 });

      // Bars: lifting one kilogram and stopping, against putting it in orbit.
      const left = narrow ? 12 : pic.w + 24;
      const right = w - (narrow ? 12 : 24);
      const top = narrow ? pic.h + 14 : 22;
      const max = 40e6; // J/kg, fixed so the bars can be compared as the height changes
      const at = (energy: number) => left + ((right - left) * energy) / max;
      const barH = narrow ? 20 : 24;
      const gap = narrow ? 50 : 58;
      const lift = liftEnergy(altitude);
      const kinetic = orbitKinetic(altitude);
      const km = fixed(altitude / 1000, 0);

      label(ctx, `Lift 1 kg to ${km} km and stop there`, left, top + 10, { color: STAGE.ink, size: 12 });
      ctx.fillStyle = STAGE.metalLight;
      ctx.fillRect(left, top + 18, at(lift) - left, barH);
      label(ctx, `${fixed(lift / 1e6, 1)} MJ`, at(lift) + 6, top + 18 + barH / 2, { color: STAGE.metalLight, size: 12, baseline: 'middle' });

      const y2 = top + gap;
      label(ctx, `Put 1 kg in orbit at ${km} km`, left, y2 + 10, { color: STAGE.ink, size: 12 });
      ctx.fillStyle = STAGE.metalLight;
      ctx.fillRect(left, y2 + 18, at(lift) - left, barH);
      ctx.fillStyle = STAGE.ok;
      ctx.fillRect(at(lift), y2 + 18, at(lift + kinetic) - at(lift), barH);
      const total = `${fixed((lift + kinetic) / 1e6, 1)} MJ`;
      label(ctx, total, Math.min(at(lift + kinetic) + 6, right - 46), y2 + 18 + barH / 2, { color: STAGE.ink, size: 12, baseline: 'middle', backed: true });
      label(ctx, `grey: height, ${fixed(lift / 1e6, 1)} MJ`, left, y2 + 18 + barH + 15, { color: STAGE.metalLight, size: 11 });
      label(ctx, `green: speed, ${fixed(kinetic / 1e6, 1)} MJ`, narrow ? left : right, y2 + 18 + barH + (narrow ? 30 : 15), { color: STAGE.ok, size: 11, align: narrow ? 'left' : 'right' });

      // Axis.
      const axisY = y2 + 18 + barH + (narrow ? 48 : 40);
      ctx.strokeStyle = STAGE.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, axisY);
      ctx.lineTo(right, axisY);
      ctx.stroke();
      for (let mj = 0; mj <= 40; mj += 10) {
        const x = at(mj * 1e6);
        ctx.beginPath();
        ctx.moveTo(x, axisY);
        ctx.lineTo(x, axisY + 4);
        ctx.stroke();
        label(ctx, String(mj), x, axisY + 16, { color: STAGE.soft, size: 11, align: mj === 0 ? 'left' : mj === 40 ? 'right' : 'center' });
      }
      label(ctx, narrow ? 'MJ per kg, from rest, Earth not turning' : 'megajoules per kilogram, from rest on a non-turning Earth', left, axisY + 32, { color: STAGE.soft, size: 11 });
    },
  });
  show();
}

// ------------------------------------------------------------------ 12.3 launch
{
  const { stage: stageElement, controls, readouts } = plateParts('launch');

  type Insertion = 'direct' | 'coast';
  let kickSpeed: number = DEFAULT_GUIDANCE.kickSpeed;
  let kickAngle: number = DEFAULT_GUIDANCE.kickAngleDeg;
  let insertion: Insertion = 'direct';
  let west = false;
  let view: 'follow' | 'earth' = 'follow';

  let flight: Ascent | null = null;
  let ghost: Sample[] | null = null;
  let phase: 'ready' | 'flying' | 'done' = 'ready';
  let skipping = false;
  let result: FlightResult | null = null;
  let camera: Camera | null = null;
  const reported = new Set<OutcomeKind>();

  const timeOut = readout(readouts, { label: 'Time since launch' });
  const altOut = readout(readouts, { label: 'Height', unit: 'km' });
  const speedOut = readout(readouts, { label: "Speed, counting Earth's turning", unit: 'km/s', tone: 'ok' });
  const orbitOut = readout(readouts, { label: 'Path: top × bottom', unit: 'km' });
  const propOut = readout(readouts, { label: 'Propellant left', unit: 't' });
  const qOut = readout(readouts, { label: 'Max-Q', unit: 'kPa' });

  // The outcome, in words, under the picture.
  const outcome = document.createElement('div');
  outcome.className = 'launch-outcome';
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

  const setOutcome = (title: string, text: string, tone: 'ok' | 'bad' | 'none') => {
    outcomeTitle.textContent = title;
    outcomeTitle.style.color = tone === 'ok' ? 'var(--stage-ok)' : tone === 'bad' ? STAGE.bad : 'var(--stage-ink)';
    outcomeText.textContent = text;
  };

  const targetAltitude = () => (insertion === 'coast' ? 400e3 : 200e3);

  const makeFlight = () =>
    new Ascent(falcon9Class(), {
      kickSpeed,
      kickAngleDeg: kickAngle,
      verticalOnly: kickAngle === 0,
      upperPitch0Deg: insertion === 'coast' ? 20 : DEFAULT_GUIDANCE.upperPitch0Deg,
      upperPitch1Deg: insertion === 'coast' ? 0 : DEFAULT_GUIDANCE.upperPitch1Deg,
      insertion,
      targetPerigee: insertion === 'coast' ? 380e3 : 200e3,
      targetApogee: 400e3,
      groundSpeed: west ? -OMEGA * R_EARTH * Math.cos((28.5 * Math.PI) / 180) : undefined,
      dt: 0.05,
      coastAfterCutoff: true,
      coastDt: 1,
      coastTurns: 1,
      tmax: 9000,
    });

  const ready = () => {
    if (flight && flight.history.length > 2) ghost = flight.history;
    flight = null;
    result = null;
    phase = 'ready';
    skipping = false;
    launchButton.textContent = 'Launch';
    skipButton.disabled = true;
    setOutcome('On the pad.', 'Choose when and how far to tip over, then launch.', 'none');
    showReadouts();
    stage.setRunning(false);
    stage.redraw();
  };

  const launch = () => {
    if (flight && flight.history.length > 2) ghost = flight.history;
    flight = makeFlight();
    result = null;
    phase = 'flying';
    skipping = reducedMotion();
    launchButton.textContent = 'Launch again';
    skipButton.disabled = skipping;
    setOutcome('Flying.', 'Watch the dashed line: it is the path the rocket would follow if the engines stopped now.', 'none');
    stage.setRunning(true);
  };

  const finish = () => {
    if (!flight) return;
    result = flight.result();
    phase = 'done';
    skipButton.disabled = true;
    const named = classify(result);
    setOutcome(`${named.title}.`, named.why, named.kind === 'orbit' ? 'ok' : 'bad');
    if (!reported.has(named.kind)) {
      reported.add(named.kind);
      track('Experiment Outcome', { chapter: 'to-orbit', experiment: 'launch', outcome: named.kind });
    }
    showReadouts();
  };

  const showReadouts = () => {
    if (!flight) {
      timeOut.set('0:00');
      altOut.set('0');
      speedOut.set(fixed((west ? -1 : 1) * 0.408, 2));
      orbitOut.set('–');
      propOut.set(fixed((405000 + 114000) / 1000, 0));
      qOut.set('0');
      return;
    }
    const [x, y, vx, vy] = flight.state;
    const alt = Math.hypot(x, y) - R_EARTH;
    timeOut.set(clock(flight.t));
    altOut.set(fixed(Math.max(0, alt) / 1000, alt < 10e3 ? 1 : 0));
    speedOut.set(fixed(Math.hypot(vx, vy) / 1000, 2));
    const [apo, peri] = apsides(x, y, vx, vy);
    if (apo === Infinity) orbitOut.set('escaping', '');
    else if (peri !== null && peri < 0) orbitOut.set(kmText(Math.max(apo, 0)), 'km, then down');
    else orbitOut.set(`${kmText(apo)} × ${kmText(peri ?? 0)}`, 'km');
    const r = flight.result();
    const left = r.propLeft.slice(flight.i).reduce((s, v) => s + v, 0);
    propOut.set(fixed(left / 1000, left < 10000 ? 1 : 0));
    qOut.set(fixed(r.maxQ.q / 1000, r.maxQ.q >= 100e3 ? 0 : 1), r.maxQ.q > 0 ? `kPa at ${clock(r.maxQ.t)}` : 'kPa');
  };

  const row = actions(controls);
  const launchButton = button(row, { label: 'Launch', primary: true, onClick: launch });
  const skipButton = button(row, {
    label: 'Skip to the end',
    onClick: () => {
      skipping = true;
      stage.setRunning(true);
    },
  });
  skipButton.disabled = true;
  slider(controls, {
    label: 'Tip over when the speed reaches',
    min: 20,
    max: 600,
    step: 10,
    value: kickSpeed,
    unit: 'm/s',
    onInput: (value) => {
      kickSpeed = value;
      ready();
    },
  });
  slider(controls, {
    label: 'Tip over by (0 is straight up)',
    min: 0,
    max: 10,
    step: 0.1,
    value: kickAngle,
    unit: '°',
    onInput: (value) => {
      kickAngle = value;
      ready();
    },
  });
  choice<Insertion>(controls, {
    label: 'Second stage',
    options: [
      { id: 'direct', label: 'Straight into 200 km' },
      { id: 'coast', label: 'Coast up to 400 km' },
    ],
    value: insertion,
    onChange: (id) => {
      insertion = id;
      ready();
    },
  });
  choice<'east' | 'west'>(controls, {
    label: 'Launch toward',
    options: [
      { id: 'east', label: 'East' },
      { id: 'west', label: 'West' },
    ],
    value: 'east',
    onChange: (id) => {
      west = id === 'west';
      ready();
    },
  });
  choice<'follow' | 'earth'>(controls, {
    label: 'View',
    options: [
      { id: 'follow', label: 'Follow the rocket' },
      { id: 'earth', label: 'Whole Earth' },
    ],
    value: view,
    onChange: (id) => {
      view = id;
      camera = null;
      stage.redraw();
    },
  });

  // ---- drawing

  const layout = (w: number, h: number) => {
    const narrow = w < 560;
    const viewRect: Rect = narrow ? { x: 0, y: 0, w, h: Math.round(h * 0.6) } : { x: 0, y: 0, w: Math.round(w * 0.6), h };
    const plots: Rect[] = narrow
      ? [
          { x: 2, y: viewRect.h + 6, w: w / 2 - 4, h: h - viewRect.h - 10 },
          { x: w / 2 + 2, y: viewRect.h + 6, w: w / 2 - 4, h: h - viewRect.h - 10 },
        ]
      : [
          // The first graph starts below the Play button in the corner.
          { x: viewRect.w + 10, y: 52, w: w - viewRect.w - 18, h: (h - 52) / 2 - 8 },
          { x: viewRect.w + 10, y: 52 + (h - 52) / 2 + 2, w: w - viewRect.w - 18, h: (h - 52) / 2 - 8 },
        ];
    return { narrow, viewRect, plots };
  };

  const targetCamera = (rect: Rect): Camera => {
    if (view === 'earth') {
      let reach = R_EARTH * 1.1;
      if (flight) {
        const [x, y, vx, vy] = flight.state;
        const [apo] = apsides(x, y, vx, vy);
        if (apo !== Infinity) reach = Math.max(reach, Math.min(R_EARTH + apo, 2.2 * R_EARTH) * 1.04);
        for (const s of flight.history) reach = Math.max(reach, Math.min(Math.hypot(s.x, s.y), 2.2 * R_EARTH) * 1.04);
      }
      return wholeEarth(rect, reach);
    }
    const bounds = emptyBounds();
    grow(bounds, 0, R_EARTH);
    if (flight) {
      for (const s of flight.history) grow(bounds, s.x, s.y);
      const [x, y, vx, vy] = flight.state;
      grow(bounds, x, y);
      // And the start of the path ahead, so the reader sees where it is heading.
      if (phase === 'flying') {
        const reach = Math.max(40e3, 0.35 * Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY));
        for (const [px, py] of pathAhead(x, y, vx, vy, { steps: 120, maxRadius: 3 * R_EARTH })) {
          if (Math.hypot(px - x, py - y) > reach) break;
          grow(bounds, px, py);
        }
      }
    }
    return fit(bounds, rect, { margin: 0.14, minSpan: 60e3 });
  };

  const stage = createStage(stageElement, {
    aspect: 1.75,
    narrowAspect: 0.86,
    startPaused: true,
    onRunningChange: (running) => {
      if (running && phase === 'ready') launch();
      if (running && phase === 'done') launch();
    },
    step(dt) {
      if (flight && phase === 'flying') {
        const [x, y] = flight.state;
        const alt = Math.hypot(x, y) - R_EARTH;
        // Flight seconds per second on screen: slower while the engines run or the
        // rocket is in the air, faster on a long coast above it.
        const rate = flight.engineOn || alt < 150e3 ? 20 : 300;
        if (skipping) flight.advance(5000);
        else flight.advanceTo(flight.t + rate * dt, 4000);
        if (flight.finished) finish();
        showReadouts();
      }
      const { viewRect } = layout(stage.width, stage.height);
      const goal = targetCamera(viewRect);
      camera = camera && !reducedMotion() && !skipping ? ease(camera, goal, dt, 2) : goal;
      if (phase !== 'flying' && near(camera, goal)) stage.setRunning(false);
    },
    draw(ctx, w, h) {
      const { narrow, viewRect, plots } = layout(w, h);
      if (!camera || (!stage.running && phase !== 'flying')) camera = targetCamera(viewRect);
      const cam = camera;
      const to = projector(cam, viewRect);

      drawEarth(ctx, cam, viewRect);
      drawHeightRing(ctx, cam, viewRect, targetAltitude(), alpha(STAGE.soft, 0.55));

      // The pad turns with the Earth (the picture is drawn from space, not from the ground).
      const omega = west ? -OMEGA * Math.cos((28.5 * Math.PI) / 180) : OMEGA * Math.cos((28.5 * Math.PI) / 180);
      const padAngle = omega * (flight?.t ?? 0);
      const [padX, padY] = to(R_EARTH * Math.sin(padAngle), R_EARTH * Math.cos(padAngle));

      if (ghost) {
        const pts: [number, number][] = ghost.map((s) => [s.x, s.y]);
        drawPath(ctx, cam, viewRect, pts, { color: alpha(STAGE.soft, 0.45), width: 1.5 });
      }

      let rocket: [number, number] = [0, R_EARTH];
      let dir: [number, number] = [0, 1];
      let burning = false;
      if (flight) {
        const hist = flight.history;
        const s1: [number, number][] = [];
        const s2: [number, number][] = [];
        for (const s of hist) (s.stage === 0 ? s1 : s2).push([s.x, s.y]);
        const [x, y, vx, vy] = flight.state;
        if (flight.i === 0) s1.push([x, y]);
        else {
          if (s1.length && s2.length === 0) s2.push(s1[s1.length - 1]);
          s2.push([x, y]);
        }
        if (s2.length && s1.length) s2.unshift(s1[s1.length - 1]);
        drawPath(ctx, cam, viewRect, s1, { color: STAGE.metalLight, width: 2.25 });
        drawPath(ctx, cam, viewRect, s2, { color: STAGE.ink, width: 2.25 });

        // The path it would follow if the engines stopped now.
        if (!(phase === 'done' && result?.status === 'crash')) {
          const ahead = pathAhead(x, y, vx, vy, { steps: 360, maxRadius: 3 * R_EARTH });
          const [, peri] = apsides(x, y, vx, vy);
          const safe = peri !== null && peri > 150e3;
          drawPath(ctx, cam, viewRect, ahead, { color: safe ? STAGE.ok : alpha(STAGE.bad, 0.9), width: 1.75, dash: [5, 5] });
        }
        // Events along the path.
        const marks: [string, number][] = [];
        for (const e of flight.events) {
          if (e.kind === 'separation') marks.push(['MECO', e.t]);
          if (e.kind === 'cutoff' || e.kind === 'coast') marks.push(['SECO', e.t]);
        }
        let previous: [number, number] | null = null;
        for (const [name, t] of marks) {
          const s = hist.find((sample) => sample.t >= t);
          if (!s) continue;
          let [ex, ey] = to(s.x, s.y);
          const dot: [number, number] = [ex, ey];
          if (previous && Math.hypot(ex - previous[0], ey - previous[1]) < 44) ey = previous[1] + 15;
          ctx.fillStyle = STAGE.ink;
          ctx.beginPath();
          ctx.arc(dot[0], dot[1], 3.5, 0, Math.PI * 2);
          ctx.fill();
          previous = [ex, ey];
          if (ex > viewRect.x + 10 && ex < viewRect.x + viewRect.w - 40 && ey > 24 && ey < viewRect.h - 20) label(ctx, name, ex + 6, ey - 6, { color: STAGE.ink, size: 11, backed: true });
        }
        rocket = [x, y];
        burning = flight.engineOn;
        dir = burning ? flight.thrustDirection : Math.hypot(vx - omega * y, vy + omega * x) > 5 ? [vx, vy] : [x, y];
      }

      // Pad and rocket.
      ctx.fillStyle = STAGE.metalLight;
      ctx.beginPath();
      ctx.moveTo(padX - 5, padY + 1);
      ctx.lineTo(padX + 5, padY + 1);
      ctx.lineTo(padX, padY - 6);
      ctx.closePath();
      ctx.fill();
      const [rx, ry] = to(rocket[0], rocket[1]);
      if (rx > -30 && rx < viewRect.w + 30 && ry > -30 && ry < viewRect.h + 30) {
        const crashed = phase === 'done' && result?.status === 'crash';
        if (!crashed) drawRocket(ctx, rx, ry, dir[0], dir[1], burning, narrow ? 10 : 12);
      }

      // Overlay: clock, scale, what is drawn.
      label(ctx, `T+ ${clock(flight?.t ?? 0)}`, 10, 20, { color: STAGE.ink, size: 14, mono: true, backed: true });
      if (flight && phase === 'flying') {
        const [x, y] = flight.state;
        const alt = Math.hypot(x, y) - R_EARTH;
        const rate = skipping ? 'skipping' : flight.engineOn || alt < 150e3 ? '20× faster' : '300× faster';
        label(ctx, rate, 10, 38, { color: STAGE.soft, size: 11, backed: true });
      }
      scaleBar(ctx, cam, 10, viewRect.h - 14, narrow ? 56 : 70);
      if (!narrow || viewRect.w > 300) label(ctx, `dashed: ${fixed(targetAltitude() / 1000, 0)} km`, viewRect.w - 10, viewRect.h - 10, { color: STAGE.soft, size: 11, align: 'right', backed: true });

      // Plots: height and speed against time, with the events marked.
      const hist = flight?.history ?? [];
      const tEnd = Math.max(10, (flight?.t ?? 0) / 60);
      const heightPts: [number, number][] = hist.map((s) => [s.t / 60, Math.max(0, s.altitude) / 1000]);
      const speedPts: [number, number][] = hist.map((s) => [s.t / 60, Math.hypot(s.vx, s.vy) / 1000]);
      const needPts: [number, number][] = hist.filter((_, i) => i % 4 === 0).map((s) => [s.t / 60, circularSpeed(R_EARTH + Math.max(0, s.altitude)) / 1000]);
      const maxH = Math.max(300, targetAltitude() / 1000 + 100, ...heightPts.map((p) => p[1]));
      const ghostHeight: [number, number][] = (ghost ?? []).filter((s) => s.t / 60 <= tEnd).map((s) => [s.t / 60, Math.max(0, s.altitude) / 1000]);
      const ghostSpeed: [number, number][] = (ghost ?? []).filter((s) => s.t / 60 <= tEnd).map((s) => [s.t / 60, Math.hypot(s.vx, s.vy) / 1000]);
      const heightOptions = {
        xLabel: 'minutes',
        yLabel: 'height (km)',
        xRange: [0, tEnd] as [number, number],
        yRange: [0, Math.ceil(maxH / 100) * 100] as [number, number],
        series: [
          { points: ghostHeight, color: alpha(STAGE.soft, 0.5), width: 1.5 },
          { points: heightPts, color: STAGE.ink, width: 2 },
        ],
        hLines: [{ y: targetAltitude() / 1000, color: STAGE.soft }],
        compact: narrow,
      };
      const speedOptions = {
        xLabel: 'minutes',
        yLabel: 'speed (km/s)',
        xRange: [0, tEnd] as [number, number],
        yRange: [0, 12] as [number, number],
        series: [
          { points: ghostSpeed, color: alpha(STAGE.soft, 0.5), width: 1.5 },
          { points: needPts, color: STAGE.soft, width: 1.5, dashed: true, label: 'a circle needs' },
          { points: speedPts, color: STAGE.ok, width: 2, label: 'speed' },
        ],
        compact: narrow,
      };
      drawPlot(ctx, plots[0], heightOptions);
      drawPlot(ctx, plots[1], speedOptions);
      if (flight) {
        const marks: [string, number][] = [];
        const r = flight.result();
        if (r.maxQ.q > 0 && flight.t > r.maxQ.t + 2) marks.push(['max-Q', r.maxQ.t]);
        for (const e of flight.events) {
          if (e.kind === 'separation') marks.push(['MECO', e.t]);
          if (e.kind === 'cutoff' || e.kind === 'coast') marks.push(['SECO', e.t]);
        }
        for (const [index, rect] of plots.entries()) {
          const sc = plotScales(rect, index === 0 ? heightOptions : speedOptions);
          let lastRight = -Infinity;
          let row = 0;
          for (const [name, t] of marks) {
            const x = Math.round(sc.x(t / 60)) + 0.5;
            ctx.save();
            ctx.strokeStyle = alpha(STAGE.ink, 0.45);
            ctx.setLineDash([2, 3]);
            ctx.beginPath();
            ctx.moveTo(x, sc.inner.y);
            ctx.lineTo(x, sc.inner.y + sc.inner.h);
            ctx.stroke();
            ctx.restore();
            if (index === 0) {
              ctx.font = '11px B612, sans-serif';
              const width = ctx.measureText(name).width;
              row = x - 2 < lastRight + 4 ? row + 1 : 0;
              const lx = Math.min(x + 3, sc.inner.x + sc.inner.w - width - 2);
              label(ctx, name, lx, sc.inner.y + 12 + row * 13, { color: STAGE.ink, size: 11, backed: true });
              lastRight = lx + width;
            }
          }
        }
      }
    },
  });
  ready();
}
