/**
 * A small line plot drawn on a canvas, for the graphs inside plates: axes with round
 * tick values, one or more curves, an optional marker for "you are here".
 *
 *     drawPlot(ctx, { x: 20, y: 20, w: 300, h: 180 }, {
 *       xLabel: 'time (s)', yLabel: 'thrust (kN)',
 *       xRange: [0, 120], yRange: [0, 900],
 *       series: [{ points: [[0, 0], [1, 5], ...], color: STAGE.hot, label: 'thrust' }],
 *       marker: { x: 42, color: STAGE.ink },
 *     });
 */
import { FONT, STAGE, alpha } from './palette.ts';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Series {
  points: [number, number][];
  color: string;
  label?: string;
  width?: number;
  dashed?: boolean;
  /** Fill the area under the curve with a faint tint of the colour. */
  fill?: boolean;
}

export interface PlotOptions {
  xLabel?: string;
  yLabel?: string;
  xRange: [number, number];
  yRange: [number, number];
  series: Series[];
  /** A vertical line at x, with a dot on each series if `dots` is set. */
  marker?: { x: number; color?: string; dots?: boolean };
  /** Horizontal reference lines, such as a limit. */
  hLines?: { y: number; color: string; label?: string }[];
  /** Logarithmic axes. Ranges must then be positive. */
  logX?: boolean;
  logY?: boolean;
  /** Format tick values; defaults to compact numbers. */
  xTick?: (value: number) => string;
  yTick?: (value: number) => string;
  /** Fewer ticks and smaller text, for narrow plots. */
  compact?: boolean;
}

/** Round tick positions covering [low, high], about `count` of them. */
export function niceTicks(low: number, high: number, count = 5): number[] {
  const span = high - low;
  if (!(span > 0)) return [low];
  const raw = span / count;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const fraction = raw / power;
  const step = (fraction < 1.5 ? 1 : fraction < 3 ? 2 : fraction < 7 ? 5 : 10) * power;
  const ticks: number[] = [];
  for (let v = Math.ceil(low / step - 1e-9) * step; v <= high + step * 1e-9; v += step) {
    ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  }
  return ticks;
}

function logTicks(low: number, high: number): number[] {
  const ticks: number[] = [];
  for (let e = Math.ceil(Math.log10(low) - 1e-9); e <= Math.floor(Math.log10(high) + 1e-9); e++) ticks.push(Math.pow(10, e));
  return ticks;
}

const compactNumber = (value: number): string => {
  const size = Math.abs(value);
  if (size >= 1e6) return `${+(value / 1e6).toPrecision(3)}M`;
  if (size >= 1e4) return `${+(value / 1e3).toPrecision(3)}k`;
  return String(+value.toPrecision(4));
};

/** Maps data coordinates to canvas coordinates for a plot drawn with the same options. */
export function plotScales(rect: Rect, options: Pick<PlotOptions, 'xRange' | 'yRange' | 'logX' | 'logY' | 'compact' | 'xLabel' | 'yLabel'>) {
  const padLeft = options.compact ? 40 : 52;
  const padBottom = options.xLabel ? (options.compact ? 34 : 40) : 22;
  const padTop = options.yLabel ? 22 : 8;
  const inner: Rect = { x: rect.x + padLeft, y: rect.y + padTop, w: rect.w - padLeft - 10, h: rect.h - padTop - padBottom };
  const fx = (v: number) => (options.logX ? Math.log(v / options.xRange[0]) / Math.log(options.xRange[1] / options.xRange[0]) : (v - options.xRange[0]) / (options.xRange[1] - options.xRange[0]));
  const fy = (v: number) => (options.logY ? Math.log(v / options.yRange[0]) / Math.log(options.yRange[1] / options.yRange[0]) : (v - options.yRange[0]) / (options.yRange[1] - options.yRange[0]));
  return {
    inner,
    x: (v: number) => inner.x + fx(v) * inner.w,
    y: (v: number) => inner.y + inner.h - fy(v) * inner.h,
    /** Data x for a canvas x, clamped to the range; for dragging a marker. */
    invertX: (px: number) => {
      const t = Math.min(1, Math.max(0, (px - inner.x) / inner.w));
      return options.logX ? options.xRange[0] * Math.pow(options.xRange[1] / options.xRange[0], t) : options.xRange[0] + t * (options.xRange[1] - options.xRange[0]);
    },
  };
}

export function drawPlot(ctx: CanvasRenderingContext2D, rect: Rect, options: PlotOptions): void {
  const scale = plotScales(rect, options);
  const { inner } = scale;
  const fontSize = options.compact ? 11 : 12;
  ctx.save();
  ctx.font = `${fontSize}px ${FONT.sans}`;
  ctx.lineWidth = 1;

  const xTicks = options.logX ? logTicks(...options.xRange) : niceTicks(options.xRange[0], options.xRange[1], options.compact ? 4 : 6);
  const yTicks = options.logY ? logTicks(...options.yRange) : niceTicks(options.yRange[0], options.yRange[1], options.compact ? 4 : 5);
  const xTick = options.xTick ?? compactNumber;
  const yTick = options.yTick ?? compactNumber;

  // Grid and tick labels.
  ctx.strokeStyle = STAGE.line;
  ctx.fillStyle = STAGE.soft;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  for (const tick of yTicks) {
    const y = Math.round(scale.y(tick)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(inner.x, y);
    ctx.lineTo(inner.x + inner.w, y);
    ctx.stroke();
    ctx.fillText(yTick(tick), inner.x - 7, y);
  }
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  for (const tick of xTicks) {
    const x = Math.round(scale.x(tick)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, inner.y);
    ctx.lineTo(x, inner.y + inner.h);
    ctx.stroke();
    ctx.fillText(xTick(tick), x, inner.y + inner.h + 6);
  }

  // Axis labels.
  ctx.fillStyle = STAGE.soft;
  if (options.xLabel) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(options.xLabel, inner.x + inner.w / 2, rect.y + rect.h - 2);
  }
  if (options.yLabel) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(options.yLabel, rect.x + 2, rect.y + 2);
  }

  // Reference lines.
  for (const line of options.hLines ?? []) {
    const y = Math.round(scale.y(line.y)) + 0.5;
    if (y < inner.y || y > inner.y + inner.h) continue;
    ctx.strokeStyle = line.color;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(inner.x, y);
    ctx.lineTo(inner.x + inner.w, y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (line.label) {
      ctx.fillStyle = line.color;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(line.label, inner.x + inner.w - 4, y - 3);
    }
  }

  // Curves, clipped to the plot area.
  ctx.save();
  ctx.beginPath();
  ctx.rect(inner.x, inner.y - 1, inner.w, inner.h + 2);
  ctx.clip();
  for (const series of options.series) {
    if (series.points.length === 0) continue;
    ctx.beginPath();
    series.points.forEach(([px, py], i) => {
      const x = scale.x(px);
      const y = scale.y(py);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (series.fill) {
      ctx.save();
      const last = series.points[series.points.length - 1];
      ctx.lineTo(scale.x(last[0]), inner.y + inner.h);
      ctx.lineTo(scale.x(series.points[0][0]), inner.y + inner.h);
      ctx.closePath();
      ctx.fillStyle = alpha(series.color, 0.14);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      series.points.forEach(([px, py], i) => {
        const x = scale.x(px);
        const y = scale.y(py);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
    }
    ctx.strokeStyle = series.color;
    ctx.lineWidth = series.width ?? 2;
    ctx.lineJoin = 'round';
    ctx.setLineDash(series.dashed ? [6, 5] : []);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Frame: left and bottom axes only.
  ctx.strokeStyle = STAGE.soft;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(inner.x + 0.5, inner.y);
  ctx.lineTo(inner.x + 0.5, inner.y + inner.h + 0.5);
  ctx.lineTo(inner.x + inner.w, inner.y + inner.h + 0.5);
  ctx.stroke();

  // Marker.
  if (options.marker && options.marker.x >= Math.min(...options.xRange) && options.marker.x <= Math.max(...options.xRange)) {
    const x = Math.round(scale.x(options.marker.x)) + 0.5;
    ctx.strokeStyle = options.marker.color ?? STAGE.ink;
    ctx.beginPath();
    ctx.moveTo(x, inner.y);
    ctx.lineTo(x, inner.y + inner.h);
    ctx.stroke();
    if (options.marker.dots) {
      for (const series of options.series) {
        const y = interpolate(series.points, options.marker.x);
        if (y === null) continue;
        ctx.fillStyle = series.color;
        ctx.beginPath();
        ctx.arc(x, scale.y(y), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Legend, top right, only when curves are named.
  const named = options.series.filter((series) => series.label);
  if (named.length > 1) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    let y = inner.y + 4;
    for (const series of named) {
      ctx.fillStyle = series.color;
      ctx.fillText(series.label!, inner.x + inner.w - 6, y);
      y += fontSize + 4;
    }
  }
  ctx.restore();
}

/** Linear interpolation of a curve at x; null outside its range. Points sorted by x. */
export function interpolate(points: [number, number][], x: number): number | null {
  if (points.length === 0 || x < points[0][0] || x > points[points.length - 1][0]) return null;
  for (let i = 1; i < points.length; i++) {
    if (x <= points[i][0]) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return points[points.length - 1][1];
}
