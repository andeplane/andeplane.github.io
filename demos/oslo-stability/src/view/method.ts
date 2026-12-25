/**
 * "What this counts": what the number is and is not, what is left out and why, and how
 * much of Oslo the file covers. Every count in it is read from the file, so the same text
 * is true for the first streets and for the whole city.
 */
import { type Dataset, MIN_HOMES, REGISTER_START } from '../core/data.ts';
import { MAX_YEARS, MIN_YEARS } from '../core/measure.ts';
import { DEFAULT_MIN, MINS } from '../core/ranking.ts';
import { areaNoun, coversAll, exclusions, formatCount, formatDate } from '../core/text.ts';
import { el } from './dom.ts';

function item(lead: string, text: string): HTMLLIElement {
  return el('li', {}, [el('b', { text: lead }), ` ${text}`]);
}

export function renderMethod(host: HTMLElement, data: Dataset): void {
  const { coverage } = data;
  const num = (value: number) => el('span', { class: 'num', text: formatCount(value) });
  const since = REGISTER_START.slice(0, 4);
  const streets = [num(coverage.streets), coverage.streets === 1 ? ' street' : ' streets'];
  const counted = [num(coverage.homes), ' homes counted, at ', num(coverage.addresses), ' addresses'];
  const lead = coversAll(coverage)
    ? el('p', { class: 'coverage' }, ['Covers all of Oslo: ', ...streets, ', ', ...counted, `. As of ${formatDate(data.asOf)}.`])
    : el('p', { class: 'coverage' }, ['Covers ', ...streets, ' so far, not all of Oslo: ', ...counted, ` in those streets. As of ${formatDate(data.asOf)}.`]);

  const { own, section, share } = coverage.kinds;
  const kinds = el('ul', {}, [
    own > 0 ? el('li', {}, [num(own), ' with a title of their own: houses, and other homes that are a property in themselves.']) : null,
    section > 0 ? el('li', {}, [num(section), ' owner-occupied flats and other homes that are a section of a building (eierseksjon).']) : null,
    share > 0
      ? el('li', {}, [
          num(share),
          ` homes in housing co-ops (borettslag), where the home is a share in the co-op. Their transfers have been registered since ${since}. A co-op home with no transfer since then is not in the source at all, so those are worked out: the dwellings the co-op has in the address register, less the shares the source lists.`,
        ])
      : null,
  ]);
  const older = data.all.o;

  const left = exclusions(coverage);
  const leftOut = el('ul', {}, left.map((line) => el('li', {}, [num(line.count), ` ${line.what}.`])));

  const parts: (HTMLElement | null)[] = [
    lead,
    el('ul', {}, [
      item(
        'The latest transfer only.',
        'For each home the source gives the date of its latest registered transfer of ownership (tinglysing). Earlier ones are not in the data: a home sold in 2010 and again in 2024 counts as 2024. So this is not how many times homes were sold, and it cannot show how a street was before.',
      ),
      item('Any change of owner counts.', 'A sale, but also inheritance, a gift or a divorce settlement.'),
      item('Not people moving.', 'Tenants do not show up, and an owner may live somewhere else.'),
      item(
        `“Changed hands in the last N years”`,
        `is the share of counted homes whose latest transfer is less than N years old on the date above, for N from ${MIN_YEARS} to ${MAX_YEARS}. A year is 365.25 days. The median is worked out from whole years, so it is given as “about”.`,
      ),
    ]),
    el('h3', { text: 'Which homes are counted' }),
    el('p', { text: 'A home is counted when it can change hands by itself. Of the homes counted:' }),
    kinds,
    older > 0
      ? el('p', {}, [
          num(older),
          ` of the homes counted have no transfer since ${since}. They are in every total and never among those that changed hands, which is right for every setting of the control: the register goes back further than its ${MAX_YEARS} years. Where they are the middle of a group, its median is given as “more than ${data.registerYears} years”. The working-out assumes that every dwelling of a co-op is a share; where that is off, the count of such homes is off with it.`,
        ])
      : null,
    data.all.fresh > 0
      ? el('p', {}, [
          num(data.all.fresh),
          ' of the homes counted are in new buildings: properties of ten or more homes that all changed hands in the last ten years. A first sale is a transfer like any other, so a new building shows as high turnover. The detail of a street, postcode or block says how many of its homes these are.',
        ])
      : null,
    el('h3', { text: 'What is left out' }),
    left.length > 0 ? el('p', { text: 'Dwellings left out, each under one reason:' }) : null,
    left.length > 0 ? leftOut : null,
    el('p', {
      text: 'Flats change hands far more often than houses, so a figure for all homes says much about what kind of homes a street has. The type filter compares like with like.',
    }),
    el('h3', { text: 'Small numbers' }),
    el('p', {
      text: `No figure is shown for fewer than ${MIN_HOMES} counted homes. Every figure says how many homes it rests on. The ranking starts at ${DEFAULT_MIN} homes; it can be lowered to ${MINS.filter((value) => value !== DEFAULT_MIN).join(' or ')}.`,
    }),
    el('h3', { text: 'The map' }),
    el('p', {
      text: `Areas are ${areaNoun(2)}${areaNoun() === 'postcode' ? ', described by the streets with most addresses in them' : ''}. A dot is an address with a dwelling and takes the colour of its street, or on Areas of its ${areaNoun()}. It never shows the homes at that address. Blocks are hexagons ${formatCount(Math.round(data.hex.r * 2))} m across, laid over the city regardless of streets. The six colour classes are 5 or 10 points wide and centred on the figure for everything covered, so they move with the years and the type you choose. The legend shows the boundaries in use.`,
    }),
  ];
  host.replaceChildren(...parts.filter((part) => part !== null));
}
