/**
 * Chapter 3, "Where does the exhaust speed come from?": three experiments.
 *
 *   box      a box of gas: heat it, swap light molecules for heavy ones, watch the speeds
 *   burn     kerosene, methane and hydrogen burned with oxygen, side by side, with their tanks
 *   mixture  hydrogen with more or less oxygen: what is in the exhaust, and how big the tanks are
 */
import { initChapter } from '../../shell/chapter.ts';
import { label } from '../../ui/art.ts';
import { choice, plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, fixed, sig } from '../../ui/format.ts';
import { FONT, STAGE, alpha, heat } from '../../ui/palette.ts';
import { drawPlot, plotScales, type Rect } from '../../ui/plot.ts';
import { createStage } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { FACTS, SHOW_TEXTBOOK_TABLE, TABLE_PRESSURE_RATIO, TEXTBOOK, roundMolarMass, roundTemperature, shown, textbookLabel, type Fact, type Propellant } from './facts.ts';
import { STOICHIOMETRIC_HYDROGEN, hydrogenExhaust, idealExhaustSpeed, likeliestSpeed, rmsSpeed, sampleSpeed, speedDensity, tankVolumes } from './model.ts';

const chapter = initChapter('combustion');

/** Text that wraps to a width; returns the y of the last line. */
function wrapped(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, options: { color: string; size: number; measure?: boolean }): number {
  ctx.save();
  ctx.font = `${options.size}px ${FONT.sans}`;
  const words = text.split(' ');
  let line = '';
  let lineY = y;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      if (!options.measure) label(ctx, line, x, lineY, options);
      line = word;
      lineY += options.size + 4;
    } else line = next;
  }
  if (line && !options.measure) label(ctx, line, x, lineY, options);
  ctx.restore();
  return lineY;
}

/** A pair of tanks, oxidizer under fuel, as rounded cylinders seen from the side. */
function tanks(ctx: CanvasRenderingContext2D, x: number, bottom: number, width: number, fuelHeight: number, oxHeight: number): void {
  if (!(width > 0)) return;
  const r = Math.max(0, Math.min(6, width / 4, fuelHeight / 2, oxHeight / 2));
  ctx.fillStyle = alpha(STAGE.ox, 0.9);
  ctx.beginPath();
  ctx.roundRect(x, bottom - oxHeight, width, oxHeight, [0, 0, r, r]);
  ctx.fill();
  ctx.fillStyle = alpha(STAGE.fuel, 0.9);
  ctx.beginPath();
  ctx.roundRect(x, bottom - oxHeight - fuelHeight - 2, width, fuelHeight, [r, r, 0, 0]);
  ctx.fill();
}

// ------------------------------------------------------------------------ 3.1 a box of gas
{
  const { stage: stageElement, controls, readouts } = plateParts('box');
  const ROOM = { T: 300, M: 0.028014 }; // nitrogen at room temperature, the reference curve
  /** Screen speed: one box width per second for every SLOW m/s of real speed. */
  const SLOW = 3000;
  /** If the box were 0.1 µm across, the film runs this many times slower than life. */
  const SLOWDOWN = SLOW / 1e-7;
  const COUNT = 200;
  const MOLECULES = [
    { id: 'h2', label: 'H₂', M: 0.002016 },
    { id: 'h2o', label: 'H₂O', M: 0.018015 },
    { id: 'n2', label: 'N₂', M: 0.028014 },
    { id: 'co2', label: 'CO₂', M: 0.04401 },
  ] as const;
  type MoleculeId = (typeof MOLECULES)[number]['id'] | 'other';

  let T = ROOM.T;
  let M = ROOM.M;
  let used = false;
  const particles = Array.from({ length: COUNT }, () => {
    const angle = Math.random() * Math.PI * 2;
    return { x: Math.random(), y: Math.random(), dx: Math.cos(angle), dy: Math.sin(angle), v: sampleSpeed(T, M) };
  });

  const rmsOut = readout(readouts, { label: 'Typical speed (rms)', unit: 'm/s', tone: 'ok' });
  const likelyOut = readout(readouts, { label: 'Most likely speed', unit: 'm/s' });
  const roomOut = readout(readouts, { label: 'Compared with room air' });
  const ratioOut = readout(readouts, { label: 'Temperature ÷ molar mass', unit: 'K per g/mol' });

  /** Change the gas: every speed scales by √(T/M), which keeps the distribution exact. */
  const setGas = (nextT: number, nextM: number) => {
    const factor = Math.sqrt(nextT / nextM / (T / M));
    for (const p of particles) p.v *= factor;
    T = nextT;
    M = nextM;
    if (!used && (T >= 1200 || M <= 0.007)) {
      used = true;
      track('Experiment Outcome', { chapter: 'combustion', experiment: 'box', outcome: T >= 1200 ? 'heated' : 'lightened' });
    }
    show();
  };

  const show = () => {
    rmsOut.set(fixed(rmsSpeed(T, M), 0));
    likelyOut.set(fixed(likeliestSpeed(T, M), 0));
    roomOut.set(`${fixed(rmsSpeed(T, M) / rmsSpeed(ROOM.T, ROOM.M), 2)}×`);
    ratioOut.set(sig(T / (M * 1000), 3));
    stage.redraw();
  };

  slider(controls, {
    label: 'Temperature',
    min: 100,
    max: 4000,
    step: 10,
    value: T,
    unit: 'K',
    log: true,
    tone: 'hot',
    format: (value) => fixed(Math.round(value / 10) * 10, 0),
    onInput: (value) => setGas(value, M),
  });
  const massSlider = slider(controls, {
    label: 'Mass of one molecule (molar mass)',
    min: 2,
    max: 44,
    step: 0.1,
    value: M * 1000,
    unit: 'g/mol',
    log: true,
    format: (value) => sig(value, 3),
    onInput: (value) => {
      molecule.value = 'other';
      setGas(T, value / 1000);
    },
  });
  const molecule = choice<MoleculeId>(controls, {
    label: 'Molecule',
    options: MOLECULES.map((m) => ({ id: m.id, label: m.label })),
    value: 'n2',
    onChange: (id) => {
      const found = MOLECULES.find((m) => m.id === id);
      if (!found) return;
      massSlider.value = found.M * 1000;
      setGas(T, found.M);
    },
  });

  const LOG_RANGE: [number, number] = [50, 20000];

  const stage = createStage(stageElement, {
    aspect: 2.2,
    narrowAspect: 0.72,
    step(dt) {
      const box = boxRect();
      const aspect = box.w / Math.max(1, box.h);
      for (const p of particles) {
        // Collisions, in effect: now and then a molecule leaves with a new speed and direction.
        if (Math.random() < 0.5 * dt) {
          p.v = sampleSpeed(T, M);
          const angle = Math.random() * Math.PI * 2;
          p.dx = Math.cos(angle);
          p.dy = Math.sin(angle);
        }
        const move = (p.v / SLOW) * dt;
        p.x += p.dx * move;
        p.y += p.dy * move * aspect;
        if (p.x < 0) (p.x = -p.x), (p.dx = -p.dx);
        if (p.x > 1) (p.x = 2 - p.x), (p.dx = -p.dx);
        if (p.y < 0) (p.y = -p.y), (p.dy = -p.dy);
        if (p.y > 1) (p.y = 2 - p.y), (p.dy = -p.dy);
        p.x = clamp(p.x, 0, 1);
        p.y = clamp(p.y, 0, 1);
      }
    },
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const box = boxRect();
      // The box.
      ctx.strokeStyle = STAGE.metalLight;
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x - 1, box.y - 1, box.w + 2, box.h + 2);
      const radius = Math.max(1, 1.4 + 1.1 * Math.cbrt(M * 1000));
      const fast = rmsSpeed(T, M) * 1.6;
      for (const p of particles) {
        ctx.fillStyle = p.v > fast ? STAGE.ink : alpha(STAGE.ink, 0.6);
        ctx.beginPath();
        ctx.arc(box.x + radius + p.x * (box.w - 2 * radius), box.y + radius + p.y * (box.h - 2 * radius), radius, 0, Math.PI * 2);
        ctx.fill();
      }
      label(ctx, `${fixed(Math.round(T / 10) * 10, 0)} K, ${sig(M * 1000, 3)} g/mol`, box.x, box.y - 12, { color: STAGE.ink, size: 12, bold: true });
      label(ctx, narrow ? `Slowed ${fixed(SLOWDOWN / 1e9, 0)} billion times (box 0.1 µm wide)` : `Slowed about ${fixed(SLOWDOWN / 1e9, 0)} billion times, for a box 0.1 µm wide`, box.x, box.y + box.h + 17, { color: STAGE.soft, size: 11 });

      // The histogram on a logarithmic speed axis: the hump keeps its shape and slides.
      const plot: Rect = narrow ? { x: 4, y: box.y + box.h + 30, w: w - 12, h: h - (box.y + box.h + 30) - 4 } : { x: w * 0.5, y: 48, w: w * 0.5 - 12, h: h - 54 };
      const options = {
        xLabel: 'molecular speed (m/s, logarithmic scale)',
        yLabel: narrow ? 'molecules' : 'share of molecules',
        xRange: LOG_RANGE,
        yRange: [0, 1] as [number, number],
        logX: true,
        compact: narrow,
        yTick: () => '',
        xTick: (value: number) => (value >= 1000 ? `${value / 1000} k` : String(value)),
      };
      const BINS = narrow ? 34 : 48;
      const lnLow = Math.log(LOG_RANGE[0]);
      const lnStep = (Math.log(LOG_RANGE[1]) - lnLow) / BINS;
      const counts = new Array<number>(BINS).fill(0);
      for (const p of particles) {
        const bin = Math.floor((Math.log(p.v) - lnLow) / lnStep);
        if (bin >= 0 && bin < BINS) counts[bin]++;
      }
      // Expected count per bin: N · Δ(ln v) · v · f(v).
      const expected = (v: number, t: number, m: number) => COUNT * lnStep * v * speedDensity(v, t, m);
      const peak = expected(Math.sqrt((3 * 8.314462618 * T) / (2 * M)), T, M); // v·f(v) peaks at √(3RT/2M)
      const top = Math.max(peak, ...counts) * 1.15;
      const curve = (t: number, m: number): [number, number][] => {
        const points: [number, number][] = [];
        for (let i = 0; i <= 160; i++) {
          const v = LOG_RANGE[0] * Math.pow(LOG_RANGE[1] / LOG_RANGE[0], i / 160);
          points.push([v, expected(v, t, m) / top]);
        }
        return points;
      };
      const scale = plotScales(plot, options);
      const { inner } = scale;
      ctx.fillStyle = alpha(STAGE.metalLight, 0.55);
      counts.forEach((count, i) => {
        if (!count) return;
        const x0 = scale.x(Math.exp(lnLow + i * lnStep));
        const x1 = scale.x(Math.exp(lnLow + (i + 1) * lnStep));
        const y = scale.y(count / top);
        ctx.fillRect(x0 + 0.5, y, x1 - x0 - 1, inner.y + inner.h - y);
      });
      const rms = rmsSpeed(T, M);
      drawPlot(ctx, plot, {
        ...options,
        series: [
          { points: curve(ROOM.T, ROOM.M), color: STAGE.soft, width: 1.5, dashed: true },
          { points: curve(T, M), color: STAGE.ink, width: 2 },
        ],
        marker: { x: rms, color: STAGE.ok },
      });
      const rmsX = scale.x(rms);
      const right = rmsX > inner.x + inner.w - 90;
      label(ctx, `rms ${fixed(rms, 0)} m/s`, rmsX + (right ? -5 : 5), inner.y + 12, { color: STAGE.ok, size: 11, backed: true, align: right ? 'right' : 'left' });
    },
  });

  function boxRect(): Rect {
    const w = stage?.width ?? 0;
    const h = stage?.height ?? 0;
    if (!stage || stage.narrow) return { x: 14, y: 60, w: w - 28, h: Math.max(40, Math.round(h * 0.4) - 30) };
    return { x: 24, y: 40, w: w * 0.5 - 60, h: Math.max(40, h - 80) };
  }

  show();
}

// --------------------------------------------------------- 3.2 three propellants, burned
{
  const { plate, stage: stageElement, controls, readouts } = plateParts('burn');
  type Mode = 'real' | 'flame' | 'mass';
  let mode: Mode = 'real';
  const reference = TEXTBOOK[0]; // kerosene
  const table = SHOW_TEXTBOOK_TABLE ? TEXTBOOK : TEXTBOOK.filter((p) => shown(p.flame, p.molarMass, p.gamma, p.mixture));

  const hottestOut = readout(readouts, { label: 'Hottest flame' });
  const fastestOut = readout(readouts, { label: 'Fastest exhaust', tone: 'hot' });
  const speedRatioOut = readout(readouts, { label: 'Hydrogen exhaust ÷ kerosene' });
  const tankRatioOut = readout(readouts, { label: 'Hydrogen tanks ÷ kerosene' });

  const flameOf = (p: Propellant) => (mode === 'flame' ? reference.flame.value : p.flame.value);
  const massOf = (p: Propellant) => (mode === 'mass' ? reference.molarMass.value : p.molarMass.value);
  /** With "kerosene's exhaust gas" every propellant gets kerosene's molar mass and γ, so only the flame differs. */
  const gammaOf = (p: Propellant) => (mode === 'mass' ? reference.gamma.value : p.gamma.value);
  const speedOf = (p: Propellant) => idealExhaustSpeed(flameOf(p), massOf(p), gammaOf(p), TABLE_PRESSURE_RATIO);
  const tankOf = (p: Propellant) => tankVolumes(1000, p.mixture.value, p.fuelDensity.value, FACTS.densityOxygen.value);
  const byId = (id: string) => table.find((p) => p.id === id);

  const show = () => {
    const hottest = table.reduce((a, b) => (flameOf(b) > flameOf(a) ? b : a));
    const fastest = table.reduce((a, b) => (speedOf(b) > speedOf(a) ? b : a));
    hottestOut.set(mode === 'flame' ? 'all equal' : hottest.name);
    fastestOut.set(fastest.name);
    const h = byId('hydrogen');
    const k = byId('kerosene');
    speedRatioOut.set(h && k ? `${fixed(speedOf(h) / speedOf(k), 2)}×` : '–');
    tankRatioOut.set(h && k ? `${fixed(tankOf(h).total / tankOf(k).total, 1)}×` : '–');
    stage.redraw();
  };

  choice<Mode>(controls, {
    label: 'Change one thing',
    options: [
      { id: 'real', label: 'As they burn' },
      { id: 'flame', label: "All at kerosene's flame temperature" },
      { id: 'mass', label: "All with kerosene's exhaust gas" },
    ],
    value: mode,
    onChange: (id) => {
      mode = id;
      chapter.reveal('flame');
      show();
    },
  });

  // The plate itself demonstrates the answer to the prediction: reveal once it is in view.
  new IntersectionObserver(
    (entries, observer) => {
      if (entries.some((entry) => entry.intersectionRatio >= 0.5)) {
        chapter.reveal('flame');
        observer.disconnect();
      }
    },
    { threshold: [0.5] },
  ).observe(plate);

  const stage = createStage(stageElement, {
    aspect: 1.9,
    narrowAspect: 0.6,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const pad = narrow ? 14 : 24;
      const nameW = narrow ? 70 : 84;
      const valueW = narrow ? 76 : 96;
      const left: Rect = narrow ? { x: pad, y: 10, w: w - 2 * pad, h: 0 } : { x: pad, y: 14, w: w * 0.6 - pad, h: 0 };
      const recalled = textbookLabel() !== 'Theoretical values from NASA CEA';
      const approx = recalled ? '≈ ' : '';
      const rowH = narrow ? 19 : 22;
      const barH = narrow ? 11 : 13;
      let y = left.y;

      const section = (title: string, values: { p: Propellant; value: number; text: string; color: string; set?: boolean }[], max: number) => {
        y += 16;
        label(ctx, title, left.x, y, { color: STAGE.soft, size: 12 });
        y += 8;
        for (const row of values) {
          const barX = left.x + nameW;
          const barW = left.w - nameW - valueW;
          label(ctx, row.p.name.toLowerCase(), left.x, y + barH - 1, { color: STAGE.ink, size: 12 });
          ctx.fillStyle = STAGE.raised;
          ctx.fillRect(barX, y, barW, barH);
          ctx.fillStyle = row.color;
          ctx.fillRect(barX, y, clamp(row.value / max, 0, 1) * barW, barH);
          if (row.set) {
            ctx.strokeStyle = STAGE.soft;
            ctx.setLineDash([3, 3]);
            ctx.strokeRect(barX + 0.5, y + 0.5, clamp(row.value / max, 0, 1) * barW - 1, barH - 1);
            ctx.setLineDash([]);
          }
          label(ctx, row.text, left.x + left.w, y + barH - 1, { color: row.set ? STAGE.soft : STAGE.ink, size: 12, align: 'right' });
          y += rowH;
        }
        y += 4;
      };

      section(
        'Flame temperature',
        table.map((p) => ({ p, value: flameOf(p), text: `${approx}${fixed(recalled ? roundTemperature(flameOf(p)) : flameOf(p), 0)} K`, color: heat(flameOf(p)), set: mode === 'flame' && p !== reference })),
        4000,
      );
      section(
        narrow ? 'Mass of the average exhaust molecule' : 'Mass of the average exhaust molecule (molar mass)',
        table.map((p) => ({ p, value: massOf(p) * 1000, text: `${approx}${recalled ? roundMolarMass(massOf(p)) : sig(massOf(p) * 1000, 3)} g/mol`, color: STAGE.metalLight, set: mode === 'mass' && p !== reference })),
        25,
      );
      section(
        'Ideal exhaust speed, worked out from the two above',
        table.map((p) => ({ p, value: speedOf(p), text: `${fixed(speedOf(p) / 1000, 2)} km/s`, color: STAGE.hot })),
        4500,
      );

      // Tanks for one tonne of propellant, to scale by volume.
      const note = `${textbookLabel()}: flame temperature, molar mass, γ and mixture, for oxygen at about 68 bar expanded to 1 atm. Speeds and tanks are worked out here from them and from measured liquid densities.`;
      const noteX = narrow ? pad : w * 0.6 + 24;
      const noteW = narrow ? w - 2 * pad : w * 0.4 - 24 - pad;
      const noteLines = (wrapped(ctx, note, 0, 0, noteW, { color: STAGE.soft, size: 11, measure: true }) / 15) + 1;
      const noteTop = h - 10 - noteLines * 15;
      const tankArea: Rect = narrow ? { x: pad, y: y + 8, w: w - 2 * pad, h: noteTop - 14 - (y + 8) } : { x: w * 0.6 + 24, y: 14, w: w * 0.4 - 24 - pad, h: noteTop - 14 - 14 };
      label(ctx, narrow ? 'Tanks for one tonne of propellant' : 'Tanks for one tonne of propellant, to scale', tankArea.x, tankArea.y + 16, { color: STAGE.soft, size: 12 });
      const most = Math.max(...table.map((p) => tankOf(p).total));
      const bottom = tankArea.y + tankArea.h;
      const usable = Math.max(10, tankArea.h - 34 - 34);
      const slot = tankArea.w / table.length;
      const tankW = Math.min(narrow ? 46 : 54, slot * 0.5);
      table.forEach((p, i) => {
        const v = tankOf(p);
        const cx = tankArea.x + slot * (i + 0.5);
        const perM3 = usable / most;
        tanks(ctx, cx - tankW / 2, bottom - 18, tankW, v.fuel * perM3, v.oxidizer * perM3);
        label(ctx, `${fixed(v.total, 2)} m³`, cx, bottom - 18 - (v.fuel + v.oxidizer) * perM3 - 10, { color: STAGE.ink, size: 12, align: 'center', bold: true });
        label(ctx, p.name.toLowerCase(), cx, bottom - 2, { color: STAGE.ink, size: 12, align: 'center' });
      });
      // The fine print: what is textbook and what is computed here.
      wrapped(ctx, note, noteX, noteTop + 11, noteW, { color: STAGE.soft, size: 11 });
    },
  });
  show();
}

// ------------------------------------------------------------ 3.3 why engines run fuel-rich
{
  const { stage: stageElement, controls, readouts } = plateParts('mixture');
  let ratio = Math.round(STOICHIOMETRIC_HYDROGEN * 100) / 100;
  const COMPLETE = hydrogenExhaust(STOICHIOMETRIC_HYDROGEN);
  const best = TEXTBOOK.find((p) => p.id === 'hydrogen')!.mixture;
  const showBest = SHOW_TEXTBOOK_TABLE || shown(best);
  let reported = false;

  const massOut = readout(readouts, { label: 'Exhaust molar mass', unit: 'g/mol' });
  const leftOut = readout(readouts, { label: 'Unburned hydrogen', unit: '% of molecules' });
  const tankOut = readout(readouts, { label: 'Tanks for one tonne', unit: 'm³' });
  const gainOut = readout(readouts, { label: 'Faster from lighter exhaust alone', unit: '%' });

  const marks: { x: number; text: string; fact?: Fact }[] = [
    { x: STOICHIOMETRIC_HYDROGEN, text: 'all burned' },
    { x: FACTS.rs25Mixture.value, text: 'RS-25', fact: FACTS.rs25Mixture },
    { x: FACTS.j2Mixture.value, text: 'J-2', fact: FACTS.j2Mixture },
    ...(showBest ? [{ x: best.value, text: 'best speed*' }] : []),
  ].filter((mark) => !mark.fact || shown(mark.fact));

  const show = () => {
    const e = hydrogenExhaust(ratio);
    const total = e.water + e.hydrogen + e.oxygen;
    massOut.set(fixed(e.molarMass * 1000, 1));
    if (e.oxygen > 1e-9) leftOut.set('none', '');
    else leftOut.set(fixed((100 * e.hydrogen) / total, 0), '% of molecules');
    tankOut.set(fixed(tankVolumes(1000, ratio, FACTS.densityHydrogen.value, FACTS.densityOxygen.value).total, 2));
    const gain = 100 * (Math.sqrt(COMPLETE.molarMass / e.molarMass) - 1);
    gainOut.set(`${gain >= 0.05 ? '+' : ''}${fixed(gain, 0)}`);
    if (!reported && ratio < 6.5) {
      reported = true;
      track('Experiment Outcome', { chapter: 'combustion', experiment: 'mixture', outcome: 'went-fuel-rich' });
    }
    stage.redraw();
  };

  const mixSlider = slider(controls, {
    label: 'Oxygen per kilogram of hydrogen',
    min: 2,
    max: 10,
    step: 0.01,
    value: ratio,
    unit: 'kg',
    tone: 'ox',
    format: (value) => fixed(value, 2),
    onInput: (value) => {
      ratio = value;
      jump.value = 'none';
      show();
    },
  });
  type Jump = 'complete' | 'rs25' | 'j2' | 'best' | 'none';
  const jumps: { id: Jump; label: string; value: number; fact?: Fact }[] = [
    { id: 'complete', label: 'All burned, 7.94', value: STOICHIOMETRIC_HYDROGEN },
    { id: 'rs25', label: `RS-25, ${fixed(FACTS.rs25Mixture.value, 2)}`, value: FACTS.rs25Mixture.value, fact: FACTS.rs25Mixture },
    { id: 'j2', label: `J-2, ${fixed(FACTS.j2Mixture.value, 2)}`, value: FACTS.j2Mixture.value, fact: FACTS.j2Mixture },
  ];
  const usable = jumps.filter((j) => !j.fact || shown(j.fact));
  const jump = choice<Jump>(controls, {
    label: 'Jump to',
    options: usable.map((j) => ({ id: j.id, label: j.label })),
    value: 'complete',
    onChange: (id) => {
      const found = usable.find((j) => j.id === id);
      if (!found) return;
      ratio = found.value;
      mixSlider.value = ratio;
      show();
    },
  });

  // A fixed, shuffled order of places in the tray, so molecules do not jump about.
  const PLACES = 40;
  const order = Array.from({ length: PLACES }, (_, i) => i);
  let seed = 7;
  for (let i = PLACES - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }

  const stage = createStage(stageElement, {
    aspect: 2.15,
    narrowAspect: 0.74,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const pad = narrow ? 14 : 24;
      const e = hydrogenExhaust(ratio);
      const total = e.water + e.hydrogen + e.oxygen;

      // ------------------------------------------- a sample of 40 exhaust molecules
      const tray: Rect = narrow ? { x: pad, y: 30, w: w * 0.58 - pad, h: h * 0.42 - 40 } : { x: pad, y: 34, w: w * 0.3, h: h - 90 };
      label(ctx, 'Forty molecules of exhaust', tray.x, tray.y - 12, { color: STAGE.soft, size: 12 });
      const exact = [e.water, e.hydrogen, e.oxygen].map((n) => (n / total) * PLACES);
      const counts = exact.map(Math.floor);
      let missing = PLACES - counts.reduce((a, b) => a + b, 0);
      const byRemainder = [0, 1, 2].sort((a, b) => exact[b] - counts[b] - (exact[a] - counts[a]));
      for (const k of byRemainder) if (missing-- > 0) counts[k]++;
      const kinds: number[] = [];
      counts.forEach((count, kind) => {
        for (let i = 0; i < count; i++) kinds.push(kind);
      });
      const columns = 8;
      const rows = PLACES / columns;
      const cellW = tray.w / columns;
      const cellH = tray.h / rows;
      const unit = Math.max(0.5, Math.min(cellW, cellH) / 5.2);
      order.forEach((place, i) => {
        const kind = kinds[i];
        const cx = tray.x + (place % columns) * cellW + cellW / 2;
        const cy = tray.y + Math.floor(place / columns) * cellH + cellH / 2;
        if (kind === 0) {
          // Water: one oxygen with two hydrogens, outlined so the atoms read apart.
          ctx.fillStyle = alpha(STAGE.hot, 0.75);
          ctx.strokeStyle = STAGE.bg;
          ctx.lineWidth = 1.2;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(cx + side * unit * 1.55, cy + unit * 1.0, unit * 0.85, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = STAGE.hot;
          ctx.beginPath();
          ctx.arc(cx, cy - unit * 0.1, unit * 1.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (kind === 1) {
          ctx.fillStyle = STAGE.fuel;
          ctx.beginPath();
          ctx.arc(cx - unit * 0.6, cy, unit * 0.9, 0, Math.PI * 2);
          ctx.arc(cx + unit * 0.6, cy, unit * 0.9, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = STAGE.ox;
          ctx.beginPath();
          ctx.arc(cx - unit * 1.1, cy, unit * 1.6, 0, Math.PI * 2);
          ctx.arc(cx + unit * 1.1, cy, unit * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      const legendY = tray.y + tray.h + 16;
      const legend: [string, string][] = [
        [STAGE.hot, 'water'],
        [STAGE.fuel, 'hydrogen'],
        [STAGE.ox, 'oxygen'],
      ];
      let lx = tray.x;
      ctx.font = `11px ${FONT.sans}`;
      for (const [color, text] of legend) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(lx + 4, legendY - 4, 4, 0, Math.PI * 2);
        ctx.fill();
        label(ctx, text, lx + 11, legendY, { color: STAGE.soft, size: 11 });
        lx += 11 + ctx.measureText(text).width + 12;
      }

      // ------------------------------------------- the tanks for one tonne
      const v = tankVolumes(1000, ratio, FACTS.densityHydrogen.value, FACTS.densityOxygen.value);
      const most = tankVolumes(1000, 2, FACTS.densityHydrogen.value, FACTS.densityOxygen.value).total;
      const tankArea: Rect = narrow ? { x: w * 0.62, y: 20, w: w * 0.38 - pad, h: h * 0.42 - 8 } : { x: tray.x + tray.w + 24, y: 20, w: w * 0.16, h: h - 50 };
      const perM3 = (tankArea.h - 44) / most;
      const tankW = Math.min(44, tankArea.w * 0.6);
      const tx = tankArea.x + (tankArea.w - tankW) / 2;
      const bottom = tankArea.y + tankArea.h;
      tanks(ctx, tx, bottom, tankW, v.fuel * perM3, v.oxidizer * perM3);
      label(ctx, `${fixed(v.total, 2)} m³`, tx + tankW / 2, bottom - (v.fuel + v.oxidizer) * perM3 - 10, { color: STAGE.ink, size: 12, align: 'center', bold: true });
      label(ctx, 'tanks, 1 t', tx + tankW / 2, tankArea.y + 2, { color: STAGE.soft, size: 11, align: 'center' });

      // ------------------------------------------- molar mass against mixture
      const plot: Rect = narrow ? { x: 4, y: h * 0.42 + 26, w: w - 12, h: h * 0.58 - 30 } : { x: tankArea.x + tankArea.w + 16, y: 14, w: w - (tankArea.x + tankArea.w + 16) - 12, h: h - 22 };
      const options = {
        xLabel: 'kg of oxygen per kg of hydrogen',
        yLabel: 'exhaust molar mass (g/mol)',
        xRange: [2, 10] as [number, number],
        yRange: [0, 24] as [number, number],
        compact: narrow,
      };
      const points: [number, number][] = [];
      for (let x = 2; x <= 10.0001; x += 0.05) points.push([x, hydrogenExhaust(x).molarMass * 1000]);
      drawPlot(ctx, plot, {
        ...options,
        series: [{ points, color: STAGE.ink, width: 2.5 }],
        marker: { x: ratio, color: STAGE.ox, dots: true },
      });
      const scale = plotScales(plot, options);
      const { inner } = scale;
      const sorted = [...marks].sort((a, b) => a.x - b.x);
      sorted.forEach((mark, i) => {
        const x = Math.round(scale.x(mark.x)) + 0.5;
        const labelY = inner.y + inner.h - 8 - (sorted.length - 1 - i) * 15;
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = STAGE.soft;
        ctx.beginPath();
        ctx.moveTo(x, labelY + 3);
        ctx.lineTo(x, inner.y + inner.h);
        ctx.stroke();
        ctx.restore();
        label(ctx, mark.text, x, labelY, { color: STAGE.soft, size: 11, align: 'center', backed: true });
      });
      if (showBest) {
        label(ctx, '* textbook, rounded', inner.x + inner.w - 4, inner.y + 12, { color: STAGE.soft, size: 11, align: 'right', backed: true });
      }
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
  const ms = (value: number) => `${fixed(value, 0)} m/s`;
  set('n2-room', ms(rmsSpeed(300, 0.028014)));
  set('h2-room', ms(rmsSpeed(300, 0.002016)));
  set('h2o-hot', ms(rmsSpeed(3500, 0.018015)));
  set('h2-hot', ms(rmsSpeed(3500, 0.002016)));
  set('rs25-flame', `${fixed(FACTS.rs25FlameCelsius.value, 0)} °C`);
  set('rs25-flame-k', `${fixed(Math.round((FACTS.rs25FlameCelsius.value + 273.15) / 10) * 10, 0)} K`);
  set('rs25-mix', fixed(FACTS.rs25Mixture.value, 2));
  set('j2-mix', fixed(FACTS.j2Mixture.value, 2));
  set('stoich', fixed(STOICHIOMETRIC_HYDROGEN, 2));
  set('mm-4', `${fixed(hydrogenExhaust(4).molarMass * 1000, 0)} g/mol`);
  set('mm-8', `${fixed(hydrogenExhaust(STOICHIOMETRIC_HYDROGEN).molarMass * 1000, 0)} g/mol`);
  const t4 = tankVolumes(1000, 4, FACTS.densityHydrogen.value, FACTS.densityOxygen.value).total;
  const t6 = tankVolumes(1000, FACTS.rs25Mixture.value, FACTS.densityHydrogen.value, FACTS.densityOxygen.value).total;
  set('tank-shrink', `${fixed(100 * (1 - t6 / t4), 0)} %`);
  set('rho-h2', `${fixed(FACTS.densityHydrogen.value, 0)} kg/m³`);
  set('rho-ch4', `${fixed(FACTS.densityMethane.value, 0)}`);
  set('rho-rp1', `${fixed(FACTS.densityKerosene.value, 0)}`);
  set('rho-lox', `${fixed(FACTS.densityOxygen.value, 0)} kg/m³`);
  set('boil-h2', `${fixed(FACTS.boilHydrogen.value, 0)} K`);
  set('sii-volume', fixed(FACTS.siiHydrogenTank.value / FACTS.siiOxygenTank.value, 1));
  set('sii-mass', fixed(FACTS.siiOxygenMass.value / FACTS.siiHydrogenMass.value, 1));
}
