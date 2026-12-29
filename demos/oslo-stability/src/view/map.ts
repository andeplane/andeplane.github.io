/**
 * The map: Leaflet for panning, zooming, the background tiles and their attribution, and
 * one canvas on top of it for everything this page draws.
 *
 * Every address point is a dot in the colour of its street (or of its postcode, on the
 * Areas level), never of the home itself: the file holds no figure for a single home.
 * Blocks are hexagons over the dots. The canvas is one Leaflet renderer, so it moves and
 * zooms with the map without being redrawn for every frame; a redraw paints only the
 * streets in view, batched by colour, which keeps a hundred thousand points quick.
 *
 * The background is OpenStreetMap's tiles. The map is made to read without them too (the
 * page writes street names itself until a tile has arrived), because tiles can fail and
 * are an extra, not the data.
 */
import L from 'leaflet';
import { type Dataset, type Level, POINT_UNIT, type Unit } from '../core/data.ts';
import { type PointGrid, type Projected, blockAt, hexCorners, mercatorX, mercatorY, nearestPoint, offsetOf } from '../core/geo.ts';
import { MAP_PALETTES, type MapPalette, type ThemeName, classColor } from '../core/scale.ts';

/** What the map is asked to show. */
export interface Paint {
  readonly level: Level;
  /** Colour class per run of points (one street within one postcode): 0…5, or -1 for no figure. */
  readonly runClass: Int8Array;
  /** Colour class per block. */
  readonly blockClass: Int8Array;
  /** The runs of what is selected (those of one street, or of one postcode); null for none. */
  readonly selectedRuns: ReadonlySet<number> | null;
  /** The street whose name is always written; -1 for none. */
  readonly selectedStreet: number;
  /** The index of the selected block, or -1. */
  readonly selectedBlock: number;
  /** Labels of the Areas level: where each postcode's name goes. */
  readonly areaLabels: readonly AreaLabel[];
}

export interface AreaLabel {
  readonly text: string;
  /** In the file's units. */
  readonly ux: number;
  readonly uy: number;
  readonly weight: number;
  readonly selected: boolean;
}

/** What a tap or the pointer found. */
export type Hit = { readonly kind: 'point'; readonly street: number; readonly run: number } | { readonly kind: 'block'; readonly block: number };

export interface MapHandlers {
  /** A tap on the map: on something, or on nothing (null). */
  pick(hit: Hit | null): void;
  /** What to say about the thing under the pointer; null for nothing. */
  describe(hit: Hit): { title: string; line: string } | null;
}

/** Room the map keeps free on each side when it frames something, in CSS pixels. */
export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/**
 * OpenStreetMap's own tiles. One style for both themes: style.css greys it down on the
 * light page and turns it dark on the dark one. (CARTO's light and dark tiles, which the
 * owner's Tåsen map uses, answered every request with an "API key required" picture when
 * this was built, so they are not used here.)
 */
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">OpenStreetMap</a> contributors';

const MIN_ZOOM = 9;
const MAX_ZOOM = 19;
/** A selection is framed no closer than this. */
const FOCUS_ZOOM = 17;
/** How far from a dot a tap still counts, in CSS pixels. */
const REACH = 20;
/** Unselected dots step back this far while something is selected. */
const DIMMED = 0.42;

/** The private parts of Leaflet's renderer that a renderer of one's own has to use. */
interface RendererInternals {
  _container: HTMLCanvasElement;
  _bounds: L.Bounds;
  _zoom: number;
  _map: (L.Map & { _animatingZoom?: boolean }) | null;
  _update(): void;
}

export class MapView {
  readonly map: L.Map;
  private readonly data: Dataset;
  private readonly projected: Projected;
  private readonly grid: PointGrid;
  private readonly handlers: MapHandlers;
  private readonly tip: HTMLElement;
  private readonly renderer: RendererInternals;
  private tiles: L.TileLayer | null = null;
  /** True once a background tile has arrived: its street names then stand in for the page's own. */
  private tilesShown = false;
  private theme: ThemeName;
  private palette: MapPalette;
  private paint: Paint | null = null;
  /** Runs by colour class: index 0 holds those without a figure, 1…6 the classes. */
  private byClass: number[][] = [];
  /** The box around each run's points, as offsets: minX, minY, maxX, maxY. */
  private readonly runBox: Float32Array;
  /** The point each street's name is written at. */
  private readonly streetAnchor: Uint32Array;
  /** The corners of each block, as offsets: 12 numbers a block. */
  private readonly blockCorners: Float32Array;
  private readonly textWidths = new Map<string, number>();
  /** How long the last redraw took, in milliseconds. */
  lastDrawMs = 0;
  /** How many redraws there have been (for the performance check). */
  draws = 0;
  private moveFrame = 0;

  constructor(container: HTMLElement, tip: HTMLElement, data: Dataset, projected: Projected, grid: PointGrid, theme: ThemeName, handlers: MapHandlers) {
    this.data = data;
    this.projected = projected;
    this.grid = grid;
    this.handlers = handlers;
    this.tip = tip;
    this.theme = theme;
    this.palette = MAP_PALETTES[theme];

    this.runBox = new Float32Array(data.runs.length * 4);
    this.streetAnchor = new Uint32Array(data.streets.length);
    const { xy } = projected;
    const largest = new Uint32Array(data.streets.length);
    for (const [r, run] of data.runs.entries()) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let sumX = 0;
      let sumY = 0;
      for (let i = run.first; i < run.first + run.count; i++) {
        const x = xy[2 * i]!;
        const y = xy[2 * i + 1]!;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        sumX += x;
        sumY += y;
      }
      this.runBox.set([minX, minY, maxX, maxY], r * 4);
      if (run.count <= largest[run.street]!) continue;
      largest[run.street] = run.count;
      // The name goes at the address nearest the middle of the street's longest stretch, so it sits on the street.
      const cx = sumX / run.count;
      const cy = sumY / run.count;
      let best = run.first;
      let bestDistance = Infinity;
      for (let i = run.first; i < run.first + run.count; i++) {
        const distance = (xy[2 * i]! - cx) ** 2 + (xy[2 * i + 1]! - cy) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = i;
        }
      }
      this.streetAnchor[run.street] = best;
    }
    this.blockCorners = new Float32Array(data.blocks.length * 12);
    for (const [b, block] of data.blocks.entries()) {
      for (const [k, corner] of hexCorners(block, data.hex).entries()) {
        const [x, y] = offsetOf(data, corner[0], corner[1], projected.originX, projected.originY);
        this.blockCorners[b * 12 + 2 * k] = x;
        this.blockCorners[b * 12 + 2 * k + 1] = y;
      }
    }

    this.map = L.map(container, {
      zoomControl: false,
      attributionControl: false,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      zoomSnap: 1,
      // The page's own buttons zoom a whole level.
      zoomDelta: 1,
      wheelPxPerZoomLevel: 90,
      // Keep the city in reach: a visitor cannot lose the map by flinging it away.
      maxBounds: this.allBounds().pad(1.5),
      maxBoundsViscosity: 0.6,
    });
    L.control.attribution({ position: 'topright', prefix: false }).addAttribution(ATTRIBUTION).addTo(this.map);
    L.control.scale({ position: 'topleft', imperial: false, maxWidth: 90 }).addTo(this.map);
    this.setTiles();

    this.renderer = this.createRenderer();
    this.map.addLayer(this.renderer as unknown as L.Layer);

    this.map.on('click', (event: L.LeafletMouseEvent) => {
      this.hideTip();
      this.handlers.pick(this.hitAt(event.latlng));
    });
    this.map.on('mousemove', (event: L.LeafletMouseEvent) => this.hover(event));
    this.map.on('mouseout movestart zoomstart', () => this.hideTip());
    // While the finger drags, the canvas rides along; it is redrawn in passing only when that is quick.
    this.map.on('move', () => {
      if (this.moveFrame || this.lastDrawMs > 9 || this.renderer._map?._animatingZoom) return;
      this.moveFrame = requestAnimationFrame(() => {
        this.moveFrame = 0;
        this.redraw();
      });
    });
  }

  // ------------------------------------------------------------------ view

  private allBounds(): L.LatLngBounds {
    const { points, origin } = this.data;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i]!;
      const y = points[i + 1]!;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (points.length === 0) minX = minY = maxX = maxY = 0;
    return L.latLngBounds(
      [origin[1] + minY * POINT_UNIT, origin[0] + minX * POINT_UNIT],
      [origin[1] + maxY * POINT_UNIT, origin[0] + maxX * POINT_UNIT],
    );
  }

/** The box around all but the outermost hundredth of the points on each side: the city without its far-flung farms. */
  private mostBounds(): L.LatLngBounds {
    const { points, origin } = this.data;
    const count = points.length / 2;
    if (count < 200) return this.allBounds();
    const step = Math.max(1, Math.floor(count / 20_000));
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < count; i += step) {
      xs.push(points[2 * i]!);
      ys.push(points[2 * i + 1]!);
    }
    xs.sort((a, b) => a - b);
    ys.sort((a, b) => a - b);
    const at = (list: number[], q: number) => list[Math.min(list.length - 1, Math.floor(q * list.length))]!;
    return L.latLngBounds(
      [origin[1] + at(ys, 0.01) * POINT_UNIT, origin[0] + at(xs, 0.01) * POINT_UNIT],
      [origin[1] + at(ys, 0.99) * POINT_UNIT, origin[0] + at(xs, 0.99) * POINT_UNIT],
    );
  }

    /** The box around a unit: a street's points, every street of a postcode, or a hexagon. */
  private unitBounds(level: Level, unit: Unit): L.LatLngBounds | null {
    const { origin, points, streets, hex } = this.data;
    const toLatLng = (ux: number, uy: number): L.LatLngTuple => [origin[1] + uy * POINT_UNIT, origin[0] + ux * POINT_UNIT];
    if (level === 'blocks' && 'cx' in unit) {
      const dx = hex.r / hex.mx / POINT_UNIT;
      const dy = hex.r / hex.my / POINT_UNIT;
      return L.latLngBounds(toLatLng(unit.cx - dx, unit.cy - dy), toLatLng(unit.cx + dx, unit.cy + dy));
    }
    const street = level === 'streets' ? streets.indexOf(unit as (typeof streets)[number]) : -1;
    const members = this.data.runs.filter((run) => (level === 'streets' ? run.street === street : run.area === unit.id));
    let bounds: L.LatLngBounds | null = null;
    for (const street of members) {
      for (let i = street.first; i < street.first + street.count; i++) {
        const point = toLatLng(points[2 * i]!, points[2 * i + 1]!);
        if (bounds) bounds.extend(point);
        else bounds = L.latLngBounds(point, point);
      }
    }
    return bounds;
  }

  /** Show everything covered. */
  showAll(insets: Insets, animate = false): void {
    this.map.fitBounds(this.mostBounds(), {
      paddingTopLeft: [insets.left, insets.top],
      paddingBottomRight: [insets.right > 60 ? insets.right : 0, insets.bottom],
      animate,
    });
  }

  /** Bring a unit into the part of the map that is free. */
  focus(level: Level, unit: Unit, insets: Insets, animate = true): void {
    const bounds = this.unitBounds(level, unit);
    if (!bounds) return;
    this.map.fitBounds(bounds, {
      paddingTopLeft: [insets.left + 36, insets.top + 36],
      paddingBottomRight: [insets.right + 36, insets.bottom + 36],
      maxZoom: FOCUS_ZOOM,
      animate,
    });
  }

  zoomBy(delta: number): void {
    this.map.setZoom(this.map.getZoom() + delta);
  }

  resized(): void {
    this.map.invalidateSize({ animate: false });
  }

  // ----------------------------------------------------------------- paint

  setTheme(theme: ThemeName): void {
    if (theme === this.theme) return;
    this.theme = theme;
    this.palette = MAP_PALETTES[theme];
    this.redraw();
  }

  private setTiles(): void {
    this.tiles?.remove();
    this.tiles = L.tileLayer(TILES, { maxZoom: MAX_ZOOM, attribution: '' });
    this.tiles.once('tileload', () => {
      if (this.tilesShown) return;
      this.tilesShown = true;
      if (this.paint) this.redraw();
    });
    this.tiles.addTo(this.map);
  }

  setPaint(paint: Paint): void {
    this.paint = paint;
    this.byClass = Array.from({ length: 7 }, () => []);
    for (let r = 0; r < paint.runClass.length; r++) this.byClass[paint.runClass[r]! + 1]!.push(r);
    this.redraw();
  }

  redraw(): void {
    this.renderer._update();
  }

  private createRenderer(): RendererInternals {
    const view = this;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const base = L.Renderer.prototype as unknown as { _update(this: RendererInternals): void };
    const Dots = (L.Renderer as unknown as { extend(props: object): new (options: L.RendererOptions & { pane?: string }) => RendererInternals }).extend({
      _initContainer(this: RendererInternals) {
        this._container = document.createElement('canvas');
        this._container.className = 'dots';
      },
      _destroyContainer(this: RendererInternals) {
        this._container.remove();
      },
      _update(this: RendererInternals) {
        if (!this._map || (this._map._animatingZoom && this._bounds)) return;
        base._update.call(this);
        const bounds = this._bounds;
        const size = bounds.getSize();
        const min = bounds.min!;
        const canvas = this._container;
        L.DomUtil.setPosition(canvas, min);
        const width = Math.round(size.x * ratio);
        const height = Math.round(size.y * ratio);
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        canvas.style.width = `${size.x}px`;
        canvas.style.height = `${size.y}px`;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const started = performance.now();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.setTransform(ratio, 0, 0, ratio, -min.x * ratio, -min.y * ratio);
        view.draw(ctx, bounds, this._zoom);
        view.lastDrawMs = performance.now() - started;
        view.draws++;
        // For the performance check (review/perf.mjs) and for anyone looking in the inspector.
        canvas.dataset.drawMs = view.lastDrawMs.toFixed(1);
        canvas.dataset.draws = String(view.draws);
      },
    });
    return new Dots({ padding: 0.3, pane: 'overlayPane' });
  }

  /** The radius of a dot at a zoom, in CSS pixels. */
  private radius(zoom: number, level: Level): number {
    const base = Math.min(6.5, Math.max(1, 1.1 * 2 ** ((zoom - 13) * 0.62)));
    // On the Areas level the dots are a little larger, so that a postcode reads as a patch.
    return level === 'areas' ? Math.min(7.5, base * 1.25) : base;
  }

  private draw(ctx: CanvasRenderingContext2D, bounds: L.Bounds, zoom: number): void {
    const paint = this.paint;
    if (!paint) return;
    const { palette, projected, data } = this;
    const { xy } = projected;
    const scale = 256 * 2 ** zoom;
    const pixelOrigin = this.map.getPixelOrigin();
    const ox = projected.originX * scale - pixelOrigin.x;
    const oy = projected.originY * scale - pixelOrigin.y;
    const r = this.radius(zoom, paint.level);
    const margin = (r + 3) / scale;
    const x0 = (bounds.min!.x - ox) / scale - margin;
    const x1 = (bounds.max!.x - ox) / scale + margin;
    const y0 = (bounds.min!.y - oy) / scale - margin;
    const y1 = (bounds.max!.y - oy) / scale + margin;
    const box = this.runBox;
    const runs = data.runs;
    const inView = (s: number) => box[4 * s]! <= x1 && box[4 * s + 2]! >= x0 && box[4 * s + 1]! <= y1 && box[4 * s + 3]! >= y0;
    // Small dots are squares, which are much cheaper, once there are many of them on screen.
    let inSight = 0;
    if (r >= 1.5 && r < 2.2) for (let s = 0; s < runs.length; s++) if (inView(s)) inSight += runs[s]!.count;
    const square = r < 1.5 || (r < 2.2 && inSight > 25_000);
    const TAU = Math.PI * 2;

    const trace = (s: number, radius: number) => {
      const street = runs[s]!;
      const end = 2 * (street.first + street.count);
      if (square) {
        const side = Math.max(1.5, radius * 2);
        for (let i = 2 * street.first; i < end; i += 2) ctx.rect(ox + xy[i]! * scale - side / 2, oy + xy[i + 1]! * scale - side / 2, side, side);
      } else {
        for (let i = 2 * street.first; i < end; i += 2) {
          const x = ox + xy[i]! * scale;
          const y = oy + xy[i + 1]! * scale;
          ctx.moveTo(x + radius, y);
          ctx.arc(x, y, radius, 0, TAU);
        }
      }
    };

    const selected = paint.selectedRuns;
    const blocksLevel = paint.level === 'blocks';
    ctx.lineJoin = 'round';

    if (blocksLevel) {
      // The addresses, as the ground the hexagons lie on.
      ctx.fillStyle = palette.ground;
      ctx.beginPath();
      for (let s = 0; s < runs.length; s++) if (inView(s)) trace(s, Math.max(1, r * 0.7));
      ctx.fill();
      const corners = this.blockCorners;
      const hexPath = (b: number) => {
        const at = b * 12;
        ctx.moveTo(ox + corners[at]! * scale, oy + corners[at + 1]! * scale);
        for (let k = 1; k < 6; k++) ctx.lineTo(ox + corners[at + 2 * k]! * scale, oy + corners[at + 2 * k + 1]! * scale);
        ctx.closePath();
      };
      const hexInView = (b: number) => {
        const x = corners[b * 12]!;
        const y = corners[b * 12 + 7]!; // the southern corner's y bounds it from below, the northern from above
        const half = Math.abs(corners[b * 12 + 2]! - x);
        return x + half >= x0 && x - half <= x1 && corners[b * 12 + 1]! <= y1 && y >= y0;
      };
      const dim = paint.selectedBlock >= 0;
      // Far out a hexagon is a few pixels: a square does, and thousands of them stay quick.
      const across = Math.abs(corners[2]! - corners[10]!) * scale;
      const tiny = across < 7;
      const outlined = zoom >= 13.5;
      for (let c = -1; c < 6; c++) {
        ctx.fillStyle = classColor(c, palette);
        ctx.strokeStyle = palette.rim;
        ctx.lineWidth = 1;
        let pending = 0;
        const flush = () => {
          if (pending === 0) return;
          // Close up, the addresses show faintly through a hexagon; far out it is solid.
          ctx.globalAlpha = dim ? 0.4 : tiny ? 1 : 0.86;
          ctx.fill();
          if (outlined) {
            ctx.globalAlpha = dim ? 0.5 : 1;
            ctx.stroke();
          }
          pending = 0;
        };
        ctx.beginPath();
        for (let b = 0; b < paint.blockClass.length; b++) {
          if (paint.blockClass[b] !== c || b === paint.selectedBlock || !hexInView(b)) continue;
          if (tiny) {
            const side = Math.max(1.5, across * 0.94);
            ctx.rect(ox + corners[b * 12]! * scale - side / 2, oy + (corners[b * 12 + 1]! + corners[b * 12 + 7]!) * 0.5 * scale - side / 2, side, side);
          } else {
            hexPath(b);
          }
          // One path of thousands of hexagons is slow to fill; a few hundred at a time is not.
          if (++pending >= (tiny ? 4000 : 160)) {
            flush();
            ctx.beginPath();
          }
        }
        flush();
      }
      ctx.globalAlpha = 1;
      if (paint.selectedBlock >= 0) {
        const b = paint.selectedBlock;
        ctx.beginPath();
        hexPath(b);
        ctx.fillStyle = classColor(paint.blockClass[b]!, palette);
        ctx.fill();
        ctx.strokeStyle = palette.outline;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    } else {
      ctx.globalAlpha = selected ? DIMMED : 1;
      for (let c = 0; c < 7; c++) {
        const list = this.byClass[c]!;
        ctx.beginPath();
        let any = false;
        for (const s of list) {
          if (!inView(s) || selected?.has(s)) continue;
          trace(s, r);
          any = true;
        }
        if (!any) continue;
        ctx.fillStyle = classColor(c - 1, palette);
        ctx.fill();
        if (r >= 3.4) {
          ctx.strokeStyle = palette.rim;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      if (selected) {
        // The selection on top: a ring in the outline colour around every dot, then the dots.
        const big = Math.max(r + 1, 2.4);
        ctx.beginPath();
        for (const s of selected) if (inView(s)) trace(s, big + (square ? 1 : 1.6));
        ctx.fillStyle = palette.outline;
        ctx.fill();
        for (const s of selected) {
          if (!inView(s)) continue;
          ctx.beginPath();
          trace(s, big);
          ctx.fillStyle = classColor(paint.runClass[s]!, palette);
          ctx.fill();
        }
      }
    }

    this.drawLabels(ctx, paint, { ox, oy, scale, x0, x1, y0, y1, r, zoom });
  }

  private widthOf(ctx: CanvasRenderingContext2D, font: string, text: string): number {
    const key = `${font}|${text}`;
    let width = this.textWidths.get(key);
    if (width === undefined) {
      ctx.font = font;
      width = ctx.measureText(text).width;
      this.textWidths.set(key, width);
    }
    return width;
  }

  /** Names on the map: postcodes on the Areas level, street names once the map is close enough. */
  private drawLabels(
    ctx: CanvasRenderingContext2D,
    paint: Paint,
    view: { ox: number; oy: number; scale: number; x0: number; x1: number; y0: number; y1: number; r: number; zoom: number },
  ): void {
    const { palette, projected, data } = this;
    const { ox, oy, scale, x0, x1, y0, y1, r, zoom } = view;
    const family = '"Schibsted Grotesk", system-ui, sans-serif';
    interface Label { text: string; x: number; y: number; font: string; weight: number; always: boolean }
    const labels: Label[] = [];

    if (paint.level === 'areas') {
      const font = `700 ${zoom >= 14 ? 13 : 11}px ${family}`;
      for (const label of paint.areaLabels) {
        const [x, y] = offsetOf(data, label.ux, label.uy, projected.originX, projected.originY);
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        labels.push({ text: label.text, x: ox + x * scale, y: oy + y * scale + 4, font, weight: label.weight, always: label.selected });
      }
    }
    // Street names only where the background brings none of its own: the selected street always, the others close up.
    const showStreets = !this.tilesShown && zoom >= (paint.level === 'areas' ? 15.5 : 14.5);
    const font = `600 ${zoom >= 16.5 ? 13 : 12}px ${family}`;
    const name = (s: number, always: boolean) => {
      const street = data.streets[s]!;
      const anchor = this.streetAnchor[s]!;
      const x = projected.xy[2 * anchor]!;
      const y = projected.xy[2 * anchor + 1]!;
      if (x < x0 || x > x1 || y < y0 || y > y1) return;
      labels.push({ text: street.name, x: ox + x * scale, y: oy + y * scale - r - 5, font, weight: street.count, always });
    };
    if (paint.selectedStreet >= 0 && !this.tilesShown) name(paint.selectedStreet, true);
    if (showStreets) {
      const box = this.runBox;
      let last = -1;
      for (const [k, run] of data.runs.entries()) {
        if (run.street === last || run.street === paint.selectedStreet) continue;
        if (!(box[4 * k]! <= x1 && box[4 * k + 2]! >= x0 && box[4 * k + 1]! <= y1 && box[4 * k + 3]! >= y0)) continue;
        last = run.street;
        name(run.street, false);
      }
    }
    if (labels.length === 0) return;
    // The selection first, then the largest; a name that would run into one already placed is left out.
    labels.sort((a, b) => Number(b.always) - Number(a.always) || b.weight - a.weight);
    const placed: [number, number, number, number][] = [];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    let budget = 80;
    for (const label of labels) {
      if (budget <= 0) break;
      const width = this.widthOf(ctx, label.font, label.text);
      const left = label.x - width / 2 - 4;
      const right = label.x + width / 2 + 4;
      const top = label.y - 13;
      const bottom = label.y + 4;
      if (!label.always && placed.some((p) => left < p[2] && right > p[0] && top < p[3] && bottom > p[1])) continue;
      placed.push([left, top, right, bottom]);
      budget--;
      ctx.font = label.font;
      ctx.strokeStyle = palette.halo;
      ctx.lineWidth = 4;
      ctx.strokeText(label.text, label.x, label.y);
      ctx.fillStyle = palette.label;
      ctx.fillText(label.text, label.x, label.y);
    }
  }

  // -------------------------------------------------------------- pointing

  private hitAt(latlng: L.LatLng): Hit | null {
    const paint = this.paint;
    if (!paint) return null;
    const { data, projected } = this;
    if (paint.level === 'blocks') {
      const block = blockAt(data.blocks, data.hex, (latlng.lng - data.origin[0]) / POINT_UNIT, (latlng.lat - data.origin[1]) / POINT_UNIT);
      return block ? { kind: 'block', block: data.blocks.indexOf(block) } : null;
    }
    const scale = 256 * 2 ** this.map.getZoom();
    const reach = Math.max(REACH, this.radius(this.map.getZoom(), paint.level) + 8) / scale;
    const point = nearestPoint(this.grid, projected.xy, mercatorX(latlng.lng) - projected.originX, mercatorY(latlng.lat) - projected.originY, reach);
    return point < 0 ? null : { kind: 'point', street: data.pointStreet[point]!, run: data.pointRun[point]! };
  }

  private hover(event: L.LeafletMouseEvent): void {
    // A finger has no hover: the tap opens the detail instead.
    if ((event.originalEvent as PointerEvent).pointerType === 'touch' || !window.matchMedia('(hover: hover)').matches) return;
    const hit = this.hitAt(event.latlng);
    const container = this.map.getContainer();
    container.classList.toggle('over-unit', hit !== null);
    const words = hit ? this.handlers.describe(hit) : null;
    if (!words) {
      this.hideTip();
      return;
    }
    const title = document.createElement('strong');
    title.textContent = words.title;
    const line = document.createElement('span');
    line.textContent = words.line;
    this.tip.replaceChildren(title, line);
    this.tip.hidden = false;
    const size = this.map.getSize();
    const width = this.tip.offsetWidth;
    const height = this.tip.offsetHeight;
    const x = Math.min(size.x - width - 6, Math.max(6, event.containerPoint.x + 14));
    const above = event.containerPoint.y - height - 12;
    this.tip.style.left = `${x}px`;
    this.tip.style.top = `${above >= 6 ? above : event.containerPoint.y + 18}px`;
  }

  private hideTip(): void {
    this.tip.hidden = true;
    this.map.getContainer().classList.remove('over-unit');
  }
}
