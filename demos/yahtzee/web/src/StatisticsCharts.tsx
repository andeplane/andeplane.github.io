/**
 * Plain SVG charts for the Statistics view, in the style of La Belle Lucie's
 * (demos/la-belle-lucie/web/src/StatisticsCharts.tsx). Every chart has a text
 * readout of the bar or point under the pointer or keyboard cursor, so no
 * number depends on color alone.
 */
import { useEffect, useState, type ReactNode } from "react";

export const formatCount = (n: number) => new Intl.NumberFormat("en-US").format(n);
export const formatPercent = (n: number | null, digits = 2) =>
  n === null || !Number.isFinite(n) ? "No observations" : `${(n * 100).toFixed(digits)}%`;
export const fixed = (n: number | null | undefined, digits = 1) =>
  n === null || n === undefined || !Number.isFinite(n) ? "—" : n.toFixed(digits);
export const signed = (n: number, digits = 1) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(digits)}`;

/**
 * Keeps SVG text at about 12 CSS pixels whatever the chart's rendered width.
 * A callback ref, so a chart that replaces its SVG element is observed again.
 */
function useChartText(viewWidth: number) {
  const [element, setElement] = useState<SVGSVGElement | null>(null);
  useEffect(() => {
    if (!element) return;
    const update = () => {
      const width = element.getBoundingClientRect().width;
      if (width > 0) element.style.setProperty("--chart-font", `${(12 * viewWidth) / width}px`);
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    update();
    return () => observer.disconnect();
  }, [element, viewWidth]);
  return setElement;
}

export interface Bar {
  key: number;
  label: string;
  count: number;
  /** Drawn in the second color (with a legend entry explaining it). */
  accent?: boolean;
}

/** Bars with shares of `total` games; arrow keys and the pointer move a cursor. */
export function BarChart({
  title,
  bars,
  total,
  unit,
  ticks,
  selected,
  onPick,
  maximum,
  height = 230,
  describe,
  heading,
  note,
}: {
  title: string;
  bars: Bar[];
  total: number;
  /** What a bar counts, for the readout ("points", "saved rolls"). */
  unit?: string;
  /** Keys of the bars to label on the horizontal axis. */
  ticks?: number[];
  selected?: number;
  onPick?: (key: number) => void;
  maximum?: number;
  height?: number;
  describe?: (bar: Bar) => ReactNode;
  /** Bold first part of the readout; defaults to the bar label and unit. */
  heading?: (bar: Bar) => string;
  note?: ReactNode;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  // Room on the left for axis labels at 12 CSS px even on a 320 px screen.
  const width = 640,
    left = 78,
    top = 12,
    plotWidth = 550,
    plotHeight = height - 50;
  const selectedIndex = selected === undefined ? -1 : bars.findIndex((b) => b.key === selected);
  const mode = bars.reduce((best, b, i) => (b.count > bars[best].count ? i : best), 0);
  const active = Math.min(bars.length - 1, Math.max(0, hovered ?? (selectedIndex >= 0 ? selectedIndex : mode)));
  const max = maximum ?? Math.max(1e-9, ...bars.map((b) => (total ? b.count / total : 0)));
  const step = plotWidth / Math.max(1, bars.length);
  const gap = step > 6 ? Math.min(2, step * 0.15) : 0;
  const svgRef = useChartText(width);
  const indexAt = (event: { clientX: number; currentTarget: SVGSVGElement }) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    return Math.max(0, Math.min(bars.length - 1, Math.floor((x - left) / step)));
  };
  const tickKeys = ticks ?? bars.filter((_, i) => i % Math.ceil(bars.length / 8) === 0).map((b) => b.key);
  const bar = bars[active];
  if (!bars.length)
    return (
      <figure className="stats-figure">
        <figcaption>{title}</figcaption>
        <p className="stats-empty">No observations.</p>
      </figure>
    );
  return (
    <figure className="stats-figure">
      <figcaption>{title}</figcaption>
      <div
        className={`chart-interaction ${onPick ? "chart-clickable" : ""}`}
        tabIndex={0}
        role="group"
        aria-label={`${title}. Use the left and right arrow keys to read each bar.${onPick ? " Press Enter to select it." : ""}`}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            setHovered(Math.max(0, Math.min(bars.length - 1, active + (event.key === "ArrowRight" ? 1 : -1))));
          }
          if (onPick && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            onPick(bars[active].key);
          }
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title}: ${bars.length} bars from ${bars[0].label} to ${bars[bars.length - 1].label}`}
          ref={svgRef}
          onPointerMove={(event) => setHovered(indexAt(event))}
          onPointerLeave={() => setHovered(null)}
          onClick={(event) => {
            const i = indexAt(event);
            setHovered(i);
            onPick?.(bars[i].key);
          }}
        >
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={left} x2={left + plotWidth} y1={top + plotHeight * (1 - t)} y2={top + plotHeight * (1 - t)} className="chart-grid" />
              <text x={left - 7} y={top + plotHeight * (1 - t) + 4} textAnchor="end">
                {(max * t * 100).toFixed(max * 100 < 2 ? 2 : max * 100 < 20 ? 1 : 0)}%
              </text>
            </g>
          ))}
          {bars.map((b, i) => {
            const h = total ? Math.min(1, b.count / total / max) * plotHeight : 0;
            return (
              <rect
                key={b.key}
                x={left + i * step + gap / 2}
                y={top + plotHeight - h}
                width={Math.max(0.6, step - gap)}
                height={h}
                className={b.accent ? "chart-bar-accent" : "chart-bar"}
              />
            );
          })}
          <rect x={left + active * step} y={top} width={Math.max(step, 2)} height={plotHeight} className="chart-cursor" />
          {selectedIndex >= 0 && (
            <rect
              x={left + selectedIndex * step}
              y={top}
              width={Math.max(step, 2)}
              height={plotHeight}
              className="chart-selected"
            />
          )}
          {bars.map((b, i) =>
            tickKeys.includes(b.key) ? (
              <text key={b.key} x={left + (i + 0.5) * step} y={top + plotHeight + 20} textAnchor="middle">
                {b.label}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      {note}
      <div className="chart-readout" aria-live="polite">
        <strong>{heading ? heading(bar) : `${bar.label}${unit ? ` ${unit}` : ""}`}</strong>
        <span>{describe ? describe(bar) : `${formatCount(bar.count)} games · ${formatPercent(total ? bar.count / total : null)}`}</span>
      </div>
    </figure>
  );
}

export interface Series {
  id: string;
  label: string;
  /** CSS class giving the color (currentColor) of the line. */
  className: string;
  dashed?: boolean;
  points: { x: number; y: number | null; lo?: number | null; hi?: number | null }[];
}

/** Lines with optional interval whiskers, a vertical cursor and a readout. */
export function LineChart({
  title,
  series,
  xDomain,
  yDomain,
  xTicks,
  yTicks,
  xFormat = (x) => String(x),
  yFormat = (y) => String(y),
  xLabel,
  selected,
  onPick,
  readout,
  ariaLabel,
}: {
  title: string;
  series: Series[];
  xDomain: [number, number];
  yDomain: [number, number];
  xTicks: number[];
  yTicks: number[];
  xFormat?: (x: number) => string;
  yFormat?: (y: number) => string;
  xLabel: string;
  selected: number;
  onPick?: (x: number) => void;
  readout: (x: number) => ReactNode;
  ariaLabel: string;
}) {
  const width = 700,
    height = 300,
    left = 80,
    top = 14,
    pw = 600,
    ph = 236;
  const svgRef = useChartText(width);
  const span = (d: [number, number]) => d[1] - d[0] || 1;
  const x = (v: number) => left + ((v - xDomain[0]) / span(xDomain)) * pw;
  const y = (v: number) => top + (1 - (Math.max(yDomain[0], Math.min(yDomain[1], v)) - yDomain[0]) / span(yDomain)) * ph;
  const xs = [...new Set(series.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b);
  const nearest = (value: number) =>
    xs.reduce((best, v) => (Math.abs(v - value) < Math.abs(best - value) ? v : best), xs[0] ?? xDomain[0]);
  const pick = (event: { clientX: number; currentTarget: SVGSVGElement }) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const v = xDomain[0] + ((((event.clientX - rect.left) / rect.width) * width - left) / pw) * span(xDomain);
    onPick?.(nearest(v));
  };
  return (
    <figure className="stats-figure line-figure">
      <figcaption>{title}</figcaption>
      <div
        className={`chart-interaction ${onPick ? "chart-clickable" : ""}`}
        tabIndex={onPick ? 0 : undefined}
        role="group"
        aria-label={`${title}.${onPick ? " Use the left and right arrow keys to move along the curve." : ""}`}
        onKeyDown={(event) => {
          if (!onPick || (event.key !== "ArrowRight" && event.key !== "ArrowLeft")) return;
          event.preventDefault();
          const i = xs.indexOf(nearest(selected));
          onPick(xs[Math.max(0, Math.min(xs.length - 1, i + (event.key === "ArrowRight" ? 1 : -1)))]);
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ariaLabel}
          ref={svgRef}
          onPointerDown={onPick ? pick : undefined}
          onPointerMove={onPick ? (event) => event.buttons && pick(event) : undefined}
        >
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={left} x2={left + pw} y1={y(t)} y2={y(t)} className="chart-grid" />
              <text x={left - 7} y={y(t) + 4} textAnchor="end">
                {yFormat(t)}
              </text>
            </g>
          ))}
          {series.map((s) => {
            let drawing = false;
            const d = s.points
              .map((p) => {
                if (p.y === null) {
                  drawing = false;
                  return "";
                }
                const part = `${drawing ? "L" : "M"}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`;
                drawing = true;
                return part;
              })
              .join(" ");
            return (
              <g key={s.id} className={s.className}>
                {s.points
                  .filter((p) => p.lo != null && p.hi != null && p.y !== null)
                  .map((p) => (
                    <line key={p.x} x1={x(p.x)} x2={x(p.x)} y1={y(p.lo!)} y2={y(p.hi!)} className="curve-interval" />
                  ))}
                <path d={d} fill="none" stroke="currentColor" strokeWidth={2.2} strokeDasharray={s.dashed ? "6 5" : undefined} />
                {!s.dashed &&
                  s.points.length <= 60 &&
                  s.points
                    .filter((p) => p.y !== null)
                    .map((p) => <circle key={p.x} cx={x(p.x)} cy={y(p.y!)} r={2.4} fill="currentColor" />)}
              </g>
            );
          })}
          <line x1={x(selected)} x2={x(selected)} y1={top} y2={top + ph} className="curve-selection" />
          {xTicks.map((t) => (
            <text key={t} x={x(t)} y={top + ph + 22} textAnchor="middle">
              {xFormat(t)}
            </text>
          ))}
        </svg>
      </div>
      <p className="chart-axis-label">{xLabel}</p>
      <div className="chart-legend">
        {series.map((s) => (
          <span key={s.id} className={s.className}>
            <svg className="legend-line" width="26" height="10" aria-hidden="true">
              <line x1="1" x2="25" y1="5" y2="5" stroke="currentColor" strokeWidth="2.4" strokeDasharray={s.dashed ? "6 4" : undefined} />
            </svg>
            {s.label}
          </span>
        ))}
      </div>
      <div className="chart-readout" aria-live="polite">
        {readout(selected)}
      </div>
    </figure>
  );
}

/** Rows by columns of counts; each row is shaded by its own share. */
export function Heatmap({
  title,
  rows,
  columns,
  cells,
  describe,
  ariaLabel,
  columnLabel,
}: {
  title: string;
  rows: string[];
  columns: string[];
  cells: number[][];
  describe: (row: number, column: number) => ReactNode;
  ariaLabel: string;
  columnLabel: string;
}) {
  const [active, setActive] = useState<[number, number]>([rows.length - 1, columns.length - 1]);
  const width = 660,
    left = 118,
    top = 8,
    pw = 530,
    cw = pw / columns.length,
    ch = 17,
    ph = ch * rows.length,
    height = top + ph + 30;
  const svgRef = useChartText(width);
  const at = (event: { clientX: number; clientY: number; currentTarget: SVGSVGElement }): [number, number] => {
    const r = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - r.left) / r.width) * width,
      py = ((event.clientY - r.top) / r.height) * height;
    return [
      Math.max(0, Math.min(rows.length - 1, Math.floor((py - top) / ch))),
      Math.max(0, Math.min(columns.length - 1, Math.floor((px - left) / cw))),
    ];
  };
  const [ar, ac] = active;
  return (
    <figure className="stats-figure heat-figure">
      <figcaption>{title}</figcaption>
      <div
        className="chart-interaction"
        tabIndex={0}
        role="group"
        aria-label={`${title}. Use the arrow keys to read each cell.`}
        onKeyDown={(event) => {
          const move: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
          const m = move[event.key];
          if (!m) return;
          event.preventDefault();
          setActive([Math.max(0, Math.min(rows.length - 1, ar + m[0])), Math.max(0, Math.min(columns.length - 1, ac + m[1]))]);
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ariaLabel}
          ref={svgRef}
          onPointerMove={(event) => setActive(at(event))}
          onPointerDown={(event) => setActive(at(event))}
        >
          <rect x={left} y={top} width={pw} height={ph} className="heat-empty" />
          {cells.map((row, i) => {
            const rowMax = Math.max(...row) || 1;
            return row.map((n, j) =>
              n ? (
                <rect
                  key={`${i}-${j}`}
                  x={left + j * cw}
                  y={top + i * ch}
                  width={cw + 0.2}
                  height={ch + 0.2}
                  className="heat-cell"
                  opacity={Math.max(0.04, n / rowMax)}
                />
              ) : null,
            );
          })}
          <rect x={left + ac * cw} y={top + ar * ch} width={cw} height={ch} className="heat-active" />
          {rows.map((label, i) => (
            <text key={label} x={left - 8} y={top + i * ch + ch / 2 + 4} textAnchor="end">
              {label}
            </text>
          ))}
          {columns.map((label, j) =>
            j % 2 === 0 || columns.length <= 10 ? (
              <text key={label} x={left + (j + 0.5) * cw} y={top + ph + 20} textAnchor="middle">
                {label}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      <p className="chart-axis-label">{columnLabel}</p>
      <div className="chart-readout" aria-live="polite">
        {describe(ar, ac)}
      </div>
    </figure>
  );
}
