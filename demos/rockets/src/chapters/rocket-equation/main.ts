/**
 * Chapter 2, "Why is a rocket almost all propellant?": three experiments.
 *
 *   fill    a rocket drawn to scale by mass; burn it and see what each tenth of the tank adds
 *   cost    the propellant a speed costs, per tonne of everything else, for two exhaust speeds
 *   single  one stage asked for the speed of orbit: what is left for the payload
 */
import { initChapter } from '../../shell/chapter.ts';
import { arrow, label } from '../../ui/art.ts';
import { actions, button, choice, plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, fixed, sig } from '../../ui/format.ts';
import { STAGE, alpha } from '../../ui/palette.ts';
import { drawPlot, plotScales, type Rect } from '../../ui/plot.ts';
import { createStage, reducedMotion } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { FACTS, SATURN_STAGES, shown, structureShare, type Fact } from './facts.ts';
import { deltaV, liftoffShares, massRatio, payloadShare, propellantPerDryMass, propellantShare, ratioOf, speedAfter, speedLimitForStructure, speedPerPortion } from './model.ts';

const chapter = initChapter('rocket-equation');

/** Two exhaust speeds used as examples: the F-1 and the RS-25, both in vacuum (verified). */
const KEROSENE = FACTS.f1VacuumSpeed.value;
const HYDROGEN = FACTS.rs25VacuumSpeed.value;
/** Line colours for the two classes of propellant. Not fuel/ox/hot: those mean other things. */
const KEROSENE_COLOR = STAGE.ink;
const HYDROGEN_COLOR = '#b9a2ff';
const CUSTOM_COLOR = '#f2a7cf';
/** Share of the propellant drawn as oxidizer in the tank pictures. Illustrative only. */
const OX_SHARE = 0.7;

/** Propellant drawn as an oxidizer tank under a fuel tank, filling a rectangle. */
function propellantBlock(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  if (h <= 0) return;
  const ox = h * OX_SHARE;
  ctx.fillStyle = alpha(STAGE.ox, 0.85);
  ctx.fillRect(x, y + h - ox, w, ox);
  ctx.fillStyle = alpha(STAGE.fuel, 0.85);
  ctx.fillRect(x, y, w, h - ox);
}

const km = (metresPerSecond: number, decimals = 2) => fixed(metresPerSecond / 1000, decimals);

// ----------------------------------------------------------------- 2.1 fill a rocket
{
  const { stage: stageElement, controls, readouts } = plateParts('fill');
  const PAYLOAD = 2; // t
  const STRUCTURE = 8; // t
  const DRY = PAYLOAD + STRUCTURE;
  const START = 17.2; // t: with a 3 km/s exhaust this reaches 3.0 km/s (dossier 2.6)
  const BURN_SECONDS = 3.2;

  interface Burn {
    propellant: number;
    ve: number;
    parts: number[];
    total: number;
  }

  let propellant = START;
  let ve = 3000;
  let burned = 0; // fraction of the tank burned so far
  let burning = false;
  let finished: Burn | null = null; // this tank's completed burn
  let ghost: Burn | null = null; // the burn before, drawn dashed
  let doubledOnce = false;

  const dvOut = readout(readouts, { label: 'Δv when empty', unit: 'km/s', tone: 'ok' });
  const ratioOut = readout(readouts, { label: 'Mass ratio, full ÷ empty' });
  const shareOut = readout(readouts, { label: 'Propellant share', unit: '%' });
  const tenthOut = readout(readouts, { label: 'Last tenth ÷ first tenth' });

  const current = (): Burn => {
    const parts = speedPerPortion(ve, DRY, propellant);
    return { propellant, ve, parts, total: deltaV(ve, DRY + propellant, DRY) };
  };

  const show = () => {
    const now = current();
    dvOut.set(km(now.total));
    ratioOut.set(sig(ratioOf(DRY, propellant), 3));
    shareOut.set(fixed(100 * propellantShare(DRY, propellant), 1));
    tenthOut.set(`${fixed(now.parts[9] / now.parts[0], 1)}×`);
    burnButton.disabled = burning || burned >= 1;
    doubleButton.disabled = burning || propellant * 2 > 200;
    stage.redraw();
  };

  /** Fill the tank again; the burn just finished (if any) becomes the dashed comparison. */
  const refill = () => {
    if (finished) ghost = finished;
    finished = null;
    burned = 0;
    burning = false;
  };

  const finish = () => {
    burned = 1;
    burning = false;
    finished = current();
    if (ghost && Math.abs(ghost.ve - finished.ve) < 1 && finished.propellant >= 1.8 * ghost.propellant) {
      chapter.reveal('double');
      if (!doubledOnce) {
        doubledOnce = true;
        track('Experiment Outcome', { chapter: 'rocket-equation', experiment: 'fill', outcome: 'doubled-propellant' });
      }
    }
  };

  const propellantSlider = slider(controls, {
    label: 'Propellant',
    min: 1,
    max: 200,
    step: 0.1,
    value: propellant,
    unit: 't',
    log: true,
    format: (value) => sig(value, 3),
    onInput: (value) => {
      propellant = value;
      refill();
      show();
    },
  });
  slider(controls, {
    label: 'Exhaust speed',
    min: 2000,
    max: 4600,
    step: 10,
    value: ve,
    unit: 'm/s',
    tone: 'hot',
    format: (value) => fixed(value, 0),
    onInput: (value) => {
      ve = value;
      refill();
      show();
    },
  });
  const row = actions(controls);
  const burnButton = button(row, {
    label: 'Burn',
    primary: true,
    onClick: () => {
      if (burning || burned >= 1) return;
      if (reducedMotion()) {
        finish();
      } else {
        burning = true;
        stage.setRunning(true);
      }
      show();
    },
  });
  const doubleButton = button(row, {
    label: 'Double the propellant',
    onClick: () => {
      propellant = Math.min(200, propellant * 2);
      propellantSlider.value = propellant;
      refill();
      show();
    },
  });
  button(row, {
    label: 'Refill',
    onClick: () => {
      refill();
      show();
    },
  });

  // Faint points drifting past: the only sign of speed in empty space (not to scale).
  const stars = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), size: Math.random() < 0.2 ? 1.6 : 1 }));
  const plume: { x: number; y: number; vy: number; life: number }[] = [];

  const stage = createStage(stageElement, {
    aspect: 2.15,
    narrowAspect: 0.8,
    step(dt) {
      if (burning) {
        burned = Math.min(1, burned + dt / BURN_SECONDS);
        if (burned >= 1) {
          finish();
          show();
        }
      }
      const v = speedAfter(ve, DRY, propellant, burned);
      for (const star of stars) {
        star.y += dt * (0.02 + v / 9000);
        if (star.y > 1) {
          star.y -= 1;
          star.x = Math.random();
        }
      }
      if (burning) for (let i = 0; i < 3; i++) plume.push({ x: (Math.random() - 0.5) * 0.8, y: 0, vy: 50 + Math.random() * 40, life: 0 });
      for (const p of plume) {
        p.y += p.vy * dt;
        p.life += dt;
      }
      while (plume.length && plume[0].life > 0.5) plume.shift();
    },
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const rocketArea: Rect = narrow ? { x: 0, y: 0, w, h: h * 0.5 } : { x: 0, y: 0, w: w * 0.36, h };
      const chart: Rect = narrow ? { x: 0, y: h * 0.5, w, h: h * 0.5 } : { x: w * 0.36, y: 0, w: w * 0.64, h };
      const v = speedAfter(ve, DRY, propellant, burned);
      const pad = narrow ? 14 : 24;

      // Stars, in the rocket's part of the window.
      ctx.fillStyle = alpha(STAGE.soft, 0.55);
      for (const star of stars) ctx.fillRect(rocketArea.x + star.x * rocketArea.w, rocketArea.y + star.y * rocketArea.h, star.size, star.size * Math.min(8, 1 + v / 1500));

      // ---------------------------------------------------------------- the rocket
      const bodyW = narrow ? 36 : 50;
      const cx = narrow ? 48 : Math.max(70, rocketArea.w * 0.3);
      const base = rocketArea.y + rocketArea.h - (narrow ? 34 : 64);
      const top = rocketArea.y + (narrow ? 30 : 44);
      const perTonne = (base - top) / (DRY + propellant);
      const left = propellant * (1 - burned);
      const x0 = cx - bodyW / 2;
      const hStructure = STRUCTURE * perTonne;
      const hPropellant = left * perTonne;
      const hPayload = PAYLOAD * perTonne;
      const yStructure = base - hStructure;
      const yPropellant = yStructure - hPropellant;
      const yPayload = yPropellant - hPayload;

      // Where the full rocket reached: what has been thrown away so far.
      if (burned > 0) {
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = alpha(STAGE.soft, 0.7);
        ctx.lineWidth = 1;
        ctx.strokeRect(x0 + 0.5, top + 0.5, bodyW - 1, yPayload - top);
        ctx.restore();
      }
      ctx.fillStyle = STAGE.metal;
      ctx.fillRect(x0, yStructure, bodyW, hStructure);
      propellantBlock(ctx, x0, yPropellant, bodyW, hPropellant);
      ctx.fillStyle = STAGE.ink;
      ctx.fillRect(x0, yPayload, bodyW, Math.max(1.5, hPayload));
      // Nose and engine: drawn for the look, not part of the mass scale.
      ctx.fillStyle = STAGE.metalLight;
      ctx.beginPath();
      ctx.moveTo(x0, yPayload);
      ctx.lineTo(cx, yPayload - (narrow ? 12 : 16));
      ctx.lineTo(x0 + bodyW, yPayload);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 7, base);
      ctx.lineTo(cx + 7, base);
      ctx.lineTo(cx + 11, base + 11);
      ctx.lineTo(cx - 11, base + 11);
      ctx.closePath();
      ctx.fill();
      for (const p of plume) {
        ctx.globalAlpha = clamp(1 - p.life / 0.5, 0, 1);
        ctx.fillStyle = STAGE.hot;
        ctx.fillRect(cx + p.x * 20 - 1.5, base + 12 + p.y * (narrow ? 0.4 : 0.8), 3, 3);
      }
      ctx.globalAlpha = 1;

      // Labels with leader lines, kept apart.
      const lx = x0 + bodyW + (narrow ? 10 : 16);
      const tags = [
        { y: yPayload + hPayload / 2, text: `payload ${PAYLOAD} t`, color: STAGE.ink },
        { y: yPropellant + hPropellant / 2, text: `propellant ${sig(left, 3)} t`, color: STAGE.fuel },
        { y: yStructure + hStructure / 2, text: `structure ${STRUCTURE} t`, color: STAGE.metalLight },
      ];
      const gap = 17;
      for (let i = 1; i < tags.length; i++) tags[i].y = Math.max(tags[i].y, tags[i - 1].y + gap);
      const floor = base + 4;
      if (tags[2].y > floor) {
        const shift = tags[2].y - floor;
        for (const tag of tags) tag.y -= shift;
      }
      for (let i = 0; i < tags.length; i++) {
        const tag = tags[i];
        const anchor = [yPayload + hPayload / 2, yPropellant + hPropellant / 2, yStructure + hStructure / 2][i];
        ctx.strokeStyle = alpha(STAGE.soft, 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x0 + bodyW + 2, anchor);
        ctx.lineTo(lx - 3, tag.y - 4);
        ctx.stroke();
        label(ctx, tag.text, lx, tag.y, { color: tag.color, size: 12 });
      }

      // ---------------------------------------------------------------- speed
      const speedX = narrow ? w - pad : chart.x + 8;
      const speedAlign: CanvasTextAlign = narrow ? 'right' : 'left';
      const speedY = narrow ? 86 : 40;
      label(ctx, 'speed now', speedX, speedY - (narrow ? 18 : 22), { color: STAGE.soft, size: 12, align: speedAlign });
      label(ctx, `${km(v)} km/s`, speedX, speedY + 4, { color: STAGE.ok, size: narrow ? 20 : 26, align: speedAlign, bold: true });
      if (ghost) {
        const text = narrow ? `before: ${km(ghost.total)} km/s` : `last burn: ${km(ghost.total)} km/s with ${sig(ghost.propellant, 3)} t`;
        label(ctx, text, speedX, speedY + 24, { color: STAGE.soft, size: 12, align: speedAlign });
        if (narrow) label(ctx, `with ${sig(ghost.propellant, 3)} t`, speedX, speedY + 40, { color: STAGE.soft, size: 12, align: speedAlign });
      }

      // ---------------------------------------------------------------- the tenths
      const now = current();
      const cx0 = chart.x + (narrow ? pad : 8);
      const cw = chart.x + chart.w - pad - cx0;
      const titleY = narrow ? chart.y + 16 : chart.y + 100;
      label(ctx, narrow ? 'Speed added by each tenth, m/s' : 'Speed added by each tenth of the propellant, burned in order (m/s)', cx0, titleY, { color: STAGE.soft, size: 12 });
      const barsTop = titleY + (narrow ? 40 : 48);
      const barsBottom = chart.y + chart.h - (narrow ? 26 : 36);
      const most = Math.max(now.parts[9], ghost ? ghost.parts[9] : 0);
      const yFor = (value: number) => barsBottom - (value / most) * (barsBottom - barsTop);
      const slot = cw / 10;
      const barW = slot * 0.62;
      ctx.strokeStyle = STAGE.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx0, Math.round(barsBottom) + 0.5);
      ctx.lineTo(cx0 + cw, Math.round(barsBottom) + 0.5);
      ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const bx = cx0 + i * slot + (slot - barW) / 2;
        const fill = clamp(burned * 10 - i, 0, 1);
        if (fill > 0) {
          const top = yFor(now.parts[i] * fill);
          ctx.fillStyle = alpha(STAGE.ok, fill >= 1 ? 0.9 : 0.6);
          ctx.fillRect(bx, top, barW, barsBottom - top);
        } else if (!ghost) {
          ctx.fillStyle = STAGE.line;
          ctx.fillRect(bx, barsBottom - 3, barW, 3);
        }
        if (ghost) {
          // The burn before: a dashed outline, and a bright cap that shows inside a filled bar too.
          const gy = Math.round(yFor(ghost.parts[i])) + 0.5;
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = STAGE.soft;
          ctx.strokeRect(bx + 0.5, gy, barW - 1, barsBottom - gy);
          ctx.setLineDash([]);
          ctx.strokeStyle = STAGE.ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(bx - 3, gy);
          ctx.lineTo(bx + barW + 3, gy);
          ctx.stroke();
          ctx.restore();
        }
        const ordinal = i === 0 ? '1st' : i === 9 ? '10th' : String(i + 1);
        if (!narrow || i === 0 || i === 9) label(ctx, ordinal, bx + barW / 2, barsBottom + 15, { color: STAGE.soft, size: 11, align: 'center' });
        const done = fill >= 1;
        if (done && (!narrow || i === 0 || i === 9)) {
          label(ctx, `+${fixed(now.parts[i], 0)}`, bx + barW / 2, yFor(now.parts[i]) - 6, { color: STAGE.ok, size: 11, align: 'center' });
        }
      }
      let note: string;
      let noteColor: string = STAGE.ink;
      if (burned >= 1) note = narrow ? `Last tenth: ${fixed(now.parts[9] / now.parts[0], 1)} times the first.` : `The last tenth added ${fixed(now.parts[9] / now.parts[0], 1)} times as much as the first.`;
      else if (burned > 0) note = 'Burning…';
      else if (ghost) {
        note = 'White lines: the burn before. Press Burn.';
        noteColor = STAGE.soft;
      } else {
        note = 'Press Burn. Every tenth is the same mass.';
        noteColor = STAGE.soft;
      }
      label(ctx, note, cx0, titleY + (narrow ? 18 : 22), { color: noteColor, size: 12 });
    },
  });
  show();
}

// ------------------------------------------------------- 2.2 what a little more speed costs
{
  const { stage: stageElement, controls, readouts } = plateParts('cost');
  const MAX_SCALE = 25; // tonnes shown at the top of the rocket pictures
  let dv = 3000;
  let askedForOrbit = false;

  const keroOut = readout(readouts, { label: 'Kerosene-class: propellant per tonne', unit: 't' });
  const hydroOut = readout(readouts, { label: 'Hydrogen-class: propellant per tonne', unit: 't' });
  const keroMoreOut = readout(readouts, { label: 'Kerosene-class: 1 km/s more costs', unit: 't' });
  const hydroMoreOut = readout(readouts, { label: 'Hydrogen-class: 1 km/s more costs', unit: 't' });

  const curve = (ve: number): [number, number][] => {
    const points: [number, number][] = [];
    for (let x = 0; x <= 12.001; x += 0.05) {
      const y = propellantPerDryMass(x * 1000, ve);
      points.push([x, y]);
      if (y > 45) break;
    }
    return points;
  };
  const keroCurve = curve(KEROSENE);
  const hydroCurve = curve(HYDROGEN);

  const show = () => {
    const k = propellantPerDryMass(dv, KEROSENE);
    const hy = propellantPerDryMass(dv, HYDROGEN);
    keroOut.set(sig(k, 3));
    hydroOut.set(sig(hy, 3));
    keroMoreOut.set(sig(propellantPerDryMass(dv + 1000, KEROSENE) - k, 3));
    hydroMoreOut.set(sig(propellantPerDryMass(dv + 1000, HYDROGEN) - hy, 3));
    if (dv >= 6000) chapter.reveal('double');
    if (dv >= FACTS.launchIdeal.value && !askedForOrbit) {
      askedForOrbit = true;
      track('Experiment Outcome', { chapter: 'rocket-equation', experiment: 'cost', outcome: 'asked-for-orbit' });
    }
    stage.redraw();
  };

  slider(controls, {
    label: 'Speed change you ask for',
    min: 0.5,
    max: 12,
    step: 0.1,
    value: dv / 1000,
    unit: 'km/s',
    format: (value) => fixed(value, 1),
    onInput: (value) => {
      dv = value * 1000;
      show();
    },
  });

  const stage = createStage(stageElement, {
    aspect: 2.15,
    narrowAspect: 0.66,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const area: Rect = narrow ? { x: 0, y: 0, w, h: h * 0.52 } : { x: 0, y: 0, w: w * 0.36, h };
      const plotRect: Rect = narrow ? { x: 4, y: h * 0.52 + 4, w: w - 12, h: h * 0.48 - 8 } : { x: w * 0.36 + 8, y: 14, w: w * 0.64 - 22, h: h - 26 };

      // Two rockets with one tonne of everything else, on a shared scale.
      const legendY = area.y + 20;
      const legendX = narrow ? 14 : 22;
      ctx.fillStyle = STAGE.metal;
      ctx.fillRect(legendX, legendY - 9, 10, 10);
      label(ctx, '1 t payload and structure', legendX + 16, legendY, { color: STAGE.soft, size: 11 });
      propellantBlock(ctx, legendX, legendY + 8, 10, 10);
      label(ctx, 'propellant it needs', legendX + 16, legendY + 17, { color: STAGE.soft, size: 11 });

      const top = legendY + 44;
      const base = area.y + area.h - (narrow ? 38 : 50);
      const perTonne = (base - top) / MAX_SCALE;
      const bodyW = narrow ? 34 : 42;
      // A scale in tonnes, so the empty space above the rockets reads as room to grow.
      const rulerX = area.x + (narrow ? 14 : 22);
      ctx.strokeStyle = STAGE.line;
      ctx.lineWidth = 1;
      for (let t = 5; t <= MAX_SCALE; t += 5) {
        const y = Math.round(base - t * perTonne) + 0.5;
        ctx.beginPath();
        ctx.moveTo(rulerX + 28, y);
        ctx.lineTo(area.x + area.w - (narrow ? 10 : 16), y);
        ctx.setLineDash([2, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        label(ctx, `${t} t`, rulerX, y + 4, { color: STAGE.soft, size: 11 });
      }
      const columns = [
        { ve: KEROSENE, name: 'kerosene-class', color: KEROSENE_COLOR, x: area.x + area.w * (narrow ? 0.3 : 0.32) },
        { ve: HYDROGEN, name: 'hydrogen-class', color: HYDROGEN_COLOR, x: area.x + area.w * (narrow ? 0.72 : 0.74) },
      ];
      for (const column of columns) {
        const need = propellantPerDryMass(dv, column.ve);
        const x0 = column.x - bodyW / 2;
        ctx.fillStyle = STAGE.metal;
        ctx.fillRect(x0, base - perTonne, bodyW, perTonne);
        const room = MAX_SCALE - 1;
        const shownTonnes = Math.min(need, room);
        const yTop = base - perTonne - shownTonnes * perTonne;
        propellantBlock(ctx, x0, yTop, bodyW, shownTonnes * perTonne);
        const off = need > room;
        if (off) {
          // Torn edge: the column runs off the top of the picture.
          ctx.fillStyle = STAGE.bg;
          ctx.beginPath();
          ctx.moveTo(x0 - 1, yTop - 1);
          for (let i = 0; i <= 6; i++) ctx.lineTo(x0 + (bodyW * i) / 6, yTop + (i % 2 ? 7 : 1));
          ctx.lineTo(x0 + bodyW + 1, yTop - 1);
          ctx.closePath();
          ctx.fill();
        }
        const amount = `${sig(need, need < 10 ? 2 : 3)} t`;
        label(ctx, off ? `${amount}, off the top` : amount, column.x, yTop - (off ? 2 : 8), { color: STAGE.ink, size: 12, align: 'center', bold: true });
        label(ctx, column.name, column.x, base + 17, { color: column.color, size: 12, align: 'center' });
        label(ctx, `${km(column.ve)} km/s`, column.x, base + 32, { color: STAGE.soft, size: 11, align: 'center' });
      }

      // The graph.
      const options = {
        xLabel: 'speed change asked for (km/s)',
        yLabel: 'tonnes of propellant per tonne of the rest',
        xRange: [0, 12] as [number, number],
        yRange: [0, 40] as [number, number],
        compact: narrow,
      };
      drawPlot(ctx, plotRect, {
        ...options,
        series: [
          { points: keroCurve, color: KEROSENE_COLOR, width: 2.5 },
          { points: hydroCurve, color: HYDROGEN_COLOR, width: 2.5 },
        ],
        marker: { x: dv / 1000, color: STAGE.soft, dots: true },
      });
      const scale = plotScales(plotRect, options);
      const { inner } = scale;
      // What orbit asks for: two vertical reference lines.
      const refs = [
        { x: FACTS.orbitSpeed.value / 1000, text: narrow ? 'orbit' : 'orbital speed', align: 'right' as CanvasTextAlign, dx: -4 },
        { x: FACTS.launchIdeal.value / 1000, text: narrow ? 'launch' : 'a real launch', align: 'left' as CanvasTextAlign, dx: 4 },
      ];
      for (const ref of refs) {
        const x = Math.round(scale.x(ref.x)) + 0.5;
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = STAGE.soft;
        ctx.beginPath();
        ctx.moveTo(x, inner.y);
        ctx.lineTo(x, inner.y + inner.h);
        ctx.stroke();
        ctx.restore();
        label(ctx, ref.text, x + ref.dx, inner.y + inner.h * 0.5, { color: STAGE.soft, size: 11, align: ref.align, backed: true });
      }
      // Legend, top left where the curves are still low.
      label(ctx, `kerosene-class, ${km(KEROSENE)} km/s`, inner.x + 8, inner.y + 14, { color: KEROSENE_COLOR, size: 11, backed: true });
      label(ctx, `hydrogen-class, ${km(HYDROGEN)} km/s`, inner.x + 8, inner.y + 30, { color: HYDROGEN_COLOR, size: 11, backed: true });
    },
  });
  show();
}

// ------------------------------------------------------------------ 2.3 one stage to orbit
{
  const { stage: stageElement, controls, readouts } = plateParts('single');
  let target: 'orbit' | 'launch' = 'launch';
  let ve = KEROSENE;
  let structure = structureShare(FACTS.sicDry, FACTS.sicGross);
  let reported = false;

  const goal = () => (target === 'orbit' ? FACTS.orbitSpeed.value : FACTS.launchIdeal.value);

  const ratioOut = readout(readouts, { label: 'Mass ratio needed' });
  const propOut = readout(readouts, { label: 'Propellant share', unit: '%' });
  const payloadOut = readout(readouts, { label: 'Left for payload', unit: '%', tone: 'ok' });
  const limitOut = readout(readouts, { label: 'Top speed with no payload', unit: 'km/s' });

  const show = () => {
    const dv = goal();
    const payload = payloadShare(dv, ve, structure);
    ratioOut.set(sig(massRatio(dv, ve), 3));
    propOut.set(fixed(100 * (1 - 1 / massRatio(dv, ve)), 1));
    payloadOut.set(payload >= 0 ? fixed(100 * payload, 1) : 'none', payload >= 0 ? '%' : '');
    if (payload >= 0) payloadOut.element.dataset.tone = 'ok';
    else delete payloadOut.element.dataset.tone;
    limitOut.set(km(speedLimitForStructure(ve, structure)));
    if (payload > 0 && target === 'launch' && !reported) {
      reported = true;
      track('Experiment Outcome', { chapter: 'rocket-equation', experiment: 'single', outcome: 'payload-to-orbit' });
    }
    stage.redraw();
  };

  choice<'orbit' | 'launch'>(controls, {
    label: 'Speed to reach',
    options: [
      { id: 'orbit', label: `Orbital speed, ${km(FACTS.orbitSpeed.value, 1)} km/s` },
      { id: 'launch', label: `A real launch, ${km(FACTS.launchIdeal.value, 1)} km/s` },
    ],
    value: target,
    onChange: (id) => {
      target = id;
      show();
    },
  });
  slider(controls, {
    label: 'Structure: empty stage ÷ full stage',
    min: 2,
    max: 20,
    step: 0.1,
    value: 100 * structure,
    unit: '%',
    onInput: (value) => {
      structure = value / 100;
      show();
    },
  });
  const veSlider = slider(controls, {
    label: 'Exhaust speed',
    min: 2000,
    max: 4600,
    step: 10,
    value: ve,
    unit: 'm/s',
    tone: 'hot',
    format: (value) => fixed(value, 0),
    onInput: (value) => {
      ve = value;
      presets.value = 'none';
      show();
    },
  });
  const presets = choice<'kerosene' | 'hydrogen' | 'none'>(controls, {
    label: 'Exhaust speed of a real engine, in vacuum',
    options: [
      { id: 'kerosene', label: `Kerosene: F-1` },
      { id: 'hydrogen', label: `Hydrogen: RS-25` },
    ],
    value: 'kerosene',
    onChange: (id) => {
      if (id === 'none') return;
      ve = id === 'kerosene' ? KEROSENE : HYDROGEN;
      veSlider.value = ve;
      show();
    },
  });

  const stages = SATURN_STAGES.map((s) => ({ name: s.name, share: structureShare(s.dry, s.gross) }));

  const stage = createStage(stageElement, {
    aspect: 2.0,
    narrowAspect: 0.78,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const pad = narrow ? 14 : 24;
      const dv = goal();
      const shares = liftoffShares(dv, ve, structure);

      // ------------------------------------------------ the liftoff mass as one bar
      const barTop = narrow ? 34 : 40;
      const barH = narrow ? 26 : 30;
      const full = (w - 2 * pad) / 1.22; // pixels for 100 % of the liftoff mass
      const x0 = pad;
      label(ctx, narrow ? 'Liftoff mass of the stage' : 'Everything on the pad, as one bar: the whole length is the liftoff mass', x0, barTop - 12, { color: STAGE.soft, size: 12 });
      const xProp = x0 + shares.propellant * full;
      const xStruct = xProp + shares.structure * full;
      const xEnd = xStruct + Math.max(0, shares.payload) * full;
      propellantBlock(ctx, x0, barTop, xProp - x0, barH);
      // Propellant tanks are drawn side by side here; the block above stacks them.
      ctx.fillStyle = STAGE.metal;
      const structEnd = Math.min(xStruct, x0 + full * 1.2);
      ctx.fillRect(xProp, barTop, structEnd - xProp, barH);
      if (shares.payload >= 0) {
        ctx.fillStyle = STAGE.ok;
        ctx.fillRect(xStruct, barTop, Math.max(1.5, xEnd - xStruct), barH);
      } else {
        // More than 100 %: the stage cannot carry its own structure to that speed.
        const over = x0 + full;
        ctx.save();
        ctx.beginPath();
        ctx.rect(over, barTop, structEnd - over, barH);
        ctx.clip();
        ctx.strokeStyle = STAGE.bad;
        ctx.lineWidth = 2;
        for (let x = over - barH; x < structEnd + barH; x += 7) {
          ctx.beginPath();
          ctx.moveTo(x, barTop + barH);
          ctx.lineTo(x + barH, barTop);
          ctx.stroke();
        }
        ctx.restore();
        if (xStruct > structEnd) arrow(ctx, structEnd + 2, barTop + barH / 2, structEnd + 14, barTop + barH / 2, STAGE.bad, 2);
      }
      // 100 % line.
      const x100 = Math.round(x0 + full) + 0.5;
      ctx.strokeStyle = STAGE.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x100, barTop - 6);
      ctx.lineTo(x100, barTop + barH + 6);
      ctx.stroke();
      label(ctx, '100 %', x100, barTop + barH + 19, { color: STAGE.ink, size: 11, align: 'center' });
      // Labels under the bar.
      const below = barTop + barH + 19;
      label(ctx, `propellant ${fixed(100 * shares.propellant, 1)} %`, x0, below, { color: STAGE.fuel, size: 12 });
      label(ctx, `structure ${fixed(100 * shares.structure, 1)} %`, x0, below + 17, { color: STAGE.metalLight, size: 12 });
      const payloadText =
        shares.payload >= 0
          ? `payload ${fixed(100 * shares.payload, 1)} %`
          : narrow
            ? `over by ${fixed(-100 * shares.payload, 1)} %`
            : `over 100 % by ${fixed(-100 * shares.payload, 1)} %: no room for any payload`;
      label(ctx, payloadText, x0 + (narrow ? Math.min(150, w * 0.47) : 200), below + 17, { color: shares.payload >= 0 ? STAGE.ok : STAGE.bad, size: 12 });

      // ------------------------------------------------ payload share against structure share
      const plotTop = below + 26;
      const rect: Rect = { x: 4, y: plotTop, w: w - 12, h: h - plotTop - 4 };
      const options = {
        xLabel: 'structure: empty stage ÷ full stage (%)',
        yLabel: 'left for payload (% of liftoff mass)',
        xRange: [2, 20] as [number, number],
        yRange: [-20, 20] as [number, number],
        compact: narrow,
      };
      const curve = (speed: number): [number, number][] => {
        const points: [number, number][] = [];
        for (let x = 2; x <= 20.001; x += 0.25) points.push([x, 100 * payloadShare(dv, speed, x / 100)]);
        return points;
      };
      const isKero = Math.abs(ve - KEROSENE) < 1;
      const isHydro = Math.abs(ve - HYDROGEN) < 1;
      const series = [
        { points: curve(KEROSENE), color: alpha(KEROSENE_COLOR, isKero ? 1 : 0.4), width: isKero ? 2.5 : 1.5 },
        { points: curve(HYDROGEN), color: alpha(HYDROGEN_COLOR, isHydro ? 1 : 0.5), width: isHydro ? 2.5 : 1.5 },
      ];
      if (!isKero && !isHydro) series.push({ points: curve(ve), color: CUSTOM_COLOR, width: 2.5 });
      const scale = plotScales(rect, options);
      const { inner } = scale;
      // Below zero: no payload at all.
      ctx.fillStyle = alpha(STAGE.bad, 0.1);
      ctx.fillRect(inner.x, scale.y(0), inner.w, inner.y + inner.h - scale.y(0));
      drawPlot(ctx, rect, {
        ...options,
        series,
        marker: { x: 100 * structure, color: STAGE.soft, dots: true },
        hLines: [{ y: 0, color: STAGE.bad, label: 'nothing left for payload' }],
        yTick: (value) => `${value}`,
      });
      // The Saturn V's three stages, for scale.
      stages.forEach((s, i) => {
        const x = Math.round(scale.x(100 * s.share)) + 0.5;
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = alpha(STAGE.metalLight, 0.8);
        ctx.beginPath();
        ctx.moveTo(x, inner.y + inner.h);
        ctx.lineTo(x, inner.y + inner.h - (narrow ? 28 : 36) - i * 14);
        ctx.stroke();
        ctx.restore();
        label(ctx, s.name, x, inner.y + inner.h - (narrow ? 31 : 39) - i * 14, { color: STAGE.metalLight, size: 11, align: 'center', backed: true });
      });
      label(ctx, `kerosene: F-1`, inner.x + inner.w - 4, inner.y + 14, { color: KEROSENE_COLOR, size: 11, align: 'right', backed: true });
      label(ctx, `hydrogen: RS-25`, inner.x + inner.w - 4, inner.y + 30, { color: HYDROGEN_COLOR, size: 11, align: 'right', backed: true });
      if (!isKero && !isHydro) label(ctx, `your engine, ${km(ve)} km/s`, inner.x + inner.w - 4, inner.y + 46, { color: CUSTOM_COLOR, size: 11, align: 'right', backed: true });
    },
  });
  show();
}

// ------------------------------------------------------- figures in the running text
{
  for (const element of document.querySelectorAll<HTMLElement>('[data-needs]')) {
    const ids = (element.dataset.needs ?? '').split(/\s+/).filter(Boolean) as (keyof typeof FACTS)[];
    const facts: Fact[] = ids.map((id) => FACTS[id]).filter(Boolean);
    element.hidden = !shown(...facts) || facts.length !== ids.length;
  }
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-fact="${name}"]`)) element.textContent = text;
  };
  const t = (kg: number) => `${fixed(kg / 1000, 0)} t`;
  const pct = (x: number, d = 1) => `${fixed(100 * x, d)} %`;
  set('v-liftoff', t(FACTS.apollo12Liftoff.value));
  set('v-orbit', t(FACTS.apollo12Orbit.value));
  set('v-ratio', fixed(FACTS.apollo12Liftoff.value / FACTS.apollo12Orbit.value, 1));
  set('v-left', pct(FACTS.apollo12Orbit.value / FACTS.apollo12Liftoff.value, 1));
  set('sic-gross', t(FACTS.sicGross.value));
  set('sic-prop', t(FACTS.sicPropellant.value));
  set('sic-dry', t(FACTS.sicDry.value));
  set('sic-height', `${fixed(FACTS.sicHeight.value, 0)} m`);
  set('sic-width', `${fixed(FACTS.sicDiameter.value, 0)} m`);
  set('sic-prop-share', pct(FACTS.sicPropellant.value / FACTS.sicGross.value, 0));
  set('sic-dry-share', pct(structureShare(FACTS.sicDry, FACTS.sicGross), 1));
  set('orbit-speed', `${km(FACTS.orbitSpeed.value)} km/s`);
  set('launch', `${km(FACTS.launchIdeal.value, 1)} km/s`);
  set('losses', `${km(FACTS.launchLosses.value, 1)} km/s`);
  set('east', `${km(FACTS.eastBonus.value, 2)} km/s`);
  set('f1-vac', `${km(KEROSENE)} km/s`);
  set('rs25-vac', `${km(HYDROGEN)} km/s`);
  const launchRatio = massRatio(FACTS.launchIdeal.value, KEROSENE);
  set('cost-3', `${sig(propellantPerDryMass(3000, KEROSENE), 2)} t`);
  set('cost-6', `${sig(propellantPerDryMass(6000, KEROSENE), 2)} t`);
  set('kero-ratio', fixed(launchRatio, 0));
  set('kero-share', pct(1 - 1 / launchRatio, 1));
  set('sic-limit', `${km(speedLimitForStructure(KEROSENE, structureShare(FACTS.sicDry, FACTS.sicGross)), 1)} km/s`);
  set('ss-isp', `${fixed(FACTS.singleStageIsp.value, 0)} s`);
  set('ss-ratio', fixed(FACTS.singleStageRatio.value, 0));
  set('tsiolkovsky', fixed(FACTS.tsiolkovskyYear.value, 0));
}
