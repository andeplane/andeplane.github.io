/** A row of a list: a unit with its figure, or a unit that has none. Used by the ranking and the detail. */
import type { Level, TypeFilter, Unit } from '../core/data.ts';
import type { Reading } from '../core/measure.ts';
import { formatCount, formatShare, homesNoun, unitTitle } from '../core/text.ts';
import { el } from './dom.ts';

export interface RowOptions {
  readonly level: Level;
  readonly unit: Unit;
  readonly reading: Reading | null;
  readonly type: TypeFilter;
  /** The colour of the unit's class. */
  readonly color: string;
  /** The place in the ranking, when the row has one. */
  readonly place?: number | null;
  /** Most of its homes are in new buildings: said on the row. */
  readonly mostlyNew?: boolean;
  /** A second line after the counts: a postcode, the other streets of a block. */
  readonly where?: string;
  readonly current?: boolean;
  /** Without the column for the place: the lists inside a detail. */
  readonly compact?: boolean;
  open(): void;
}

export function unitRow(options: RowOptions): HTMLLIElement {
  const { level, unit, reading, type } = options;
  const title = unitTitle(level, unit);
  const counts = reading
    ? `${formatCount(reading.changed)} of ${formatCount(reading.n)} ${homesNoun(type, reading.n)}`
    : `${formatCount(unit.n)} counted ${homesNoun('all', unit.n)}`;
  const main = el('span', { class: 'rank-main' }, [
    el('span', { class: 'rank-name', text: title }),
    el('span', { class: 'rank-where', text: options.where ? `${counts} · ${options.where}` : counts }),
    options.mostlyNew ? el('span', { class: 'rank-flag', text: 'Mostly first sales in new buildings' }) : null,
  ]);
  let value: HTMLElement;
  if (reading) {
    const fill = el('i');
    fill.style.width = `${Math.max(2, reading.share * 100)}%`;
    fill.style.background = options.color;
    value = el('span', { class: 'rank-value' }, [
      el('span', { class: 'rank-score', text: formatShare(reading.share) }),
      el('span', { class: 'bar', attrs: { 'aria-hidden': 'true' } }, [fill]),
    ]);
  } else {
    value = el('span', { class: 'rank-value' }, [el('span', { class: 'rank-score', text: 'no figure' })]);
  }
  const button = el('button', { class: reading ? 'rank-row' : 'rank-row is-quiet', attrs: { type: 'button' } }, [
    options.compact ? null : el('span', { class: 'rank-n', text: options.place ? String(options.place) : '' }),
    main,
    value,
  ]);
  if (options.current) button.setAttribute('aria-current', 'true');
  button.addEventListener('click', () => options.open());
  return el('li', {}, [button]);
}
