/**
 * The language-and-country picker: a modal dialog with a search field and one list.
 * Full-screen on a phone, a centred panel on wide screens (see style.css).
 */
import { type PickerEntry, searchPicker } from '../ui/search.ts';
import { el } from './dom.ts';

export interface PickerElements {
  readonly dialog: HTMLDialogElement;
  readonly input: HTMLInputElement;
  /** The scrolling area that holds the quick picks and the list. */
  readonly scroll: HTMLElement;
  /** Suggestions shown before anything is typed. */
  readonly quick: HTMLElement;
  readonly list: HTMLElement;
  readonly empty: HTMLElement;
  readonly close: HTMLButtonElement;
}

/** A group of one-tap suggestions: "For you", "Widely spoken", … */
export interface QuickGroup {
  readonly title: string;
  readonly picks: readonly { readonly entry: PickerEntry; readonly hint?: string }[];
}

export class Picker {
  private readonly elements: PickerElements;
  private readonly onChoose: (entry: PickerEntry) => void;
  private index: readonly PickerEntry[] = [];
  private results: PickerEntry[] = [];
  /** Position in `results` of the option the arrow keys are on; -1 for none. */
  private active = -1;
  private selectedLanguage = '';
  private selectedCountry: string | null = null;

  constructor(elements: PickerElements, onChoose: (entry: PickerEntry) => void) {
    this.elements = elements;
    this.onChoose = onChoose;
    const { dialog, input, list, close } = elements;
    input.autofocus = true;
    input.addEventListener('input', () => this.search());
    input.addEventListener('keydown', (event) => this.key(event));
    close.addEventListener('click', () => dialog.close());
    // A click on the backdrop lands on the dialog element itself.
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    list.addEventListener('click', (event) => {
      const option = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]');
      if (!option) return;
      const entry = this.results[Number(option.dataset.index)];
      if (entry) this.choose(entry);
    });
    list.addEventListener('pointermove', (event) => {
      const option = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]');
      if (!option || event.pointerType !== 'mouse') return;
      const position = Number(option.dataset.index);
      if (position !== this.active && !this.results[position]?.disabled) this.setActive(position, false);
    });
  }

  setIndex(index: readonly PickerEntry[]): void {
    this.index = index;
  }

  /** The suggestions offered before the visitor types. */
  setQuick(groups: readonly QuickGroup[]): void {
    this.elements.quick.replaceChildren(
      ...groups
        .filter((group) => group.picks.length > 0)
        .map((group) =>
          el('section', {}, [
            el('h3', { text: group.title }),
            el(
              'div',
              { class: 'chips' },
              group.picks.map(({ entry, hint }) => {
                const chip = el('button', { class: 'chip', attrs: { type: 'button' } }, [
                  entry.label,
                  hint ? el('small', { text: hint }) : null,
                ]);
                chip.addEventListener('click', () => this.choose(entry));
                return chip;
              }),
            ),
          ]),
        ),
    );
  }

  open(selectedLanguage: string, selectedCountry: string | null): void {
    this.selectedLanguage = selectedLanguage;
    this.selectedCountry = selectedCountry;
    this.elements.input.value = '';
    this.search();
    if (!this.elements.dialog.open) this.elements.dialog.showModal();
    this.elements.input.focus();
  }

  private isSelected(entry: PickerEntry): boolean {
    return entry.kind === 'language'
      ? this.selectedCountry === null && entry.id === this.selectedLanguage
      : entry.id === this.selectedCountry;
  }

  private search(): void {
    const { input, list, empty } = this.elements;
    const query = input.value;
    this.results = searchPicker(this.index, query);
    const grouped = query.trim() === '';
    const nodes: HTMLElement[] = [];
    let previousKind: string | null = null;
    this.results.forEach((entry, position) => {
      if (grouped && entry.kind !== previousKind) {
        nodes.push(
          el('li', {
            class: 'picker-group',
            text: entry.kind === 'language' ? 'Languages' : 'Countries',
            attrs: { role: 'presentation' },
          }),
        );
        previousKind = entry.kind;
      }
      const selected = this.isSelected(entry);
      const kind = entry.disabled ? 'no data' : grouped ? '' : entry.kind;
      nodes.push(
        el(
          'li',
          {
            class: 'picker-option',
            attrs: {
              role: 'option',
              id: `picker-option-${position}`,
              'data-index': String(position),
              'aria-selected': String(selected),
              ...(entry.disabled ? { 'aria-disabled': 'true' } : {}),
            },
          },
          [
            el('span', {}, [
              el('span', { class: 'opt-label', text: entry.label }),
              entry.detail
                ? el('span', {
                    class: 'opt-detail',
                    text: entry.detail,
                    attrs: entry.kind === 'language' ? { lang: entry.id } : {},
                  })
                : null,
            ]),
            kind ? el('span', { class: 'opt-kind', text: kind }) : null,
          ],
        ),
      );
    });
    list.replaceChildren(...nodes);
    this.elements.scroll.scrollTop = 0;
    this.elements.quick.hidden = !grouped;
    list.hidden = this.results.length === 0;
    empty.hidden = this.results.length > 0;
    if (this.results.length === 0) {
      empty.textContent = `No language or country matches “${query.trim()}”. Try its English name, or the name of a country where it is spoken.`;
    }
    // With a query, the best usable match is one Enter away; without, nothing is preselected.
    this.setActive(grouped ? -1 : this.results.findIndex((entry) => !entry.disabled), false);
  }

  private setActive(position: number, scroll: boolean): void {
    const { input, list } = this.elements;
    list.querySelector('.is-active')?.classList.remove('is-active');
    this.active = position;
    const option = position >= 0 ? list.querySelector<HTMLElement>(`#picker-option-${position}`) : null;
    if (option) {
      option.classList.add('is-active');
      input.setAttribute('aria-activedescendant', option.id);
      if (scroll) option.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  /** The next usable option from `from` in direction `step`, or -1. */
  private step(from: number, step: 1 | -1): number {
    for (let i = from + step; i >= 0 && i < this.results.length; i += step) {
      if (!this.results[i]!.disabled) return i;
    }
    return -1;
  }

  private key(event: KeyboardEvent): void {
    let next: number | null = null;
    switch (event.key) {
      case 'ArrowDown':
        next = this.step(this.active, 1);
        break;
      case 'ArrowUp':
        next = this.active <= 0 ? -1 : this.step(this.active, -1);
        break;
      case 'Enter': {
        event.preventDefault();
        const entry = this.results[this.active];
        if (entry) this.choose(entry);
        return;
      }
      default:
        return;
    }
    event.preventDefault();
    if (next !== null && next !== -1) this.setActive(next, true);
  }

  private choose(entry: PickerEntry): void {
    if (entry.disabled || !entry.languageId) return;
    this.elements.dialog.close();
    this.onChoose(entry);
  }
}
