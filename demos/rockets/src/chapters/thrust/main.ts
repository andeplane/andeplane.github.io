/**
 * Chapter 1, "How do you push when there is nothing to push against?": three experiments.
 *
 *   cart   a cart in empty space throws balls; a ledger shows momentum balancing
 *   stand  an engine on a force gauge in vacuum: thrust = mass flow × exhaust speed
 *   air    one engine from sea level to space: the air only subtracts
 */
import { standardAtmosphere } from '../../physics/atmosphere.ts';
import { G0, P_SEA_LEVEL } from '../../physics/constants.ts';
import { initChapter } from '../../shell/chapter.ts';
import { arrow, drawEngine, engineOutline, engineRadius, engineStations, label, type EngineShape } from '../../ui/art.ts';
import { actions, button, choice, plateParts, readout, slider } from '../../ui/controls.ts';
import { clamp, fixed, si, sig } from '../../ui/format.ts';
import { STAGE, alpha } from '../../ui/palette.ts';
import { drawPlot } from '../../ui/plot.ts';
import { createStage } from '../../ui/stage.ts';
import { track } from '../../usage.ts';
import { F1, J2 } from './engines.ts';
import { cartAtRest, momentum, momentumThrust, throwMass, thrustInAir, type CartState } from './model.ts';

const chapter = initChapter('thrust');

// ------------------------------------------------------------------ 1.1 the cart
{
  const { stage: stageElement, controls, readouts } = plateParts('cart');
  const SLED_MASS = 60; // kg, the cart and its rider without any balls
  const BALLS = 10;

  let ballMass = 5;
  let throwSpeed = 8;
  let cart: CartState = cartAtRest(SLED_MASS + BALLS * ballMass);
  let lastGain = 0;
  let cartX = 0; // m
  const flying: { x: number; v: number; mass: number }[] = [];
  let queued = 0; // throws waiting in "throw all"
  let sinceThrow = 0;

  const speedOut = readout(readouts, { label: 'Cart speed', unit: 'm/s', tone: 'ok' });
  const gainOut = readout(readouts, { label: 'Added by last throw', unit: 'm/s' });
  const massOut = readout(readouts, { label: 'Cart mass now', unit: 'kg' });
  const leftOut = readout(readouts, { label: 'Balls left' });

  const ballsLeft = () => BALLS - cart.thrown.length;

  const show = () => {
    speedOut.set(fixed(cart.velocity, 2));
    gainOut.set(cart.thrown.length ? fixed(lastGain, 3) : '–');
    massOut.set(fixed(cart.mass, 0));
    leftOut.set(String(ballsLeft()));
    throwButton.disabled = ballsLeft() === 0;
    allButton.disabled = ballsLeft() === 0;
  };

  const reset = () => {
    cart = cartAtRest(SLED_MASS + BALLS * ballMass);
    lastGain = 0;
    cartX = 0;
    flying.length = 0;
    queued = 0;
    show();
    stage.redraw();
  };

  const throwOne = () => {
    if (ballsLeft() === 0) return;
    const before = cart.velocity;
    cart = throwMass(cart, ballMass, throwSpeed);
    lastGain = cart.velocity - before;
    const thrown = cart.thrown[cart.thrown.length - 1];
    flying.push({ x: cartX - 1.6, v: thrown.velocity, mass: thrown.mass });
    sinceThrow = 0;
    show();
    stage.setRunning(true);
  };

  slider(controls, {
    label: 'Mass of each ball',
    min: 1,
    max: 20,
    step: 1,
    value: ballMass,
    unit: 'kg',
    tone: 'hot',
    onInput: (value) => {
      ballMass = value;
      reset();
    },
  });
  slider(controls, {
    label: 'Throw speed',
    min: 1,
    max: 20,
    step: 1,
    value: throwSpeed,
    unit: 'm/s',
    tone: 'hot',
    onInput: (value) => {
      throwSpeed = value;
    },
  });
  const row = actions(controls);
  const throwButton = button(row, { label: 'Throw one', primary: true, onClick: throwOne });
  const allButton = button(row, {
    label: 'Throw all',
    onClick: () => {
      queued = ballsLeft();
    },
  });
  button(row, { label: 'Start over', onClick: reset });

  const stage = createStage(stageElement, {
    aspect: 2.1,
    narrowAspect: 1.02,
    step(dt) {
      sinceThrow += dt;
      if (queued > 0 && sinceThrow > 0.45) {
        throwOne();
        queued--;
      }
      cartX += cart.velocity * dt;
      for (const ball of flying) ball.x += ball.v * dt;
    },
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const sceneH = narrow ? h * 0.5 : h * 0.56;
      const scale = narrow ? 15 : 24; // px per metre
      const cartPx = w * (narrow ? 0.7 : 0.68);
      const y = sceneH * 0.62;
      const toPx = (x: number) => cartPx + (x - cartX) * scale;

      // Distance markers floating past: the only sign of motion in empty space.
      ctx.strokeStyle = STAGE.line;
      ctx.lineWidth = 1;
      const first = Math.floor((cartX - cartPx / scale) / 2) * 2;
      for (let m = first; toPx(m) < w; m += 2) {
        const x = Math.round(toPx(m)) + 0.5;
        const major = m % 10 === 0;
        ctx.beginPath();
        ctx.moveTo(x, y + 30);
        ctx.lineTo(x, y + (major ? 44 : 37));
        ctx.stroke();
        if (major && x > 14 && x < w - 14) label(ctx, `${m} m`, x, y + 58, { color: STAGE.soft, size: 11, align: 'center' });
      }

      // Thrown balls.
      for (const ball of flying) {
        const x = toPx(ball.x);
        if (x < -20) continue;
        const r = 3 + 2.4 * Math.cbrt(ball.mass);
        ctx.fillStyle = STAGE.hot;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // The cart: a sled with the balls it still carries.
      const sledW = narrow ? 64 : 84;
      const sledH = 20;
      ctx.fillStyle = STAGE.metal;
      ctx.beginPath();
      ctx.roundRect(cartPx - sledW / 2, y + 2, sledW, sledH, 4);
      ctx.fill();
      ctx.strokeStyle = STAGE.metalLight;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const left = ballsLeft();
      const r = Math.min(7, 2.6 + 1.5 * Math.cbrt(ballMass));
      for (let i = 0; i < left; i++) {
        const column = i % 5;
        const rowIndex = Math.floor(i / 5);
        ctx.fillStyle = STAGE.hot;
        ctx.beginPath();
        ctx.arc(cartPx - sledW / 2 + 12 + column * ((sledW - 24) / 4), y - 5 - rowIndex * (r * 2 + 1), r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Velocity arrow of the cart.
      if (cart.velocity > 0) {
        const len = clamp(cart.velocity * 14, 10, w - cartPx - sledW / 2 - 16);
        arrow(ctx, cartPx + sledW / 2 + 6, y + 12, cartPx + sledW / 2 + 6 + len, y + 12, STAGE.ok, 2.5);
      }
      label(ctx, cart.velocity > 0 ? `${fixed(cart.velocity, 2)} m/s` : 'at rest', cartPx, y - 34, { color: STAGE.ok, align: 'center', size: 13, mono: false });

      // The momentum ledger.
      const books = momentum(cart);
      const top = sceneH + (narrow ? 6 : 4);
      const mid = w / 2;
      const half = w / 2 - (narrow ? 14 : 28);
      // Largest momentum the cart could reach with these settings, for a steady scale.
      let probe = cartAtRest(SLED_MASS + BALLS * ballMass);
      for (let i = 0; i < BALLS; i++) probe = throwMass(probe, ballMass, 20);
      const full = Math.max(1, momentum(probe).cart);
      const barH = narrow ? 22 : 26;
      const rowGap = narrow ? 46 : 50;

      label(ctx, 'Momentum (mass × velocity)', narrow ? 14 : 28, top + 12, { color: STAGE.soft, size: 12 });
      const bar = (rowIndex: number, value: number, color: string, name: string) => {
        const yb = top + 26 + rowIndex * rowGap;
        const len = (value / full) * half;
        ctx.fillStyle = alpha(color, 0.9);
        if (len >= 0) ctx.fillRect(mid, yb, Math.max(len, value === 0 ? 0 : 1), barH);
        else ctx.fillRect(mid + len, yb, -len, barH);
        const text = `${name}  ${value > 0 ? '+' : ''}${fixed(value, 0)} kg·m/s`;
        label(ctx, text, mid + (len >= 0 ? 8 : -8), yb + barH + 13, { color, size: 12, align: len >= 0 ? 'left' : 'right', mono: false });
      };
      bar(0, books.thrown, STAGE.hot, 'thrown balls');
      bar(1, books.cart, STAGE.ok, 'cart');
      ctx.strokeStyle = STAGE.soft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(mid) + 0.5, top + 20);
      ctx.lineTo(Math.round(mid) + 0.5, top + 26 + rowGap + barH + 4);
      ctx.stroke();
      label(ctx, `Total: ${fixed(Math.abs(books.total) < 1e-6 ? 0 : books.total, 0)} kg·m/s`, w - (narrow ? 14 : 28), top + 12, {
        color: STAGE.ink,
        size: 12,
        align: 'right',
        mono: false,
      });
    },
  });
  show();
}

// --------------------------------------------------------------- 1.2 the test stand
{
  const { stage: stageElement, controls, readouts } = plateParts('stand');

  let massFlow = 0.3; // kg/s
  let exhaustSpeed = 10; // m/s
  let fixedThrust: number | null = null;

  const thrustOut = readout(readouts, { label: 'Thrust', unit: 'N', tone: 'hot' });
  const holdOut = readout(readouts, { label: 'Could hold up', unit: 'kg' });
  const useOut = readout(readouts, { label: 'Propellant used per minute', unit: 'kg' });
  const ispOut = readout(readouts, { label: 'Specific impulse', unit: 's' });

  const show = () => {
    const thrust = momentumThrust(massFlow, exhaustSpeed);
    const scaled = si(thrust, 'N');
    thrustOut.set(scaled.value, scaled.unit);
    const held = thrust / G0;
    if (held >= 1000) holdOut.set(sig(held / 1000, 3), 'tonnes');
    else holdOut.set(sig(held, 3), 'kg');
    const perMinute = massFlow * 60;
    if (perMinute >= 1000) useOut.set(sig(perMinute / 1000, 3), 'tonnes');
    else useOut.set(sig(perMinute, 3), 'kg');
    ispOut.set(sig(exhaustSpeed / G0, 3));
    stage.redraw();
  };

  const formatFlow = (value: number) => sig(value, value < 10 ? 2 : 3);
  const flowSlider = slider(controls, {
    label: 'Mass thrown per second',
    min: 0.1,
    max: 3000,
    step: 0.1,
    value: massFlow,
    unit: 'kg/s',
    log: true,
    tone: 'hot',
    format: formatFlow,
    onInput: (value) => {
      massFlow = value;
      if (fixedThrust !== null) {
        exhaustSpeed = clamp(fixedThrust / massFlow, 10, 4500);
        speedSlider.value = exhaustSpeed;
        massFlow = fixedThrust / exhaustSpeed;
        flowSlider.value = massFlow;
      }
      presets.value = 'none';
      show();
    },
  });
  const speedSlider = slider(controls, {
    label: 'Exhaust speed',
    min: 10,
    max: 4500,
    step: 1,
    value: exhaustSpeed,
    unit: 'm/s',
    log: true,
    tone: 'hot',
    format: (value) => fixed(value, 0),
    onInput: (value) => {
      exhaustSpeed = value;
      if (fixedThrust !== null) {
        massFlow = clamp(fixedThrust / exhaustSpeed, 0.1, 3000);
        flowSlider.value = massFlow;
        exhaustSpeed = fixedThrust / massFlow;
        speedSlider.value = exhaustSpeed;
      }
      presets.value = 'none';
      show();
    },
  });

  const PRESETS = {
    hose: { flow: 0.3, speed: 10 },
    fire: { flow: 15, speed: 30 },
    j2: { flow: J2.massFlow, speed: J2.exhaustSpeed },
    f1: { flow: F1.massFlow, speed: F1.exhaustSpeed },
  } as const;
  const presets = choice<'hose' | 'fire' | 'j2' | 'f1' | 'none'>(controls, {
    label: 'Start from',
    options: [
      { id: 'hose', label: 'Garden hose' },
      { id: 'fire', label: 'Fire hose' },
      { id: 'j2', label: 'J-2 engine' },
      { id: 'f1', label: 'F-1 engine' },
    ],
    value: 'hose',
    onChange: (id) => {
      if (id === 'none') return;
      massFlow = PRESETS[id].flow;
      exhaustSpeed = PRESETS[id].speed;
      flowSlider.value = massFlow;
      speedSlider.value = exhaustSpeed;
      if (fixedThrust !== null) fixedThrust = momentumThrust(massFlow, exhaustSpeed);
      show();
    },
  });
  choice<'off' | 'on'>(controls, {
    label: 'Keep thrust fixed',
    options: [
      { id: 'off', label: 'Off' },
      { id: 'on', label: 'On' },
    ],
    value: 'off',
    onChange: (id) => {
      fixedThrust = id === 'on' ? momentumThrust(massFlow, exhaustSpeed) : null;
    },
  });

  // The stream, drawn on a compressed scale: counts and speeds follow the logarithm of
  // the real values, so a garden hose and a rocket both fit in the same window.
  const particles: { x: number; y: number; vy: number; size: number }[] = [];
  let emit = 0;

  const stage = createStage(stageElement, {
    aspect: 2.5,
    narrowAspect: 1.4,
    step(dt) {
      const w = stage.width;
      const h = stage.height;
      const exitX = stage.narrow ? w * 0.36 : w * 0.3;
      const cy = stage.narrow ? h * 0.3 : h * 0.4;
      const rate = 10 + 16 * Math.log10(massFlow / 0.1); // particles per second, 10 to ~82
      const speed = 70 + 120 * Math.log10(exhaustSpeed / 10); // px per second
      emit += rate * dt;
      while (emit >= 1) {
        emit -= 1;
        particles.push({
          x: exitX + Math.random() * speed * dt,
          y: cy + (Math.random() - 0.5) * 22,
          vy: (Math.random() - 0.5) * 10,
          size: 1.6 + 0.5 * Math.log10(massFlow / 0.1) + Math.random(),
        });
      }
      for (const particle of particles) {
        particle.x += speed * dt;
        particle.y += particle.vy * dt;
      }
      while (particles.length && particles[0].x > w + 10) particles.shift();
      if (particles.length > 600) particles.splice(0, particles.length - 600);
    },
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const cy = narrow ? h * 0.3 : h * 0.4;
      const exitX = narrow ? w * 0.36 : w * 0.3;
      const shape: EngineShape = {
        x: exitX - (narrow ? 74 : 92),
        y: cy,
        chamberLength: narrow ? 22 : 28,
        chamberRadius: 13,
        throatRadius: 6,
        nozzleLength: narrow ? 40 : 52,
        exitRadius: 17,
      };
      shape.x = exitX - (engineStations(shape).exit - shape.x);

      // Wall and force gauge (a spring that the thrust compresses).
      const thrust = momentumThrust(massFlow, exhaustSpeed);
      const squeeze = clamp(Math.log10(Math.max(thrust, 1)) / 7.2, 0, 1);
      const wallX = narrow ? 12 : 24;
      ctx.fillStyle = STAGE.line;
      ctx.fillRect(wallX, cy - 44, 8, 88);
      ctx.strokeStyle = STAGE.soft;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const springLeft = wallX + 8;
      const springRight = shape.x - 3;
      const coils = 7;
      for (let i = 0; i <= coils * 2; i++) {
        const x = springLeft + ((springRight - springLeft) * i) / (coils * 2);
        const amplitude = 5 + 5 * squeeze;
        const y = cy + (i === 0 || i === coils * 2 ? 0 : i % 2 ? -amplitude : amplitude);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      label(ctx, 'force gauge', wallX, cy - 52, { color: STAGE.soft, size: 11 });

      // Exhaust.
      ctx.fillStyle = STAGE.hot;
      for (const particle of particles) {
        ctx.globalAlpha = clamp(1.15 - (particle.x - exitX) / (w - exitX), 0.15, 1);
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Engine.
      engineOutline(ctx, shape);
      ctx.fillStyle = alpha(STAGE.hot, 0.18);
      ctx.fill();
      drawEngine(ctx, shape, { wall: 3 });

      // Arrows: thrust on the engine, momentum given to the exhaust.
      const arrowLen = 18 + 60 * squeeze;
      arrow(ctx, shape.x + 30, cy - 34, shape.x + 30 - arrowLen, cy - 34, STAGE.ok, 2.5);
      label(ctx, 'thrust', shape.x + 36, cy - 30, { color: STAGE.ok, size: 12 });
      arrow(ctx, exitX + 14, cy + 34, exitX + 14 + arrowLen, cy + 34, STAGE.hot, 2.5);
      label(ctx, narrow ? 'exhaust' : 'momentum given to the exhaust, per second', exitX + 14, cy + 52, { color: STAGE.hot, size: 12 });

      // The gauge: thrust on a logarithmic scale with things you know.
      const gx = narrow ? 14 : 28;
      const gw = w - 2 * gx;
      const gy = narrow ? h * 0.7 : h * 0.74;
      const lo = 0; // log10 of 1 N
      const hi = 7.2; // log10 of about 16 MN
      const at = (newtons: number) => gx + (clamp(Math.log10(Math.max(newtons, 1)), lo, hi) / (hi - lo)) * gw;
      ctx.fillStyle = STAGE.raised;
      ctx.fillRect(gx, gy, gw, 14);
      ctx.fillStyle = STAGE.hot;
      ctx.fillRect(gx, gy, at(thrust) - gx, 14);
      ctx.strokeStyle = STAGE.line;
      ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, 13);
      const marks: [number, string, string][] = [
        [1, '1 N', 'an apple'],
        [700, '700 N', 'a person'],
        [15e3, '15 kN', 'a car'],
        [700e3, '700 kN', 'a loaded airliner'],
      ];
      for (const [value, text, thing] of marks) {
        const x = Math.round(at(value)) + 0.5;
        ctx.strokeStyle = STAGE.soft;
        ctx.beginPath();
        ctx.moveTo(x, gy - 4);
        ctx.lineTo(x, gy + 18);
        ctx.stroke();
        const align: CanvasTextAlign = value === 1 ? 'left' : 'center';
        label(ctx, narrow ? text : `${text}`, x, gy + 32, { color: STAGE.soft, size: 11, align, mono: false });
        label(ctx, thing, x, gy + 46, { color: STAGE.soft, size: 11, align });
      }
      label(ctx, narrow ? 'Thrust. Each step along the bar is ten times more.' : 'Thrust, on a scale where each step is ten times more. The marks are the weight of familiar things.', gx, gy - 10, {
        color: STAGE.soft,
        size: 11,
      });
    },
  });
  show();
}

// ------------------------------------------------------------------ 1.3 the air
{
  const { stage: stageElement, controls, readouts } = plateParts('air');

  const vacuumThrust = F1.vacuumThrust;
  const exitArea = F1.exitArea;
  const seaLevelThrust = F1.seaLevelThrust;
  let altitude = 0; // m
  let reported = false;

  const pressureOut = readout(readouts, { label: 'Air pressure outside', unit: 'kPa', tone: 'ox' });
  const thrustOut = readout(readouts, { label: 'Thrust', unit: 'MN', tone: 'hot' });
  const lostOut = readout(readouts, { label: 'Taken by the air', unit: 'MN' });

  const curve: [number, number][] = [];
  for (let km = 0; km <= 60; km += 0.5) curve.push([km, thrustInAir(vacuumThrust, exitArea, standardAtmosphere(km * 1000).pressure) / 1e6]);

  const show = () => {
    const pressure = standardAtmosphere(altitude).pressure;
    const thrust = thrustInAir(vacuumThrust, exitArea, pressure);
    pressureOut.set(sig(pressure / 1000, 3));
    thrustOut.set(fixed(thrust / 1e6, 2));
    lostOut.set(fixed((vacuumThrust - thrust) / 1e6, 2));
    if (altitude >= 30000) {
      chapter.reveal('air');
      if (!reported) {
        reported = true;
        track('Experiment Outcome', { chapter: 'thrust', experiment: 'air', outcome: 'reached-vacuum' });
      }
    }
    stage.redraw();
  };

  slider(controls, {
    label: 'Altitude',
    min: 0,
    max: 60,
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

  const stage = createStage(stageElement, {
    aspect: 2.3,
    narrowAspect: 0.86,
    draw(ctx, w, h) {
      const narrow = stage.narrow;
      const pressure = standardAtmosphere(altitude).pressure;
      const fraction = pressure / P_SEA_LEVEL;
      const sceneW = narrow ? w : w * 0.5;
      const sceneH = narrow ? h * 0.5 : h;
      const cy = sceneH * (narrow ? 0.56 : 0.52);

      const shape: EngineShape = {
        x: 0,
        y: cy,
        chamberLength: 34,
        chamberRadius: 20,
        throatRadius: 9,
        nozzleLength: 74,
        exitRadius: 34,
      };
      const lengthPx = engineStations(shape).exit;
      shape.x = sceneW * 0.5 - lengthPx * 0.62;
      const { exit } = engineStations(shape);

      // Plume: unchanged by the air in this model.
      const plume = ctx.createLinearGradient(exit, 0, sceneW, 0);
      plume.addColorStop(0, alpha(STAGE.hot, 0.75));
      plume.addColorStop(1, alpha(STAGE.hot, 0));
      ctx.fillStyle = plume;
      ctx.beginPath();
      ctx.moveTo(exit, cy - shape.exitRadius);
      ctx.lineTo(sceneW, cy - shape.exitRadius - 6);
      ctx.lineTo(sceneW, cy + shape.exitRadius + 6);
      ctx.lineTo(exit, cy + shape.exitRadius);
      ctx.closePath();
      ctx.fill();

      engineOutline(ctx, shape);
      ctx.fillStyle = alpha(STAGE.hot, 0.3);
      ctx.fill();
      drawEngine(ctx, shape, { wall: 4 });

      // Air pressure arrows: on the sides they cancel, on the front they push back,
      // and at the exit there are none.
      const len = 6 + 30 * fraction;
      if (fraction > 0.004) {
        const color = alpha(STAGE.ox, 0.35 + 0.65 * Math.sqrt(fraction));
        for (let i = 0; i <= 5; i++) {
          const x = shape.x + 6 + ((exit - shape.x - 12) * i) / 5;
          const r = engineRadius(shape, x) + 8;
          arrow(ctx, x, cy - r - len, x, cy - r, color, 2);
          arrow(ctx, x, cy + r + len, x, cy + r, color, 2);
        }
        for (const dy of [-12, 0, 12]) arrow(ctx, shape.x - 8 - len, cy + dy, shape.x - 8, cy + dy, color, 2);
      }
      // The missing patch.
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = STAGE.soft;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(exit + 5, cy - shape.exitRadius);
      ctx.lineTo(exit + 5, cy + shape.exitRadius);
      ctx.stroke();
      ctx.restore();
      label(ctx, 'air cannot', exit + 12, cy - 8, { color: STAGE.ink, size: 11 });
      label(ctx, 'press here', exit + 12, cy + 7, { color: STAGE.ink, size: 11 });
      label(ctx, fraction > 0.004 ? 'air pressure' : 'no air left', shape.x - 8, cy - 26, { color: STAGE.ox, size: 12, align: 'right' });

      // Net forces.
      const thrust = thrustInAir(vacuumThrust, exitArea, pressure);
      const top = narrow ? 22 : 30;
      const left = narrow ? 14 : 24;
      const reach = 40 + 60 * ((thrust - 0.85 * seaLevelThrust) / (vacuumThrust - 0.85 * seaLevelThrust));
      arrow(ctx, left + reach, top, left, top, STAGE.ok, 3);
      label(ctx, `thrust ${fixed(thrust / 1e6, 2)} MN`, left + reach + 10, top + 4, { color: STAGE.ok, size: 13 });

      // The graph.
      const rect = narrow ? { x: 6, y: sceneH + 4, w: w - 12, h: h - sceneH - 8 } : { x: sceneW + 4, y: 14, w: w - sceneW - 18, h: h - 28 };
      drawPlot(ctx, rect, {
        xLabel: 'altitude (km)',
        yLabel: 'thrust (MN)',
        xRange: [0, 60],
        yRange: [6.6, 7.9],
        series: [{ points: curve, color: STAGE.hot, width: 2.5 }],
        marker: { x: altitude / 1000, color: STAGE.ink, dots: true },
        hLines: [{ y: vacuumThrust / 1e6, color: STAGE.soft, label: 'in vacuum' }],
        compact: narrow,
      });
    },
  });
  show();
}

// ------------------------------------------------------- figures in the running text
{
  const set = (name: string, text: string) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-fact="${name}"]`)) element.textContent = text;
  };
  set('f1-thrust', `${fixed(F1.seaLevelThrust / 1e6, 2)} MN`);
  set('f1-vacuum', `${fixed(F1.vacuumThrust / 1e6, 2)} MN`);
  set('f1-speed', `${fixed(F1.exhaustSpeed / 1000, 1)} km/s`);
  set('f1-flow', `${fixed(F1.massFlow / 1000, 1)} tonnes`);
  set('f1-check', `${fixed((F1.massFlow * F1.exhaustSpeed) / 1e6, 2)} MN`);
  set('j2-thrust', `${fixed(J2.thrust / 1000, 0)} kN`);
  set('j2-flow', `${fixed(J2.massFlow, 0)} kg`);
  set('j2-speed', `${fixed(J2.exhaustSpeed / 1000, 1)} km/s`);
  const gain = F1.vacuumThrust - F1.seaLevelThrust;
  set('air-gain', `${fixed(gain / 1e6, 2)} MN`);
  set('air-percent', `${fixed((100 * gain) / F1.seaLevelThrust, 0)}%`);
  set('air-area', `${fixed(F1.exitArea, 1)} m²`);
  set('air-diameter', `${fixed(2 * Math.sqrt(F1.exitArea / Math.PI), 2)} m`);
  set('f1-width', `${fixed(F1.width, 2)} m`);
}
