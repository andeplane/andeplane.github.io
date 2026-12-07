/**
 * Drawing a nozzle and its plume on a stage canvas, flow from left to right. A caller
 * that wants the engine pointing down rotates the context first; nothing here draws text.
 *
 * Contour lengths are in throat radii (see model.ts). A `Frame` maps them to pixels: x
 * along the axis and r across it, each with its own scale, so a figure may stretch the
 * length to fit (experiment 4.1 says so when it does).
 */
import { arrow } from '../../ui/art.ts';
import { clamp } from '../../ui/format.ts';
import { STAGE, alpha, heat } from '../../ui/palette.ts';
import type { Contour } from './model.ts';

export interface Frame {
  /** Pixel x of the injector face (contour x = 0). */
  left: number;
  /** Pixel y of the axis. */
  axis: number;
  /** Pixels per throat radius along the axis. */
  sx: number;
  /** Pixels per throat radius across it. */
  sy: number;
}

export const px = (frame: Frame, x: number): number => frame.left + x * frame.sx;

/** Traces the flow passage from the injector face to `until` (contour units) as the current path. */
export function passagePath(ctx: CanvasRenderingContext2D, shape: Contour, frame: Frame, until = shape.exitX): void {
  const end = Math.min(until, shape.exitX);
  const steps = 90;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const x = (end * i) / steps;
    const y = frame.axis - shape.radius(x) * frame.sy;
    if (i === 0) ctx.moveTo(px(frame, x), y);
    else ctx.lineTo(px(frame, x), y);
  }
  for (let i = steps; i >= 0; i--) {
    const x = (end * i) / steps;
    ctx.lineTo(px(frame, x), frame.axis + shape.radius(x) * frame.sy);
  }
  ctx.closePath();
}

/**
 * Fills the passage up to `until` with the gas coloured by its temperature: `temperatureAt`
 * gives kelvin at a contour x.
 */
export function fillGas(ctx: CanvasRenderingContext2D, shape: Contour, frame: Frame, temperatureAt: (x: number) => number, until = shape.exitX, strength = 0.42): void {
  const end = Math.min(until, shape.exitX);
  const x0 = px(frame, 0);
  const x1 = px(frame, end);
  if (x1 - x0 < 1) return;
  const gradient = ctx.createLinearGradient(x0, 0, x1, 0);
  const stops = 12;
  for (let i = 0; i <= stops; i++) {
    const x = (end * i) / stops;
    gradient.addColorStop(i / stops, colorWithAlpha(heat(temperatureAt(x)), strength));
  }
  passagePath(ctx, shape, frame, end);
  ctx.fillStyle = gradient;
  ctx.fill();
}

/** `rgb(r, g, b)` from `heat()` with an alpha. */
export function colorWithAlpha(rgb: string, a: number): string {
  return rgb.replace('rgb(', 'rgba(').replace(')', `, ${a})`);
}

/** The metal walls of the passage, open at the exit. A stretch of wall can be marked (where the flow has left it). */
export function drawWalls(
  ctx: CanvasRenderingContext2D,
  shape: Contour,
  frame: Frame,
  options: { wall?: number; color?: string; markFrom?: number; markColor?: string } = {},
): void {
  const wall = options.wall ?? 3;
  const steps = 120;
  const side = (sign: 1 | -1, from: number, to: number, color: string) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const x = from + ((to - from) * i) / steps;
      const y = frame.axis + sign * (shape.radius(x) * frame.sy + wall / 2);
      if (i === 0) ctx.moveTo(px(frame, x), y);
      else ctx.lineTo(px(frame, x), y);
    }
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ctx.save();
  ctx.lineWidth = wall;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  // The closed end of the chamber.
  ctx.strokeStyle = options.color ?? STAGE.metalLight;
  ctx.beginPath();
  ctx.moveTo(px(frame, 0) - wall / 2, frame.axis - shape.radius(0) * frame.sy - wall);
  ctx.lineTo(px(frame, 0) - wall / 2, frame.axis + shape.radius(0) * frame.sy + wall);
  ctx.stroke();
  const markFrom = options.markFrom ?? shape.exitX;
  const color = options.color ?? STAGE.metalLight;
  for (const sign of [1, -1] as const) {
    side(sign, 0, markFrom, color);
    if (markFrom < shape.exitX) side(sign, markFrom, shape.exitX, options.markColor ?? STAGE.bad);
  }
  ctx.restore();
}

/** Contour x at which the passage reaches an area ratio downstream of the throat. */
export function xOfAreaRatio(shape: Contour, ratio: number, throatX: number): number {
  if (ratio <= 1) return throatX;
  if (ratio >= shape.exitRatio) return shape.exitX;
  let low = throatX;
  let high = shape.exitX;
  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    const r = shape.radius(mid);
    if (r * r < ratio) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export interface PlumeOptions {
  /** Pixel x where the jet leaves (the exit plane). */
  x: number;
  /** Pixel y of the axis. */
  axis: number;
  /** Jet radius where it leaves, px. */
  radius: number;
  /** Exit pressure over outside pressure (Infinity in vacuum). */
  mismatch: number;
  /** How far the plume may reach, px. */
  length: number;
  /** Exit temperature, K, for the colour of the gas. */
  exitTemperature: number;
  /** Draw the arrows of the air squeezing the jet, or of the jet pushing out. */
  arrows?: boolean;
  /** Smallest drawing: fewer details. */
  small?: boolean;
  /** Widest half-angle of a fanning plume, degrees (default 60). */
  maxAngle?: number;
}

/**
 * A plume drawn from the pressure mismatch alone. It is a picture, not a solution of the
 * jet: pinched with bright shock diamonds when over-expanded, a straight column when
 * matched, bulging and then (in thin air) fanning out when under-expanded.
 */
export function drawPlume(ctx: CanvasRenderingContext2D, options: PlumeOptions): void {
  const { x, axis, radius: r0, length } = options;
  const q = options.mismatch;
  const vacuumLike = !Number.isFinite(q) || q > 40;
  const log = Number.isFinite(q) ? Math.log(q) : 10;
  // Fan angle for a strongly under-expanded jet: grows with the mismatch.
  const fan = clamp((log - Math.log(4)) / (Math.log(400) - Math.log(4)), 0, 1);
  // Size of the pressure adjustment for the shock-cell part.
  const swing = clamp(Math.abs(log) * 0.55, 0, 0.55);
  const adapted = q < 1 ? 1 - swing : 1 + swing * 0.45;
  const cell = Math.max(10, r0 * 2.3);
  const decay = cell * 2.6;

  const boundary = (s: number): number => {
    const cellular = r0 * (adapted + (1 - adapted) * Math.cos((2 * Math.PI * s) / cell) * Math.exp(-s / decay));
    const spread = r0 + s * Math.tan((8 + ((options.maxAngle ?? 60) - 8) * fan) * (Math.PI / 180));
    const grow = 1 + (s / length) * 0.25;
    return (fan > 0 ? cellular * (1 - fan) + spread * fan : cellular) * grow;
  };

  const steps = 80;
  const gas = heat(options.exitTemperature + 250);
  const gradient = ctx.createLinearGradient(x, 0, x + length, 0);
  const strength = vacuumLike ? 0.42 : 0.6;
  gradient.addColorStop(0, colorWithAlpha(gas, strength));
  gradient.addColorStop(0.55, colorWithAlpha(gas, strength * 0.35));
  gradient.addColorStop(1, colorWithAlpha(gas, 0));
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const s = (length * i) / steps;
    if (i === 0) ctx.moveTo(x, axis - boundary(s));
    else ctx.lineTo(x + s, axis - boundary(s));
  }
  for (let i = steps; i >= 0; i--) {
    const s = (length * i) / steps;
    ctx.lineTo(x + s, axis + boundary(s));
  }
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Shock diamonds where the jet is squeezed back up to pressure. The gas is reheated
  // there and glows. Bright when the mismatch is moderate, gone when matched or in vacuum.
  const show = clamp(Math.abs(log) / 0.35, 0, 1) * (1 - fan);
  if (show > 0.05) {
    const first = q < 1 ? 0.5 : 1;
    const count = options.small ? 3 : 5;
    for (let k = 0; k < count; k++) {
      const centre = (first + k) * cell;
      if (centre > length * 0.95) break;
      const fade = show * Math.exp(-(centre / decay) * 0.9);
      if (fade < 0.04) break;
      const half = cell * 0.32;
      const height = boundary(centre) * 0.5;
      const glow = heat(options.exitTemperature + 900 * fade);
      ctx.fillStyle = colorWithAlpha(glow, 0.85 * fade);
      ctx.beginPath();
      ctx.moveTo(x + centre - half, axis);
      ctx.lineTo(x + centre, axis - height);
      ctx.lineTo(x + centre + half, axis);
      ctx.lineTo(x + centre, axis + height);
      ctx.closePath();
      ctx.fill();
      // The oblique shocks that make the cell: faint lines from the jet edge to the axis.
      if (!options.small) {
        ctx.strokeStyle = colorWithAlpha(glow, 0.35 * fade);
        ctx.lineWidth = 1;
        const start = centre - cell * 0.5;
        ctx.beginPath();
        ctx.moveTo(x + Math.max(0, start), axis - boundary(Math.max(0, start)));
        ctx.lineTo(x + centre - half, axis);
        ctx.lineTo(x + Math.max(0, start), axis + boundary(Math.max(0, start)));
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // What the air does to the jet just outside the exit.
  if (options.arrows && Number.isFinite(q) && Math.abs(log) > Math.log(1.05)) {
    const s = cell * (q < 1 ? 0.28 : 0.4);
    const edge = boundary(s);
    const len = clamp(8 + 10 * Math.abs(log), 10, 22);
    if (q < 1) {
      for (const sign of [-1, 1]) arrow(ctx, x + s, axis + sign * (edge + len + 5), x + s, axis + sign * (edge + 3), STAGE.ox, 2);
    } else {
      for (const sign of [-1, 1]) arrow(ctx, x + s, axis + sign * (edge - 2), x + s, axis + sign * (edge + len), STAGE.hot, 2);
    }
  }
}

/** Small curling arrows for air drawn back into a separated nozzle. */
export function drawRecirculation(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, clockwise: boolean): void {
  if (size < 3) return;
  ctx.save();
  ctx.strokeStyle = alpha(STAGE.ox, 0.9);
  ctx.fillStyle = alpha(STAGE.ox, 0.9);
  ctx.lineWidth = 1.5;
  const start = clockwise ? -Math.PI * 0.9 : Math.PI * 0.1;
  const end = start + Math.PI * 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, size, start, end, false);
  ctx.stroke();
  // Arrow head at the end of the arc.
  const ex = cx + size * Math.cos(end);
  const ey = cy + size * Math.sin(end);
  const tangent = end + Math.PI / 2;
  const head = Math.max(3, size * 0.55);
  ctx.beginPath();
  ctx.moveTo(ex + Math.cos(tangent) * head * 0.6, ey + Math.sin(tangent) * head * 0.6);
  ctx.lineTo(ex + Math.cos(tangent + 2.4) * head * 0.6, ey + Math.sin(tangent + 2.4) * head * 0.6);
  ctx.lineTo(ex + Math.cos(tangent - 2.4) * head * 0.6, ey + Math.sin(tangent - 2.4) * head * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
