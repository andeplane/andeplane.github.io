/**
 * Drawing a to-scale Earth on a canvas, seen from above the launch plane, with a camera
 * that can follow a flight from the pad out to the whole planet. Used by chapters 11
 * and 12. World coordinates are metres from Earth's centre; the pad is at (0, R_E) and
 * east is +x, so the launch goes up and to the right.
 */
import { standardAtmosphere } from '../../physics/atmosphere.ts';
import { R_EARTH, RHO_SEA_LEVEL } from '../../physics/constants.ts';
import { STAGE, alpha } from '../../ui/palette.ts';

/** Colours of the planet, not used for anything else. */
export const EARTH = {
  ground: '#1d2f3b',
  limb: '#4f6b7c',
  air: '#7fa6bf',
} as const;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where the camera looks (world metres) and how many pixels a metre is. */
export interface Camera {
  cx: number;
  cy: number;
  scale: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export const emptyBounds = (): Bounds => ({ minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });

export function grow(b: Bounds, x: number, y: number): void {
  if (x < b.minX) b.minX = x;
  if (x > b.maxX) b.maxX = x;
  if (y < b.minY) b.minY = y;
  if (y > b.maxY) b.maxY = y;
}

/** A camera that shows the bounds inside the rect with a margin, never closer than `minSpan` metres across. */
export function fit(b: Bounds, rect: Rect, options: { margin?: number; minSpan?: number } = {}): Camera {
  const margin = options.margin ?? 0.12;
  const minSpan = options.minSpan ?? 50e3;
  let w = Math.max(b.maxX - b.minX, 1);
  let h = Math.max(b.maxY - b.minY, 1);
  const cx = (b.maxX + b.minX) / 2;
  const cy = (b.maxY + b.minY) / 2;
  w = Math.max(w, minSpan);
  h = Math.max(h, minSpan * (rect.h / rect.w));
  const scale = Math.min((rect.w * (1 - 2 * margin)) / w, (rect.h * (1 - 2 * margin)) / h);
  return { cx, cy, scale };
}

/** The whole Earth, plus room out to `radius` from the centre. */
export function wholeEarth(rect: Rect, radius = R_EARTH * 1.12): Camera {
  return { cx: 0, cy: 0, scale: Math.min(rect.w, rect.h) / (2 * radius) };
}

/** Move a camera toward a target; `rate` is the fraction of the way covered per second. */
export function ease(current: Camera, target: Camera, dt: number, rate = 3): Camera {
  const k = 1 - Math.exp(-rate * dt);
  const logScale = Math.log(current.scale) + (Math.log(target.scale) - Math.log(current.scale)) * k;
  return { cx: current.cx + (target.cx - current.cx) * k, cy: current.cy + (target.cy - current.cy) * k, scale: Math.exp(logScale) };
}

export const near = (a: Camera, b: Camera): boolean =>
  Math.abs(Math.log(a.scale / b.scale)) < 0.002 && Math.hypot(a.cx - b.cx, a.cy - b.cy) * b.scale < 0.3;

/** World to canvas. */
export function projector(camera: Camera, rect: Rect): (x: number, y: number) => [number, number] {
  const ox = rect.x + rect.w / 2;
  const oy = rect.y + rect.h / 2;
  return (x, y) => [ox + (x - camera.cx) * camera.scale, oy - (y - camera.cy) * camera.scale];
}

/**
 * The Earth and its air, to scale. The air is drawn as a haze whose strength follows the
 * density of the standard atmosphere, fading out by 100 km.
 */
export function drawEarth(ctx: CanvasRenderingContext2D, camera: Camera, rect: Rect): void {
  const to = projector(camera, rect);
  const [cx, cy] = to(0, 0);
  const radius = R_EARTH * camera.scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  // Air: a radial gradient from the ground to 100 km.
  const top = (R_EARTH + 100e3) * camera.scale;
  if (top - radius > 0.6) {
    const gradient = ctx.createRadialGradient(cx, cy, radius, cx, cy, top);
    for (const km of [0, 5, 10, 20, 35, 60, 100]) {
      const density = standardAtmosphere(km * 1000).density / RHO_SEA_LEVEL;
      gradient.addColorStop(km / 100, alpha(EARTH.air, 0.05 + 0.4 * Math.pow(density, 0.45) * (km < 100 ? 1 : 0)));
    }
    gradient.addColorStop(1, alpha(EARTH.air, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, top, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = alpha(EARTH.air, 0.5);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 0.8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = EARTH.ground;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = EARTH.limb;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

/** A dashed circle at a height above the surface, such as the target orbit. */
export function drawHeightRing(ctx: CanvasRenderingContext2D, camera: Camera, rect: Rect, altitude: number, color: string): void {
  const to = projector(camera, rect);
  const [cx, cy] = to(0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, (R_EARTH + altitude) * camera.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** A polyline in world coordinates. */
export function drawPath(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  rect: Rect,
  points: ArrayLike<[number, number]> | [number, number][],
  options: { color: string; width?: number; dash?: number[] },
): void {
  if (points.length < 2) return;
  const to = projector(camera, rect);
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.strokeStyle = options.color;
  ctx.lineWidth = options.width ?? 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (options.dash) ctx.setLineDash(options.dash);
  ctx.beginPath();
  for (let i = 0; i < points.length; i++) {
    const [x, y] = to(points[i][0], points[i][1]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

/** A small rocket (not to scale) at a canvas point, nose along (dx, dy) in world axes, with a flame when burning. */
export function drawRocket(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, burning: boolean, size = 11): void {
  const angle = Math.atan2(-dy, dx); // canvas y is down
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (burning) {
    ctx.fillStyle = STAGE.hot;
    ctx.beginPath();
    ctx.moveTo(-size * 0.55, -size * 0.22);
    ctx.lineTo(-size * 1.6, 0);
    ctx.lineTo(-size * 0.55, size * 0.22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = STAGE.ink;
  ctx.strokeStyle = STAGE.bg;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(size * 0.75, 0);
  ctx.lineTo(-size * 0.55, -size * 0.32);
  ctx.lineTo(-size * 0.55, size * 0.32);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** A label in a rect, nudged to stay inside it. */
export function clampLabel(x: number, y: number, rect: Rect, width: number, pad = 6): [number, number] {
  return [Math.min(Math.max(x, rect.x + pad), rect.x + rect.w - width - pad), Math.min(Math.max(y, rect.y + 14), rect.y + rect.h - pad)];
}
