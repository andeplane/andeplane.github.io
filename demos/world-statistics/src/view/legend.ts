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
