/**
 * The gallery of statistics: cards with a small live map, grouped by category once there
 * are many, with a category filter and a search that appear only then. The same view,
 * compact, is the list of the switcher inside a statistic.
 */
import { categoryById, categoryLabel } from '../stats/categories.ts';
import { type GalleryFilter, galleryHasTools, gallerySections, newStatistic, populatedCategories } from '../stats/gallery.ts';
import { sourceSummary } from '../stats/registry.ts';
import { filterHint } from '../stats/series.ts';
import type { Statistic } from '../stats/types.ts';
import { el } from './dom.ts';
import type { ThumbPainter } from './thumbs.ts';

export interface GalleryElements {
  /** Holds the category chips and the search field; hidden while there are few statistics. */
  readonly tools: HTMLElement;
  readonly categories: HTMLElement;
  readonly search: HTMLInputElement;
  readonly sections: HTMLElement;
  /** Shown instead of the sections when nothing matches. */
  readonly empty: HTMLElement;
}

export interface GalleryOptions {
  /** Small cards in one column: the switcher. */
  readonly compact: boolean;
  /** The address a card links to. */
  hrefFor(stat: Statistic): string;
  /** A card was chosen. `thumb` is its small map, for the map to grow out of. */
  open(stat: Statistic, thumb: HTMLCanvasElement | null): void;
  /** The category or the search changed. `what` says which; the text itself stays here. */
  filterChanged(filter: GalleryFilter, what: 'category' | 'search'): void;
}

export interface GalleryState extends GalleryFilter {
  /** `YYYY-MM-DD`, for the "New" marker. */
  readonly today: string;
  /** The statistic that is open (the switcher marks it). */
  readonly current?: string | null;
}

export class GalleryView {
  private readonly elements: GalleryElements;
  private readonly stats: readonly Statistic[];
  private readonly thumbs: ThumbPainter;
  private readonly options: GalleryOptions;
  private state: GalleryState = { category: null, query: '', today: '' };
  private readonly thumbById = new Map<string, HTMLCanvasElement>();

  constructor(elements: GalleryElements, stats: readonly Statistic[], thumbs: ThumbPainter, options: GalleryOptions) {
    this.elements = elements;
    this.stats = stats;
    this.thumbs = thumbs;
    this.options = options;
    elements.search.addEventListener('input', () => {
      this.state = { ...this.state, query: elements.search.value };
      this.renderSections();
      options.filterChanged({ category: this.state.category, query: this.state.query }, 'search');
    });
  }

  /** The small map of a statistic's card, when the card is on the page. */
  thumbFor(id: string): HTMLCanvasElement | null {
    const canvas = this.thumbById.get(id);
    return canvas?.isConnected ? canvas : null;
  }

  get filter(): GalleryFilter {
    return { category: this.state.category, query: this.state.query };
  }

  render(state: GalleryState): void {
    this.state = state;
    const { tools, categories, search } = this.elements;
    const hasTools = galleryHasTools(this.stats);
    tools.hidden = !hasTools;
    if (search.value !== state.query) search.value = state.query;
    if (hasTools) {
      const chip = (label: string, id: string | null, count: number) => {
        const button = el('button', { class: 'chip', attrs: { type: 'button', 'aria-pressed': String(state.category === id) } }, [
          label,
          el('small', { text: String(count) }),
        ]);
        button.addEventListener('click', () => this.setCategory(id));
        return button;
      };
      categories.replaceChildren(
        chip('All', null, this.stats.length),
        ...populatedCategories(this.stats).map(({ category, count }) => chip(category.label, category.id, count)),
      );
    } else {
      categories.replaceChildren();
    }
    this.renderSections();
  }

  private setCategory(id: string | null): void {
    if (id === this.state.category) return;
    this.state = { ...this.state, category: id };
    this.render(this.state);
    this.options.filterChanged(this.filter, 'category');
  }

  private clearSearch(): void {
    this.state = { ...this.state, query: '' };
    this.render(this.state);
    this.options.filterChanged(this.filter, 'search');
  }

  private renderSections(): void {
    const { sections, empty } = this.elements;
    const { state } = this;
    const hasTools = galleryHasTools(this.stats);
    const groups = gallerySections(this.stats, state);
    const fresh = newStatistic(this.stats, state.today);
    this.thumbById.clear();

    const nodes = groups.map((group) => {
      const cards = el('ul', { class: this.options.compact ? 'cards cards-compact' : 'cards' },
        group.stats.map((stat) => el('li', {}, [this.card(stat, stat === fresh, group.category === null)])),
      );
      cards.dataset.count = String(Math.min(group.stats.length, 4));
      if (!group.category) return el('section', { class: 'gallery-section' }, [cards]);
      const head: (HTMLElement | null)[] = [
        el('h2', { text: group.category.label }),
        el('p', { text: group.category.description }),
      ];
      // Without the filter chips there is no other way out of a category that came with the address.
      if (!hasTools && state.category) {
        const all = el('button', { class: 'link-button', text: `Show all ${this.stats.length} maps`, attrs: { type: 'button' } });
        all.addEventListener('click', () => this.setCategory(null));
        head.push(all);
      }
      return el('section', { class: 'gallery-section' }, [el('div', { class: 'section-head' }, head), cards]);
    });
    sections.replaceChildren(...nodes);
    this.thumbs.prune();

    empty.hidden = groups.length > 0;
    if (groups.length === 0) {
      const query = state.query.trim();
      const category = categoryById(state.category);
      const children: (HTMLElement | string)[] = [];
      if (query) {
        children.push(el('p', { text: `No map matches “${query}”${category ? ` in ${category.label}` : ''}. Try a broader word, such as “health” or “language”.` }));
        const clear = el('button', { class: 'button secondary', text: 'Clear the search', attrs: { type: 'button' } });
        clear.addEventListener('click', () => this.clearSearch());
        children.push(clear);
      } else if (category) {
        children.push(el('p', { text: `There are no maps in ${category.label} yet.` }));
        const all = el('button', { class: 'button secondary', text: 'Show all maps', attrs: { type: 'button' } });
        all.addEventListener('click', () => this.setCategory(null));
        children.push(all);
      } else {
        children.push(el('p', { text: 'There are no maps yet.' }));
      }
      empty.replaceChildren(...children);
    }
  }

  private card(stat: Statistic, isNew: boolean, showCategory: boolean): HTMLElement {
    const canvas = el('canvas', { attrs: { 'aria-hidden': 'true' } });
    this.thumbById.set(stat.id, canvas);
    const current = this.state.current === stat.id;
    const source = sourceSummary(stat);
    const hint = stat.kind === 'value' ? filterHint(stat) : '';
    const link = el(
      'a',
      {
        class: 'stat-card',
        attrs: { href: this.options.hrefFor(stat), 'data-stat': stat.id, ...(current ? { 'aria-current': 'page' } : {}) },
      },
      [
        el('span', { class: 'card-map' }, [canvas, isNew ? el('span', { class: 'card-new', text: 'New' }) : null]),
        el('span', { class: 'card-text' }, [
          showCategory ? el('span', { class: 'card-category', text: categoryLabel(stat.category) }) : null,
          el('span', { class: 'card-title', text: stat.title }),
          el('span', { class: 'card-hook', text: this.options.compact ? stat.question : stat.hook }),
          this.options.compact
            ? current
              ? el('span', { class: 'card-meta', text: 'You are looking at this map' })
              : null
            : el('span', { class: 'card-meta' }, [
                el('span', { text: stat.period }),
                el('span', {}, [el('span', { class: 'visually-hidden', text: 'Source: ' }), source]),
                hint ? el('span', { class: 'card-filters', text: hint }) : null,
              ]),
        ]),
      ],
    );
    link.addEventListener('click', (event) => {
      // A plain click opens the map in place; with a modifier the browser opens the link itself.
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      this.options.open(stat, canvas.dataset.painted ? canvas : null);
    });
    this.thumbs.attach(canvas, stat);
    return link;
  }
}
