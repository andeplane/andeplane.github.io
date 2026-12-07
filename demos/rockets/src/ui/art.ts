/**
 * Drawing helpers shared by the plates: arrows, labels, and a rocket engine outline.
 * All coordinates are CSS pixels on a stage canvas.
 */
import { FONT, STAGE } from './palette.ts';

/** A straight arrow from (x0, y0) to (x1, y1). Draws nothing if shorter than 2 px. */
export function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, width = 2): void {
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length < 2) return;
  const head = Math.min(9, Math.max(4, length * 0.45));
  const angle = Math.atan2(y1 - y0, x1 - x0);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - Math.cos(angle) * head * 0.8, y1 - Math.sin(angle) * head * 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(angle - 0.42) * head, y1 - Math.sin(angle - 0.42) * head);
  ctx.lineTo(x1 - Math.cos(angle + 0.42) * head, y1 - Math.sin(angle + 0.42) * head);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export interface LabelOptions {
  color?: string;
  size?: number;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  mono?: boolean;
  bold?: boolean;
  /** Paint a patch of the stage background behind the text so lines do not cross it. */
  backed?: boolean;
}

/** Text on the stage. Never smaller than 11 px: it has to be readable on a phone. */
export function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, options: LabelOptions = {}): void {
  const size = Math.max(11, options.size ?? 12);
  ctx.save();
  ctx.font = `${options.bold ? '700 ' : ''}${size}px ${options.mono ? FONT.mono : FONT.sans}`;
  ctx.textAlign = options.align ?? 'left';
  ctx.textBaseline = options.baseline ?? 'alphabetic';
  if (options.backed) {
    const metrics = ctx.measureText(text);
    const w = metrics.width + 8;
    const left = ctx.textAlign === 'center' ? x - w / 2 : ctx.textAlign === 'right' || ctx.textAlign === 'end' ? x - w + 4 : x - 4;
    const top = ctx.textBaseline === 'middle' ? y - size * 0.7 : ctx.textBaseline === 'top' ? y - 2 : y - size;
    ctx.fillStyle = STAGE.bg;
    ctx.fillRect(left, top, w, size * 1.4);
  }
  ctx.fillStyle = options.color ?? STAGE.ink;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export interface EngineShape {
  /** x of the injector face (the closed end of the chamber). */
  x: number;
  /** y of the centre line. */
  y: number;
  /** Chamber length, radius; throat radius; nozzle length; exit radius. Pixels. */
  chamberLength: number;
  chamberRadius: number;
  throatRadius: number;
  nozzleLength: number;
  exitRadius: number;
}

/** x positions of the throat and the exit plane of an engine drawn with `engineOutline`. */
export function engineStations(shape: EngineShape): { throat: number; exit: number } {
  const throat = shape.x + shape.chamberLength + shape.chamberRadius * 0.9;
  return { throat, exit: throat + shape.nozzleLength };
}

/**
 * Inner radius of the engine's flow passage at a given x: the chamber, the convergent
 * part, the throat, and a parabolic bell. Useful for drawing gas inside the engine.
 */
export function engineRadius(shape: EngineShape, x: number): number {
  const { throat, exit } = engineStations(shape);
  const chamberEnd = shape.x + shape.chamberLength;
  if (x <= chamberEnd) return shape.chamberRadius;
  if (x <= throat) {
    const t = (x - chamberEnd) / (throat - chamberEnd);
    const s = (1 - Math.cos(Math.PI * t)) / 2;
    return shape.chamberRadius + (shape.throatRadius - shape.chamberRadius) * s;
  }
  const t = Math.min(1, (x - throat) / (exit - throat));
  // A bell: steep just after the throat, flattening toward the exit.
  return shape.throatRadius + (shape.exitRadius - shape.throatRadius) * (1 - Math.pow(1 - t, 1.9));
}

/** Traces the closed outline of the flow passage (both walls) as the current path. */
export function engineOutline(ctx: CanvasRenderingContext2D, shape: EngineShape): void {
  const { exit } = engineStations(shape);
  const steps = 48;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const x = shape.x + ((exit - shape.x) * i) / steps;
    const r = engineRadius(shape, x);
    if (i === 0) ctx.moveTo(x, shape.y - r);
    else ctx.lineTo(x, shape.y - r);
  }
  for (let i = steps; i >= 0; i--) {
    const x = shape.x + ((exit - shape.x) * i) / steps;
    ctx.lineTo(x, shape.y + engineRadius(shape, x));
  }
  ctx.closePath();
}

/** Draws the engine as a metal shell: walls of a given thickness around the flow passage, open at the exit. */
export function drawEngine(ctx: CanvasRenderingContext2D, shape: EngineShape, options: { wall?: number; color?: string } = {}): void {
  const wall = options.wall ?? 4;
  const { exit } = engineStations(shape);
  const steps = 48;
  ctx.save();
  ctx.strokeStyle = options.color ?? STAGE.metalLight;
  ctx.lineWidth = wall;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.beginPath();
  for (let i = steps; i >= 0; i--) {
    const x = shape.x + ((exit - shape.x) * i) / steps;
    const r = engineRadius(shape, x) + wall / 2;
    if (i === steps) ctx.moveTo(x, shape.y - r);
    else ctx.lineTo(x, shape.y - r);
  }
  for (let i = 0; i <= steps; i++) {
    const x = shape.x + ((exit - shape.x) * i) / steps;
    ctx.lineTo(x, shape.y + engineRadius(shape, x) + wall / 2);
  }
  ctx.stroke();
  ctx.restore();
}
