/**
 * The source of a statistic: who published the numbers, in which edition, under which
 * licence, when they were fetched, what was done to them, what they cover and what to
 * keep in mind. A statistic without this is a rumour, so it is a section of its own.
 */
import { sourceSummary } from '../stats/registry.ts';
import type { Series } from '../stats/series.ts';
import type { StatSource, Statistic } from '../stats/types.ts';
import { el } from './dom.ts';

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "7 December 2026" from `2026-12-07`. */
export function longDate(iso: string): string {
  return DATE.format(new Date(`${iso}T00:00:00Z`));
}

function link(text: string, href: string, rel = 'noreferrer'): HTMLElement {
  return el('a', { text, attrs: { href, rel } });
}

function sourceEntry(source: StatSource, several: boolean): HTMLElement {
  const facts = el('dl', { class: 'source-facts' }, [
    el('dt', { text: 'Dataset' }),
    el('dd', {}, [link(source.dataset, source.url)]),
    el('dt', { text: 'Licence' }),
    el('dd', {}, [link(source.licence.name, source.licence.url, 'noreferrer license')]),
    el('dt', { text: 'Retrieved' }),
    el('dd', {}, [
      longDate(source.retrieved),
      // The route the files came by is secondary: the source is the publisher above.
      source.retrievedVia ? el('span', { class: 'source-via' }, ['Retrieved via ', link(source.retrievedVia.name, source.retrievedVia.url)]) : null,
      source.retrievedVia ? el('span', { class: 'source-via', text: source.retrievedVia.what }) : null,
    ]),
    el('dt', { text: 'What we did' }),
    el('dd', { text: source.processing }),
    el('dt', { text: 'Cite as' }),
    el('dd', { class: 'source-cite', text: source.citation }),
  ]);
  return el('article', { class: 'source-entry' }, [
    el(several ? 'h3' : 'p', { class: 'source-publisher', text: source.publisher }),
    facts,
  ]);
}

/**
 * Fill the source section. `coverage` is the sentence the page worked out from the data
 * ("236 countries and areas: all 193 UN member states and 43 others."), when there is one.
 */
export function renderSource(host: HTMLElement, stat: Statistic | Series, coverage: string | null): void {
  const several = stat.sources.length > 1;
  const lowCoverage = stat.kind === 'value' ? stat.lowCoverageNote : undefined;
  host.replaceChildren(
    el('h2', { text: several ? 'Sources' : 'Source', attrs: { id: 'source-title', tabindex: '-1' } }),
    el('p', { class: 'source-period' }, [el('b', { text: 'Period: ' }), stat.period, stat.kind === 'value' ? `. ${stat.measure}.` : '.']),
    ...stat.sources.map((source) => sourceEntry(source, several)),
    el('div', { class: 'source-notes' }, [
      el('h3', { text: 'What it covers' }),
      el('p', { text: [coverage, stat.coverage, lowCoverage].filter(Boolean).join(' ') }),
      el('h3', { text: 'Keep in mind' }),
      el('ul', { class: 'limits' }, stat.caveats.map((caveat) => el('li', { text: caveat }))),
    ]),
  );
}

/** The line under the headline: "Source: UN World Population Prospects 2024", which leads to the section. */
export function renderSourceLine(host: HTMLElement, stat: Statistic | Series, section: HTMLElement, opened: () => void): void {
  const button = el('button', { class: 'link-button', text: sourceSummary(stat, 2), attrs: { type: 'button' } });
  button.addEventListener('click', () => {
    opened();
    section.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    section.querySelector<HTMLElement>('#source-title')?.focus({ preventScroll: true });
  });
  host.replaceChildren(stat.sources.length > 1 ? 'Sources: ' : 'Source: ', button);
}
