/**
 * The page shell, as HTML strings. Every page of the series gets the same head, header,
 * title block and footer, generated at build time from `series.ts` by the Vite plugin in
 * `vite.config.ts`, so the shipped pages are complete HTML without any script.
 *
 * The site's rule for every demo is met here, once, for all pages: a link to the main
 * page, a "see my other projects" link, a credit, and an honest note about usage
 * statistics (see AGENTS.md, "Every sub app").
 *
 * DOM-free: this module runs in Node during the build.
 */
import { CHAPTERS, PARTS, SERIES_PATH, SERIES_SUBTITLE, SERIES_TITLE, chapterHref, chapterIndex } from '../series.ts';

const SITE = 'https://andeplane.github.io';

const esc = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A small rocket on its pad, as the page icon. */
const ICON =
  "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='18' fill='%230b131a'/><path d='M50 12c12 12 16 30 16 46H34c0-16 4-34 16-46z' fill='%23e8edef'/><path d='M34 58l-10 14h14zM66 58l10 14H62z' fill='%234fb2ff'/><path d='M42 62h16l-8 26z' fill='%23ff6b3d'/></svg>";

export interface PageInfo {
  /** Chapter slug, or null for the index page. */
  slug: string | null;
  /** Where the series is served from, ending in '/'. */
  base: string;
  /** Slugs of the chapters that exist as pages. The others are shown as coming. */
  written: string[];
}

const soon = (page: PageInfo, slug: string): string => (page.written.includes(slug) ? '' : ' data-soon="true"');

function pageMeta(page: PageInfo): { title: string; description: string; url: string } {
  if (page.slug === null) {
    return {
      title: `${SERIES_TITLE}: ${SERIES_SUBTITLE.toLowerCase()}`,
      description:
        'Twelve interactive chapters on how rockets work: thrust, the rocket equation, combustion, nozzles, pumps, engine cycles, cooling, SpaceX Merlin and Raptor, solid boosters, ion engines, staging, and the flight to orbit.',
      url: `${SITE}${SERIES_PATH}`,
    };
  }
  const chapter = CHAPTERS[chapterIndex(page.slug)];
  if (!chapter) throw new Error(`rockets: no chapter "${page.slug}" in series.ts`);
  return {
    title: `${chapter.question} · ${SERIES_TITLE}`,
    description: `${chapter.lede} ${chapter.drive}`,
    url: `${SITE}${SERIES_PATH}${chapter.slug}/`,
  };
}

/** Everything inside <head> except the page's own additions. */
export function headHtml(page: PageInfo): string {
  const meta = pageMeta(page);
  return `<meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${esc(meta.title)}</title>
    <meta name="description" content="${esc(meta.description)}" />
    <link rel="canonical" href="${meta.url}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Anders Hafreager" />
    <meta property="og:title" content="${esc(meta.title)}" />
    <meta property="og:description" content="${esc(meta.description)}" />
    <meta property="og:url" content="${meta.url}" />
    <meta property="og:image" content="${SITE}${SERIES_PATH}og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="author" content="Anders Hafreager" />
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" content="#e8edef" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#0e161c" media="(prefers-color-scheme: dark)" />
    <link rel="icon" href="${ICON}" />
    <link rel="stylesheet" href="/src/styles/main.css" />`;
}

/** The top bar: home link, the series, and where this page is in it. */
export function headerHtml(page: PageInfo): string {
  const index = page.slug === null ? -1 : chapterIndex(page.slug);
  const where =
    index < 0
      ? ''
      : `<span class="masthead-sheet" aria-label="Chapter ${index + 1} of ${CHAPTERS.length}">${index + 1}<span aria-hidden="true"> / ${CHAPTERS.length}</span></span>`;
  return `<a class="skip-link" href="#content">Skip to the chapter</a>
    <header class="masthead">
      <a class="home-link" href="/">← Anders Hafreager</a>
      <nav class="masthead-series" aria-label="Series">
        <a href="${chapterHref(page.base, null)}"${index < 0 ? ' aria-current="page"' : ''}>${esc(SERIES_TITLE)}</a>
        ${where}
      </nav>
    </header>`;
}

/**
 * The title block of a chapter, drawn like the title block of an engineering drawing:
 * series, part, sheet number, then the question as the page heading.
 */
export function titleHtml(page: PageInfo): string {
  if (page.slug === null) throw new Error('rockets: the index page has no chapter title block');
  const index = chapterIndex(page.slug);
  const chapter = CHAPTERS[index];
  const part = PARTS[chapter.part];
  return `<header class="title-block">
      <dl class="title-fields">
        <div><dt>Series</dt><dd>${esc(SERIES_TITLE)}</dd></div>
        <div><dt>Part ${part.numeral}</dt><dd>${esc(part.title)}</dd></div>
        <div><dt>Chapter</dt><dd>${index + 1} of ${CHAPTERS.length}</dd></div>
      </dl>
      <h1>${esc(chapter.question)}</h1>
      <p class="lede">${esc(chapter.lede)}</p>
    </header>`;
}

/** Previous and next chapter, at the end of a chapter. */
export function pagerHtml(page: PageInfo): string {
  if (page.slug === null) return '';
  const index = chapterIndex(page.slug);
  const previous = CHAPTERS[index - 1];
  const next = CHAPTERS[index + 1];
  const link = (chapter: (typeof CHAPTERS)[number], n: number, rel: 'prev' | 'next') =>
    `<a class="pager-link pager-${rel}" rel="${rel}" href="${chapterHref(page.base, chapter.slug)}">
        <span class="pager-dir">${rel === 'prev' ? 'Previous' : 'Next'}: chapter ${n}</span>
        <span class="pager-q">${esc(chapter.question)}</span>
      </a>`;
  return `<nav class="pager" aria-label="Chapters">
      ${previous ? link(previous, index, 'prev') : '<span></span>'}
      ${
        next
          ? link(next, index + 2, 'next')
          : `<a class="pager-link pager-next" href="${chapterHref(page.base, null)}"><span class="pager-dir">You are in orbit</span><span class="pager-q">Back to the whole path</span></a>`
      }
    </nav>`;
}

/** Credit, the way to the rest of the site, and what is recorded about a visit. */
export function footerHtml(page: PageInfo): string {
  return `<footer class="colophon">
      <p class="colophon-credit">Made by <a href="/">Anders Hafreager</a>. Part of <a href="${chapterHref(page.base, null)}">${esc(SERIES_TITLE)}</a>, a series on how rockets work.</p>
      <p><a class="colophon-projects" href="/projects">See my other projects</a></p>
      <p class="colophon-note">Usage statistics: this page records anonymous usage statistics with Mixpanel, such as which chapters are opened, which experiments are used and which answers are chosen. Nothing you type is sent, and your reading progress is kept only in this browser.</p>
    </footer>`;
}

/**
 * The index page's trajectory: the twelve chapters as points along an ascent, from the
 * pad to orbit. Static SVG with a link on every point; `index.ts` adds progress.
 *
 * Two drawings are made, a wide one and a tall one for phones, and the stylesheet shows
 * the one that fits. On a phone the points are too small to be touch targets, so there
 * they are a picture only, and the list of chapters under it is the way in.
 */
export function trajectoryHtml(page: PageInfo): string {
  return trajectorySvg(page, 'wide', 1000, 560) + '\n      ' + trajectorySvg(page, 'tall', 520, 560);
}

function trajectorySvg(page: PageInfo, kind: 'wide' | 'tall', W: number, H: number): string {
  const n = CHAPTERS.length;
  const tall = kind === 'tall';
  const radius = tall ? 19 : 23;
  // The path of a gravity turn: straight up off the pad, then leaning over until it
  // runs level along the top.
  const curve = (t: number): [number, number] => [
    (tall ? 52 : 70) + (W - (tall ? 100 : 150)) * Math.pow(t, tall ? 1.55 : 1.75),
    H - 74 - (H - 150) * (1 - Math.pow(1 - t, 2.4)),
  ];
  // Points are spaced evenly along the length of the curve, not along its parameter.
  const SAMPLES = 400;
  const samples = Array.from({ length: SAMPLES + 1 }, (_, i) => curve(i / SAMPLES));
  const lengths = [0];
  for (let i = 1; i <= SAMPLES; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
  }
  const total = lengths[SAMPLES];
  const point = (s: number): [number, number] => {
    const target = Math.min(1, Math.max(0, s)) * total;
    let i = 1;
    while (i < SAMPLES && lengths[i] < target) i++;
    const u = lengths[i] === lengths[i - 1] ? 0 : (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    return [samples[i - 1][0] + (samples[i][0] - samples[i - 1][0]) * u, samples[i - 1][1] + (samples[i][1] - samples[i - 1][1]) * u];
  };
  const d = samples
    .filter((_, i) => i % 5 === 0)
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');
  const nodes = CHAPTERS.map((chapter, i) => {
    const [x, y] = point((i + 0.5) / n);
    return `<a class="traj-node" data-slug="${chapter.slug}"${soon(page, chapter.slug)} href="${chapterHref(page.base, chapter.slug)}" aria-label="Chapter ${i + 1}: ${esc(chapter.name)}">
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" />
          <text x="${x.toFixed(1)}" y="${(y + 6.5).toFixed(1)}" text-anchor="middle">${i + 1}</text>
        </a>`;
  }).join('\n        ');
  // Part boundaries, marked as flight events. Each label sits on the outside of the
  // curve (below and to the right), clear of the numbered points.
  const events: [number, string, number, number, 'start' | 'middle' | 'end'][] = [
    [0, 'Ignition', 16, 6, 'start'],
    [4 / n, 'Engine built', 20, 16, 'start'],
    [8 / n, 'Other engines', 14, 34, 'start'],
    [10 / n, 'Stack it', 0, 44, 'middle'],
    [1, 'Orbit', 0, 44, 'end'],
  ];
  const ticks = events
    .map(([s, text, dx, dy, anchor]) => {
      const [x, y] = point(s);
      return `<g class="traj-event"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" /><text x="${(x + dx).toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${anchor}">${text}</text></g>`;
    })
    .join('\n        ');
  return `<svg class="trajectory trajectory-${kind}" viewBox="0 0 ${W} ${H}" role="img" aria-label="The twelve chapters drawn along a rocket's path from the launch pad to orbit">
        <path class="traj-ground" d="M0 ${H - 62} Q ${W / 2} ${H - 84} ${W} ${H - 62} L ${W} ${H} L 0 ${H} Z" />
        <path class="traj-path" d="${d}" />
        <path class="traj-done" d="${d}" pathLength="1" />
        ${ticks}
        ${nodes}
      </svg>`;
}

/** The index page's list of chapters, grouped by part. */
export function chapterListHtml(page: PageInfo): string {
  return PARTS.map((part, p) => {
    const items = CHAPTERS.map((chapter, i) => ({ chapter, i }))
      .filter(({ chapter }) => chapter.part === p)
      .map(
        ({ chapter, i }) => `<li class="toc-item" data-slug="${chapter.slug}"${soon(page, chapter.slug)}>
            <a href="${chapterHref(page.base, chapter.slug)}">
              <span class="toc-n">${i + 1}</span>
              <span class="toc-body">
                <span class="toc-q">${esc(chapter.question)}</span>
                <span class="toc-drive">${esc(chapter.drive)}</span>
              </span>
              <span class="toc-state" aria-hidden="true"></span>
            </a>
          </li>`,
      )
      .join('\n          ');
    return `<section class="toc-part" aria-labelledby="part-${p}">
        <h2 id="part-${p}"><span class="toc-numeral">Part ${part.numeral}</span> ${esc(part.title)}</h2>
        <p class="toc-blurb">${esc(part.blurb)}</p>
        <ol class="toc-list" start="${CHAPTERS.findIndex((c) => c.part === p) + 1}">
          ${items}
        </ol>
      </section>`;
  }).join('\n      ');
}
