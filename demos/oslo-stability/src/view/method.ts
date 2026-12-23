/**
 * "What this counts": what the number is and is not, what is left out and why, and how
 * much of Oslo the file covers. Every count in it is read from the file, so the same text
 * is true for the first streets and for the whole city.
 */
import { type Dataset, MIN_HOMES } from '../core/data.ts';
import { MAX_YEARS, MIN_YEARS } from '../core/measure.ts';
import { DEFAULT_MIN, LOW_MIN } from '../core/ranking.ts';
import { coversAll, exclusions, formatCount, formatDate } from '../core/text.ts';
import { el } from './dom.ts';

function item(lead: string, text: string): HTMLLIElement {
  return el('li', {}, [el('b', { text: lead }), ` ${text}`]);
}

export function renderMethod(host: HTMLElement, data: Dataset): void {
  const { coverage } = data;
  const num = (value: number) => el('span', { class: 'num', text: formatCount(value) });
  const streets = [num(coverage.streets), coverage.streets === 1 ? ' street' : ' streets'];
  const lead = coversAll(coverage)
    ? el('p', { class: 'coverage' }, ['Covers all of Oslo: ', ...streets, ', ', num(coverage.homes), ' homes counted, at ', num(coverage.addresses), ` addresses. As of ${formatDate(data.asOf)}.`])
    : el('p', { class: 'coverage' }, [
        'Covers ',
        ...streets,
        ' so far, not all of Oslo: ',
        num(coverage.homes),
        ' homes counted, at ',
        num(coverage.addresses),
        ` addresses in those streets. As of ${formatDate(data.asOf)}.`,
      ]);

  const left = exclusions(coverage);
  const leftOut = el('ul', {}, left.map((line) => el('li', {}, [num(line.count), ` ${line.what}.${line.why ? ` ${line.why}` : ''}`])));

  const parts: (HTMLElement | null)[] = [
    lead,
    el('ul', {}, [
      item(
        'The latest transfer only.',
        'For each home the land register gives the date of its latest registered transfer of ownership (tinglysing). Earlier ones are not in the data: a home sold in 2010 and again in 2024 counts as 2024. So this is not how many times homes were sold, and it cannot show how a street was before.',
      ),
      item('Any change of owner counts.', 'A sale, but also inheritance, a gift or a divorce settlement.'),
      item('Not people moving.', 'Tenants do not show up, and an owner may live somewhere else.'),
      item(
        `“Changed hands in the last N years”`,
        `is the share of counted homes whose latest transfer is less than N years old on the date above, for N from ${MIN_YEARS} to ${MAX_YEARS}. A year is 365.25 days. The median is worked out from whole years, so it is given as “about”.`,
      ),
    ]),
    el('h3', { text: 'What is left out' }),
    el('p', {
      text: 'A home is counted only if it has a transfer date of its own. Where many homes share one property, the register’s date is that of whichever home sold last, and counting it for every address would make the street look as if everybody had just moved in.',
    }),
    left.length > 0 ? el('p', { text: 'Addresses left out, each under the first reason that applies:' }) : null,
    left.length > 0 ? leftOut : null,
    el('p', {
      text: 'Homes in housing co-ops (borettslag) and share-owned flats (aksjeleiligheter) are not counted at all. What is left out is mostly flats and co-op homes, which may change hands at another rate than the homes counted here.',
    }),
    el('h3', { text: 'Small numbers' }),
    el('p', {
      text: `No figure is shown for fewer than ${MIN_HOMES} counted homes, and a few more are held back so that a small group cannot be worked out by subtraction. Every figure says how many homes it rests on. The ranking starts at ${DEFAULT_MIN} homes unless you lower it to ${LOW_MIN}.`,
    }),
    el('h3', { text: 'The map' }),
    el('p', {
      text: `Areas are postcodes. A dot is an address and takes the colour of its street, or on Areas of the postcode most of the street lies in. It never shows the home at that address. Blocks are hexagons ${formatCount(Math.round(data.hex.r * 2))} m across, laid over the city regardless of streets. The six colour classes are 5 or 10 points wide and centred on the figure for everything covered, so they move with the years and the type you choose. The legend shows the boundaries in use.`,
    }),
  ];
  host.replaceChildren(...parts.filter((part) => part !== null));
}
