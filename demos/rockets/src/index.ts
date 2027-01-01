/** The index page: fill the trajectory with the reader's progress. */
import { CHAPTERS } from './series.ts';
import { finished } from './shell/progress.ts';

const done = finished();
const written = new Set(
  [...document.querySelectorAll<HTMLElement>('.toc-item')].filter((item) => item.dataset.soon !== 'true').map((item) => item.dataset.slug ?? ''),
);

for (const element of document.querySelectorAll<HTMLElement | SVGElement>('[data-slug]')) {
  if (done.has(element.dataset.slug ?? '')) element.dataset.done = 'true';
}

// The glowing part of the path runs to the last chapter read in order from the start.
let streak = 0;
while (streak < CHAPTERS.length && done.has(CHAPTERS[streak].slug)) streak++;
// Let the first paint show the empty path, then draw the progress in.
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    for (const path of document.querySelectorAll<SVGPathElement>('.traj-done')) path.style.setProperty('--done', String(streak / CHAPTERS.length));
  }),
);

const progress = document.querySelector<HTMLElement>('.index-progress');
const resume = document.querySelector<HTMLAnchorElement>('.index-resume');
const next = CHAPTERS.find((chapter) => !done.has(chapter.slug) && written.has(chapter.slug));
if (progress) {
  const count = CHAPTERS.filter((chapter) => done.has(chapter.slug)).length;
  progress.textContent =
    count === 0
      ? 'Twelve chapters. Each takes about ten minutes, longer if you play.'
      : count === CHAPTERS.length
        ? 'You have read all twelve chapters. You are in orbit.'
        : `You have read ${count} of ${CHAPTERS.length} chapters. Your progress is kept in this browser.`;
}
if (resume && next) {
  const item = document.querySelector<HTMLAnchorElement>(`.toc-item[data-slug="${next.slug}"] a`);
  if (item) resume.href = item.href;
  const n = CHAPTERS.indexOf(next) + 1;
  resume.textContent = done.size === 0 ? 'Start with chapter 1' : `Continue with chapter ${n}`;
}
