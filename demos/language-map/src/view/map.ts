/**
 * The world map: a canvas that fills each country with its shade, with pan, pinch and
 * wheel zoom, keyboard control, tap to pick a country and a hover tooltip for mice.
 *
 * Countries are Path2D objects in a fixed world space (see geometry.ts); a frame is one
 * transform plus fills, so panning stays smooth on a phone.
 */
import { type MapPalette, type Shade, SHADE_NONE, shadeColor } from '../ui/scale.ts';
import { el, prefersReducedMotion } from './dom.ts';
import type { MapFeature, MapGeometry } from './geometry.ts';

export interface MapTip {
  readonly title: string;
  /** Value first, then what it is: "44%", "closest: Swedish". */
  readonly value: string | null;
  readonly text: string;
}

export interface MapHandlers {
  /** A tap or click: the country code (null for a feature without one), or nothing hit. */
  onPick(hit: { code: string | null; name: string } | null): void;
  /** Tooltip content for a hovered feature. */
  tipFor(code: string | null, name: string): MapTip;
  /** True when the map is pinned beside the rail: the plain mouse wheel then zooms. */
  wheelZooms(): boolean;
}

const MAX_ZOOM = 80;
const TAP_SLOP = 7;
/** A feature smaller than this on screen is picked by a near miss too. */
const SMALL_ON_SCREEN = 30;
const NEAR_MISS = 18;

interface View {
  /** Zoom relative to the resting view. */
  k: number;
  /** World coordinates at the centre of the viewport. */
  cx: number;
  cy: number;
}

export class MapView {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly hitCtx: CanvasRenderingContext2D;
  private readonly tip: HTMLElement;
  private readonly handlers: MapHandlers;

  private geometry: MapGeometry | null = null;
  private palette: MapPalette;
  private hatch: CanvasPattern | null = null;
  private shades = new Map<string, Shade>();
  private focused = new Set<string>();
  private hovered: MapFeature | null = null;

  private width = 0;
  private height = 0;
  private dpr = 1;
  private view: View = { k: 1, cx: 0, cy: 0 };
  private frame = 0;
  private tween = 0;

  private readonly pointers = new Map<number, { x: number; y: number }>();
  private dragMoved = false;
  private dragTotal = 0;
  private pinchDistance = 0;

  /** Called after every change of zoom, so the buttons can enable and disable. */
  onViewChange: ((state: { atHome: boolean; atMax: boolean }) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, tip: HTMLElement, palette: MapPalette, handlers: MapHandlers) {
    this.canvas = canvas;
    this.tip = tip;
    this.palette = palette;
    this.handlers = handlers;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.hitCtx = document.createElement('canvas').getContext('2d')!;

    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();

    canvas.addEventListener('pointerdown', (event) => this.pointerDown(event));
    canvas.addEventListener('pointermove', (event) => this.pointerMove(event));
    canvas.addEventListener('pointerup', (event) => this.pointerUp(event));
    canvas.addEventListener('pointercancel', (event) => this.pointerUp(event));
    // Picking happens on `click`, not on pointerup: a detail that opens under the finger
    // on pointerup would receive the click that the browser sends afterwards.
    canvas.addEventListener('click', (event) => this.click(event));
    canvas.addEventListener('pointerleave', () => this.setHover(null));
    canvas.addEventListener('wheel', (event) => this.wheel(event), { passive: false });
    canvas.addEventListener('keydown', (event) => this.key(event));
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  // ------------------------------------------------------------------ inputs

  setGeometry(geometry: MapGeometry): void {
    this.geometry = geometry;
    this.view = { k: 1, cx: geometry.width / 2, cy: geometry.height / 2 };
    this.clampView();
    this.changed();
  }

  setPalette(palette: MapPalette): void {
    this.palette = palette;
    this.hatch = null;
    this.draw();
  }

  /** The shade of every country code; codes that are missing are drawn as "no data". */
  setShades(shades: Map<string, Shade>): void {
    this.shades = shades;
    this.schedule();
  }

  /** Country codes drawn with the focus outline. */
  setFocus(codes: Iterable<string>): void {
    this.focused = new Set(codes);
    this.schedule();
  }

  zoomBy(factor: number): void {
    this.animateTo({ ...this.view, k: this.view.k * factor });
  }

  reset(): void {
    if (!this.geometry) return;
    this.animateTo({ k: 1, cx: this.geometry.width / 2, cy: this.geometry.height / 2 });
  }

  /** Bring a country into view, zoomed so that it is easy to see and to tap. */
  frameCountry(code: string, animate = true): void {
    const feature = this.largestFeature(code);
    if (!feature || !this.geometry) return;
    const base = this.baseScale();
    const size = Math.max(feature.x1 - feature.x0, feature.y1 - feature.y0, 0.5);
    const wanted = (Math.min(this.width, this.height) * 0.3) / (size * base);
    const target = { k: Math.min(Math.max(wanted, 1), 24), cx: feature.cx, cy: feature.cy };
    if (animate) this.animateTo(target);
    else {
      this.view = target;
      this.clampView();
      this.changed();
    }
  }

  /** Viewport coordinates of a point inside a country, or null when it is not on the map. */
  clientPointFor(code: string): { x: number; y: number; visible: boolean } | null {
    const feature = this.largestFeature(code);
    if (!feature) return null;
    const rect = this.canvas.getBoundingClientRect();
    const scale = this.scale();
    const x = (feature.cx - this.view.cx) * scale + this.width / 2;
    const y = (feature.cy - this.view.cy) * scale + this.height / 2;
    return {
      x: rect.left + x,
      y: rect.top + y,
      visible: x >= 0 && y >= 0 && x <= this.width && y <= this.height,
    };
  }

  get zoom(): number {
    return this.view.k;
  }

  /** Time of the last frame in milliseconds, for the performance check in review. */
  lastFrameMs = 0;

  // ---------------------------------------------------------------- geometry

  private largestFeature(code: string): MapFeature | null {
    let best: MapFeature | null = null;
    let bestArea = -1;
    for (const feature of this.geometry?.features ?? []) {
      if (feature.code !== code) continue;
      const area = (feature.x1 - feature.x0) * (feature.y1 - feature.y0);
      if (area > bestArea) {
        best = feature;
        bestArea = area;
      }
    }
    return best;
  }

  /** Screen pixels per world unit at k = 1: the whole map fitted into the viewport. */
  private baseScale(): number {
    const geometry = this.geometry;
    if (!geometry || this.width === 0 || this.height === 0) return 1;
    return Math.min(this.width / geometry.width, this.height / geometry.height);
  }

  private scale(): number {
    return this.baseScale() * this.view.k;
  }

  private clampView(): void {
    const geometry = this.geometry;
    if (!geometry) return;
    const view = this.view;
    view.k = Math.min(Math.max(view.k, 1), MAX_ZOOM);
    const scale = this.scale();
    const halfW = this.width / (2 * scale);
    const halfH = this.height / (2 * scale);
    view.cx = halfW * 2 >= geometry.width ? geometry.width / 2 : Math.min(Math.max(view.cx, halfW), geometry.width - halfW);
    view.cy = halfH * 2 >= geometry.height ? geometry.height / 2 : Math.min(Math.max(view.cy, halfH), geometry.height - halfH);
  }

  private changed(): void {
    const zoomed = this.view.k > 1.001;
    this.canvas.classList.toggle('zoomed', zoomed);
    this.onViewChange?.({ atHome: this.isHome(), atMax: this.view.k >= MAX_ZOOM - 0.001 });
    this.schedule();
  }

  private isHome(): boolean {
    const geometry = this.geometry;
    if (!geometry) return true;
    return (
      this.view.k <= 1.001 &&
      Math.abs(this.view.cx - geometry.width / 2) < 0.5 &&
      Math.abs(this.view.cy - geometry.height / 2) < 0.5
    );
  }

  private zoomAt(x: number, y: number, k: number): void {
    const before = this.scale();
    const worldX = this.view.cx + (x - this.width / 2) / before;
    const worldY = this.view.cy + (y - this.height / 2) / before;
    this.view.k = Math.min(Math.max(k, 1), MAX_ZOOM);
    const after = this.scale();
    this.view.cx = worldX - (x - this.width / 2) / after;
    this.view.cy = worldY - (y - this.height / 2) / after;
    this.clampView();
    this.changed();
  }

  private panBy(dx: number, dy: number): void {
    const scale = this.scale();
    this.view.cx -= dx / scale;
    this.view.cy -= dy / scale;
    this.clampView();
    this.changed();
  }

  private animateTo(target: View): void {
    cancelAnimationFrame(this.tween);
    const from = { ...this.view };
    const to = { ...target, k: Math.min(Math.max(target.k, 1), MAX_ZOOM) };
    if (prefersReducedMotion()) {
      this.view = to;
      this.clampView();
      this.changed();
      return;
    }
    const start = performance.now();
    const duration = 240;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      // Zoom is multiplicative, so interpolate its logarithm.
      this.view = {
        k: Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * eased),
        cx: from.cx + (to.cx - from.cx) * eased,
        cy: from.cy + (to.cy - from.cy) * eased,
      };
      this.clampView();
      this.changed();
      if (t < 1) this.tween = requestAnimationFrame(step);
    };
    this.tween = requestAnimationFrame(step);
  }

  // ----------------------------------------------------------------- drawing

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    // Two device pixels per CSS pixel is as sharp as a map needs; a 3x phone would
    // otherwise fill more than twice the pixels on every frame of a pan.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(rect.width);
    const height = Math.round(rect.height);
    if (width === this.width && height === this.height && dpr === this.dpr) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
    this.hatch = null;
    this.clampView();
    // Draw at once: a resized canvas is blank, and waiting a frame would flash.
    this.draw();
    this.onViewChange?.({ atHome: this.isHome(), atMax: this.view.k >= MAX_ZOOM - 0.001 });
  }

  private schedule(): void {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  }

  private hatchPattern(): CanvasPattern | null {
    if (this.hatch) return this.hatch;
    const size = Math.round(7 * this.dpr);
    const tile = document.createElement('canvas');
    tile.width = size;
    tile.height = size;
    const t = tile.getContext('2d')!;
    t.strokeStyle = this.palette.noDataHatch;
    t.lineWidth = Math.max(1, this.dpr);
    t.lineCap = 'square';
    t.beginPath();
    for (const offset of [-size, 0, size]) {
      t.moveTo(offset, size);
      t.lineTo(offset + size, 0);
    }
    t.stroke();
    this.hatch = this.ctx.createPattern(tile, 'repeat');
    return this.hatch;
  }

  private shadeOf(feature: MapFeature): Shade {
    return (feature.code && this.shades.get(feature.code)) || SHADE_NONE;
  }

  private draw(): void {
    const started = performance.now();
    const { ctx, dpr, width, height, palette } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const geometry = this.geometry;
    if (!geometry || width === 0 || height === 0) return;

    const scale = this.scale();
    const pixel = scale * dpr;
    const tx = (width / 2 - this.view.cx * scale) * dpr;
    const ty = (height / 2 - this.view.cy * scale) * dpr;
    ctx.setTransform(pixel, 0, 0, pixel, tx, ty);
    ctx.lineJoin = 'round';

    // Graticule and the edge of the world, very quiet.
    ctx.lineWidth = 1 / scale;
    ctx.strokeStyle = palette.graticule;
    ctx.stroke(geometry.graticule);
    ctx.stroke(geometry.sphere);

    // Only what is in view.
    const left = this.view.cx - width / (2 * scale);
    const right = this.view.cx + width / (2 * scale);
    const top = this.view.cy - height / (2 * scale);
    const bottom = this.view.cy + height / (2 * scale);
    const inView = (box: { x0: number; y0: number; x1: number; y1: number }) =>
      box.x1 >= left && box.x0 <= right && box.y1 >= top && box.y0 <= bottom;
    // Shapes at the level of detail of this zoom (see geometry.ts).
    const level = geometry.levelFor(scale);

    const byColor = new Map<string, Path2D[]>();
    const noData: Path2D[] = [];
    const selves: Path2D[] = [];
    const focused: Path2D[] = [];
    let hovered: Path2D | null = null;
    geometry.features.forEach((feature, i) => {
      if (!inView(feature)) return;
      const shape = level.paths[i]!;
      const shade = this.shadeOf(feature);
      const color = shadeColor(shade, palette);
      let list = byColor.get(color);
      if (!list) byColor.set(color, (list = []));
      list.push(shape);
      if (shade.kind === 'none') noData.push(shape);
      if (shade.kind === 'self') selves.push(shape);
      if (feature.code && this.focused.has(feature.code)) focused.push(shape);
      else if (feature === this.hovered) hovered = shape;
    });
    for (const [color, list] of byColor) {
      ctx.fillStyle = color;
      for (const shape of list) ctx.fill(shape);
    }

    // "No data" is hatched as well as grey, so it can never pass for "low similarity".
    const hatch = this.hatchPattern();
    if (hatch && noData.length > 0) {
      // Keep the hatch at a constant size on screen, anchored to the land.
      hatch.setTransform(new DOMMatrix([1 / pixel, 0, 0, 1 / pixel, 0, 0]));
      ctx.fillStyle = hatch;
      for (const shape of noData) ctx.fill(shape);
    }

    ctx.lineWidth = Math.min(1, 0.45 + this.view.k * 0.06) / scale;
    ctx.strokeStyle = palette.coast;
    for (const chunk of level.coast) if (inView(chunk)) ctx.stroke(chunk.path);
    ctx.strokeStyle = palette.border;
    for (const chunk of level.borders) if (inView(chunk)) ctx.stroke(chunk.path);

    // Countries that speak the selected language: the far end of the ramp plus an outline.
    // Outlines are thinner at world zoom, where a small country is only a few pixels wide
    // and a full-width outline would turn it into a blot.
    const thin = Math.min(1, 0.4 + this.view.k * 0.1);
    if (selves.length > 0) {
      ctx.lineWidth = (1.25 * thin) / scale;
      ctx.strokeStyle = palette.outline;
      for (const shape of selves) ctx.stroke(shape);
    }
    const ring = (shapes: readonly Path2D[], fullWidth: number) => {
      const widthPx = fullWidth * thin;
      ctx.lineWidth = (widthPx + 2 * thin) / scale;
      ctx.strokeStyle = palette.surface;
      for (const shape of shapes) ctx.stroke(shape);
      ctx.lineWidth = widthPx / scale;
      ctx.strokeStyle = palette.outline;
      for (const shape of shapes) ctx.stroke(shape);
    };
    if (hovered) ring([hovered], 1.5);
    if (focused.length > 0) ring(focused, 2);

    this.lastFrameMs = performance.now() - started;
  }

  // ------------------------------------------------------------- interaction

  private localPoint(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private hit(x: number, y: number): MapFeature | null {
    const geometry = this.geometry;
    if (!geometry) return null;
    const scale = this.scale();
    const worldX = this.view.cx + (x - this.width / 2) / scale;
    const worldY = this.view.cy + (y - this.height / 2) / scale;
    let best: MapFeature | null = null;
    let bestArea = Infinity;
    for (const feature of geometry.features) {
      if (worldX < feature.x0 || worldX > feature.x1 || worldY < feature.y0 || worldY > feature.y1) continue;
      if (!this.hitCtx.isPointInPath(feature.path, worldX, worldY)) continue;
      const area = (feature.x1 - feature.x0) * (feature.y1 - feature.y0);
      if (area < bestArea) {
        best = feature;
        bestArea = area;
      }
    }
    if (best) return best;

    // A near miss on something tiny (Malta, Singapore, Luxembourg) still counts.
    let nearest: MapFeature | null = null;
    let nearestDistance = NEAR_MISS;
    for (const feature of geometry.features) {
      const w = (feature.x1 - feature.x0) * scale;
      const h = (feature.y1 - feature.y0) * scale;
      if (Math.max(w, h) > SMALL_ON_SCREEN) continue;
      const fx = ((feature.x0 + feature.x1) / 2 - this.view.cx) * scale + this.width / 2;
      const fy = ((feature.y0 + feature.y1) / 2 - this.view.cy) * scale + this.height / 2;
      const distance = Math.max(0, Math.hypot(fx - x, fy - y) - Math.max(w, h) / 2);
      if (distance < nearestDistance) {
        nearest = feature;
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  private pointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    cancelAnimationFrame(this.tween);
    this.canvas.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, this.localPoint(event));
    if (this.pointers.size === 1) {
      this.dragMoved = false;
      this.dragTotal = 0;
    } else {
      this.dragMoved = true;
      this.pinchDistance = this.pinchSpan();
    }
    this.setHover(null);
  }

  private pinchSpan(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private pointerMove(event: PointerEvent): void {
    const point = this.localPoint(event);
    const previous = this.pointers.get(event.pointerId);
    if (!previous) {
      if (event.pointerType === 'mouse') this.setHover(this.hit(point.x, point.y), point);
      return;
    }
    this.pointers.set(event.pointerId, point);
    if (this.pointers.size === 1) {
      const dx = point.x - previous.x;
      const dy = point.y - previous.y;
      this.dragTotal += Math.hypot(dx, dy);
      if (!this.dragMoved && this.dragTotal > TAP_SLOP) {
        this.dragMoved = true;
        this.canvas.classList.add('dragging');
      }
      if (this.dragMoved) this.panBy(dx, dy);
      return;
    }
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const midX = (a!.x + b!.x) / 2;
      const midY = (a!.y + b!.y) / 2;
      // The other finger did not move in this event, so the midpoint moved by half.
      this.panBy((point.x - previous.x) / 2, (point.y - previous.y) / 2);
      const span = this.pinchSpan();
      if (this.pinchDistance > 0 && span > 0) this.zoomAt(midX, midY, this.view.k * (span / this.pinchDistance));
      this.pinchDistance = span;
    }
  }

  private pointerUp(event: PointerEvent): void {
    const tracked = this.pointers.delete(event.pointerId);
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    if (!tracked) return;
    if (this.pointers.size === 0) this.canvas.classList.remove('dragging');
    else this.pinchDistance = 0;
  }

  private click(event: MouseEvent): void {
    // A click also ends a mouse drag; only a press that stayed in place picks.
    if (this.dragMoved) return;
    const point = this.localPoint(event);
    const feature = this.hit(point.x, point.y);
    this.handlers.onPick(feature ? { code: feature.code, name: feature.name } : null);
  }

  private wheel(event: WheelEvent): void {
    const pinch = event.ctrlKey || event.metaKey;
    // In the stacked layout the plain wheel scrolls the page; pinch on a trackpad zooms.
    if (!pinch && !this.handlers.wheelZooms()) return;
    event.preventDefault();
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    const point = this.localPoint(event);
    this.zoomAt(point.x, point.y, this.view.k * Math.exp(-delta * (pinch ? 0.01 : 0.0018)));
    this.setHover(null);
  }

  private key(event: KeyboardEvent): void {
    const step = 60;
    switch (event.key) {
      case 'ArrowLeft':
        this.panBy(step, 0);
        break;
      case 'ArrowRight':
        this.panBy(-step, 0);
        break;
      case 'ArrowUp':
        this.panBy(0, step);
        break;
      case 'ArrowDown':
        this.panBy(0, -step);
        break;
      case '+':
      case '=':
        this.zoomBy(1.6);
        break;
      case '-':
      case '_':
        this.zoomBy(1 / 1.6);
        break;
      case '0':
        this.reset();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  private setHover(feature: MapFeature | null, point?: { x: number; y: number }): void {
    if (feature !== this.hovered) {
      this.hovered = feature;
      this.canvas.classList.toggle('over-country', !!feature);
      this.schedule();
      if (feature) {
        const tip = this.handlers.tipFor(feature.code, feature.name);
        this.tip.replaceChildren(
          el('strong', { text: tip.title }),
          el('span', {}, [tip.value ? el('span', { class: 'tip-value', text: tip.value + ' ' }) : null, tip.text]),
        );
      }
    }
    if (!feature || !point) {
      this.tip.hidden = true;
      return;
    }
    this.tip.hidden = false;
    const box = this.tip.getBoundingClientRect();
    const left = point.x + 14 + box.width > this.width ? point.x - 14 - box.width : point.x + 14;
    const top = point.y + 16 + box.height > this.height ? point.y - 12 - box.height : point.y + 16;
    this.tip.style.left = `${Math.max(4, left)}px`;
    this.tip.style.top = `${Math.max(4, top)}px`;
  }
}
