/**
 * Chapter 4, "Why is the nozzle shaped like a bell?": three experiments.
 *
 *   shape   squeeze, then widen: Mach, pressure and temperature along a nozzle
 *   plume   one nozzle from sea level to vacuum: the plume, the thrust, the best bell
 *   bells   a small bell against a big bell, thrust against altitude, and the crossover
 */
import { initChapter } from '../../shell/chapter.ts';
import { label } from '../../ui/art.ts';
import { plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, fixed, sig } from '../../ui/format.ts';
import { FONT, STAGE, alpha, heat } from '../../ui/palette.ts';
import { drawPlot, plotScales, type Rect } from '../../ui/plot.ts';
import { createStage } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { colorWithAlpha, drawPlume, drawRecirculation, drawWalls, fillGas, passagePath, px, xOfAreaRatio, type Frame } from './draw.ts';
import {
  CHAMBER_LENGTH,
  CHAMBER_RADIUS,
  GENERIC,
  SUMMERFIELD,
  THROAT_X,
  altitudeOfPressure,
  bellLength,
  bestAreaRatio,
  contour,
  crossoverPressure,
  flowAt,
  flowAtAreaRatio,
  operate,
  pressureAt,
  type Contour,
  type FlowPoint,
  type Operating,
} from './model.ts';
import { NOZZLES, nozzleWithRatio, printable, shownNozzles } from './nozzles.ts';

const chapter = initChapter('nozzle');
const engine = GENERIC;

const ratioText = (ratio: number): string => (ratio < 9.95 ? fixed(ratio, 1) : fixed(ratio, 0));
const kiloNewtons = (newtons: number): string => fixed(newtons / 1000, 1);
const pressureText = (pa: number): string => (pa >= 100 ? sig(pa / 1000, 3) : pa >= 0.5 ? sig(pa / 1000, 2) : '0');

/** Short name of a real nozzle for a label, if this ratio is one that may be printed. */
const realTag = (ratio: number): string | null => {
  const nozzle = nozzleWithRatio(ratio);
  return nozzle ? `as the ${nozzle.engine}` : null;
};

// ------------------------------------------------------- 4.1 squeeze, then widen
{
  const { stage: stageElement, controls, readouts } = plateParts('shape');
  const MAX_RATIO = 100;
  const XMAX = THROAT_X + bellLength(MAX_RATIO) + 1.4;
  const SAMPLES = 400;

  let ratio = 16;
  let shape: Contour = contour(ratio);
  let table: FlowPoint[] = [];
  let markerX = shape.exitX;
  let pinned = true; // the marker follows the exit as it moves
  let frame: Frame = { left: 0, axis: 0, sx: 1, sy: 1 };
  let revealed = false;

  const rebuild = () => {
    shape = contour(ratio);
    table = [];
    for (let i = 0; i <= SAMPLES; i++) table.push(flowAt(engine, shape, (shape.exitX * i) / SAMPLES));
  };
  const lookup = (x: number): FlowPoint => table[clamp(Math.round((x / shape.exitX) * SAMPLES), 0, SAMPLES)];
  const exactAt = (x: number): FlowPoint => flowAt(engine, shape, x);
  rebuild();

  const machOut = readout(readouts, { label: 'Mach number' });
  const speedOut = readout(readouts, { label: 'Gas speed', unit: 'm/s', tone: 'hot' });
  const pressureOut = readout(readouts, { label: 'Pressure', unit: 'bar' });
  const temperatureOut = readout(readouts, { label: 'Temperature', unit: 'K' });

  const placeName = (x: number): string => {
    if (x >= shape.exitX - 1e-9) return ratio <= 1.0001 ? 'exit = throat' : 'exit';
    if (Math.abs(x - THROAT_X) < 1e-9) return 'throat';
    if (x < CHAMBER_LENGTH) return 'chamber';
    if (x < THROAT_X) return 'narrowing';
    return 'bell';
  };

  const show = () => {
    const point = exactAt(markerX);
    machOut.set(fixed(point.mach, 2));
    speedOut.set(fixed(point.speed, 0));
    pressureOut.set(sig(point.pressure / 1e5, 3));
    temperatureOut.set(fixed(point.temperature, 0));
    stage.redraw();
  };

  slider(controls, {
    label: 'Exit area',
    min: 1,
    max: MAX_RATIO,
    step: 0.1,
    value: ratio,
    unit: '× throat',
    log: true,
    tone: 'hot',
    format: ratioText,
    onInput: (value) => {
      ratio = value < 1.02 ? 1 : value;
      rebuild();
      markerX = pinned ? shape.exitX : Math.min(markerX, shape.exitX);
      markerSlider.value = markerX / shape.exitX;
      reveal();
      show();
    },
  });

  const reveal = () => {
    if (revealed) return;
    revealed = true;
    chapter.reveal('widen');
  };

  const placeMarker = (x: number) => {
    let next = clamp(x, 0, shape.exitX);
    // Snap to the throat when close, so that it reads exactly Mach 1.
    if (Math.abs(next - THROAT_X) * frame.sx < 9) next = THROAT_X;
    if ((shape.exitX - next) * frame.sx < 6) next = shape.exitX;
    markerX = next;
    pinned = next >= shape.exitX;
  };

  const markerSlider = slider(controls, {
    label: 'Read the gas at',
    min: 0,
    max: 1,
    step: 0.001,
    value: 1,
    format: (value) => placeName(value >= 0.9995 ? shape.exitX : Math.abs(value * shape.exitX - THROAT_X) < 1e-6 ? THROAT_X : value * shape.exitX),
    onInput: (value) => {
      placeMarker(value * shape.exitX);
      if (markerX === THROAT_X) markerSlider.value = THROAT_X / shape.exitX;
      reveal();
      show();
    },
  });

  // Gas particles: each keeps its fraction of the local radius and moves at the local gas
  // speed (to scale with each other, not with the drawing's length).
  const particles: { x: number; f: number }[] = [];
  let emit = 0;
  const UNITS_PER_METRE = 14 / 3150; // throat radii per second for each m/s

  const layout = (w: number, h: number) => {
    const narrow = stage.narrow;
    const left = narrow ? 44 : 56;
    const right = w - (narrow ? 12 : 20);
    // The top band is left to the Pause button and the scale note.
    const top = 48;
    const nozzleH = Math.round(narrow ? clamp(h * 0.3, 140, 220) : clamp(h * 0.4, 150, 270));
    const sx = (right - left) / XMAX;
    const sy = Math.min(sx, (nozzleH / 2 - 6) / Math.sqrt(MAX_RATIO));
    frame = { left, axis: top + nozzleH / 2, sx, sy };
    const gap = narrow ? 10 : 12;
    const bottom = h - 24;
    const stripsTop = top + nozzleH + gap;
    const stripH = (bottom - stripsTop - 2 * gap) / 3;
    const strips: Rect[] = [0, 1, 2].map((i) => ({ x: left, y: stripsTop + i * (stripH + gap), w: right - left, h: stripH }));
    return { left, right, top, nozzleH, strips, bottom };
  };

  const advance = (dt: number, rate: number) => {
    emit += rate * dt;
    while (emit >= 1) {
      emit -= 1;
      particles.push({ x: Math.random() * 0.1, f: (Math.random() * 2 - 1) * 0.92 });
    }
    const exitSpeed = table[SAMPLES].speed;
    for (const particle of particles) {
      const speed = particle.x < shape.exitX ? lookup(particle.x).speed : exitSpeed;
      particle.x += speed * UNITS_PER_METRE * dt;
    }
    for (let i = particles.length - 1; i >= 0; i--) if (particles[i].x > XMAX + 0.5) particles.splice(i, 1);
    if (particles.length > 700) particles.splice(0, particles.length - 700);
  };

  const stage = createStage(stageElement, {
    aspect: 1.45,
    narrowAspect: 0.6,
    step(dt) {
      advance(dt, stage.narrow ? 36 : 60);
    },
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const { right, top, nozzleH, strips, bottom } = layout(w, h);
      const throatPx = px(frame, THROAT_X);
      const exitPx = px(frame, shape.exitX);
      const exit = table[SAMPLES];

      // The gas inside, coloured by its temperature.
      fillGas(ctx, shape, frame, (x) => lookup(x).temperature, shape.exitX, 0.4);

      // Particles, inside and leaving the exit into empty space.
      ctx.save();
      for (const particle of particles) {
        let r: number;
        let temperature: number;
        if (particle.x <= shape.exitX) {
          r = shape.radius(particle.x);
          temperature = lookup(particle.x).temperature;
        } else {
          const beyond = particle.x - shape.exitX;
          r = shape.exitRadius + beyond * 0.45;
          temperature = exit.temperature;
          ctx.globalAlpha = clamp(1 - beyond / 7, 0, 1);
        }
        const y = frame.axis + particle.f * r * frame.sy;
        if (y < top - 4 || y > top + nozzleH + 2) continue;
        // Slow gas is crowded: draw it fainter so the chamber stays readable.
        if (particle.x <= shape.exitX) ctx.globalAlpha = clamp(0.25 + lookup(particle.x).mach * 0.6, 0.25, 1);
        ctx.fillStyle = heat(temperature);
        ctx.beginPath();
        const size = (narrow ? 1.4 : 1.7) * (particle.x < THROAT_X ? 0.8 : 1);
        ctx.arc(px(frame, particle.x), y, size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      drawWalls(ctx, shape, frame, { wall: narrow ? 2.5 : 3 });

      // Stations: throat and exit, through the picture and every graph.
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = alpha(STAGE.soft, 0.7);
      ctx.lineWidth = 1;
      for (const x of ratio > 1 ? [throatPx, exitPx] : [throatPx]) {
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, top - 6);
        ctx.lineTo(Math.round(x) + 0.5, bottom);
        ctx.stroke();
      }
      ctx.restore();
      const stationY = h - 7;
      if (ratio <= 1) {
        label(ctx, 'throat = exit', throatPx - 4, stationY, { color: STAGE.soft, size: 11, align: 'left' });
      } else {
        const apart = exitPx - throatPx;
        label(ctx, 'throat', throatPx, stationY, { color: STAGE.soft, size: 11, align: apart < 60 ? 'right' : 'center' });
        label(ctx, 'exit', Math.min(exitPx, right - 12), stationY, { color: STAGE.soft, size: 11, align: apart < 60 ? 'left' : 'center' });
      }
      label(ctx, frame.sx / frame.sy > 1.25 ? `Widths to scale; length stretched ×${fixed(frame.sx / frame.sy, 1)}` : 'Drawn to scale', 14, 22, { color: STAGE.soft, size: 11 });

      // The three graphs, sharing the picture's horizontal axis.
      const drawStrip = (
        rect: Rect,
        yMax: number,
        ticks: number[],
        title: string,
        titleRight: boolean,
        value: (point: FlowPoint) => number,
        color: string | null,
      ) => {
        const y = (v: number) => rect.y + rect.h - (v / yMax) * rect.h;
        ctx.save();
        ctx.lineWidth = 1;
        ctx.font = `11px ${FONT.sans}`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (const tick of ticks) {
          const yy = Math.round(y(tick)) + 0.5;
          ctx.strokeStyle = STAGE.line;
          ctx.beginPath();
          ctx.moveTo(rect.x, yy);
          ctx.lineTo(rect.x + rect.w, yy);
          ctx.stroke();
          ctx.fillStyle = STAGE.soft;
          ctx.fillText(tick >= 1000 ? fixed(tick, 0) : String(tick), rect.x - 6, yy);
        }
        ctx.strokeStyle = STAGE.soft;
        ctx.beginPath();
        ctx.moveTo(rect.x + 0.5, rect.y);
        ctx.lineTo(rect.x + 0.5, rect.y + rect.h + 0.5);
        ctx.lineTo(rect.x + rect.w, rect.y + rect.h + 0.5);
        ctx.stroke();
        // The curve, from the injector face to the exit.
        const points: [number, number][] = table.map((point, i) => [px(frame, (shape.exitX * i) / SAMPLES), y(value(point))]);
        if (color) {
          ctx.beginPath();
          points.forEach(([xx, yy], i) => (i === 0 ? ctx.moveTo(xx, yy) : ctx.lineTo(xx, yy)));
          ctx.lineTo(points[points.length - 1][0], rect.y + rect.h);
          ctx.lineTo(points[0][0], rect.y + rect.h);
          ctx.closePath();
          ctx.fillStyle = alpha(color, 0.12);
          ctx.fill();
          ctx.beginPath();
          points.forEach(([xx, yy], i) => (i === 0 ? ctx.moveTo(xx, yy) : ctx.lineTo(xx, yy)));
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.5;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else {
          // Temperature: each piece of the line in the colour of that temperature.
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          for (let i = 1; i < points.length; i += 2) {
            const j = Math.min(points.length - 1, i + 1);
            ctx.strokeStyle = heat(table[i].temperature);
            ctx.beginPath();
            ctx.moveTo(points[i - 1][0], points[i - 1][1]);
            ctx.lineTo(points[i][0], points[i][1]);
            ctx.lineTo(points[j][0], points[j][1]);
            ctx.stroke();
          }
        }
        ctx.restore();
        label(ctx, title, titleRight ? rect.x + rect.w - 4 : rect.x + 8, rect.y + 12, { color: STAGE.soft, size: 11, align: titleRight ? 'right' : 'left', backed: true });
        return y;
      };

      const machY = drawStrip(strips[0], 5, strips[0].h >= 80 ? [0, 1, 2, 3, 4, 5] : [0, 1, 3, 5], 'Mach number', false, (p) => p.mach, STAGE.ink);
      // The speed of sound.
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = alpha(STAGE.ok, 0.9);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(strips[0].x, Math.round(machY(1)) + 0.5);
      ctx.lineTo(strips[0].x + strips[0].w, Math.round(machY(1)) + 0.5);
      ctx.stroke();
      ctx.restore();
      label(ctx, 'speed of sound', strips[0].x + strips[0].w - 4, machY(1) - 5, { color: STAGE.ok, size: 11, align: 'right', backed: true });
      const pressureY = drawStrip(strips[1], 100, [0, 50, 100], 'Pressure (bar)', true, (p) => p.pressure / 1e5, STAGE.hot);
      const temperatureY = drawStrip(strips[2], 3600, strips[2].h >= 80 ? [0, 1000, 2000, 3000] : [0, 1500, 3000], 'Temperature (K)', true, (p) => p.temperature, null);

      // The marker the reader drags.
      const mx = px(frame, markerX);
      const point = exactAt(markerX);
      ctx.save();
      ctx.strokeStyle = alpha(STAGE.ink, 0.85);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.round(mx) + 0.5, top - 2);
      ctx.lineTo(Math.round(mx) + 0.5, bottom);
      ctx.stroke();
      ctx.restore();
      const dot = (yy: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(mx, yy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = STAGE.bg;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      };
      // Beside the dot, above it, or below it when the dot is near the top of its graph.
      const valueLabel = (text: string, yy: number, color: string, strip: Rect) => {
        const onRight = mx < right - 76;
        const below = yy - strip.y < 22;
        label(ctx, text, mx + (onRight ? 9 : -9), below ? yy + 17 : yy - 7, { color, size: 11, align: onRight ? 'left' : 'right', backed: true });
      };
      dot(machY(point.mach), STAGE.ink);
      valueLabel(fixed(point.mach, 2), machY(point.mach), STAGE.ink, strips[0]);
      dot(pressureY(point.pressure / 1e5), STAGE.hot);
      valueLabel(`${sig(point.pressure / 1e5, 3)} bar`, pressureY(point.pressure / 1e5), STAGE.hot, strips[1]);
      const tColor = heat(Math.max(point.temperature, 1500));
      dot(temperatureY(point.temperature), tColor);
      valueLabel(`${fixed(point.temperature, 0)} K`, temperatureY(point.temperature), tColor, strips[2]);
      // Handle on the axis, with arrows saying it can be dragged.
      ctx.fillStyle = STAGE.ink;
      ctx.strokeStyle = STAGE.bg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, frame.axis, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(mx + sign * 11, frame.axis - 5);
        ctx.lineTo(mx + sign * 17, frame.axis);
        ctx.lineTo(mx + sign * 11, frame.axis + 5);
        ctx.closePath();
        ctx.fill();
      }
      const area = `area ${ratioText(point.areaRatio)}× throat`;
      const belowNozzle = frame.axis + shape.radius(Math.min(markerX, shape.exitX)) * frame.sy + 16;
      const labelY = Math.min(top + nozzleH - 4, belowNozzle);
      const onRight = mx < right - 110;
      label(ctx, area, mx + (onRight ? 8 : -8), labelY, { color: STAGE.ink, size: 11, align: onRight ? 'left' : 'right', backed: true });
    },
  });

  // Drag the marker along the nozzle. Horizontal drags only; vertical ones scroll the page.
  let dragging = false;
  const fromPointer = (event: PointerEvent) => {
    const { x } = stage.point(event);
    placeMarker((x - frame.left) / frame.sx);
    markerSlider.value = markerX / shape.exitX;
    show();
  };
  stage.canvas.addEventListener('pointerdown', (event) => {
    const { x } = stage.point(event);
    if (x < frame.left - 16) return;
    dragging = true;
    stage.canvas.setPointerCapture(event.pointerId);
    fromPointer(event);
  });
  stage.canvas.addEventListener('pointermove', (event) => {
    if (dragging) fromPointer(event);
  });
  const stop = () => {
    dragging = false;
  };
  stage.canvas.addEventListener('pointerup', stop);
  stage.canvas.addEventListener('pointercancel', stop);
  stage.canvas.style.cursor = 'ew-resize';

  // Start with the nozzle already flowing.
  for (let i = 0; i < 300; i++) advance(1 / 30, 36);
  show();
}

// ------------------------------------------------- 4.2 from sea level to vacuum
{
  const { stage: stageElement, controls, readouts } = plateParts('plume');
  const RATIO_RANGE: [number, number] = [2, 250];
  const THRUST_RANGE: [number, number] = [140, 205];
  let ratio = 16;
  let altitude = 0; // m
  let reportedSeparation = false;

  const outsideOut = readout(readouts, { label: 'Outside pressure', unit: 'kPa', tone: 'ox' });
  const exitOut = readout(readouts, { label: 'Exit pressure', unit: 'kPa', tone: 'hot' });
  const thrustOut = readout(readouts, { label: 'Thrust', unit: 'kN', tone: 'ok' });
  const ispOut = readout(readouts, { label: 'Specific impulse', unit: 's' });

  const state = (): Operating => operate(engine, ratio, pressureAt(altitude));

  const show = () => {
    const pa = pressureAt(altitude);
    const run = state();
    outsideOut.set(pressureText(pa));
    exitOut.set(pressureText(run.exitPressure));
    const estimate = run.regime === 'separated';
    thrustOut.set(kiloNewtons(run.thrust), estimate ? 'kN, estimate' : 'kN');
    ispOut.set(fixed(run.isp, 0), estimate ? 's, estimate' : 's');
    if (estimate && !reportedSeparation) {
      reportedSeparation = true;
      track('Experiment Outcome', { chapter: 'nozzle', experiment: 'plume', outcome: 'separated' });
    }
    stage.redraw();
  };

  slider(controls, {
    label: 'Altitude',
    min: 0,
    max: 80,
    step: 0.5,
    value: 0,
    unit: 'km',
    tone: 'ox',
    format: (value) => fixed(value, 1),
    onInput: (value) => {
      altitude = value * 1000;
      show();
    },
  });
  slider(controls, {
    label: 'Exit area',
    min: RATIO_RANGE[0],
    max: RATIO_RANGE[1],
    step: 1,
    value: ratio,
    unit: '× throat',
    log: true,
    tone: 'hot',
    format: ratioText,
    onInput: (value) => {
      ratio = value;
      show();
    },
  });

  const TITLES: Record<Operating['regime'], [string, string, string, string]> = {
    overexpanded: ['Over-expanded', 'Exit pressure below the air’s:', 'the air squeezes the jet', STAGE.ink],
    matched: ['Matched', 'Exit pressure equals the air’s:', 'the most thrust', STAGE.ok],
    underexpanded: ['Under-expanded', 'Exit pressure above the air’s:', 'the jet keeps expanding', STAGE.ink],
    separated: ['Flow separated', 'Air pushes into the bell and', 'tears the flow off the wall', STAGE.bad],
  };

  const stage = createStage(stageElement, {
    aspect: 2.05,
    narrowAspect: 0.74,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const pa = pressureAt(altitude);
      const run = state();
      const picture: Rect = narrow ? { x: 0, y: 0, w, h: Math.round(h * 0.5) } : { x: 0, y: 0, w: Math.round(w * 0.56), h };

      // The air: a blue haze as thick as the outside pressure.
      ctx.fillStyle = alpha(STAGE.ox, 0.13 * Math.sqrt(pa / 101325));
      ctx.fillRect(picture.x, picture.y, picture.w, picture.h);

      // The nozzle, drawn to scale; the drawing zooms out as the bell grows.
      const shape = contour(ratio);
      const pad = narrow ? 14 : 22;
      const titleSpace = narrow ? 60 : 52;
      const bottomSpace = narrow ? 30 : 40;
      const room = picture.h - titleSpace - bottomSpace;
      const s = Math.min(narrow ? 9 : 15, (picture.w * 0.5) / shape.exitX, room / (2 * shape.exitRadius));
      const frame: Frame = { left: picture.x + pad, axis: titleSpace + room / 2, sx: s, sy: s };
      const exitPx = px(frame, shape.exitX);
      const separatedAt = run.regime === 'separated' ? xOfAreaRatio(shape, run.separationRatio, THROAT_X) : shape.exitX;
      const exitFlow = flowAtAreaRatio(engine, run.separationRatio, true);

      ctx.save();
      ctx.beginPath();
      // Keep the plume out of the title band.
      ctx.rect(picture.x, picture.y + titleSpace - 4, picture.w, picture.h - titleSpace + 4);
      ctx.clip();
      // Inside: gas up to where it leaves the wall; beyond that a narrower jet with air
      // curling back into the bell around it.
      const tAt = (x: number) => flowAt(engine, shape, Math.min(x, separatedAt)).temperature;
      fillGas(ctx, shape, frame, tAt, separatedAt, 0.45);
      if (run.regime === 'separated') {
        const sepPx = px(frame, separatedAt);
        const jetR = Math.sqrt(run.separationRatio) * s;
        const shrink = 0.9;
        // Air inside the bell.
        passagePath(ctx, shape, frame);
        ctx.save();
        ctx.clip();
        ctx.fillStyle = alpha(STAGE.ox, 0.16);
        ctx.fillRect(sepPx, frame.axis - shape.exitRadius * s - 2, exitPx - sepPx + 2, 2 * shape.exitRadius * s + 4);
        ctx.restore();
        // The jet, a little narrower than the wall where it left it.
        const gas = heat(exitFlow.temperature + 250);
        ctx.fillStyle = colorWithAlpha(gas, 0.5);
        ctx.beginPath();
        ctx.moveTo(sepPx, frame.axis - jetR);
        ctx.lineTo(exitPx, frame.axis - jetR * shrink);
        ctx.lineTo(exitPx, frame.axis + jetR * shrink);
        ctx.lineTo(sepPx, frame.axis + jetR);
        ctx.closePath();
        ctx.fill();
        const gapMid = (x: number) => (Math.min(shape.radius(x), shape.exitRadius) * s + jetR) / 2;
        const xMid = (separatedAt + shape.exitX) / 2;
        const size = clamp((shape.radius(xMid) * s - jetR) * 0.3, 0, 9);
        if (exitPx - sepPx > 18) {
          drawRecirculation(ctx, px(frame, xMid), frame.axis - gapMid(xMid), size, true);
          drawRecirculation(ctx, px(frame, xMid), frame.axis + gapMid(xMid), size, false);
        }
        drawPlume(ctx, {
          x: exitPx,
          axis: frame.axis,
          radius: jetR * shrink,
          mismatch: SUMMERFIELD,
          length: picture.x + picture.w - exitPx,
          exitTemperature: exitFlow.temperature,
          arrows: false,
          small: narrow,
        });
      } else {
        drawPlume(ctx, {
          x: exitPx,
          axis: frame.axis,
          radius: shape.exitRadius * s,
          mismatch: run.mismatch,
          length: picture.x + picture.w - exitPx,
          exitTemperature: exitFlow.temperature,
          arrows: true,
          small: narrow,
        });
      }
      ctx.restore();
      drawWalls(ctx, shape, frame, { wall: 3, markFrom: separatedAt });

      // Title: what the flow is doing.
      const [title, first, second, color] = TITLES[run.regime];
      label(ctx, title, pad, 20, { color, size: 14, bold: true });
      if (narrow && picture.w < 420) {
        // Two short lines on a phone.
        label(ctx, first, pad, 36, { color: STAGE.soft, size: 11 });
        label(ctx, second, pad, 50, { color: STAGE.soft, size: 11 });
      } else {
        label(ctx, `${first} ${second}`, pad, 38, { color: STAGE.soft, size: 12 });
      }
      // Pressures at the exit plane.
      const yP = picture.h - 12;
      label(ctx, `gas at exit ${pressureText(run.exitPressure)} kPa`, pad, yP, { color: STAGE.hot, size: 11 });
      label(ctx, pa > 0.5 ? `air ${pressureText(pa)} kPa` : 'no air', picture.x + picture.w - pad, yP, { color: STAGE.ox, size: 11, align: 'right' });

      // The graph: thrust against exit area at this altitude.
      const rect: Rect = narrow ? { x: 4, y: picture.h + 6, w: w - 10, h: h - picture.h - 10 } : { x: picture.w + 10, y: 14, w: w - picture.w - 22, h: h - 26 };
      const attached: [number, number][][] = [[]];
      const separated: [number, number][][] = [[]];
      let wasSeparated: boolean | null = null;
      let best = { ratio: 0, thrust: 0 };
      for (let i = 0; i <= 160; i++) {
        const r = RATIO_RANGE[0] * Math.pow(RATIO_RANGE[1] / RATIO_RANGE[0], i / 160);
        const sample = operate(engine, r, pa);
        const point: [number, number] = [r, sample.thrust / 1000];
        const isSeparated = sample.regime === 'separated';
        if (wasSeparated !== null && isSeparated !== wasSeparated) {
          const previous = (wasSeparated ? separated : attached).at(-1)!;
          (isSeparated ? separated : attached).push([previous[previous.length - 1]]);
          (wasSeparated ? separated : attached).push([]);
        }
        (isSeparated ? separated : attached).at(-1)!.push(point);
        wasSeparated = isSeparated;
        if (sample.thrust > best.thrust) best = { ratio: r, thrust: sample.thrust };
      }
      const options = {
        xLabel: 'exit area (× throat)',
        yLabel: narrow ? 'thrust (kN)' : 'thrust at this altitude (kN)',
        xRange: RATIO_RANGE,
        yRange: THRUST_RANGE,
        logX: true,
        compact: narrow,
      };
      drawPlot(ctx, rect, {
        ...options,
        series: [
          ...attached.filter((part) => part.length > 1).map((points) => ({ points, color: STAGE.ok, width: 2.5 })),
          ...separated.filter((part) => part.length > 1).map((points) => ({ points, color: STAGE.bad, width: 2, dashed: true })),
        ],
        xTick: (value) => String(value),
      });
      const scale = plotScales(rect, options);
      // Extra ticks at 2, 5, 20, 50 for a log axis that otherwise has only 10 and 100.
      ctx.save();
      ctx.fillStyle = STAGE.soft;
      ctx.font = `11px ${FONT.sans}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const tick of narrow ? [2, 30] : [2, 5, 20, 50, 200]) {
        const x = scale.x(tick);
        ctx.fillText(String(tick), x, scale.inner.y + scale.inner.h + 6);
        ctx.strokeStyle = alpha(STAGE.line, 0.6);
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, scale.inner.y);
        ctx.lineTo(Math.round(x) + 0.5, scale.inner.y + scale.inner.h);
        ctx.stroke();
      }
      ctx.restore();
      // You are here.
      const here = run.thrust / 1000;
      const hx = scale.x(ratio);
      const hy = scale.y(clamp(here, THRUST_RANGE[0], THRUST_RANGE[1]));
      ctx.strokeStyle = alpha(STAGE.ink, 0.7);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(hx) + 0.5, scale.inner.y);
      ctx.lineTo(Math.round(hx) + 0.5, scale.inner.y + scale.inner.h);
      ctx.stroke();
      ctx.fillStyle = run.regime === 'separated' ? STAGE.bad : STAGE.ok;
      ctx.beginPath();
      ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = STAGE.bg;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // The best bell for this air.
      const bestRatio = bestAreaRatio(engine, pa);
      const bottomText = scale.inner.y + scale.inner.h - 8;
      if (bestRatio <= RATIO_RANGE[1]) {
        const bx = scale.x(best.ratio);
        const by = scale.y(best.thrust / 1000);
        ctx.strokeStyle = STAGE.ok;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.stroke();
        label(ctx, `best here: ${ratioText(bestRatio)}:1`, scale.inner.x + scale.inner.w - 4, bottomText, { color: STAGE.ok, size: 11, align: 'right', backed: true });
      } else {
        label(ctx, pa > 0.5 ? `best here: wider than ${RATIO_RANGE[1]}:1` : 'in vacuum, wider is always better', scale.inner.x + scale.inner.w - 4, bottomText, { color: STAGE.ok, size: 11, align: 'right', backed: true });
      }
      if (separated.some((part) => part.length > 1)) {
        label(ctx, 'dashed: separated, estimate', scale.inner.x + 6, scale.inner.y + 14, { color: STAGE.bad, size: 11, backed: true });
      }
    },
  });
  show();
}

// ----------------------------------------------- 4.3 small bell against big bell
{
  const { stage: stageElement, controls, readouts } = plateParts('bells');
  const ALTITUDE_MAX = 40; // km
  let small = 16;
  let big = 165;
  let altitude = 0; // m
  let reportedCross = false;

  const smallOut = readout(readouts, { label: 'Small bell thrust', unit: 'kN', tone: 'ok' });
  const bigOut = readout(readouts, { label: 'Big bell thrust', unit: 'kN' });
  const crossOut = readout(readouts, { label: 'Big bell ahead above', unit: 'km' });
  const airOut = readout(readouts, { label: 'Outside pressure', unit: 'kPa', tone: 'ox' });

  let crossover: number | null = null; // Pa
  const recompute = () => {
    crossover = crossoverPressure(engine, small, big);
  };
  const crossAltitude = (): number | null => (crossover === null ? null : altitudeOfPressure(crossover));

  const show = () => {
    const pa = pressureAt(altitude);
    const a = operate(engine, small, pa);
    const b = operate(engine, big, pa);
    smallOut.set(kiloNewtons(a.thrust), a.regime === 'separated' ? 'kN, estimate' : 'kN');
    bigOut.set(kiloNewtons(b.thrust), b.regime === 'separated' ? 'kN, estimate' : 'kN');
    const cross = crossAltitude();
    if (big <= small) crossOut.set('–', '');
    else if (cross === null) crossOut.set('never', '');
    else if (cross <= 0) crossOut.set('everywhere', '');
    else crossOut.set(fixed(cross / 1000, 1), 'km');
    airOut.set(pressureText(pa));
    if (cross !== null && cross > 0 && altitude > cross && !reportedCross) {
      reportedCross = true;
      track('Experiment Outcome', { chapter: 'nozzle', experiment: 'bells', outcome: 'passed-crossover' });
    }
    stage.redraw();
  };

  slider(controls, {
    label: 'Altitude',
    min: 0,
    max: ALTITUDE_MAX,
    step: 0.5,
    value: 0,
    unit: 'km',
    tone: 'ox',
    format: (value) => fixed(value, 1),
    onInput: (value) => {
      altitude = value * 1000;
      show();
    },
  });
  slider(controls, {
    label: 'Small bell exit area',
    min: 2,
    max: 40,
    step: 1,
    value: small,
    unit: '× throat',
    tone: 'hot',
    onInput: (value) => {
      small = value;
      recompute();
      show();
    },
  });
  slider(controls, {
    label: 'Big bell exit area',
    min: 20,
    max: 250,
    step: 1,
    value: big,
    unit: '× throat',
    tone: 'hot',
    onInput: (value) => {
      big = value;
      recompute();
      show();
    },
  });

  const SMALL_COLOR = STAGE.ok;
  const BIG_COLOR = STAGE.ink;

  /** One engine, pointing down, with its exhaust; returns the x of its centre line. */
  const drawEngineDown = (ctx: CanvasRenderingContext2D, ratio: number, cx: number, topY: number, s: number, pa: number, room: number) => {
    const shape = contour(ratio);
    const run = operate(engine, ratio, pa);
    const separatedAt = run.regime === 'separated' ? xOfAreaRatio(shape, run.separationRatio, THROAT_X) : shape.exitX;
    const exitFlow = flowAtAreaRatio(engine, run.separationRatio, true);
    ctx.save();
    // Rotate so that the drawing's +x (the flow) points down the screen.
    ctx.translate(cx, topY);
    ctx.rotate(Math.PI / 2);
    const frame: Frame = { left: 0, axis: 0, sx: s, sy: s };
    fillGas(ctx, shape, frame, (x) => flowAt(engine, shape, Math.min(x, separatedAt)).temperature, separatedAt, 0.5);
    const exitPx = shape.exitX * s;
    if (run.regime === 'separated') {
      passagePath(ctx, shape, frame);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = alpha(STAGE.ox, 0.18);
      ctx.fillRect(separatedAt * s, -shape.exitRadius * s - 2, exitPx - separatedAt * s + 2, 2 * shape.exitRadius * s + 4);
      ctx.restore();
      const jetR = Math.sqrt(run.separationRatio) * s;
      ctx.fillStyle = colorWithAlpha(heat(exitFlow.temperature + 250), 0.5);
      ctx.beginPath();
      ctx.moveTo(separatedAt * s, -jetR);
      ctx.lineTo(exitPx, -jetR * 0.9);
      ctx.lineTo(exitPx, jetR * 0.9);
      ctx.lineTo(separatedAt * s, jetR);
      ctx.closePath();
      ctx.fill();
      drawPlume(ctx, { x: exitPx, axis: 0, radius: jetR * 0.9, mismatch: SUMMERFIELD, length: room, exitTemperature: exitFlow.temperature, small: true, maxAngle: 30 });
    } else {
      drawPlume(ctx, { x: exitPx, axis: 0, radius: shape.exitRadius * s, mismatch: run.mismatch, length: room, exitTemperature: exitFlow.temperature, small: true, maxAngle: 30 });
    }
    drawWalls(ctx, shape, frame, { wall: 2.5, markFrom: separatedAt });
    ctx.restore();
    return { shape, run, bottom: topY + exitPx };
  };

  const stage = createStage(stageElement, {
    aspect: 2.1,
    narrowAspect: 0.7,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const pa = pressureAt(altitude);
      const picture: Rect = narrow ? { x: 0, y: 0, w, h: Math.round(h * 0.47) } : { x: 0, y: 0, w: Math.round(w * 0.4), h };

      ctx.fillStyle = alpha(STAGE.ox, 0.13 * Math.sqrt(pa / 101325));
      ctx.fillRect(picture.x, picture.y, picture.w, picture.h);

      // Both engines at the same scale: the same throat, the same chamber.
      const bigShape = contour(big);
      const smallShape = contour(small);
      const top = 14;
      const labelSpace = 54;
      const plumeRoom = narrow ? 22 : 34;
      const tall = picture.h - top - labelSpace - plumeRoom;
      const wideRoom = picture.w - 28 - 24;
      const s = Math.min(tall / bigShape.exitX, wideRoom / (2 * bigShape.exitRadius + 2 * Math.max(smallShape.exitRadius, 2.6 + CHAMBER_RADIUS)), 9);
      const smallHalf = Math.max(smallShape.exitRadius * s, 34);
      const smallX = picture.x + 14 + smallHalf;
      const bigX = picture.x + picture.w - 14 - Math.max(bigShape.exitRadius * s, 40);
      // Each engine and its plume stay in their own half of the picture.
      const split = (smallX + smallHalf + bigX - Math.max(bigShape.exitRadius * s, 40)) / 2;
      const column = (x0: number, x1: number, draw: () => ReturnType<typeof drawEngineDown>) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, picture.y, x1 - x0, picture.h - labelSpace + 6);
        ctx.clip();
        const result = draw();
        ctx.restore();
        return result;
      };
      const smallRun = column(picture.x, split, () => drawEngineDown(ctx, small, smallX, top, s, pa, picture.h - top - smallShape.exitX * s));
      const bigRun = column(split, picture.x + picture.w, () => drawEngineDown(ctx, big, bigX, top, s, pa, picture.h - top - bigShape.exitX * s));

      const caption = (x: number, ratio: number, run: Operating, color: string) => {
        const tag = realTag(ratio);
        const y = picture.h - labelSpace + 4;
        label(ctx, `${ratio} : 1`, x, y, { color, size: 13, align: 'center', bold: true, backed: true });
        label(ctx, run.regime === 'separated' ? 'flow separated' : 'flow attached', x, y + 15, { color: run.regime === 'separated' ? STAGE.bad : STAGE.soft, size: 11, align: 'center', backed: true });
        if (tag) label(ctx, tag, x, y + 30, { color: STAGE.soft, size: 11, align: 'center', backed: true });
      };
      // Keep the captions inside the picture: each is up to about 130 px wide.
      const capSmallX = Math.max(smallX, picture.x + 62);
      const capBigX = Math.min(Math.max(bigX, capSmallX + 130), picture.x + picture.w - 66);
      caption(capSmallX, small, smallRun.run, SMALL_COLOR);
      caption(capBigX, big, bigRun.run, BIG_COLOR);

      // The graph: thrust against altitude for both, the separated stretches dashed.
      const rect: Rect = narrow ? { x: 4, y: picture.h + 6, w: w - 10, h: h - picture.h - 10 } : { x: picture.w + 12, y: 14, w: w - picture.w - 24, h: h - 26 };
      const curves = (ratio: number) => {
        const attached: [number, number][][] = [[]];
        const separated: [number, number][][] = [[]];
        let was: boolean | null = null;
        let lo = Infinity;
        let hi = -Infinity;
        for (let i = 0; i <= 200; i++) {
          const km = (ALTITUDE_MAX * i) / 200;
          const sample = operate(engine, ratio, pressureAt(km * 1000));
          const point: [number, number] = [km, sample.thrust / 1000];
          lo = Math.min(lo, point[1]);
          hi = Math.max(hi, point[1]);
          const sep = sample.regime === 'separated';
          if (was !== null && sep !== was) {
            const previous = (was ? separated : attached).at(-1)!;
            (sep ? separated : attached).push([previous[previous.length - 1]]);
            (was ? separated : attached).push([]);
          }
          (sep ? separated : attached).at(-1)!.push(point);
          was = sep;
        }
        return { attached: attached.filter((p) => p.length > 1), separated: separated.filter((p) => p.length > 1), lo, hi };
      };
      const a = curves(small);
      const b = curves(big);
      const lo = Math.floor(Math.min(a.lo, b.lo) / 10) * 10 - 5;
      const hi = Math.ceil(Math.max(a.hi, b.hi) / 10) * 10 + 5;
      const options = { xLabel: 'altitude (km)', yLabel: 'thrust (kN)', xRange: [0, ALTITUDE_MAX] as [number, number], yRange: [lo, hi] as [number, number], compact: narrow };
      drawPlot(ctx, rect, {
        ...options,
        series: [
          ...a.attached.map((points) => ({ points, color: SMALL_COLOR, width: 2.5 })),
          ...a.separated.map((points) => ({ points, color: SMALL_COLOR, width: 2, dashed: true })),
          ...b.attached.map((points) => ({ points, color: BIG_COLOR, width: 2.5 })),
          ...b.separated.map((points) => ({ points, color: BIG_COLOR, width: 2, dashed: true })),
        ],
      });
      const scale = plotScales(rect, options);
      const thrustAt = (ratio: number) => operate(engine, ratio, pa).thrust / 1000;
      // Marker.
      const mx = scale.x(altitude / 1000);
      ctx.strokeStyle = alpha(STAGE.soft, 0.9);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(mx) + 0.5, scale.inner.y);
      ctx.lineTo(Math.round(mx) + 0.5, scale.inner.y + scale.inner.h);
      ctx.stroke();
      for (const [ratio, color] of [
        [small, SMALL_COLOR],
        [big, BIG_COLOR],
      ] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(mx, scale.y(thrustAt(ratio)), 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = STAGE.bg;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Names at the right-hand end of each curve.
      const endA = a.attached.at(-1)?.at(-1) ?? a.separated.at(-1)?.at(-1);
      const endB = b.attached.at(-1)?.at(-1) ?? b.separated.at(-1)?.at(-1);
      if (endA && endB) {
        // The curve that ends higher is named above its line, the other below its line.
        const ya = scale.y(endA[1]);
        const yb = scale.y(endB[1]);
        const right = scale.inner.x + scale.inner.w - 2;
        const smallOnTop = ya < yb;
        label(ctx, `${small}:1`, right, smallOnTop ? ya - 6 : Math.max(ya + 16, yb + 4), { color: SMALL_COLOR, size: 11, align: 'right', backed: true });
        label(ctx, `${big}:1`, right, smallOnTop ? Math.max(yb + 16, ya + 4) : yb - 6, { color: BIG_COLOR, size: 11, align: 'right', backed: true });
      }
      // The crossover.
      const cross = crossAltitude();
      if (cross !== null && cross > 0 && cross / 1000 <= ALTITUDE_MAX) {
        const cx = scale.x(cross / 1000);
        const cy = scale.y(operate(engine, small, crossover!).thrust / 1000);
        ctx.strokeStyle = STAGE.hot;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.stroke();
        const text = `crossover ${fixed(cross / 1000, 1)} km`;
        const onRight = cx < scale.inner.x + scale.inner.w * 0.55;
        label(ctx, text, cx + (onRight ? 11 : -11), cy + 22, { color: STAGE.hot, size: 11, align: onRight ? 'left' : 'right', backed: true });
      }
      if (a.separated.length || b.separated.length) {
        label(ctx, 'dashed: separated, estimate', scale.inner.x + 6, scale.inner.y + 14, { color: STAGE.soft, size: 11, backed: true });
      }
    },
  });
  recompute();
  show();
}

// ------------------------------------------------- figures in the running text
{
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-fact="${name}"]`)) element.textContent = text;
  };
  // From the page's own model (derived).
  const exit16 = flowAtAreaRatio(engine, 16, true);
  const throat = flowAtAreaRatio(engine, 1, true);
  set('throat-pressure', `${fixed(throat.pressure / 1e5, 0)} bar`);
  set('throat-speed', `${fixed(throat.speed, 0)} m/s`);
  set('exit16-mach', fixed(exit16.mach, 1));
  set('exit16-speed', `${fixed(exit16.speed, 0)} m/s`);
  set('exit16-temperature', `${fixed(exit16.temperature, 0)} K`);
  set('exit16-pressure', `${sig(exit16.pressure / 1e5, 2)} bar`);
  set('best-sea', `${fixed(bestAreaRatio(engine, 101325), 0)}:1`);
  set('best-10km', `${fixed(bestAreaRatio(engine, pressureAt(10000)), 0)}:1`);
  set('sea-16', `${kiloNewtons(operate(engine, 16, 101325).thrust)} kN`);
  set('sea-165', `${kiloNewtons(operate(engine, 165, 101325).thrust)} kN`);
  set('vac-16', `${kiloNewtons(operate(engine, 16, 0).thrust)} kN`);
  set('vac-165', `${kiloNewtons(operate(engine, 165, 0).thrust)} kN`);
  const cross = crossoverPressure(engine, 16, 165);
  if (cross !== null) set('cross-16-165', `${fixed(altitudeOfPressure(cross) / 1000, 0)} km`);

  // Real nozzles: printed only while their status allows it.
  const byId = new Map(NOZZLES.map((nozzle) => [nozzle.id, nozzle]));
  for (const element of document.querySelectorAll<HTMLElement>('[data-real]')) {
    const [id, field] = (element.dataset.real ?? '').split('.');
    const nozzle = byId.get(id);
    if (!nozzle) continue;
    if (field === 'ratio' && printable(nozzle.areaRatioStatus)) element.textContent = `${nozzle.areaRatio}:1`;
    else if (field === 'inner' && nozzle.innerRatio && printable(nozzle.areaRatioStatus)) element.textContent = `${nozzle.innerRatio}:1`;
    else if (field === 'pressure' && nozzle.chamberPressure !== null && printable(nozzle.chamberPressureStatus)) element.textContent = `${sig(nozzle.chamberPressure / 1e6, 3)} MPa`;
    else element.textContent = '(being checked)';
  }
  const f1 = byId.get('f1');
  const rs25 = byId.get('rs25');
  if (f1?.chamberPressure && rs25?.chamberPressure && printable(f1.chamberPressureStatus) && printable(rs25.chamberPressureStatus)) {
    set('pressure-multiple', fixed(rs25.chamberPressure / f1.chamberPressure, 0));
  }

  // The table of real bells.
  const body = document.getElementById('real-nozzles');
  if (body) {
    for (const nozzle of shownNozzles()) {
      const row = document.createElement('tr');
      const cells = [
        nozzle.engine,
        nozzle.role,
        `${nozzle.areaRatio}:1`,
        nozzle.chamberPressure !== null && printable(nozzle.chamberPressureStatus) ? `${sig(nozzle.chamberPressure / 1e6, 3)} MPa` : 'not given',
      ];
      cells.forEach((text, i) => {
        const cell = document.createElement('td');
        cell.textContent = text;
        if (i >= 2) cell.className = 'n';
        if (i === 0) {
          const cite = document.createElement('sup');
          cite.className = 'cite';
          nozzle.sources.forEach((number, k) => {
            const link = document.createElement('a');
            link.href = `#src-${number}`;
            link.textContent = String(number);
            if (k > 0) cite.append(', ');
            cite.append(link);
          });
          cell.append(cite);
        }
        row.append(cell);
      });
      body.append(row);
    }
  }
}

