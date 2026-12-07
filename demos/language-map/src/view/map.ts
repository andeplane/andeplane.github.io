/**
 * The world map: a canvas that fills each country with its shade, with pan (with
 * inertia), pinch and wheel zoom, keyboard control, tap to pick a country and a hover
 * tooltip for mice.
 *
 * Countries are Path2D objects in a fixed world space (see geometry.ts); a frame is one
 * transform plus fills, so panning stays smooth on a phone. Colours never jump: a change
 * of language, measure or script fades every country to its new colour, optionally as a
 * wave spreading from the countries of the selected language.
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
  /** True when the map fills the window: the plain mouse wheel then zooms. */
  wheelZooms(): boolean;
  /** The first touch, key or wheel on the map (used to skip the opening). */
  onInteract?(): void;
}

/** CSS pixels at each edge of the canvas that other things cover. */
export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/** How a change of shades is shown. */
export type ShadeChange = 'none' | 'fade' | 'wave';

const MAX_ZOOM = 80;
const TAP_SLOP = 7;
/** A feature smaller than this on screen is picked by a near miss too. */
const SMALL_ON_SCREEN = 30;
const NEAR_MISS = 18;

/** Per country: red, green, blue, hatch strength, "your language" outline strength, halo strength. */
const CHANNELS = 6;
/** From this class up a country glows on the dark map. */
const BLOOM_FROM_CLASS = 4;

interface View {
  /** Zoom relative to the resting view. */
  k: number;
  /** World coordinates at the centre of the free part of the viewport. */
  cx: number;
  cy: number;
}

function rgbOf(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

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

  // Colours in transition, CHANNELS numbers per feature.
  private current = new Float32Array(0);
  private from = new Float32Array(0);
  private to = new Float32Array(0);
  private startAt = new Float64Array(0);
  private fadeMs = 0;
  private fading = false;

  private width = 0;
  private height = 0;
  private dpr = 1;
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  private view: View = { k: 1, cx: 0, cy: 0 };
  private frame = 0;
  private tween = 0;
  private coast = 0;

  private readonly pointers = new Map<number, { x: number; y: number }>();
  private dragMoved = false;
  private dragTotal = 0;
  private pinchDistance = 0;
  private velocity = { x: 0, y: 0, at: 0 };
  private interacted = false;

  /** Called after every change of zoom, so the buttons can enable and disable. */
  onViewChange: ((state: { atHome: boolean; atMax: boolean }) => void) | null = null;

  /** Time of the last frame's drawing calls in milliseconds (not the rasterisation). */
  lastFrameMs = 0;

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
    const n = geometry.features.length * CHANNELS;
    this.current = new Float32Array(n);
    this.from = new Float32Array(n);
    this.to = new Float32Array(n);
    this.startAt = new Float64Array(geometry.features.length);
    this.view = { k: 1, cx: geometry.width / 2, cy: geometry.height / 2 };
    this.clampView();
    this.retarget();
    this.current.set(this.to);
    this.changed();
  }

  setPalette(palette: MapPalette): void {
    this.palette = palette;
    this.hatch = null;
    this.retarget();
    this.current.set(this.to);
    this.fading = false;
    this.draw();
  }

  /**
   * Every land the palest colour, nothing hatched: the state the opening wave starts
   * from. The next `setShades` then spreads the real colours over it.
   */
  prime(): void {
    const [r, g, b] = rgbOf(this.palette.classes[0]!);
    for (let i = 0; i < this.current.length; i += CHANNELS) {
      this.current[i] = r;
      this.current[i + 1] = g;
      this.current[i + 2] = b;
      this.current[i + 3] = 0;
      this.current[i + 4] = 0;
      this.current[i + 5] = 0;
    }
    this.fading = false;
    this.schedule();
  }

  /**
   * The shade of every country code; codes that are missing are drawn as "no data".
   * `fade` crosses over quickly; `wave` lets the change spread outwards from the
   * `origins` (country codes), which is how a new language arrives.
   */
  setShades(shades: Map<string, Shade>, change: ShadeChange = 'fade', origins: readonly string[] = []): void {
    this.shades = shades;
    const geometry = this.geometry;
    if (!geometry) return;
    this.retarget();
    if (change === 'none' || prefersReducedMotion()) {
      this.current.set(this.to);
      this.fading = false;
      this.schedule();
      return;
    }
    this.from.set(this.current);
    const now = performance.now();
    const spread = change === 'wave' ? 780 : 200;
    this.fadeMs = change === 'wave' ? 620 : 380;
    // Delay by distance from the nearest origin, so the colour travels across the map.
    const centres = origins
      .map((code) => this.largestFeature(code))
      .filter((feature): feature is MapFeature => !!feature);
    const distances = geometry.features.map((feature) => {
      if (centres.length === 0) return feature.cx;
      let nearest = Infinity;
      for (const centre of centres) nearest = Math.min(nearest, Math.hypot(feature.cx - centre.cx, feature.cy - centre.cy));
      return nearest;
    });
    const farthest = Math.max(1, ...distances);
    distances.forEach((distance, i) => {
      this.startAt[i] = now + (distance / farthest) * spread;
    });
    this.fading = true;
    this.schedule();
  }

  /** Jump to the end of a running colour change (the opening was skipped). */
  finishTransitions(): void {
    if (!this.fading) return;
    this.current.set(this.to);
    this.fading = false;
    this.schedule();
  }

  /** Country codes drawn with the focus outline. */
  setFocus(codes: Iterable<string>): void {
    this.focused = new Set(codes);
    this.schedule();
  }

  /**
   * The parts of the canvas that panels cover. The resting map is fitted into what is
   * left, and "bring into view" means into that part.
   */
  setInsets(insets: Insets, animate = false): void {
    const same =
      insets.top === this.insets.top &&
      insets.right === this.insets.right &&
      insets.bottom === this.insets.bottom &&
      insets.left === this.insets.left;
    if (same) return;
    const wasHome = this.isHome();
    this.insets = insets;
    if (wasHome && this.geometry) {
      const target = { k: 1, cx: this.geometry.width / 2, cy: this.geometry.height / 2 };
      if (animate) {
        this.animateTo(target, 450);
        return;
      }
      this.view = target;
    }
    this.clampView();
    this.changed();
  }

  zoomBy(factor: number): void {
    this.animateTo({ ...this.view, k: this.view.k * factor }, 260);
  }

  reset(animate = true): void {
    if (!this.geometry) return;
    const target = { k: 1, cx: this.geometry.width / 2, cy: this.geometry.height / 2 };
    if (animate) this.animateTo(target, 600);
    else {
      this.stopMotion();
      this.view = target;
      this.clampView();
      this.changed();
    }
  }

  /**
   * Glide to a country. The zoom only changes when the country would otherwise be too
   * small to see or too large to fit; otherwise the map just travels.
   */
  focusOn(code: string, animate = true): void {
    const feature = this.largestFeature(code);
    if (!feature || !this.geometry) return;
    const base = this.baseScale();
    const room = Math.min(this.freeWidth(), this.freeHeight());
    const size = Math.max(feature.x1 - feature.x0, feature.y1 - feature.y0, 0.5);
    const onScreen = size * base * this.view.k;
    let k = this.view.k;
    if (onScreen < 56 || onScreen > room * 0.8) k = (room * 0.36) / (size * base);
    const target = { k: Math.min(Math.max(k, 1), 28), cx: feature.cx, cy: feature.cy };
    if (animate) this.animateTo(target, 700);
    else {
      this.stopMotion();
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
    const x = this.screenX(feature.cx);
    const y = this.screenY(feature.cy);
    return {
      x: rect.left + x,
      y: rect.top + y,
      visible:
        x >= this.insets.left &&
        y >= this.insets.top &&
        x <= this.width - this.insets.right &&
        y <= this.height - this.insets.bottom,
    };
  }

  /** Centre of a country in degrees, [longitude, latitude]. */
  lonLatOf(code: string): readonly [number, number] | null {
    return this.largestFeature(code)?.lonLat ?? null;
  }

  get zoom(): number {
    return this.view.k;
  }

  /** True while colours are changing or the map is gliding or coasting. */
  get busy(): boolean {
    return this.fading || this.tween !== 0 || this.coast !== 0;
  }

  /**
   * Draw the resting map, in its final colours, into another canvas: the picture that
   * is shared. `box` is where the world goes, in that canvas's pixels.
   */
  renderTo(
    target: CanvasRenderingContext2D,
    box: { x: number; y: number; width: number; height: number },
    palette: MapPalette,
  ): void {
    const geometry = this.geometry;
    if (!geometry) return;
    const scale = Math.min(box.width / geometry.width, box.height / geometry.height);
    const tx = box.x + (box.width - geometry.width * scale) / 2;
    const ty = box.y + (box.height - geometry.height * scale) / 2;
    const level = geometry.levelFor(scale);
    target.save();
    target.setTransform(scale, 0, 0, scale, tx, ty);
    target.lineJoin = 'round';
    this.drawWorld(target, geometry, palette, scale);
    const none: Path2D[] = [];
    const selves: Path2D[] = [];
    geometry.features.forEach((feature, i) => {
      const shade = this.shadeOf(feature);
      target.fillStyle = shadeColor(shade, palette);
      target.fill(level.paths[i]!);
      if (shade.kind === 'none') none.push(level.paths[i]!);
      if (shade.kind === 'self') selves.push(level.paths[i]!);
    });
    const pattern = this.buildHatch(target, palette, 2);
    if (pattern) {
      pattern.setTransform(new DOMMatrix([1 / scale, 0, 0, 1 / scale, 0, 0]));
      target.fillStyle = pattern;
      for (const shape of none) target.fill(shape);
    }
    target.lineWidth = 1 / scale;
    target.strokeStyle = palette.coast;
    for (const chunk of level.coast) target.stroke(chunk.path);
    target.strokeStyle = palette.border;
    for (const chunk of level.borders) target.stroke(chunk.path);
    target.lineWidth = 2 / scale;
    target.strokeStyle = palette.outline;
    for (const shape of selves) target.stroke(shape);
    target.restore();
  }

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

  private freeWidth(): number {
    return Math.max(40, this.width - this.insets.left - this.insets.right);
  }

  private freeHeight(): number {
    return Math.max(40, this.height - this.insets.top - this.insets.bottom);
  }

  private freeCx(): number {
    return this.insets.left + (this.width - this.insets.left - this.insets.right) / 2;
  }

  private freeCy(): number {
    return this.insets.top + (this.height - this.insets.top - this.insets.bottom) / 2;
  }

  /** Screen pixels per world unit at k = 1: the whole map fitted into the free area. */
  private baseScale(): number {
    const geometry = this.geometry;
    if (!geometry || this.width === 0 || this.height === 0) return 1;
    return Math.min(this.freeWidth() / geometry.width, this.freeHeight() / geometry.height);
  }

  private scale(): number {
    return this.baseScale() * this.view.k;
  }

  private screenX(worldX: number): number {
    return (worldX - this.view.cx) * this.scale() + this.freeCx();
  }

  private screenY(worldY: number): number {
    return (worldY - this.view.cy) * this.scale() + this.freeCy();
  }

  private clampView(): void {
    const geometry = this.geometry;
    if (!geometry) return;
    const view = this.view;
    view.k = Math.min(Math.max(view.k, 1), MAX_ZOOM);
    const scale = this.scale();
    const halfW = this.freeWidth() / (2 * scale);
    const halfH = this.freeHeight() / (2 * scale);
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
    const worldX = this.view.cx + (x - this.freeCx()) / before;
    const worldY = this.view.cy + (y - this.freeCy()) / before;
    this.view.k = Math.min(Math.max(k, 1), MAX_ZOOM);
    const after = this.scale();
    this.view.cx = worldX - (x - this.freeCx()) / after;
    this.view.cy = worldY - (y - this.freeCy()) / after;
    this.clampView();
    this.changed();
  }

  /** Move the map by screen pixels; false when it is against an edge and did not move. */
  private panBy(dx: number, dy: number): boolean {
    const scale = this.scale();
    const { cx, cy } = this.view;
    this.view.cx -= dx / scale;
    this.view.cy -= dy / scale;
    this.clampView();
    this.changed();
    return Math.abs(this.view.cx - cx) > 1e-6 || Math.abs(this.view.cy - cy) > 1e-6;
  }

  /** Stop a glide or a coast: the finger is back, or something else moves the map. */
  private stopMotion(): void {
    cancelAnimationFrame(this.tween);
    cancelAnimationFrame(this.coast);
    this.tween = 0;
    this.coast = 0;
  }

  private animateTo(target: View, duration: number): void {
    this.stopMotion();
    const from = { ...this.view };
    const to = { ...target, k: Math.min(Math.max(target.k, 1), MAX_ZOOM) };
    if (prefersReducedMotion()) {
      this.view = to;
      this.clampView();
      this.changed();
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = duration > 400 ? easeInOut(t) : easeOut(t);
      // Zoom is multiplicative, so interpolate its logarithm.
      this.view = {
        k: Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * eased),
        cx: from.cx + (to.cx - from.cx) * eased,
        cy: from.cy + (to.cy - from.cy) * eased,
      };
      this.clampView();
      this.changed();
      this.tween = t < 1 ? requestAnimationFrame(step) : 0;
    };
    this.tween = requestAnimationFrame(step);
  }

  /** After a flick, the map keeps moving and slows down. */
  private startCoast(): void {
    if (prefersReducedMotion()) return;
    let { x, y } = this.velocity;
    if (performance.now() - this.velocity.at > 90 || Math.hypot(x, y) < 0.08) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      const moved = this.panBy(x * dt, y * dt);
      const friction = Math.exp(-dt / 320);
      x *= friction;
      y *= friction;
      this.coast = moved && Math.hypot(x, y) > 0.02 ? requestAnimationFrame(step) : 0;
    };
    this.coast = requestAnimationFrame(step);
  }

  // ----------------------------------------------------------------- colours

  private shadeOf(feature: MapFeature): Shade {
    return (feature.code && this.shades.get(feature.code)) || SHADE_NONE;
  }

  /** Recompute where every country's colour is heading. */
  private retarget(): void {
    const geometry = this.geometry;
    if (!geometry) return;
    const cache = new Map<string, [number, number, number]>();
    geometry.features.forEach((feature, i) => {
      const shade = this.shadeOf(feature);
      const hex = shadeColor(shade, this.palette);
      let rgb = cache.get(hex);
      if (!rgb) cache.set(hex, (rgb = rgbOf(hex)));
      const at = i * CHANNELS;
      this.to[at] = rgb[0];
      this.to[at + 1] = rgb[1];
      this.to[at + 2] = rgb[2];
      this.to[at + 3] = shade.kind === 'none' ? 1 : 0;
      this.to[at + 4] = shade.kind === 'self' ? 1 : 0;
      this.to[at + 5] = shade.kind === 'self' ? 1 : shade.kind === 'class' && shade.index >= BLOOM_FROM_CLASS ? 0.6 : 0;
    });
  }

  /** Advance the colour change; true while it is still running. */
  private stepColours(now: number): boolean {
    if (!this.fading) return false;
    let running = false;
    const count = this.startAt.length;
    for (let i = 0; i < count; i++) {
      const t = (now - this.startAt[i]!) / this.fadeMs;
      const at = i * CHANNELS;
      if (t >= 1) {
        for (let c = 0; c < CHANNELS; c++) this.current[at + c] = this.to[at + c]!;
        continue;
      }
      running = true;
      const eased = t <= 0 ? 0 : easeOut(t);
      for (let c = 0; c < CHANNELS; c++) {
        this.current[at + c] = this.from[at + c]! + (this.to[at + c]! - this.from[at + c]!) * eased;
      }
    }
    this.fading = running;
    return running;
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

  private buildHatch(target: CanvasRenderingContext2D, palette: MapPalette, pixelRatio: number): CanvasPattern | null {
    const size = Math.round(7 * pixelRatio);
    const tile = document.createElement('canvas');
    tile.width = size;
    tile.height = size;
    const t = tile.getContext('2d')!;
    t.strokeStyle = palette.noDataHatch;
    t.lineWidth = Math.max(1, pixelRatio);
    t.lineCap = 'square';
    t.beginPath();
    for (const offset of [-size, 0, size]) {
      t.moveTo(offset, size);
      t.lineTo(offset + size, 0);
    }
    t.stroke();
    return target.createPattern(tile, 'repeat');
  }

  /** The world as a lit plate: a rim of light, the ocean, the graticule. */
  private drawWorld(target: CanvasRenderingContext2D, geometry: MapGeometry, palette: MapPalette, scale: number): void {
    for (const [width, alpha] of [
      [56, 0.016],
      [36, 0.024],
      [20, 0.034],
      [8, 0.05],
    ] as const) {
      target.lineWidth = width / scale;
      target.strokeStyle = `rgba(${palette.glow}, ${alpha})`;
      target.stroke(geometry.sphere);
    }
    target.fillStyle = palette.surface;
    target.fill(geometry.sphere);
    target.lineWidth = 1 / scale;
    target.strokeStyle = palette.graticule;
    target.stroke(geometry.graticule);
  }

  private draw(): void {
    const started = performance.now();
    const { ctx, dpr, width, height, palette } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = palette.backdrop;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const geometry = this.geometry;
    if (!geometry || width === 0 || height === 0) return;
    const fading = this.stepColours(started);

    const scale = this.scale();
    const pixel = scale * dpr;
    const tx = (this.freeCx() - this.view.cx * scale) * dpr;
    const ty = (this.freeCy() - this.view.cy * scale) * dpr;
    ctx.setTransform(pixel, 0, 0, pixel, tx, ty);
    ctx.lineJoin = 'round';
    this.drawWorld(ctx, geometry, palette, scale);

    // Only what is in view.
    const left = this.view.cx - this.freeCx() / scale;
    const right = this.view.cx + (width - this.freeCx()) / scale;
    const top = this.view.cy - this.freeCy() / scale;
    const bottom = this.view.cy + (height - this.freeCy()) / scale;
    const inView = (box: { x0: number; y0: number; x1: number; y1: number }) =>
      box.x1 >= left && box.x0 <= right && box.y1 >= top && box.y0 <= bottom;
    // Shapes at the level of detail of this zoom (see geometry.ts).
    const level = geometry.levelFor(scale);
    const colours = this.current;

    const hatched: number[] = [];
    const selves: number[] = [];
    const glowing: number[] = [];
    const focused: Path2D[] = [];
    let hovered: Path2D | null = null;
    let fill = '';
    const visible: number[] = [];
    geometry.features.forEach((feature, i) => {
      if (!inView(feature)) return;
      visible.push(i);
      if (colours[i * CHANNELS + 5]! > 0.02) glowing.push(i);
    });
    for (const i of visible) {
      const feature = geometry.features[i]!;
      const at = i * CHANNELS;
      const colour = `rgb(${colours[at]! | 0},${colours[at + 1]! | 0},${colours[at + 2]! | 0})`;
      if (colour !== fill) ctx.fillStyle = fill = colour;
      ctx.fill(level.paths[i]!);
      if (colours[at + 3]! > 0.02) hatched.push(i);
      if (colours[at + 4]! > 0.02) selves.push(i);
      if (feature.code && this.focused.has(feature.code)) focused.push(level.paths[i]!);
      else if (feature === this.hovered) hovered = level.paths[i]!;
    }

    // "No data" is hatched as well as grey, so it can never pass for "low similarity".
    this.hatch ??= this.buildHatch(ctx, palette, dpr);
    if (this.hatch && hatched.length > 0) {
      // Keep the hatch at a constant size on screen, anchored to the land.
      this.hatch.setTransform(new DOMMatrix([1 / pixel, 0, 0, 1 / pixel, 0, 0]));
      ctx.fillStyle = this.hatch;
      for (const i of hatched) {
        ctx.globalAlpha = colours[i * CHANNELS + 3]!;
        ctx.fill(level.paths[i]!);
      }
      ctx.globalAlpha = 1;
    }

    // The countries closest to the language glow: a soft halo that spills over their neighbours.
    if (palette.bloom && glowing.length > 0) {
      for (const [widthPx, alpha] of [
        [9, 0.1],
        [4.5, 0.16],
      ] as const) {
        ctx.lineWidth = widthPx / scale;
        for (const i of glowing) {
          const at = i * CHANNELS;
          ctx.strokeStyle = `rgba(${colours[at]! | 0},${colours[at + 1]! | 0},${colours[at + 2]! | 0},${(alpha * colours[at + 5]!).toFixed(3)})`;
          ctx.stroke(level.paths[i]!);
        }
      }
    }

    ctx.lineWidth = Math.min(1, 0.45 + this.view.k * 0.06) / scale;
    ctx.strokeStyle = palette.coast;
    for (const chunk of level.coast) if (inView(chunk)) ctx.stroke(chunk.path);
    ctx.strokeStyle = palette.border;
    for (const chunk of level.borders) if (inView(chunk)) ctx.stroke(chunk.path);

    // Outlines are thinner at world zoom, where a small country is only a few pixels wide
    // and a full-width outline would turn it into a blot.
    const thin = Math.min(1, 0.4 + this.view.k * 0.1);
    // Countries that speak the selected language: the far end of the ramp plus an outline.
    if (selves.length > 0) {
      ctx.lineWidth = (1.25 * thin) / scale;
      ctx.strokeStyle = palette.outline;
      for (const i of selves) {
        ctx.globalAlpha = colours[i * CHANNELS + 4]!;
        ctx.stroke(level.paths[i]!);
      }
      ctx.globalAlpha = 1;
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
    if (fading) this.schedule();
  }

  // ------------------------------------------------------------- interaction

  private localPoint(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private noteInteraction(): void {
    if (this.interacted) return;
    this.interacted = true;
    this.handlers.onInteract?.();
  }

  private hit(x: number, y: number): MapFeature | null {
    const geometry = this.geometry;
    if (!geometry) return null;
    const scale = this.scale();
    const worldX = this.view.cx + (x - this.freeCx()) / scale;
    const worldY = this.view.cy + (y - this.freeCy()) / scale;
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
      const fx = this.screenX((feature.x0 + feature.x1) / 2);
      const fy = this.screenY((feature.y0 + feature.y1) / 2);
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
    this.noteInteraction();
    this.stopMotion();
    this.canvas.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, this.localPoint(event));
    if (this.pointers.size === 1) {
      this.dragMoved = false;
      this.dragTotal = 0;
      this.pinchDistance = 0;
      this.velocity = { x: 0, y: 0, at: performance.now() };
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
      if (this.dragMoved) {
        this.panBy(dx, dy);
        // A running estimate of the finger's speed, for the coast after release.
        const now = performance.now();
        const dt = Math.max(1, now - this.velocity.at);
        this.velocity = {
          x: this.velocity.x * 0.5 + (dx / dt) * 0.5,
          y: this.velocity.y * 0.5 + (dy / dt) * 0.5,
          at: now,
        };
      }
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
    if (this.pointers.size === 0) {
      this.canvas.classList.remove('dragging');
      // A flick with one finger coasts; the end of a pinch does not.
      if (this.dragMoved && event.type === 'pointerup' && this.pinchDistance === 0) this.startCoast();
    } else {
      // One finger of a pinch lifted: the other carries on as a drag, without a flick.
      this.pinchDistance = -1;
    }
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
    this.noteInteraction();
    this.stopMotion();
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
    this.noteInteraction();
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
