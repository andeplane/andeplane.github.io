/**
 * The small chart of a detail: when the homes of a street, postcode or block last changed
 * hands. Thin bars on a baseline, five years to a bar, the most recent on the left; the
 * part inside the last N years is in the accent colour, so the chart shows what the
 * percentage counts. A bar tells its count on hover, focus or tap, and the same numbers
 * are in a list for screen readers.
 */
import type { Bar } from '../core/measure.ts';
import { formatCount, homesNoun, lastYears } from '../core/text.ts';
import type { TypeFilter } from '../core/data.ts';
import { el } from './dom.ts';

const SVG = 'http://www.w3.org/2000/svg';

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
}

/** A bar with its top corners rounded, standing on the baseline. */
function barPath(x: number, top: number, width: number, bottom: number, rounded: boolean): string {
  const r = rounded ? Math.min(3, width / 2, (bottom - top) / 2) : 0;
  return `M${x} ${bottom}V${top + r}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}V${bottom}z`;
}

function span(bar: Bar): string {
  return bar.to === null ? `${bar.from} years ago or more` : `${bar.from} to ${bar.to} years ago`;
}

/** `older`: homes with no transfer since the register began in `since`; they get a bar of their own, apart from the years. */
export function buildChart(bars: readonly Bar[], years: number, type: TypeFilter, older = 0, since = 2006): HTMLElement {
  const width = 320;
  const height = 132;
  const left = 2;
  const baseline = 92;
  const top = 16;
  // The homes without a known year stand apart at the right, after a gap.
  const apart = older > 0 ? 34 : 0;
  const slot = (width - 2 * left - apart) / bars.length;
  const barWidth = Math.min(16, slot - 6);
  const highest = Math.max(1, older, ...bars.map((bar) => bar.homes));
  const scale = (baseline - top) / highest;

  const root = svg('svg', { class: 'chart-bars', viewBox: `0 0 ${width} ${height}`, role: 'img' });
  const total = bars.reduce((sum, bar) => sum + bar.homes, 0) + older;
  const within = bars.reduce((sum, bar) => sum + bar.within, 0);
  root.setAttribute(
    'aria-label',
    `Bar chart of years since the latest transfer: ${formatCount(within)} of ${formatCount(total)} ${homesNoun(type, total)} within ${lastYears(years)}. The list after the chart gives every bar.`,
  );

  const note = el('p', { class: 'chart-note', text: 'Each bar is five years. Tap one for its count.' });
  const hits: SVGRectElement[] = [];
  const tallest = bars.reduce((best, bar) => (bar.homes > best.homes ? bar : best), bars[0]!);
  const select = (hit: SVGRectElement, words: string) => {
    for (const other of hits) other.classList.toggle('is-on', other === hit);
    note.textContent = `${words[0]!.toUpperCase()}${words.slice(1)}.`;
  };

  for (const [index, bar] of bars.entries()) {
    const x = left + index * slot + (slot - barWidth) / 2;
    const earlier = bar.homes - bar.within;
    const withinHeight = bar.within * scale;
    const earlierHeight = earlier * scale;
    // Where a bar holds both, the recent part stands on the baseline with a gap above it.
    const gap = bar.within > 0 && earlier > 0 ? 2 : 0;
    if (bar.within > 0) {
      root.append(svg('path', { class: 'is-within', d: barPath(x, baseline - Math.max(2, withinHeight), barWidth, baseline, earlier === 0) }));
    }
    if (earlier > 0) {
      const bottom = baseline - (bar.within > 0 ? Math.max(2, withinHeight) : 0) - gap;
      root.append(svg('path', { class: 'is-earlier', d: barPath(x, bottom - Math.max(2, earlierHeight - gap), barWidth, bottom, true) }));
    }
    if (bar === tallest && bar.homes > 0) {
      const label = svg('text', { class: 'count', x: x + barWidth / 2, y: baseline - bar.homes * scale - 5, 'text-anchor': 'middle' });
      label.textContent = formatCount(bar.homes);
      root.append(label);
    }
    // The axis names every second boundary, and the open end.
    if (bar.to === null || bar.from % 10 === 0) {
      const tick = svg('text', { x: bar.to === null ? x + barWidth / 2 : left + index * slot, y: baseline + 15, 'text-anchor': bar.to === null ? 'middle' : index === 0 ? 'start' : 'middle' });
      tick.textContent = bar.to === null ? `${bar.from}+` : String(bar.from);
      root.append(tick);
    }
    const words = `${span(bar)}: ${formatCount(bar.homes)} ${homesNoun(type, bar.homes)}`;
    const hit = svg('rect', { class: 'hit', x: left + index * slot, y: 0, width: slot, height: baseline, tabindex: 0, 'aria-label': words });
    const show = () => select(hit, words);
    hit.addEventListener('pointerenter', show);
    hit.addEventListener('focus', show);
    hit.addEventListener('click', show);
    hits.push(hit);
    root.append(hit);
  }
  if (older > 0) {
    const x = width - left - barWidth - 4;
    root.append(svg('path', { class: 'is-older', d: barPath(x, baseline - Math.max(2, older * scale), barWidth, baseline, true) }));
    const count = svg('text', { class: 'count', x: x + barWidth / 2, y: baseline - Math.max(2, older * scale) - 5, 'text-anchor': 'middle' });
    count.textContent = formatCount(older);
    root.append(count);
    const tick = svg('text', { x: x + barWidth / 2, y: baseline + 15, 'text-anchor': 'middle' });
    tick.textContent = 'none';
    root.append(tick);
    const words = `no transfer since ${since}: ${formatCount(older)} ${homesNoun(type, older)}`;
    const hit = svg('rect', { class: 'hit', x: x - 6, y: 0, width: barWidth + 12, height: baseline, tabindex: 0, 'aria-label': words });
    const show = () => select(hit, words);
    hit.addEventListener('pointerenter', show);
    hit.addEventListener('focus', show);
    hit.addEventListener('click', show);
    hits.push(hit);
    root.append(hit);
  }
  root.append(svg('line', { class: 'axis', x1: 0, y1: baseline + 0.5, x2: width - apart, y2: baseline + 0.5 }));
  if (older > 0) root.append(svg('line', { class: 'axis', x1: width - apart + 6, y1: baseline + 0.5, x2: width, y2: baseline + 0.5 }));
  const unit = svg('text', { x: width - apart, y: height - 3, 'text-anchor': 'end' });
  unit.textContent = 'years since the latest transfer';
  root.append(unit);

  const key = el('p', { class: 'chart-key' }, [
    el('span', {}, [el('i', { class: 'is-within' }), `within ${lastYears(years)}`]),
    el('span', {}, [el('i', { class: 'is-earlier' }), 'earlier']),
    older > 0 ? el('span', {}, [el('i', { class: 'is-older' }), `no transfer since ${since}`]) : null,
  ]);
  const list = el(
    'ul',
    { class: 'visually-hidden' },
    [...bars.map((bar) => el('li', { text: `${span(bar)}: ${formatCount(bar.homes)}` })), older > 0 ? el('li', { text: `no transfer since ${since}: ${formatCount(older)}` }) : null],
  );
  return el('figure', { class: 'chart' }, [key, root, note, list]);
}
