/**
 * Chapter 5, "How do you force propellant into a chamber at hundreds of atmospheres?":
 * two experiments.
 *
 *   feed   the same engine fed two ways: pressure-fed tanks that thicken with chamber
 *          pressure, or thin tanks and a pump; the engine shrinks as pressure rises
 *   power  pump power from flow, pressure rise, density and efficiency, in car engines,
 *          with NASA's real pumps as presets
 */
import { P_SEA_LEVEL } from '../../physics/constants.ts';
import { initChapter } from '../../shell/chapter.ts';
import { drawEngine, engineOutline, engineStations, label, type EngineShape } from '../../ui/art.ts';
import { actions, button, choice, plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, fixed, si, sig } from '../../ui/format.ts';
import { STAGE, alpha } from '../../ui/palette.ts';
import { createStage } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import {
  BOOSTER_TANK_PRESSURE,
  CAR_ENGINE,
  DEFAULT_EFFICIENCY,
  F1,
  LIQUIDS,
  MODEL_GAS,
  MODEL_THRUST,
  PRESSURE_FED_TANK_PRESSURE,
  PUMPS,
  PUMP_FED_TANK,
  RS25,
  TANK_MATERIALS,
  shown,
  type LiquidId,
  type PumpCase,
  type TankMaterial,
} from './data.ts';
import {
  allowableStress,
  bulkDensity,
  carEngines,
  impliedEfficiency,
  pressurantFraction,
  head,
  pumpPower,
  seaLevelEngine,
  sphereRadius,
  sphereTankMass,
  sphereWall,
  tankFraction,
  workPerKilogram,
} from './model.ts';

const chapter = initChapter('pumps');
const BAR = 1e5;

/** Oxygen and kerosene together, at the F-1's mixture ratio. */
const PROPELLANT_DENSITY = bulkDensity(F1.mixtureRatio.value, LIQUIDS.oxygen.density.value, LIQUIDS.kerosene.density.value);
/** Volume of oxygen over volume of fuel at that ratio, for drawing the two tanks. */
const OX_TO_FUEL_VOLUME = (F1.mixtureRatio.value / LIQUIDS.oxygen.density.value) / (1 / LIQUIDS.kerosene.density.value);

const stressOf = (material: TankMaterial) => allowableStress(material.yieldStrength.value, material.ultimateStrength.value);
const tankShare = (pressure: number, material: TankMaterial) =>
  tankFraction(pressure, material.density.value, stressOf(material), PROPELLANT_DENSITY) + pressurantFraction(pressure, PROPELLANT_DENSITY);

/** An engine drawn pointing down, top of the chamber at (cx, top), sizes in pixels. */
function engineShape(throatRadius: number, exitRadius: number): EngineShape {
  return {
    x: 0,
    y: 0,
    chamberLength: 2 * throatRadius,
    chamberRadius: 1.5 * throatRadius,
    throatRadius,
    nozzleLength: 2.4 * (exitRadius - throatRadius) + 0.2 * throatRadius,
    exitRadius,
  };
}
const engineLength = (shape: EngineShape) => engineStations(shape).exit;

// ------------------------------------------------------------- 5.1 two ways to feed
{
  const { stage: stageElement, controls, readouts } = plateParts('feed');
  const MIN = 10 * BAR;
  const MAX = 300 * BAR;
  const START = 20 * BAR;
  const WALL_EXAGGERATION = 5;

  let chamberPressure = START;
  let material: TankMaterial = TANK_MATERIALS.aluminium;
  let ghost: number | null = null;
  let reported = false;

  // The largest engine (lowest pressure) sets the drawing scale, so the shrinking shows.
  const biggest = seaLevelEngine(MIN, MODEL_THRUST, MODEL_GAS);
  const biggestShape = engineShape(biggest.throatDiameter / 2, biggest.exitDiameter / 2);
  const biggestLength = engineLength(biggestShape);
  const biggestWidth = Math.max(2 * biggestShape.chamberRadius, 2 * biggestShape.exitRadius);

  const fedOut = readout(readouts, { label: 'Pressure-fed tanks, share of propellant mass', unit: '%' });
  const pumpedOut = readout(readouts, { label: 'Pump-fed tanks, share of propellant mass', unit: '%' });
  const powerOut = readout(readouts, { label: 'Pump power', unit: 'MW' });
  const throatOut = readout(readouts, { label: 'Throat for 1 MN', unit: 'm' });
  const expansionOut = readout(readouts, { label: 'Exit area over throat area', unit: '' });
  const speedOut = readout(readouts, { label: 'Exhaust speed, sea level', unit: 'km/s', tone: 'hot' });

  const engineNow = () => seaLevelEngine(chamberPressure, MODEL_THRUST, MODEL_GAS);
  const pumpPowerNow = () => pumpPower(engineNow().massFlow, chamberPressure - PUMP_FED_TANK, PROPELLANT_DENSITY, DEFAULT_EFFICIENCY);

  const show = () => {
    const engine = engineNow();
    fedOut.set(sig(100 * tankShare(chamberPressure, material), 2));
    pumpedOut.set(sig(100 * tankShare(PUMP_FED_TANK, material), 2));
    if (engine.throatDiameter < 1) throatOut.set(fixed(engine.throatDiameter * 100, 0), 'cm');
    else throatOut.set(fixed(engine.throatDiameter, 2), 'm');
    speedOut.set(fixed(engine.exhaustSpeed / 1000, 2));
    expansionOut.set(sig(engine.expansionRatio, 3));
    const power = si(pumpPowerNow(), 'W');
    powerOut.set(power.value, power.unit);
    doubleButton.disabled = chamberPressure * 2 > MAX + 1;
    if (chamberPressure >= 2 * START - 1) chapter.reveal('tank');
    stage.redraw();
  };

  const pressureSlider = slider(controls, {
    label: 'Chamber pressure',
    min: MIN / BAR,
    max: MAX / BAR,
    step: 1,
    value: START / BAR,
    unit: 'bar',
    log: true,
    tone: 'hot',
    format: (value) => fixed(value, 0),
    onInput: (value) => {
      chamberPressure = value * BAR;
      ghost = null;
      show();
    },
  });
  choice<TankMaterial['id']>(controls, {
    label: 'Tank wall',
    options: [
      { id: 'aluminium', label: 'Aluminium alloy' },
      { id: 'steel', label: 'Stainless steel' },
    ],
    value: 'aluminium',
    onChange: (id) => {
      ghost = tankShare(chamberPressure, material);
      material = TANK_MATERIALS[id];
      show();
    },
  });
  const row = actions(controls);
  const doubleButton = button(row, {
    label: 'Double the pressure',
    primary: true,
    onClick: () => {
      if (chamberPressure * 2 > MAX + 1) return;
      ghost = tankShare(chamberPressure, material);
      chamberPressure *= 2;
      pressureSlider.value = chamberPressure / BAR;
      chapter.reveal('tank');
      if (!reported) {
        reported = true;
        track('Experiment Outcome', { chapter: 'pumps', experiment: 'feed', outcome: 'doubled-pressure' });
      }
      show();
    },
  });
  button(row, {
    label: 'Back to 20 bar',
    onClick: () => {
      chamberPressure = START;
      pressureSlider.value = START / BAR;
      ghost = null;
      show();
    },
  });

  const drawTank = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, wallPx: number, color: string) => {
    ctx.fillStyle = STAGE.raised;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Liquid up to a level, gas above it.
    ctx.save();
    ctx.clip();
    const level = y - r * 0.45;
    ctx.fillStyle = alpha(color, 0.7);
    ctx.fillRect(x - r, level, 2 * r, 2 * r);
    ctx.restore();
    ctx.strokeStyle = STAGE.metalLight;
    ctx.lineWidth = wallPx;
    ctx.beginPath();
    ctx.arc(x, y, r + wallPx / 2, 0, Math.PI * 2);
    ctx.stroke();
  };

  const drawPump = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    ctx.fillStyle = STAGE.raised;
    ctx.strokeStyle = STAGE.metalLight;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Curved vanes of an impeller.
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2);
      ctx.quadraticCurveTo(x + Math.cos(a + 0.5) * r * 0.6, y + Math.sin(a + 0.5) * r * 0.6, x + Math.cos(a + 0.9) * r * 0.85, y + Math.sin(a + 0.9) * r * 0.85);
    }
    ctx.stroke();
  };

  const pipe = (ctx: CanvasRenderingContext2D, points: [number, number][], color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  };

  const stage = createStage(stageElement, {
    aspect: 1.75,
    narrowAspect: 0.74,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const pad = narrow ? 8 : 20;
      const colW = (w - 2 * pad) / 2;
      const engine = engineNow();
      const stress = stressOf(material);

      // Divider between the two systems.
      ctx.strokeStyle = STAGE.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(w / 2) + 0.5, 10);
      ctx.lineTo(Math.round(w / 2) + 0.5, h - 10);
      ctx.stroke();

      const rO = Math.max(6, Math.min(narrow ? 34 : 50, (colW - 16) / (2 + 2 / Math.cbrt(OX_TO_FUEL_VOLUME))));
      const rF = rO / Math.cbrt(OX_TO_FUEL_VOLUME);
      const tankY = (narrow ? 62 : 66) + rO;
      const barTop = h - (narrow ? 40 : 44);
      const pumpY = tankY + rO + (narrow ? 26 : 30);
      const engineTop = pumpY + (narrow ? 26 : 30);
      const engineRoom = barTop - 24 - engineTop;
      const scale = Math.max(1, Math.min(engineRoom / biggestLength, (colW * 0.7) / biggestWidth)); // px per metre

      for (const side of [0, 1] as const) {
        const fed = side === 0;
        const cx = pad + colW * (side + 0.5);
        const pressure = fed ? chamberPressure : PUMP_FED_TANK;

        label(ctx, fed ? 'Pressure-fed' : 'Pump-fed', cx, 18, { align: 'center', size: 13, bold: true });
        label(ctx, `tanks at ${fixed(pressure / BAR, 0)} bar`, cx, 34, { align: 'center', size: 11, color: STAGE.soft });
        if (fed) label(ctx, narrow ? 'walls drawn 5× thick' : 'tank walls drawn 5× thicker than scale', cx, 50, { align: 'center', size: 11, color: STAGE.soft });

        // Tanks: fuel on the left, the larger oxygen tank on the right; walls exaggerated.
        const wallFraction = sphereWall(pressure, 1, stress); // thickness over radius
        const xF = cx - rF - 4;
        const xO = cx + rO + 4 - (rO - rF) * 0.5;
        drawTank(ctx, xF, tankY + (rO - rF), rF, Math.max(1, rF * wallFraction * WALL_EXAGGERATION), STAGE.fuel);
        drawTank(ctx, xO, tankY, rO, Math.max(1, rO * wallFraction * WALL_EXAGGERATION), STAGE.ox);

        // Pipes to the injector.
        const bottomF = tankY + (rO - rF) + rF;
        const bottomO = tankY + rO;
        pipe(ctx, [[xF, bottomF + 2], [xF, pumpY], [cx - 5, engineTop - 8], [cx - 5, engineTop]], STAGE.fuel);
        pipe(ctx, [[xO, bottomO + 2], [xO, pumpY], [cx + 5, engineTop - 8], [cx + 5, engineTop]], STAGE.ox);
        if (fed) {
          label(ctx, narrow ? 'no pumps' : 'no pumps: gas pushes', cx, pumpY + 4, { align: 'center', size: 11, color: STAGE.soft, backed: true });
        } else {
          drawPump(ctx, xF, pumpY, 9);
          drawPump(ctx, xO, pumpY, 9);
          const power = si(pumpPowerNow(), 'W', 2);
          label(ctx, `${power.value} ${power.unit}`, cx, pumpY + 4, { align: 'center', size: 11, backed: true });
        }

        // The engine, to scale (throat and exit), pointing down.
        const shape = engineShape((engine.throatDiameter / 2) * scale, (engine.exitDiameter / 2) * scale);
        ctx.save();
        ctx.translate(cx, engineTop);
        ctx.rotate(Math.PI / 2);
        engineOutline(ctx, shape);
        const glow = ctx.createLinearGradient(0, 0, engineLength(shape), 0);
        glow.addColorStop(0, alpha(STAGE.hot, 0.75));
        glow.addColorStop(0.45, alpha(STAGE.hot, 0.5));
        glow.addColorStop(1, alpha(STAGE.hot, 0.18));
        ctx.fillStyle = glow;
        ctx.fill();
        drawEngine(ctx, shape, { wall: 2 });
        ctx.restore();
        const exitY = engineTop + engineLength(shape);
        const plume = ctx.createLinearGradient(0, exitY, 0, exitY + 18);
        plume.addColorStop(0, alpha(STAGE.hot, 0.55));
        plume.addColorStop(1, alpha(STAGE.hot, 0));
        ctx.fillStyle = plume;
        ctx.fillRect(cx - shape.exitRadius, exitY, shape.exitRadius * 2, 18);

        // Mass of the tanks as a share of the propellant they hold, 0 to 50 %.
        const share = tankShare(pressure, material);
        const bx = cx - colW / 2 + (narrow ? 6 : 12);
        const bw = colW - (narrow ? 12 : 24);
        const at = (fraction: number) => bx + clamp(fraction / 0.5, 0, 1) * bw;
        label(ctx, `tanks: ${sig(100 * share, 2)}% of propellant`, bx, barTop + 2, { size: 11, color: STAGE.ink });
        ctx.fillStyle = STAGE.raised;
        ctx.fillRect(bx, barTop + 8, bw, 12);
        ctx.fillStyle = STAGE.metalLight;
        ctx.fillRect(bx, barTop + 8, Math.max(1, at(share) - bx), 12);
        if (fed && ghost !== null) {
          const gx = Math.round(at(ghost)) + 0.5;
          ctx.strokeStyle = STAGE.ink;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(gx, barTop + 5);
          ctx.lineTo(gx, barTop + 23);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        label(ctx, '0', bx, barTop + 33, { size: 11, color: STAGE.soft });
        label(ctx, '50%', bx + bw, barTop + 33, { size: 11, color: STAGE.soft, align: 'right' });
        if (fed && ghost !== null && ghost > 0) {
          label(ctx, `×${fixed(share / ghost, 2)}`, bx + bw / 2, barTop + 33, { size: 11, color: STAGE.ink, align: 'center' });
        }
      }

      // Scale for the engines, and the note on the walls.
      const barX = pad + 4;
      const barBottom = barTop - 14;
      ctx.strokeStyle = STAGE.soft;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(barX, barBottom - scale);
      ctx.lineTo(barX, barBottom);
      ctx.moveTo(barX - 3, barBottom - scale);
      ctx.lineTo(barX + 3, barBottom - scale);
      ctx.moveTo(barX - 3, barBottom);
      ctx.lineTo(barX + 3, barBottom);
      ctx.stroke();
      label(ctx, '1 m', barX - 2, barBottom - scale - 8, { size: 11, color: STAGE.soft });
    },
  });
  show();
}

// ------------------------------------------------------------- 5.2 pump power
{
  const { stage: stageElement, controls, readouts } = plateParts('power');
  const visiblePumps = PUMPS.filter((p) => shown(p.massFlow) && shown(p.pressureRise) && shown(p.power) && shown(LIQUIDS[p.liquid].density));
  const first = visiblePumps.find((p) => p.id === 'j2-o2') ?? visiblePumps[0];

  let liquid: LiquidId = first ? first.liquid : 'oxygen';
  let massFlow = first ? first.massFlow.value : 200;
  let pressureRise = first ? first.pressureRise.value : 70 * BAR;
  let efficiency = DEFAULT_EFFICIENCY;
  let reported = false;

  const matching = (): PumpCase | undefined =>
    visiblePumps.find(
      (p) => p.liquid === liquid && Math.abs(p.massFlow.value / massFlow - 1) < 1e-6 && Math.abs(p.pressureRise.value / pressureRise - 1) < 1e-6,
    );

  const powerOut = readout(readouts, { label: 'Shaft power', unit: 'MW' });
  const carsOut = readout(readouts, { label: 'Car engines of 100 kW', unit: '' });
  const volumeOut = readout(readouts, { label: 'Volume pumped', unit: 'L/s' });
  const nasaOut = readout(readouts, { label: "NASA's figure", unit: 'MW', tone: 'ok' });
  const etaOut = readout(readouts, { label: 'Efficiency it implies', unit: '%', tone: 'ok' });
  const headOut = readout(readouts, { label: 'Could lift this liquid by', unit: 'km' });

  const density = () => LIQUIDS[liquid].density.value;
  const power = () => pumpPower(massFlow, pressureRise, density(), efficiency);

  const show = () => {
    const p = si(power(), 'W');
    powerOut.set(p.value, p.unit);
    const cars = carEngines(power(), CAR_ENGINE);
    carsOut.set(cars < 10 ? sig(cars, 2) : fixed(cars, 0));
    const volume = massFlow / density();
    if (volume >= 1) volumeOut.set(sig(volume, 3), 'm³/s');
    else volumeOut.set(sig(volume * 1000, 3), 'L/s');
    const lift = head(pressureRise, density());
    if (lift >= 1000) headOut.set(sig(lift / 1000, 3), 'km');
    else headOut.set(sig(lift, 3), 'm');
    const real = matching();
    if (real) {
      const nasa = si(real.power.value, 'W');
      nasaOut.set(nasa.value, nasa.unit);
      etaOut.set(fixed(100 * impliedEfficiency(massFlow, pressureRise, density(), real.power.value), 0), '%');
    } else {
      nasaOut.set('–', '');
      etaOut.set('–', '');
    }
    presets.value = (real?.id ?? 'none') as string;
    for (const s of [flowSlider]) s.element.dataset.tone = LIQUIDS[liquid].kind;
    stage.redraw();
  };

  const liquidChoice = choice<LiquidId>(controls, {
    label: 'Liquid',
    options: (['oxygen', 'kerosene', 'methane', 'hydrogen'] as LiquidId[])
      .filter((id) => shown(LIQUIDS[id].density))
      .map((id) => ({ id, label: LIQUIDS[id].short })),
    value: liquid,
    onChange: (id) => {
      liquid = id;
      if (id === 'hydrogen' && !reported) {
        reported = true;
        track('Experiment Outcome', { chapter: 'pumps', experiment: 'power', outcome: 'switched-to-hydrogen' });
      }
      show();
    },
  });
  const flowSlider = slider(controls, {
    label: 'Mass flow',
    min: 1,
    max: 2000,
    step: 1,
    value: massFlow,
    unit: 'kg/s',
    log: true,
    tone: LIQUIDS[liquid].kind,
    format: (value) => sig(value, 3),
    onInput: (value) => {
      massFlow = value;
      show();
    },
  });
  const riseSlider = slider(controls, {
    label: 'Pressure rise',
    min: 1,
    max: 600,
    step: 1,
    value: pressureRise / BAR,
    unit: 'bar',
    log: true,
    format: (value) => sig(value, 3),
    onInput: (value) => {
      pressureRise = value * BAR;
      show();
    },
  });
  const etaSlider = slider(controls, {
    label: 'Efficiency',
    min: 50,
    max: 90,
    step: 1,
    value: efficiency * 100,
    unit: '%',
    onInput: (value) => {
      efficiency = value / 100;
      show();
    },
  });
  const presets = choice<string>(controls, {
    label: 'Real pumps',
    options: visiblePumps.map((p) => ({ id: p.id, label: p.label })),
    value: first?.id ?? 'none',
    onChange: (id) => {
      const p = visiblePumps.find((item) => item.id === id);
      if (!p) return;
      liquid = p.liquid;
      massFlow = p.massFlow.value;
      pressureRise = p.pressureRise.value;
      liquidChoice.value = liquid;
      flowSlider.value = massFlow;
      riseSlider.value = pressureRise / BAR;
      show();
    },
  });
  void etaSlider;

  const UNITS = [1, 10, 100, 1000, 10000, 100000];

  const stage = createStage(stageElement, {
    aspect: 3.3,
    narrowAspect: 0.9,
    draw(ctx, w) {
      const narrow = stage.narrow;
      const pad = narrow ? 12 : 24;
      const real = matching();
      const cars = carEngines(power(), CAR_ENGINE);
      const nasaCars = real ? carEngines(real.power.value, CAR_ENGINE) : 0;

      // ---- the power as a grid of car engines
      const gridW = narrow ? w - 2 * pad : w * 0.56 - pad;
      const top = 14;
      const p = si(power(), 'W');
      label(ctx, `${p.value} ${p.unit}`, pad, top + 20, { size: 22, bold: true, color: STAGE.ink });
      const carText = cars < 1 ? `${sig(100 * cars, 2)}% of one car engine` : `the shaft power of ${cars < 10 ? fixed(cars, 1) : fixed(cars, 0)} car engines`;
      label(ctx, carText, pad, top + 40, { size: 12, color: STAGE.soft });

      const most = Math.max(cars, nasaCars);
      const maxSquares = 100;
      const unit = UNITS.find((u) => most / u <= maxSquares) ?? UNITS[UNITS.length - 1];
      const cols = narrow ? 20 : 25;
      const cell = Math.min(narrow ? 17 : 20, gridW / cols);
      const size = cell - 3;
      const gx = pad;
      const gy = top + 54;
      const full = Math.floor(cars / unit);
      const part = cars / unit - full;
      const squares = Math.min(maxSquares, Math.ceil(most / unit));
      for (let i = 0; i < Math.max(squares, 1); i++) {
        const x = gx + (i % cols) * cell;
        const y = gy + Math.floor(i / cols) * cell;
        ctx.fillStyle = STAGE.raised;
        ctx.fillRect(x, y, size, size);
        if (i < full) {
          ctx.fillStyle = STAGE.metalLight;
          ctx.fillRect(x, y, size, size);
        } else if (i === full && part > 0) {
          ctx.fillStyle = STAGE.metalLight;
          ctx.fillRect(x, y, size * part, size);
        }
        if (real && i < Math.ceil(nasaCars / unit - 1e-9)) {
          ctx.strokeStyle = STAGE.ok;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x - 1, y - 1, size + 2, size + 2);
        }
      }
      const rows = Math.max(1, Math.ceil(Math.max(squares, 1) / cols));
      const keyY = gy + rows * cell + 14;
      label(ctx, `each square: ${unit === 1 ? 'one car engine' : `${fixed(unit, 0)} car engines`} of 100 kW`, pad, keyY, { size: 11, color: STAGE.soft });
      if (real) {
        const nasa = si(real.power.value, 'W');
        label(ctx, `outlined: ${narrow ? 'NASA' : `NASA's figure for the ${real.name}`}, ${nasa.value} ${nasa.unit}`, pad, keyY + 16, { size: 11, color: STAGE.ok });
      }

      // ---- the work per kilogram for each liquid
      const ids = (['oxygen', 'kerosene', 'methane', 'hydrogen'] as LiquidId[]).filter((id) => shown(LIQUIDS[id].density));
      const area = narrow ? { x: pad, y: gy + Math.ceil(maxSquares / cols) * cell + 50, w: w - 2 * pad } : { x: w * 0.6, y: 26, w: w * 0.4 - pad };
      const nameW = narrow ? 66 : 72;
      const valueW = narrow ? 70 : 78;
      const barW = area.w - nameW - valueW;
      const works = ids.map((id) => workPerKilogram(pressureRise, LIQUIDS[id].density.value, efficiency));
      const most2 = Math.max(...works);
      label(ctx, 'Shaft work for each kilogram', area.x, area.y, { size: 12, color: STAGE.ink });
      label(ctx, `through ${sig(pressureRise / BAR, 3)} bar at ${fixed(efficiency * 100, 0)}%`, area.x, area.y + 15, { size: 11, color: STAGE.soft });
      ids.forEach((id, i) => {
        const y = area.y + 30 + i * (narrow ? 26 : 30);
        const current = id === liquid;
        const color = LIQUIDS[id].kind === 'ox' ? STAGE.ox : STAGE.fuel;
        label(ctx, LIQUIDS[id].short, area.x, y + 13, { size: 12, color: current ? STAGE.ink : STAGE.soft, bold: current });
        const len = Math.max(1, (works[i] / most2) * barW);
        ctx.fillStyle = alpha(color, current ? 1 : 0.22);
        ctx.fillRect(area.x + nameW, y + 2, len, 14);
        if (!current) {
          ctx.strokeStyle = alpha(color, 0.8);
          ctx.lineWidth = 1;
          ctx.strokeRect(area.x + nameW + 0.5, y + 2.5, Math.max(0, len - 1), 13);
        }
        const kj = works[i] / 1000;
        label(ctx, `${sig(kj, kj < 10 ? 2 : 3)} kJ/kg`, area.x + nameW + Math.max(1, (works[i] / most2) * barW) + 6, y + 13, {
          size: 11,
          color: current ? STAGE.ink : STAGE.soft,
        });
      });
      const hIndex = ids.indexOf('hydrogen');
      const oIndex = ids.indexOf('oxygen');
      if (hIndex >= 0 && oIndex >= 0) {
        const y = area.y + 30 + ids.length * (narrow ? 26 : 30) + 10;
        const times = fixed(works[hIndex] / works[oIndex], 1);
        label(ctx, area.w < 380 ? `Hydrogen: ${times}× oxygen, per kilogram.` : `A kilogram of hydrogen costs ${times}× a kilogram of oxygen.`, area.x, y, { size: 11, color: STAGE.soft });
      }
    },
  });
  show();
}

// ------------------------------------------------------- figures in the running text
{
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-fact="${name}"]`)) element.textContent = text;
  };
  const pc = RS25.chamberPressure.value;
  set('rs25-pc', `${fixed(pc / 1e6, 1)} MPa`);
  set('rs25-atm', `${fixed(Math.round(pc / P_SEA_LEVEL / 10) * 10, 0)}`);

  const low = seaLevelEngine(10 * BAR, MODEL_THRUST, MODEL_GAS);
  const high = seaLevelEngine(300 * BAR, MODEL_THRUST, MODEL_GAS);
  set('throat-10', `${fixed(low.throatDiameter, 2)} m`);
  set('throat-300', `${fixed(high.throatDiameter * 100, 0)} cm`);
  set('speed-gain', `${fixed(100 * (high.exhaustSpeed / low.exhaustSpeed - 1), 0)}%`);

  const al = TANK_MATERIALS.aluminium;
  const S = allowableStress(al.yieldStrength.value, al.ultimateStrength.value);
  const r = sphereRadius(10);
  set('t3', `${fixed(sphereWall(3 * BAR, r, S) * 1000, 2)} mm`);
  set('m3', `${fixed(sphereTankMass(3 * BAR, 10, al.density.value, S), 0)} kg`);
  set('t70', `${fixed(sphereWall(70 * BAR, r, S) * 1000, 0)} mm`);
  set('m70', `${fixed(sphereTankMass(70 * BAR, 10, al.density.value, S), 0)} kg`);
  set('f300', `${fixed(100 * tankFraction(300 * BAR, al.density.value, S, PROPELLANT_DENSITY), 0)}%`);
  set('he300', `${fixed(100 * pressurantFraction(300 * BAR, PROPELLANT_DENSITY), 0)}%`);
  set('stress-al', `${fixed(S / 1e6, 1)} MPa`);
  const range = ([a, b]: [number, number]) => `${fixed(a / BAR, 0)} to ${fixed(b / BAR, 0)} bar`;
  set('pf-range', range(PRESSURE_FED_TANK_PRESSURE.value));
  set('booster-range', range(BOOSTER_TANK_PRESSURE.value));

  const ratio = LIQUIDS.oxygen.density.value / LIQUIDS.hydrogen.density.value;
  set('density-ratio', fixed(ratio, 0));
  set('density-ratio-2', fixed(ratio, 0));

  const byId = (id: string) => PUMPS.find((p) => p.id === id)!;
  const h2 = byId('rs25-h2');
  const o2 = byId('rs25-o2');
  const j2 = byId('j2-h2');
  set('rs25-h2-power', `${fixed(h2.power.value / 1e6, 1)} MW`);
  set('rs25-o2-power', `${fixed(o2.power.value / 1e6, 1)} MW`);
  set('rs25-in', `${fixed(RS25.fuelInlet.value / BAR, 0)} bar`);
  set('rs25-out', `${fixed(RS25.fuelOutlet.value / BAR, 0)} bar`);
  set('rs25-cars', fixed(carEngines(h2.power.value, CAR_ENGINE), 0));
  set('rs25-h2-2024', `${fixed(RS25.fuelPumpPower2024.value / 1e6, 1)} MW`);
  set('rs25-o2-2024', `${fixed(RS25.oxPumpPower2024.value / 1e6, 1)} MW`);
  set('f1-power', `${fixed(F1.turbinePower.value / 1e6, 1)} MW`);
  set('j2-model', `${fixed(pumpPower(j2.massFlow.value, j2.pressureRise.value, LIQUIDS.hydrogen.density.value, DEFAULT_EFFICIENCY) / 1e6, 1)} MW`);
  set('j2-nasa', `${fixed(j2.power.value / 1e6, 2)} MW`);
  set('rs25-eta-h2', `${fixed(100 * impliedEfficiency(h2.massFlow.value, h2.pressureRise.value, LIQUIDS.hydrogen.density.value, h2.power.value), 0)}%`);
  set('rs25-eta-o2', `${fixed(100 * impliedEfficiency(o2.massFlow.value, o2.pressureRise.value, LIQUIDS.oxygen.density.value, o2.power.value), 0)}%`);
}
