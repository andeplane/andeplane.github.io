/**
 * The detail of a street, a postcode or a block: the count behind the percentage, the
 * median, its place among those shown, how it stands against everything covered, the
 * chart of when its homes last changed hands, what is around it, and how much one home
 * weighs in it.
 */
import { type Dataset, type Level, MIN_HOMES, REGISTER_START, type Street, type TypeFilter, type Unit, tallyFor } from '../core/data.ts';
import { nearestStreets } from '../core/geo.ts';
import { bars, median } from '../core/measure.ts';
import { type Row, mostlyNew } from '../core/ranking.ts';
import { type MapPalette, classColor } from '../core/scale.ts';
import type { ViewState } from '../core/state.ts';
import {
  TYPE_LABEL,
  areaNoun,
  comparison,
  formatCount,
  formatDate,
  formatShare,
  headline,
  levelNoun,
  medianSentence,
  noFigure,
  placeSentence,
  smallNumbers,
  unitTitle,
  unitWhere,
} from '../core/text.ts';
import { type Derived, unitClass, unitReading } from '../core/view.ts';
import { buildChart } from './chart.ts';
import { el } from './dom.ts';
import { unitRow } from './rows.ts';
import type { SheetContent } from './sheet.ts';

export interface DetailContext {
  readonly data: Dataset;
  readonly state: ViewState;
  readonly derived: Derived;
  readonly palette: MapPalette;
  readonly centres: Float64Array;
  open(level: Level, id: string): void;
  setType(type: TypeFilter): void;
  widenRanking(): void;
  showOnMap(): void;
  share(): void;
}

function fact(label: string, text: string): HTMLElement {
  return el('li', {}, [el('span', { class: 'fact-label', text: label }), el('span', { text })]);
}

function list(title: string, hint: string | null, rows: HTMLElement[]): (HTMLElement | null)[] {
  if (rows.length === 0) return [];
  return [el('h3', { text: title }), hint ? el('p', { class: 'hint', text: hint }) : null, el('ol', { class: 'near-list' }, rows)];
}

export function buildDetail(unit: Unit, context: DetailContext): SheetContent {
  const { data, state, derived, palette } = context;
  const { level, type, years } = state;
  const title = unitTitle(level, unit);
  const value = unitReading(unit, state);
  const tally = tallyFor(unit, type);
  const body: (HTMLElement | null)[] = [];

  const rowFor = (rowLevel: Level, other: Unit, where?: string): HTMLElement =>
    unitRow({
      level: rowLevel,
      unit: other,
      reading: unitReading(other, state),
      type,
      color: classColor(unitClass(other, state, derived.bounds), palette),
      mostlyNew: mostlyNew(other),
      where,
      compact: true,
      open: () => context.open(rowLevel, other.id),
    });

  if (value && tally) {
    const fill = el('i');
    fill.style.width = `${Math.max(2, value.share * 100)}%`;
    fill.style.background = classColor(unitClass(unit, state, derived.bounds), palette);
    body.push(
      el('p', { class: 'summary-line value-summary' }, [
        el('span', { class: 'summary-figure' }, [
          el('span', { class: 'big', text: formatShare(value.share) }),
          el('span', { class: 'bar', attrs: { 'aria-hidden': 'true' } }, [fill]),
        ]),
        el('span', { class: 'summary-text', text: `${headline(value, years, type)}.` }),
      ]),
    );

    const facts: HTMLElement[] = [];
    const middle = median(tally, data.registerYears);
    if (middle) facts.push(fact('Median', medianSentence(middle, type)));
    const row: Row | undefined = derived.rows.find((candidate) => candidate.unit.id === unit.id);
    if (row) {
      facts.push(fact('Place', placeSentence(row.place, row.tied, derived.rows.length, level, state.sort, state.min)));
    } else {
      facts.push(
        fact(
          'Place',
          value.n >= state.min && mostlyNew(unit) && state.fresh === 'out'
            ? `Not in the ranking, which leaves out ${levelNoun(level)} where most homes are in new buildings.`
            : `Not in the ranking, which starts at ${state.min} homes.`,
        ),
      );
    }
    if (derived.overall) facts.push(fact('Compared', comparison(value, derived.overall, type)));
    body.push(el('ul', { class: 'facts' }, facts));
    if (!row && value.n < state.min && value.n >= MIN_HOMES) {
      const widen = el('button', { class: 'link-button', text: `Rank ${levelNoun(level)} from ${MIN_HOMES} homes`, attrs: { type: 'button' } });
      widen.addEventListener('click', () => context.widenRanking());
      body.push(el('p', {}, [widen]));
    }

    if (mostlyNew(unit)) {
      body.push(
        el('p', {
          class: 'missing-note',
          text: `Most of the homes here are in new buildings: ${formatCount(unit.fresh)} of ${formatCount(unit.n)}. Their transfers are first sales, so this figure says that the buildings are new, not that people leave.`,
        }),
      );
    } else if (type === 'all' && unit.fresh > 0) {
      body.push(
        el('p', {
          class: 'hint',
          text: `${formatCount(unit.fresh)} of the ${formatCount(value.n)} ${unit.fresh === 1 ? 'is' : 'are'} in new buildings, where every home changed hands in the last ten years. A new building lifts the figure without anyone having moved out.`,
        }),
      );
    }
    body.push(el('p', { class: 'small-numbers', text: `Small numbers: ${smallNumbers(value.changed, value.n).replace(/^O/, 'o')}` }));

    body.push(el('h3', { text: `When its ${type === 'all' ? 'homes' : TYPE_LABEL[type].toLowerCase()} last changed hands` }));
    const since = Number(REGISTER_START.slice(0, 4));
    if (tally.o > 0) {
      body.push(
        el('p', {
          class: 'hint',
          text: `${formatCount(tally.o)} of them ${tally.o === 1 ? 'has' : 'have'} no transfer since the register of co-op shares began in ${since}. They count as homes, and never as changed hands.`,
        }),
      );
    }
    body.push(buildChart(bars(tally.h, years), years, type, tally.o, since));
  } else {
    const hasOwn = unit.h !== null;
    body.push(el('p', { class: 'missing-note', text: noFigure(level, title, unit.n, type, hasOwn, MIN_HOMES) }));
    if (type !== 'all' && hasOwn) {
      const all = el('button', { class: 'button secondary', text: 'Show all homes', attrs: { type: 'button' } });
      all.addEventListener('click', () => context.setType('all'));
      body.push(el('div', { class: 'sheet-actions' }, [all]));
    }
  }

  // What is around it.
  if (level === 'streets') {
    const street = unit as Street;
    const areas = street.area.map((id) => data.areas.find((area) => area.id === id)).filter((area) => area !== undefined);
    body.push(...list(`Its ${areaNoun(areas.length)}`, null, areas.map((area) => rowFor('areas', area))));
    const index = data.streets.indexOf(street);
    const near = nearestStreets(context.centres, index, 5).map((s) => data.streets[s]!);
    body.push(...list('Nearest streets', null, near.map((other) => rowFor('streets', other))));
  } else if (level === 'areas') {
    const streets = data.streets.filter((street) => street.area.includes(unit.id)).slice(0, 400);
    const direction = state.sort === 'stable' ? 1 : -1;
    const sorted = streets
      .map((street) => ({ street, reading: unitReading(street, state) }))
      .sort((a, b) => {
        if (!a.reading || !b.reading) return Number(!a.reading) - Number(!b.reading) || a.street.name.localeCompare(b.street.name, 'nb');
        return direction * (a.reading.share - b.reading.share) || b.reading.n - a.reading.n;
      });
    body.push(
      ...list(
        'Streets here',
        state.sort === 'stable' ? `Most stable first. A street can lie in more than one ${areaNoun()}.` : `Most turnover first. A street can lie in more than one ${areaNoun()}.`,
        sorted.map(({ street }) => rowFor('streets', street)),
      ),
    );
  } else if ('streets' in unit) {
    const streets = unit.streets.map((name) => data.streets.find((street) => street.name === name)).filter((street) => street !== undefined);
    body.push(...list('Streets through this block', 'The figures are for each whole street, not for its part of the block.', streets.map((street) => rowFor('streets', street))));
  }

  const show = el('button', { class: 'button secondary', text: 'Show on the map', attrs: { type: 'button' } });
  show.addEventListener('click', () => context.showOnMap());
  const share = el('button', { class: 'button secondary', text: 'Share', attrs: { type: 'button' } });
  share.addEventListener('click', () => context.share());
  body.push(el('div', { class: 'sheet-actions' }, [show, share]));

  return {
    title,
    context: `${unitWhere(level, unit, data.hex.r)}. Latest registered transfers as of ${formatDate(data.asOf)}.`,
    body,
  };
}
