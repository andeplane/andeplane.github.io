/**
 * Chapter 7, "Why doesn't the engine melt?": two experiments.
 *
 *   wall   a slice of cooled chamber wall: temperature through gas film, metal and
 *          coolant film; a thicker wall runs hotter, copper beats a stronger-sounding alloy
 *   along  heat flux and hot-face temperature along an engine, peaking at the throat
 */
import { initChapter } from '../../shell/chapter.ts';
import { arrow, label } from '../../ui/art.ts';
import { choice, plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, fixed, sig } from '../../ui/format.ts';
import { FONT, STAGE, alpha, heat } from '../../ui/palette.ts';
import { drawPlot, plotScales, type Rect } from '../../ui/plot.ts';
import { createStage } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { HEAT_FLUX, MODEL, SP125_A1_SOOT, SP125_A2, celsius, shown, shownMaterials, type WallMaterial } from './data.ts';
import { coolantSideAt, filmCooledGas, gasSideAt, wallState, type WallState } from './model.ts';

const chapter = initChapter('cooling');
const MATERIALS = shownMaterials();
const DEFAULT_MATERIAL = MATERIALS.find((m) => m.id === 'grcop84') ?? MATERIALS[0];

const kelvin = (value: number) => `${fixed(value, 0)} K`;
const withCelsius = (value: number) => `${fixed(value, 0)} K (${fixed(celsius(value), 0)} °C)`;

// ------------------------------------------------------------- 7.1 a slice of wall
{
  const { stage: stageElement, controls, readouts } = plateParts('wall');

  let material: WallMaterial = DEFAULT_MATERIAL;
  let thickness = MODEL.wall;
  let gasSide = MODEL.gasSide;
  let coolantFlow = 1;
  let film = 0;
  let failedReported = false;

  const gasTemperature = () => filmCooledGas(MODEL.gasTemperature, MODEL.coolantTemperature, film);
  const state = (): WallState =>
    wallState({
      gasTemperature: gasTemperature(),
      gasSide,
      conductivity: material.conductivity.value,
      thickness,
      coolantSide: coolantSideAt(MODEL.coolantSide, coolantFlow),
      coolantTemperature: MODEL.coolantTemperature,
    });

  const fluxOut = readout(readouts, { label: 'Heat flux', unit: 'MW/m²', tone: 'hot' });
  const hotOut = readout(readouts, { label: 'Hot face', unit: 'K' });
  const limitOut = readout(readouts, { label: 'Material limit', unit: 'K' });
  const marginOut = readout(readouts, { label: 'Margin to the limit', unit: 'K', tone: 'ok' });
  const coldOut = readout(readouts, { label: 'Cold face', unit: 'K' });
  const gasOut = readout(readouts, { label: 'Gas at the wall', unit: 'K', tone: 'hot' });

  const show = () => {
    const s = state();
    fluxOut.set(sig(s.heatFlux / 1e6, 3));
    hotOut.set(fixed(s.hotFace, 0));
    limitOut.set(fixed(material.limit.value, 0));
    const margin = material.limit.value - s.hotFace;
    marginOut.set(margin >= 0 ? fixed(margin, 0) : `over by ${fixed(-margin, 0)}`);
    if (margin >= 0) marginOut.element.dataset.tone = 'ok';
    else delete marginOut.element.dataset.tone;
    coldOut.set(fixed(s.coldFace, 0));
    gasOut.set(fixed(gasTemperature(), 0));
    if (thickness >= 2 * MODEL.wall - 1e-9) chapter.reveal('thick');
    if (margin < 0 && !failedReported) {
      failedReported = true;
      track('Experiment Outcome', { chapter: 'cooling', experiment: 'wall', outcome: 'wall-over-limit' });
    }
    stage.redraw();
  };

  choice<string>(controls, {
    label: 'Wall material',
    options: MATERIALS.map((m) => ({ id: m.id, label: m.short })),
    value: material.id,
    onChange: (id) => {
      material = MATERIALS.find((m) => m.id === id) ?? material;
      show();
    },
  });
  slider(controls, {
    label: 'Wall thickness',
    min: 0.2,
    max: 3,
    step: 0.05,
    value: thickness * 1000,
    unit: 'mm',
    onInput: (value) => {
      thickness = value / 1000;
      show();
    },
  });
  slider(controls, {
    label: 'Heat transfer from the gas',
    min: 2,
    max: 60,
    step: 1,
    value: gasSide / 1000,
    unit: 'kW/m²·K',
    tone: 'hot',
    onInput: (value) => {
      gasSide = value * 1000;
      show();
    },
  });
  slider(controls, {
    label: 'Coolant flow',
    min: 25,
    max: 200,
    step: 5,
    value: 100,
    unit: '% of design',
    tone: 'fuel',
    onInput: (value) => {
      coolantFlow = value / 100;
      show();
    },
  });
  slider(controls, {
    label: 'Film cooling effectiveness',
    min: 0,
    max: 70,
    step: 5,
    value: 0,
    unit: '%',
    tone: 'fuel',
    onInput: (value) => {
      film = value / 100;
      show();
    },
  });

  const T_MAX = 3800;

  const stage = createStage(stageElement, {
    aspect: 2.15,
    narrowAspect: 0.92,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const s = state();
      const gas = gasTemperature();
      const limit = material.limit.value;
      const failed = s.hotFace > limit;

      const left = narrow ? 46 : 58;
      const right = w - (narrow ? 10 : 22);
      const top = narrow ? 34 : 38;
      const legendH = narrow ? 92 : 64;
      const bottom = h - legendH - (narrow ? 14 : 18);
      const plotW = right - left;
      const y = (T: number) => bottom - (clamp(T, 0, T_MAX) / T_MAX) * (bottom - top);

      // Regions across the slice. The films and the wall are not to scale.
      const xFilm = left + plotW * 0.24;
      const xHot = xFilm + plotW * 0.2;
      const wallPx = 6 + (thickness / 3e-3) * plotW * 0.2;
      const xCold = xHot + wallPx;
      const xCoolant = xCold + plotW * 0.13;

      // Gas: glow by temperature, fading through the film.
      const gasFill = ctx.createLinearGradient(left, 0, xHot, 0);
      gasFill.addColorStop(0, alpha(STAGE.hot, 0.34));
      gasFill.addColorStop(0.55, alpha(STAGE.hot, 0.2));
      gasFill.addColorStop(1, alpha(STAGE.hot, 0.05));
      ctx.fillStyle = gasFill;
      ctx.fillRect(left, top, xHot - left, bottom - top);
      // Coolant.
      const coolFill = ctx.createLinearGradient(xCold, 0, right, 0);
      coolFill.addColorStop(0, alpha(STAGE.fuel, 0.05));
      coolFill.addColorStop(0.3, alpha(STAGE.fuel, 0.14));
      coolFill.addColorStop(1, alpha(STAGE.fuel, 0.18));
      ctx.fillStyle = coolFill;
      ctx.fillRect(xCold, top, right - xCold, bottom - top);
      // Wall, glowing by its own temperature from hot face to cold face.
      const wallFill = ctx.createLinearGradient(xHot, 0, xCold, 0);
      wallFill.addColorStop(0, heat(s.hotFace));
      wallFill.addColorStop(1, heat(s.coldFace));
      ctx.fillStyle = wallFill;
      ctx.fillRect(xHot, top, wallPx, bottom - top);
      ctx.strokeStyle = failed ? STAGE.bad : STAGE.metalLight;
      ctx.lineWidth = failed ? 2 : 1.5;
      ctx.strokeRect(xHot, top, wallPx, bottom - top);
      if (failed) {
        // Cracks on the hot face.
        ctx.strokeStyle = STAGE.bad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let yy = top + 10; yy < bottom - 14; yy += 26) {
          ctx.moveTo(xHot, yy);
          ctx.lineTo(xHot + Math.min(wallPx * 0.6, 8), yy + 5);
          ctx.lineTo(xHot + Math.min(wallPx * 0.3, 4), yy + 10);
          ctx.lineTo(xHot + Math.min(wallPx * 0.7, 10), yy + 15);
        }
        ctx.stroke();
      }

      // Divisions and names.
      ctx.strokeStyle = STAGE.line;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      for (const x of [xFilm, xCoolant]) {
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, top);
        ctx.lineTo(Math.round(x) + 0.5, bottom);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const names: [string, number][] = narrow
        ? [
            ['hot gas', (left + xFilm) / 2],
            ['gas film', (xFilm + xHot) / 2 - 4],
            ['wall', (xHot + xCold) / 2 + 8],
            ['coolant', (xCoolant + right) / 2],
          ]
        : [
            ['hot gas', (left + xFilm) / 2],
            ['gas film', (xFilm + xHot) / 2],
            ['wall', (xHot + xCold) / 2],
            ['coolant film', (xCold + xCoolant) / 2],
            ['coolant', (xCoolant + right) / 2],
          ];
      for (const [text, x] of names) label(ctx, text, x, top - 9, { align: 'center', size: 11, color: text === 'wall' ? STAGE.ink : STAGE.soft });

      // Temperature axis.
      for (let T = 0; T <= 3000; T += 1000) {
        const yy = Math.round(y(T)) + 0.5;
        ctx.strokeStyle = alpha(STAGE.line, 0.9);
        ctx.beginPath();
        ctx.moveTo(left - 4, yy);
        ctx.lineTo(left, yy);
        ctx.stroke();
        label(ctx, fixed(T, 0), left - 7, yy + 4, { align: 'right', size: 11, color: STAGE.soft });
      }
      label(ctx, 'K', left - 7, top + 4, { align: 'right', size: 11, color: STAGE.soft });
      ctx.strokeStyle = STAGE.soft;
      ctx.beginPath();
      ctx.moveTo(left + 0.5, top);
      ctx.lineTo(left + 0.5, bottom);
      ctx.lineTo(right, bottom + 0.5);
      ctx.stroke();

      // The material's limit across the wall's neighbourhood.
      const yl = Math.round(y(limit)) + 0.5;
      ctx.strokeStyle = STAGE.bad;
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(left, yl);
      ctx.lineTo(right, yl);
      ctx.stroke();
      ctx.setLineDash([]);

      // The temperature profile.
      const profile: [number, number][] = [];
      profile.push([left, gas], [xFilm, gas]);
      for (let i = 1; i <= 24; i++) {
        const u = i / 24;
        profile.push([xFilm + u * (xHot - xFilm), gas - (gas - s.hotFace) * Math.pow(u, 2.6)]);
      }
      profile.push([xCold, s.coldFace]);
      for (let i = 1; i <= 24; i++) {
        const u = i / 24;
        profile.push([xCold + u * (xCoolant - xCold), MODEL.coolantTemperature + (s.coldFace - MODEL.coolantTemperature) * Math.pow(1 - u, 2.6)]);
      }
      profile.push([right, MODEL.coolantTemperature]);
      ctx.strokeStyle = STAGE.ink;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      profile.forEach(([px, T], i) => (i === 0 ? ctx.moveTo(px, y(T)) : ctx.lineTo(px, y(T))));
      ctx.stroke();
      for (const [px, T, color] of [
        [xHot, s.hotFace, failed ? STAGE.bad : STAGE.ink],
        [xCold, s.coldFace, STAGE.ink],
      ] as [number, number, string][]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, y(T), 4, 0, Math.PI * 2);
        ctx.fill();
      }
      label(ctx, `gas ${kelvin(gas)}`, left + 6, y(gas) - 8, { size: 11, color: STAGE.ink });
      const hotY = y(s.hotFace);
      const hotLabelY = hotY - 9;
      label(ctx, `hot face ${kelvin(s.hotFace)}`, xHot - 6, hotLabelY, { size: 11, align: 'right', color: failed ? STAGE.bad : STAGE.ink, backed: true, bold: failed });
      if (failed) label(ctx, narrow ? 'over the limit' : 'over the limit: it fails', xHot - 6, hotLabelY + 16, { size: 11, align: 'right', color: STAGE.bad, backed: true, bold: true });
      const coldText = narrow ? kelvin(s.coldFace) : `cold face ${kelvin(s.coldFace)}`;
      label(ctx, coldText, xCold + 6, y(s.coldFace) - 9, { size: 11, color: STAGE.ink, backed: true });

      // The limit's name, in the first spot that does not cover the two face labels.
      ctx.font = `11px ${FONT.sans}`;
      const textW = (text: string) => ctx.measureText(text).width + 10;
      const hotText = `hot face ${kelvin(s.hotFace)}`;
      const taken = [
        { x0: xHot - 6 - textW(hotText), x1: xHot - 6, y0: hotLabelY - 13, y1: hotLabelY + (failed ? 19 : 3) },
        { x0: xCold + 6, x1: xCold + 6 + textW(coldText), y0: y(s.coldFace) - 22, y1: y(s.coldFace) - 6 },
      ];
      const limitText = `${material.short} limit ${kelvin(limit)}`;
      const lw = textW(limitText);
      const spots = [
        { x: right - 4 - lw, y: yl - 6 },
        { x: right - 4 - lw, y: yl + 15 },
        { x: left + 6, y: yl + 15 },
        { x: left + 6, y: yl - 6 },
      ];
      const free = spots.find((spot) => taken.every((r) => spot.x + lw < r.x0 || spot.x > r.x1 || spot.y < r.y0 || spot.y - 13 > r.y1)) ?? spots[0];
      label(ctx, limitText, free.x, free.y, { size: 11, color: STAGE.bad, backed: true });

      // Heat flowing across.
      const ay = y(MODEL.gasTemperature) + 26;
      arrow(ctx, left + 8, ay, xFilm - 8, ay, STAGE.hot, 2.5);
      label(ctx, `${sig(s.heatFlux / 1e6, 3)} MW/m²`, left + 8, ay + 18, { size: 11, color: STAGE.hot });

      // Where the drop from gas to coolant goes.
      const by = bottom + (narrow ? 26 : 30);
      const total = gas - MODEL.coolantTemperature;
      label(ctx, `Where the ${kelvin(total)} drop goes`, left, by - 8, { size: 11, color: STAGE.soft });
      const parts: [string, number, string][] = [
        ['gas film', s.drops.gas, STAGE.hot],
        ['wall', s.drops.wall, STAGE.metalLight],
        ['coolant film', s.drops.coolant, STAGE.fuel],
      ];
      let x = left;
      for (const [, drop, color] of parts) {
        const width = (drop / total) * plotW;
        ctx.fillStyle = color;
        ctx.fillRect(x, by, Math.max(1, width - 1), 12);
        x += width;
      }
      parts.forEach(([name, drop, color], i) => {
        const text = `${name} ${kelvin(drop)} (${fixed((100 * drop) / total, 0)}%)`;
        const lx = narrow ? left : left + (plotW / 3) * i;
        const ly = narrow ? by + 30 + i * 17 : by + 32;
        ctx.fillStyle = color;
        ctx.fillRect(lx, ly - 9, 9, 9);
        label(ctx, text, lx + 14, ly, { size: 11, color: STAGE.ink });
      });
    },
  });
  show();
}

// ------------------------------------------------------------- 7.2 along the engine
{
  const { stage: stageElement, controls, readouts } = plateParts('along');
  const material = DEFAULT_MATERIAL;

  let pressureFactor = 1;
  let coolantFlow = 1;
  let position = 0; // 0..1 along the engine, set to the throat below
  let overReported = false;

  // The engine's inner radius in throat radii, along its length f from injector (0) to
  // exit (1): an illustrative shape with a 4:1 contraction and a 20:1 bell.
  const CHAMBER_END = 0.2;
  const THROAT = 0.3;
  const EXIT_RADIUS = Math.sqrt(20);
  const radiusAt = (f: number): number => {
    if (f <= CHAMBER_END) return 2;
    if (f <= THROAT) return 2 - (1 - Math.cos((Math.PI * (f - CHAMBER_END)) / (THROAT - CHAMBER_END))) / 2;
    const t = (f - THROAT) / (1 - THROAT);
    return 1 + (EXIT_RADIUS - 1) * (1 - Math.pow(1 - t, 1.9));
  };
  const areaRatioAt = (f: number) => radiusAt(f) ** 2;
  position = THROAT;

  const at = (f: number) => {
    const gasSide = gasSideAt(MODEL.gasSide, areaRatioAt(f), pressureFactor);
    const s = wallState({
      gasTemperature: MODEL.gasTemperature,
      gasSide,
      conductivity: material.conductivity.value,
      thickness: MODEL.wall,
      coolantSide: coolantSideAt(MODEL.coolantSide, coolantFlow),
      coolantTemperature: MODEL.coolantTemperature,
    });
    return { gasSide, ...s };
  };

  const areaOut = readout(readouts, { label: 'Area over throat area', unit: '' });
  const hgOut = readout(readouts, { label: 'Heat transfer from the gas', unit: 'kW/m²·K' });
  const fluxOut = readout(readouts, { label: 'Heat flux here', unit: 'MW/m²', tone: 'hot' });
  const hotOut = readout(readouts, { label: 'Hot face here', unit: 'K' });

  const show = () => {
    const here = at(position);
    areaOut.set(sig(areaRatioAt(position), 3));
    hgOut.set(sig(here.gasSide / 1000, 3));
    fluxOut.set(sig(here.heatFlux / 1e6, 3));
    hotOut.set(fixed(here.hotFace, 0));
    const throat = at(THROAT);
    if (throat.hotFace > material.limit.value && !overReported) {
      overReported = true;
      track('Experiment Outcome', { chapter: 'cooling', experiment: 'along', outcome: 'throat-over-limit' });
    }
    stage.redraw();
  };

  const positionSlider = slider(controls, {
    label: 'Position along the engine',
    min: 0,
    max: 100,
    step: 1,
    value: Math.round(position * 100),
    unit: '%',
    onInput: (value) => {
      position = value / 100;
      show();
    },
  });
  slider(controls, {
    label: 'Chamber pressure',
    min: 0.5,
    max: 2.5,
    step: 0.05,
    value: 1,
    unit: '× start',
    tone: 'hot',
    format: (value) => fixed(value, 2),
    onInput: (value) => {
      pressureFactor = value;
      show();
    },
  });
  slider(controls, {
    label: 'Coolant flow',
    min: 50,
    max: 200,
    step: 5,
    value: 100,
    unit: '% of design',
    tone: 'fuel',
    onInput: (value) => {
      coolantFlow = value / 100;
      show();
    },
  });

  const SAMPLES = 160;
  let plotRect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  const PLOT_X = { xRange: [0, 1] as [number, number], yRange: [0, 1] as [number, number], compact: false, xLabel: '', yLabel: 'y' };

  const stage = createStage(stageElement, {
    aspect: 1.75,
    narrowAspect: 0.7,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const pad = narrow ? 4 : 12;
      const engineH = narrow ? 104 : 122;
      const gap = 6;
      const plotH = (h - engineH - gap * 2) / 2;
      const fluxRect: Rect = { x: pad, y: engineH + gap, w: w - 2 * pad, h: plotH };
      const tempRect: Rect = { x: pad, y: engineH + gap + plotH + gap, w: w - 2 * pad, h: plotH };
      plotRect = fluxRect;
      const scales = plotScales(fluxRect, { ...PLOT_X, compact: narrow, yLabel: 'heat flux' });
      const x0 = scales.inner.x;
      const len = scales.inner.w;

      const samples: { f: number; q: number; hot: number }[] = [];
      for (let i = 0; i <= SAMPLES; i++) {
        const f = i / SAMPLES;
        const s = at(f);
        samples.push({ f, q: s.heatFlux / 1e6, hot: s.hotFace });
      }
      const qMax = Math.max(...samples.map((s) => s.q));
      const limit = material.limit.value;

      // The engine, its length on the plots' axis.
      const cy = engineH / 2 + 6;
      const rt = narrow ? 9 : 11;
      const sx = (f: number) => x0 + f * len;
      const steps = 120;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) ctx.lineTo(sx(i / steps), cy - radiusAt(i / steps) * rt);
      for (let i = steps; i >= 0; i--) ctx.lineTo(sx(i / steps), cy + radiusAt(i / steps) * rt);
      ctx.closePath();
      ctx.fillStyle = alpha(STAGE.hot, 0.14);
      ctx.fill();
      // Glow along the wall, by heat flux; the wall turns red where the hot face is over the limit.
      for (let i = 0; i < SAMPLES; i++) {
        const a = samples[i];
        const b = samples[i + 1];
        const over = (a.hot + b.hot) / 2 > limit;
        ctx.strokeStyle = over ? STAGE.bad : alpha(STAGE.hot, 0.12 + 0.88 * ((a.q + b.q) / 2 / Math.max(qMax, 1e-9)));
        ctx.lineWidth = 6;
        ctx.lineCap = 'butt';
        for (const sign of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(sx(a.f), cy + sign * (radiusAt(a.f) * rt + 3.5));
          ctx.lineTo(sx(b.f), cy + sign * (radiusAt(b.f) * rt + 3.5));
          ctx.stroke();
        }
      }
      ctx.strokeStyle = alpha(STAGE.metalLight, 0.9);
      ctx.lineWidth = 1.5;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) ctx.lineTo(sx(i / steps), cy + sign * (radiusAt(i / steps) * rt + 7));
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(sx(0), cy - 2 * rt - 7);
      ctx.lineTo(sx(0), cy + 2 * rt + 7);
      ctx.stroke();
      // Marker on the engine.
      const mx = Math.round(sx(position)) + 0.5;
      ctx.strokeStyle = STAGE.ink;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mx, 18);
      ctx.lineTo(mx, h - 4);
      ctx.stroke();
      ctx.setLineDash([]);

      label(ctx, 'chamber', sx(CHAMBER_END / 2), cy + 4, { size: 11, color: STAGE.soft, align: 'center' });
      label(ctx, 'throat', sx(THROAT), cy - 2 * rt - 14, { size: 11, color: STAGE.soft, align: 'center', backed: true });
      label(ctx, 'nozzle', sx(0.72), cy + 4, { size: 11, color: STAGE.soft, align: 'center' });
      label(ctx, narrow ? 'glow: heat flux' : 'wall glow: heat flux into it', sx(0), cy + 2 * rt + 24, { size: 11, color: STAGE.soft });
      const refLines = [
        ...(shown(HEAT_FLUX.ssmeThroat) ? [{ y: HEAT_FLUX.ssmeThroat.value / 1e6, color: STAGE.soft, label: narrow ? 'RS-25 throat (NASA)' : 'RS-25 throat, NASA TP-3431' }] : []),
        ...(shown(HEAT_FLUX.hydrogenExample) ? [{ y: HEAT_FLUX.hydrogenExample.value / 1e6, color: STAGE.soft, label: narrow ? 'SP-125 example' : 'SP-125 hydrogen example' }] : []),
      ];
      const fluxPoints = samples.map((s) => [s.f, s.q] as [number, number]);
      const hotPoints = samples.map((s) => [s.f, s.hot] as [number, number]);
      const noTick = () => '';
      drawPlot(ctx, fluxRect, {
        yLabel: 'heat flux into the wall (MW/m²)',
        xRange: [0, 1],
        yRange: [0, 180],
        series: [{ points: fluxPoints, color: STAGE.hot, width: 2.5, fill: true }],
        marker: { x: position, color: STAGE.ink, dots: true },
        hLines: refLines,
        xTick: noTick,
        compact: narrow,
      });
      drawPlot(ctx, tempRect, {
        yLabel: 'hot face (K)',
        xRange: [0, 1],
        yRange: [0, 1600],
        series: [{ points: hotPoints, color: STAGE.ink, width: 2.5 }],
        marker: { x: position, color: STAGE.ink, dots: true },
        hLines: [{ y: limit, color: STAGE.bad, label: `${material.short} limit` }],
        xTick: noTick,
        compact: narrow,
      });
    },
  });

  // Dragging along the engine or the graphs moves the marker. Horizontal only; vertical
  // movement is left to the page scroll (touch-action: pan-y on the stage).
  let dragging = false;
  const moveTo = (event: PointerEvent) => {
    const scales = plotScales(plotRect, { ...PLOT_X, compact: stage.narrow, yLabel: 'heat flux' });
    const { x } = stage.point(event);
    position = clamp(scales.invertX(x), 0, 1);
    positionSlider.value = Math.round(position * 100);
    show();
  };
  stage.canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    moveTo(event);
  });
  stage.canvas.addEventListener('pointermove', (event) => {
    if (dragging) moveTo(event);
  });
  for (const name of ['pointerup', 'pointercancel', 'pointerleave'] as const) stage.canvas.addEventListener(name, () => (dragging = false));
  show();
}

// ------------------------------------------------------- figures in the running text
{
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-fact="${name}"]`)) element.textContent = text;
  };
  const grcop = DEFAULT_MATERIAL;
  const base = {
    gasTemperature: MODEL.gasTemperature,
    gasSide: MODEL.gasSide,
    conductivity: grcop.conductivity.value,
    coolantSide: MODEL.coolantSide,
    coolantTemperature: MODEL.coolantTemperature,
  };
  const round10 = (value: number) => `${fixed(Math.round(value / 10) * 10, 0)} K`;
  set('thin-hot', round10(wallState({ ...base, thickness: 0.7e-3 }).hotFace));
  set('thick-hot', round10(wallState({ ...base, thickness: 2e-3 }).hotFace));
  const share = SP125_A2.gasSide.value / MODEL.gasSide;
  set('a2-share', share > 0.45 && share < 0.55 ? 'half' : `${fixed(100 * share, 0)}%`);
  set('a1-q', `${fixed(HEAT_FLUX.keroseneExample.value / 1e6, 1)} MW/m²`);
  set('a2-q', `${fixed(HEAT_FLUX.hydrogenExample.value / 1e6, 0)} MW/m²`);
  set('range-top', `${fixed(HEAT_FLUX.typical.value[1] / 1e6, 0)} MW/m²`);
  set('ssme-q', `${fixed(HEAT_FLUX.ssmeThroat.value / 1e6, 1)} MW/m²`);
  const times = HEAT_FLUX.ssmeThroat.value / HEAT_FLUX.typical.value[1];
  set('ssme-times', times > 1.9 && times < 2.1 ? 'twice' : `${fixed(times, 1)} times`);
  const soot = SP125_A1_SOOT.clean.value / SP125_A1_SOOT.sooted.value;
  set('soot', fixed(soot, 0) === '4' ? 'four' : fixed(soot, 1));
  void withCelsius;
}
