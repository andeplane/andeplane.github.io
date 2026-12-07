/**
 * The small maps of the gallery: each statistic drawn from its real data, in its real
 * colours. A thumbnail is painted when its card comes into view, so a long gallery only
 * fetches and draws what a visitor actually looks at.
 */
import type { AtlasData } from '../stats/data.ts';
import type { Statistic } from '../stats/types.ts';
import type { MapPalette, Shade } from '../ui/scale.ts';
import type { MapGeometry } from './geometry.ts';
import { paintWorld, shadeLookup } from './paint.ts';

/** The share of a thumbnail's width and height left free around the world. */
const MARGIN = 0.03;

export class ThumbPainter {
  private readonly data: Pick<AtlasData, 'preview'>;
  private readonly geometry: () => Promise<MapGeometry>;
  private readonly palette: () => MapPalette;
  private readonly shades = new Map<string, Map<string, Shade>>();
  private readonly canvases = new Map<HTMLCanvasElement, Statistic>();
  private readonly observer: IntersectionObserver | null;
  /** Called when a thumbnail could not be drawn (its data or the map failed to load). */
  onError: (stat: Statistic) => void = () => {};

  constructor(data: Pick<AtlasData, 'preview'>, geometry: () => Promise<MapGeometry>, palette: () => MapPalette) {
    this.data = data;
    this.geometry = geometry;
    this.palette = palette;
    this.observer =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                this.observer!.unobserve(entry.target);
                void this.paint(entry.target as HTMLCanvasElement);
              }
            },
            { rootMargin: '300px' },
          )
        : null;
  }

  /** Draw the statistic into the canvas once it is (nearly) on screen. */
  attach(canvas: HTMLCanvasElement, stat: Statistic): void {
    this.canvases.set(canvas, stat);
    if (this.observer) this.observer.observe(canvas);
    else void this.paint(canvas);
  }

  /** Forget canvases that have left the page. */
  prune(): void {
    for (const canvas of this.canvases.keys()) {
      if (!canvas.isConnected) {
        this.observer?.unobserve(canvas);
        this.canvases.delete(canvas);
      }
    }
  }

  /** The shades of a statistic's preview, when they have been loaded. */
  shadesOf(id: string): Map<string, Shade> | undefined {
    return this.shades.get(id);
  }

  /** Draw every thumbnail that is already painted again: the theme changed. */
  repaint(): void {
    for (const canvas of this.canvases.keys()) {
      if (canvas.isConnected && canvas.dataset.painted) void this.paint(canvas);
    }
  }

  private async paint(canvas: HTMLCanvasElement): Promise<void> {
    const stat = this.canvases.get(canvas);
    if (!stat) return;
    try {
      let shades = this.shades.get(stat.id);
      const [geometry, loaded] = await Promise.all([this.geometry(), shades ?? this.data.preview(stat)]);
      shades = loaded;
      this.shades.set(stat.id, shades);
      if (!canvas.isConnected) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round((rect.width || 320) * dpr));
      const height = Math.max(1, Math.round((rect.height || 150) * dpr));
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, width, height);
      paintWorld(
        ctx,
        geometry,
        { x: width * MARGIN, y: height * MARGIN, width: width * (1 - 2 * MARGIN), height: height * (1 - 2 * MARGIN) },
        this.palette(),
        shadeLookup(shades),
        // Thin lines: a border a pixel wide would swallow the small countries.
        { lines: Math.max(0.3, Math.min(1, width / dpr / 900)) },
      );
      canvas.dataset.painted = 'true';
      canvas.closest('.card-map')?.classList.add('is-painted');
    } catch {
      canvas.closest('.card-map')?.classList.add('is-failed');
      this.onError(stat);
    }
  }
}
