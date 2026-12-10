/**
 * A value statistic on the page: one number per country. The headline, the visitor's own
 * country in words, the highlights, the searchable ranking, a country's detail, the
 * legend, the picture, and the controls of its filters. The sentences and the ranking
 * come from `src/stats/` (tested); this file puts them on screen.
 *
 * A statistic with filters has several series; the page shows one at a time. Only the
 * series on screen is fetched, plus, when the browser is idle, the ones a single change
 * of filter away.
 */
import { coverageSentence } from '../stats/countries.ts';
import { formatNumber, formatValue } from '../stats/format.ts';
import {
  type ValueHighlight,
  type ValueView,
  buildValueView,
  callout,
  countryFacts,
  rankText,
  searchRanking,
  shareSentence,
  valueClasses,
  valueHighlights,
} from '../stats/insight.ts';
import type { RankedCountry } from '../stats/ranking.ts';
import { sourceSummary } from '../stats/registry.ts';
import { legendFor } from '../stats/scale.ts';
import {
  type Series,
  defaultSelection,
  dimensionsOf,
  nearbySelections,
  selectionFromQuery,
  selectionLabel,
  selectionParams,
  seriesOf,
} from '../stats/series.ts';
import { parseAtlasQuery, valueQuery } from '../stats/state.ts';
import type { Dimension, ValueStatistic } from '../stats/types.ts';
import { MAP_PALETTES, type Shade } from '../ui/scale.ts';
import { el, prefersReducedMotion } from '../view/dom.ts';
import { type Segment, buildSegment } from '../view/segment.ts';
import type { EnterOptions, Shell, StatController } from './controller.ts';

/** Rows of the ranking shown before "Show all". */
const RANKING_PREVIEW = 8;

/** On a statistic whose values are spread evenly, only the top class glows on the dark map. */
const BLOOM_FROM = 5;

/** Up to this many options a filter is a segmented control; beyond it, a menu. */
const SEGMENT_MAX = 4;

function staggered<T extends HTMLElement>(element: T, row: number): T {
  element.style.setProperty('--row', String(row));
  return element;
}

export function createValueController(shell: Shell, stat: ValueStatistic): StatController {
  const { dom, map } = shell;
  /** The series on screen: the statistic as its current filters make it. */
  let series: Series = seriesOf(stat, defaultSelection(stat));
  let view: ValueView | null = null;
  /** The colour class of every country with a figure. */
  let classes = new Map<string, number>();
  let country: string | null = null;
  let detailOpen = false;
  let rankingExpanded = false;
  let rankingQuery = '';
  let searchReported = false;
  let active = false;
  /** What opened the detail, so that closing it can put the focus back there. */
  let opener: { readonly from: 'map' | 'ranking' | 'highlight' | 'neighbour'; readonly code: string } | null = null;
  let lastFigure = 0;

  const classShade = (index: number): Shade => ({ kind: 'class', index });
  const shadeVar = (index: number | null) => (index === null ? 'var(--shade-none)' : `var(--shade-${index})`);

  function fills(): Map<string, Shade> {
    const out = new Map<string, Shade>();
    for (const [code, index] of classes) out.set(code, classShade(index));
    return out;
  }

  function query(): string {
    return valueQuery(stat.id, country, selectionParams(stat, series.selection));
  }

  // ------------------------------------------------------------------ filters

  const segments = new Map<string, Segment<string>>();
  const menus = new Map<string, HTMLSelectElement>();

  /** The control of one filter: a segmented control for a few options, a menu for many. */
  function filterControl(dimension: Dimension, atThumb: boolean): HTMLElement {
    const field = el('fieldset', { class: atThumb ? 'control measure' : 'control' }, [el('legend', { text: dimension.label })]);
    if (dimension.options.length <= SEGMENT_MAX) {
      const host = el('div', { class: 'seg' });
      segments.set(
        dimension.id,
        buildSegment(
          host,
          `filter-${stat.id}-${dimension.id}`,
          dimension.options.map((option) => ({ value: option.id, label: option.label })),
          (option) => void choose(dimension, option),
        ),
      );
      field.append(host);
    } else {
      const menu = el('select', { class: 'filter-menu', attrs: { 'aria-label': dimension.label } },
        dimension.options.map((option) => el('option', { text: option.label, attrs: { value: option.id } })),
      );
      menu.addEventListener('change', () => void choose(dimension, menu.value));
      menus.set(dimension.id, menu);
      field.append(el('div', { class: 'filter-menu-wrap' }, [menu]));
    }
    return field;
  }

  const dimensions = dimensionsOf(stat);
  /** The first filter rides in the bar at the thumb on a phone, when it is a segmented control. */
  const thumbFilter = dimensions[0] && dimensions[0].options.length <= SEGMENT_MAX ? dimensions[0] : null;
  const filterControls = dimensions.map((dimension) => filterControl(dimension, dimension === thumbFilter));

  function syncFilters(): void {
    for (const [id, segment] of segments) segment.update(series.selection[id]!);
    for (const [id, menu] of menus) menu.value = series.selection[id]!;
  }

  /** Fetch the series a single change of filter away while the browser is idle. */
  function fetchAhead(): void {
    const nearby = nearbySelections(stat, series.selection);
    if (nearby.length === 0) return;
    const run = () => {
      for (const selection of nearby) void shell.data.series(seriesOf(stat, selection)).catch(() => {});
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
    else setTimeout(run, 1200);
  }

  let choice = 0;
  /** The visitor changes a filter: load that series, then let its colours spread over the map. */
  async function choose(dimension: Dimension, option: string): Promise<void> {
    if (!active || series.selection[dimension.id] === option) return;
    shell.skipOpening();
    const next = seriesOf(stat, { ...series.selection, [dimension.id]: option });
    const token = ++choice;
    try {
      const file = await shell.data.series(next);
      if (!active || token !== choice) return;
      show(next, buildValueView(next, file, shell.countries), 'wave');
      shell.commit('replace');
      shell.track('Filter Changed', { statistic: stat.id, dimension: dimension.id, option, series: next.key });
      render();
      fetchAhead();
    } catch {
      if (!active || token !== choice) return;
      // The control goes back to what is on screen.
      syncFilters();
      shell.toast(`${next.labels.join(', ')} could not be loaded. Check your connection.`);
      shell.track('Error Shown', { error: 'data-load', statistic: stat.id });
    }
  }

  /** Put a series and its numbers on the page. */
  function show(next: Series, numbers: ValueView, arrival: EnterOptions['arrival']): void {
    series = next;
    view = numbers;
    classes = valueClasses(view);
    syncFilters();
    shell.showStatistic(series, `Figures for ${coverageSentence(view.coverage)}`);
    renderLegend();
    paintMap(arrival);
    renderInsight(true);
  }

  /** The country an address asks for, when the country table knows it. */
  function countryOf(search: string): string | null {
    const wanted = parseAtlasQuery(search).country;
    return wanted && Object.hasOwn(shell.countries, wanted) ? wanted : null;
  }

  // ------------------------------------------------------------------- detail

  function openCountry(code: string, from: 'map' | 'ranking' | 'highlight' | 'neighbour'): void {
    shell.skipOpening();
    if (code !== country) shell.track('Country Opened', { country: code, from, statistic: stat.id });
    if (!detailOpen) opener = { from, code };
    const wasOpen = country !== null;
    country = code;
    shell.commit(wasOpen ? 'replace' : 'push', !wasOpen);
    render();
  }

  function closeDetail(): void {
    if (country === null) return;
    const apply = () => {
      country = null;
      render();
    };
    if (!shell.leaveDetailByBack(apply)) {
      country = null;
      shell.commit('replace');
      render();
    }
  }

  /** The element the detail was opened from, as it is on the page now (the lists are redrawn in between). */
  function returnTarget(): HTMLElement | null {
    if (!opener) return null;
    if (opener.from === 'map') return dom.canvas;
    const host = opener.from === 'highlight' ? dom.highlights : dom.rankingList;
    return host.querySelector<HTMLElement>(`[data-code="${CSS.escape(opener.code)}"]`) ?? dom.rankingSearch;
  }

  function renderDetail(): void {
    if (!view || country === null) {
      shell.frame.dismiss();
      if (detailOpen) {
        detailOpen = false;
        shell.detailChanged(false, { country: null, returnTo: returnTarget() });
        opener = null;
      }
      return;
    }
    const code = country;
    const facts = countryFacts(view, code, shell.home());
    if (!facts) return;
    const home = shell.home();
    const body: (HTMLElement | null)[] = [];

    // The filters, within reach while the detail covers the bar at the thumb: the same
    // country through another series.
    const chipRows: HTMLElement[] = [];
    for (const dimension of dimensions) {
      body.push(
        el(
          'div',
          { class: 'chips sheet-filters', attrs: { role: 'group', 'aria-label': dimension.label } },
          dimension.options.map((option) => {
            const chip = el('button', {
              class: 'chip',
              text: option.label,
              attrs: { type: 'button', 'aria-pressed': String(series.selection[dimension.id] === option.id), 'data-code': `${dimension.id}:${option.id}` },
            });
            chip.addEventListener('click', () => void choose(dimension, option.id));
            return chip;
          }),
        ),
      );
      chipRows.push(body[body.length - 1]!);
    }

    if (facts.entry) {
      const swatch = el('i', { class: 'value-swatch', attrs: { 'aria-hidden': 'true' } });
      swatch.style.background = shadeVar(facts.classIndex);
      body.push(
        el('p', { class: 'summary-line value-summary' }, [
          swatch,
          el('span', { class: 'big', text: facts.value! }),
          el('span', { text: facts.rank! }),
        ]),
      );
      if (facts.year) body.push(el('p', { class: 'hint figure-year', text: facts.year }));
      const lines = [facts.versusWorld, facts.versusHome].filter((line): line is string => !!line);
      if (lines.length > 0) {
        body.push(el('ul', { class: 'facts' }, lines.map((line) => el('li', { text: `${line[0]!.toUpperCase()}${line.slice(1)}.` }))));
      }
      const around = [...[...facts.above].reverse(), facts.entry, ...facts.below];
      if (around.length > 1) {
        body.push(el('h3', { text: 'Next to it in the ranking' }));
        body.push(
          el(
            'ol',
            { class: 'rank-list near-list' },
            around.map((entry) => el('li', {}, [rankRow(entry, 'neighbour', entry.code === code)])),
          ),
        );
      }
    } else {
      body.push(el('p', { class: 'missing-note', text: facts.missing! }));
    }

    // "Your country": the visitor can say where they are, or go back to the time zone's guess.
    const actions: HTMLElement[] = [];
    if (code !== home) {
      const mine = el('button', { class: 'button secondary', text: 'This is my country', attrs: { type: 'button' } });
      mine.addEventListener('click', () => {
        shell.setHome(code);
        shell.track('Home Country Set', { statistic: stat.id, how: 'chosen' });
        shell.toast(`Your country is now ${facts.name}`);
      });
      actions.push(mine);
    } else if (shell.homeChosen() && shell.timeZoneCountry() !== code) {
      const reset = el('button', { class: 'button secondary', text: 'Not my country after all', attrs: { type: 'button' } });
      reset.addEventListener('click', () => {
        shell.setHome(null);
        shell.track('Home Country Set', { statistic: stat.id, how: 'reset' });
      });
      actions.push(reset);
    }
    if (code === home) body.push(el('p', { class: 'hint', text: 'This is the country the page takes as yours.' }));
    if (actions.length > 0) body.push(el('div', { class: 'sheet-actions' }, actions));
    body.push(el('p', { class: 'hint', text: `Source: ${sourceSummary(series, 2)}. ${series.period}.` }));

    shell.frame.onClose = closeDetail;
    shell.frame.show({
      title: facts.name,
      context: series.measure,
      body,
      refocus: (sheet, previous) => {
        const key = previous?.dataset?.code;
        return key ? sheet.querySelector<HTMLElement>(`[data-code="${CSS.escape(key)}"]`) : null;
      },
    });
    detailOpen = true;
    shell.detailChanged(true, { country: code, travelTo: code });
    // A row with more options than fit scrolls sideways: bring the chosen one into view,
    // or a choice near the end of a long row ("Gas flaring") would be hidden.
    requestAnimationFrame(() => {
      for (const row of chipRows) {
        const chosen = row.querySelector<HTMLElement>('[aria-pressed="true"]');
        if (!chosen) continue;
        const rowBox = row.getBoundingClientRect();
        const box = chosen.getBoundingClientRect();
        if (box.right > rowBox.right) row.scrollLeft += box.right - rowBox.right + 16;
        else if (box.left < rowBox.left) row.scrollLeft -= rowBox.left - box.left + 16;
      }
    });
  }

  // ------------------------------------------------------------------ ranking

  /** Where a value sits between the lowest and the highest, 0…100. */
  function position(value: number): number {
    if (!view || view.ranked.length === 0) return 0;
    const low = view.ranked[view.ranked.length - 1]!.value;
    const high = view.ranked[0]!.value;
    return high > low ? ((value - low) / (high - low)) * 100 : 50;
  }

  function strip(entry: RankedCountry): HTMLElement {
    const dot = el('i');
    dot.style.left = `${position(entry.value)}%`;
    dot.style.background = shadeVar(classes.get(entry.code) ?? null);
    const world = view?.world ?? null;
    const mark = world === null ? null : el('b');
    if (mark) mark.style.left = `${Math.max(0, Math.min(100, position(world!)))}%`;
    return el('span', { class: 'strip', attrs: { 'aria-hidden': 'true' } }, [mark, dot]);
  }

  function rankRow(entry: RankedCountry, from: 'ranking' | 'neighbour', current = false): HTMLElement {
    const mine = entry.code === shell.home();
    const button = el(
      'button',
      {
        class: 'rank-row',
        attrs: { type: 'button', 'data-code': entry.code, ...(current ? { 'aria-current': 'true' } : {}) },
      },
      [
        el('span', { class: 'rank-n', text: String(entry.rank) }),
        el('span', { class: 'rank-main' }, [
          el('span', { class: 'rank-name' }, [el('b', { text: entry.name })]),
          mine ? el('span', { class: 'rank-flag', text: 'your country' }) : null,
        ]),
        el('span', { class: 'rank-value' }, [
          el('span', { class: 'rank-score', text: formatNumber(series.format, entry.value) }),
          strip(entry),
        ]),
      ],
    );
    button.addEventListener('click', () => openCountry(entry.code, from));
    return button;
  }

  function renderRanking(): void {
    if (!view) return;
    const total = view.ranked.length;
    const highest = series.extremes?.highest.toLowerCase() ?? 'highest';
    dom.rankingTitle.textContent = `Every country, ${highest} first`;
    dom.rankingSub.textContent =
      `${series.measure}. The dot shows where a country sits between the lowest and the highest figure` +
      (view.world === null ? '.' : '; the line marks the world average.');
    dom.rankingSearch.hidden = false;
    if (dom.rankingSearch.value !== rankingQuery) dom.rankingSearch.value = rankingQuery;

    const searching = rankingQuery.trim() !== '';
    const matches = searchRanking(view.ranked, rankingQuery);
    const items: HTMLElement[] = [];
    if (searching || rankingExpanded) {
      for (const entry of matches) items.push(el('li', {}, [rankRow(entry, 'ranking')]));
    } else {
      const top = view.ranked.slice(0, RANKING_PREVIEW);
      for (const entry of top) items.push(el('li', {}, [rankRow(entry, 'ranking')]));
      // The visitor's own country is always in sight, wherever it ranks.
      const own = shell.home() ? view.byCode.get(shell.home()!) : undefined;
      if (own && !top.includes(own)) {
        items.push(el('li', { class: 'rank-gap', attrs: { 'aria-hidden': 'true' } }, ['⋮']));
        items.push(el('li', {}, [rankRow(own, 'ranking')]));
      }
    }
    dom.rankingList.replaceChildren(...items);
    dom.rankingEmpty.hidden = matches.length > 0;
    if (matches.length === 0) {
      dom.rankingEmpty.textContent = `No country matches “${rankingQuery.trim()}”. Try its English name.`;
    }
    dom.rankingMore.hidden = searching || total <= RANKING_PREVIEW;
    dom.rankingMore.textContent = rankingExpanded ? `Show the top ${RANKING_PREVIEW} only` : `Show all ${total} countries and areas`;
    dom.rankingMore.setAttribute('aria-expanded', String(rankingExpanded));
  }

  function onSearch(): void {
    if (!active) return;
    rankingQuery = dom.rankingSearch.value;
    if (rankingQuery.trim() !== '' && !searchReported) {
      searchReported = true;
      // That a search was made, never what was typed.
      shell.track('Ranking Searched', { statistic: stat.id });
    }
    renderRanking();
  }

  function onMore(): void {
    if (!active) return;
    rankingExpanded = !rankingExpanded;
    shell.track('Ranking Expanded', { expanded: rankingExpanded, statistic: stat.id });
    renderRanking();
  }

  // ------------------------------------------------------------------ insight

  function highlightCard(highlight: ValueHighlight, index: number): HTMLElement {
    const swatch = el('i');
    swatch.style.background = shadeVar(highlight.classIndex);
    const children = [
      el('span', { class: 'highlight-label' }, [swatch, highlight.label]),
      el('span', { class: 'highlight-name', text: highlight.name }),
      el('span', { class: 'highlight-figure', text: highlight.value }),
      el('span', { class: 'highlight-text', text: highlight.text }),
    ];
    if (highlight.code === null) return staggered(el('div', { class: 'highlight is-static' }, children), index);
    const code = highlight.code;
    const card = el('button', { class: 'highlight', attrs: { type: 'button', 'data-code': code } }, children);
    card.addEventListener('click', () => openCountry(code, 'highlight'));
    return staggered(card, index);
  }

  function renderInsight(animate: boolean): void {
    if (!view) return;
    const home = shell.home();
    const said = callout(view, home);
    // The figure in the first line counts up to its value.
    if (said.figure && said.lead.includes(said.figure.text)) {
      const at = said.lead.indexOf(said.figure.text);
      const number = el('span', { class: 'num', text: said.figure.text });
      const from = shell.opening.active ? 0 : lastFigure;
      if (animate && !prefersReducedMotion()) {
        shell.countTo(number, from, said.figure.value, (value) => formatValue(series.format, value), shell.opening.active ? 1500 : 650);
      }
      lastFigure = said.figure.value;
      dom.insightText.replaceChildren(said.lead.slice(0, at), number, said.lead.slice(at + said.figure.text.length));
    } else {
      dom.insightText.textContent = said.lead;
    }
    dom.insightMore.textContent = said.more ?? '';
    dom.insightMore.hidden = !said.more;
    dom.pairs.replaceChildren();

    const known = home && shell.countries[home] ? shell.countries[home]!.name : null;
    dom.insightCta.textContent = `${shell.coarse.matches ? 'Tap' : 'Click'} any country to see its figure and its place.`;
    // Where the page thinks the visitor is, and how to correct it.
    const actions: HTMLElement[] = [];
    const fix = el('button', { class: 'link-button', attrs: { type: 'button' } }, [
      known ? `Not in ${known}? Find your country` : 'Find your country',
    ]);
    fix.addEventListener('click', () => {
      dom.rankingSearch.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
      dom.rankingSearch.focus({ preventScroll: true });
      shell.toast('Search for your country, open it, and choose “This is my country”');
    });
    actions.push(fix);
    dom.insightActions.replaceChildren(...actions);

    const highlights = valueHighlights(view, home);
    dom.highlights.replaceChildren(...highlights.map(highlightCard));
    dom.highlights.hidden = highlights.length === 0;
  }

  // ------------------------------------------------------------------- render

  function renderLegend(): void {
    if (!view) return;
    const ranked = view.ranked;
    const range = ranked.length > 0 ? { min: ranked[ranked.length - 1]!.value, max: ranked[0]!.value } : null;
    const legend = legendFor(view.breaks, series.format, range);
    const home = shell.home();
    shell.setLegend({
      title: `${stat.title}, ${series.format.legendUnit}`,
      classes: legend.items,
      ends: legend.ends,
      keys: [
        ...(home && view.byCode.has(home) ? [{ kind: 'home' as const, label: 'your country' }] : []),
        { kind: 'none' as const, label: 'no data' },
      ],
    });
  }

  function paintMap(arrival: EnterOptions['arrival']): void {
    const home = shell.home();
    map.setBloomFrom(BLOOM_FROM);
    map.setOutlined(home ? [home] : []);
    if (shell.opening.waiting) {
      map.setShades(fills(), 'none');
      if (shell.mapReady()) map.prime();
    } else {
      map.setShades(fills(), arrival, origins());
    }
  }

  function origins(): readonly string[] {
    const home = shell.home();
    return country ? [country] : home ? [home] : [];
  }

  function render(): void {
    if (!view || !active) return;
    map.setFocus(country ? [country] : []);
    dom.canvas.setAttribute('aria-label', `World map coloured by ${series.measure.toLowerCase()} (${series.period}).`);
    renderRanking();
    renderDetail();
  }

  dom.rankingSearch.addEventListener('input', onSearch);
  dom.rankingMore.addEventListener('click', onMore);

  return {
    stat,
    async enter(options) {
      active = true;
      country = countryOf(options.search);
      rankingExpanded = false;
      rankingQuery = '';
      dom.rankingSearch.value = '';
      const wanted = seriesOf(stat, selectionFromQuery(stat, options.search));
      const file = await shell.data.series(wanted);
      if (!active) return;
      dom.notes.hidden = true;
      dom.notes.replaceChildren();
      dom.filters.replaceChildren(...filterControls);
      dom.filters.hidden = filterControls.length === 0;
      shell.setBar(thumbFilter !== null);
      show(wanted, buildValueView(wanted, file, shell.countries), options.arrival);
      // The address always says what is on screen.
      shell.commit('replace');
      render();
      fetchAhead();
    },
    update(search) {
      country = countryOf(search);
      const wanted = seriesOf(stat, selectionFromQuery(stat, search));
      if (wanted.key === series.key) {
        render();
        return;
      }
      // Back or Forward moved to another series of this statistic.
      const token = ++choice;
      void shell.data.series(wanted).then(
        (file) => {
          if (!active || token !== choice) return;
          show(wanted, buildValueView(wanted, file, shell.countries), 'wave');
          render();
        },
        () => {
          if (active && token === choice) shell.commit('replace');
        },
      );
    },
    leave(keepDetail = false) {
      active = false;
      if (detailOpen) {
        detailOpen = false;
        if (!keepDetail) {
          shell.frame.dismiss(true);
          shell.detailChanged(false, { country: null });
        }
      }
      opener = null;
      choice++;
      map.setOutlined([]);
      dom.rankingSearch.hidden = true;
      dom.filters.replaceChildren();
      dom.filters.hidden = true;
      shell.setBar(false);
    },
    query,
    hasDetail: () => country !== null,
    closeDetail,
    country: () => country,
    mapArrived() {
      // Nothing waits for the shapes: the colours are set as soon as the numbers are in.
    },
    pick(hit) {
      if (!view) return;
      if (!hit?.code || !Object.hasOwn(shell.countries, hit.code)) {
        if (country !== null) closeDetail();
        return;
      }
      openCountry(hit.code, 'map');
    },
    tip(code, name) {
      const known = code ? shell.countries[code] : undefined;
      const entry = code && view ? view.byCode.get(code) : undefined;
      if (!known || !entry || !view) return { title: known?.name ?? name, value: null, text: 'no data' };
      return { title: known.name, value: formatValue(series.format, entry.value), text: rankText(view, entry) };
    },
    fills,
    origins,
    homeChanged() {
      if (!view || !active) return;
      renderLegend();
      map.setOutlined(shell.home() ? [shell.home()!] : []);
      map.setShades(fills(), 'none');
      renderInsight(true);
      render();
    },
    share() {
      return {
        title: series.question,
        text: view ? shareSentence(view, country) : stat.hook,
        url: location.origin + location.pathname + query(),
      };
    },
    card() {
      const colours = MAP_PALETTES.dark;
      const ranked = view?.ranked ?? [];
      const range = ranked.length > 0 ? { min: ranked[ranked.length - 1]!.value, max: ranked[0]!.value } : null;
      const legend = legendFor(view?.breaks ?? [], series.format, range);
      const chosen = selectionLabel(series);
      return {
        lead: `${stat.title}${chosen ? `, ${chosen.toLowerCase()}` : ''}, ${series.period}`,
        title: series.question,
        caption: `${series.extremes?.highest ?? 'Highest'}, in ${series.format.legendUnit}`,
        rows: ranked.slice(0, 5).map((entry) => ({
          name: entry.name,
          value: formatNumber(series.format, entry.value),
          ratio: null,
          color: colours.classes[classes.get(entry.code) ?? 0]!,
        })),
        ticks: legend.items.map((item) => item.tick),
        legendEnds: legend.ends,
        legendLabel: series.format.legendUnit,
        source: `Source: ${sourceSummary(series, 2)}`,
        address: shell.address,
      };
    },
    pictureName: () => (series.key ? `${stat.id}-${series.key.replace(/\./g, '-')}` : stat.id),
    series: () => series.key,
  };
}
