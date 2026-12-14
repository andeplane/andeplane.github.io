/** The legend on the map: a title, the six classes with the number at each left edge, and the other map colours. */
import { el } from './dom.ts';

export interface LegendContent {
  /** "Similarity, in percent", "Life expectancy, years". */
  readonly title: string;
  /** The classes, lowest first: the number at the left edge and a full label for assistive technology. */
  readonly classes: readonly { readonly index: number; readonly tick: string; readonly longLabel: string }[];
  /** The lowest and highest value that occur, shown above the two ends of the ramp; or null. */
  readonly ends: { readonly low: string; readonly high: string } | null;
  /** The other colours a country can have. */
  readonly keys: readonly { readonly kind: 'self' | 'home' | 'none'; readonly label: string }[];
}

export interface LegendElements {
  readonly title: HTMLElement;
  readonly ramp: HTMLElement;
  /** The line above the ramp that holds the two ends. */
  readonly ends: HTMLElement;
  readonly keys: HTMLElement;
}

export function renderLegend(elements: LegendElements, content: LegendContent): void {
  elements.title.textContent = content.title;
  elements.ramp.replaceChildren(
    ...content.classes.map((item) => {
      const swatch = el('span', { class: 'swatch' });
      swatch.style.background = `var(--shade-${item.index})`;
      return el('li', {}, [
        swatch,
        el('span', { class: 'tick', text: item.tick, attrs: { 'aria-hidden': 'true' } }),
        el('span', { class: 'visually-hidden', text: item.longLabel }),
      ]);
    }),
  );
  watchCrowding(elements.ramp);
  elements.ends.hidden = content.ends === null;
  elements.ends.replaceChildren(
    ...(content.ends
      ? [
          el('span', {}, [el('span', { class: 'visually-hidden', text: 'lowest ' }), content.ends.low]),
          el('span', {}, [el('span', { class: 'visually-hidden', text: 'highest ' }), content.ends.high]),
        ]
      : []),
  );
  elements.keys.replaceChildren(
    ...content.keys.map((key) => el('li', {}, [el('span', { class: `swatch swatch-${key.kind}` }), key.label])),
  );
}

/** Space to keep between two numbers under the ramp, in CSS pixels. */
const TICK_GAP = 3;

/**
 * Whether two neighbouring numbers under the ramp run into each other ("0.10.51"). Six
 * ticks share about 125 px of a narrow phone, so boundaries such as 0.1 / 0.5 / 1 do.
 * Measured on the text itself, which may be wider than its class.
 */
function isCrowded(ramp: HTMLElement): boolean {
  const range = document.createRange();
  let previousRight = -Infinity;
  for (const tick of ramp.querySelectorAll<HTMLElement>('.tick')) {
    if (!tick.textContent) continue;
    range.selectNodeContents(tick);
    const box = range.getBoundingClientRect();
    if (box.width === 0) continue;
    if (box.left < previousRight + TICK_GAP) return true;
    previousRight = box.right;
  }
  return false;
}

const watched = new WeakSet<HTMLElement>();

/**
 * When the numbers under the ramp would collide, only every other boundary is written
 * (`.is-crowded`); the colours stay, and every class keeps its full label for assistive
 * technology. Checked again whenever the legend changes size (rotation, a wider panel).
 */
function watchCrowding(ramp: HTMLElement): void {
  const update = () => ramp.classList.toggle('is-crowded', isCrowded(ramp));
  requestAnimationFrame(update);
  if (watched.has(ramp) || typeof ResizeObserver === 'undefined') return;
  watched.add(ramp);
  new ResizeObserver(() => requestAnimationFrame(update)).observe(ramp);
}
