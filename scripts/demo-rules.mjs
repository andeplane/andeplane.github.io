/**
 * The visible part of the rule for every demo (see "Every sub app" in AGENTS.md): a
 * visitor must be able to get from a demo to the rest of the site, and must be told who
 * made it. This module reads a demo's source and says which of the three requirements
 * it meets:
 *
 *   home      a link to the main page:        href="/"
 *   projects  a link to the other projects:   href="/projects"
 *   credit    the owner's name, on the page:  "Anders Hafreager"
 *
 * It is a check of the source text, not of the rendered page: it cannot tell whether a
 * link is visible or well placed. That is what the design review is for.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const OWNER = 'Anders Hafreager';
export const SITE_ORIGIN = 'https://andeplane.github.io';
export const REQUIREMENTS = ['home', 'projects', 'credit'];

/** Directories that hold no page source: dependencies, build output, native shells, tooling. */
const SKIPPED = /^(node_modules|dist(-.*)?|ios(-.*)?|android|tests?|tools|docs|data-cache|results|models|coverage)$/;
const SOURCE = /\.(html|ts|tsx|js|jsx|mjs|svelte|vue)$/;
const NOT_SOURCE = /(\.test\.|\.spec\.|\.d\.ts$|\.config\.)/;

/** The files that make up a demo's pages: its HTML and its scripts. */
export function demoSourceFiles(dir) {
  const files = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIPPED.test(entry.name) && !entry.name.startsWith('.')) walk(join(current, entry.name));
      } else if (SOURCE.test(entry.name) && !NOT_SOURCE.test(entry.name)) {
        files.push(join(current, entry.name));
      }
    }
  };
  walk(dir);
  return files.sort();
}

/**
 * What a visitor can see or follow: the text without comments and, for HTML, without
 * the <head> (a name in a meta tag or in a code comment credits nobody on the page).
 */
export function visibleText(source, isHtml) {
  if (isHtml) return source.replace(/<head\b[\s\S]*?<\/head\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
}

// href="/" or href: '/', with the site's origin optionally spelled out.
const link = (path) =>
  new RegExp(`href\\s*[=:]\\s*\\{?\\s*["'\`](?:${SITE_ORIGIN.replace(/\./g, '\\.')})?${path}["'\`]`);
const HOME_LINK = link('/?');
const PROJECTS_LINK = link('/projects/?');
const CREDIT = new RegExp(OWNER.replace(' ', '\\s+'), 'i');

/** Which requirements a piece of page source meets. */
export function requirementsMet(text) {
  return { home: HOME_LINK.test(text), projects: PROJECTS_LINK.test(text), credit: CREDIT.test(text) };
}

/** The requirements a demo does not meet, in the order of REQUIREMENTS. */
export function missingRequirements(dir) {
  const text = demoSourceFiles(dir)
    .map((file) => visibleText(readFileSync(file, 'utf8'), file.endsWith('.html')))
    .join('\n');
  const met = requirementsMet(text);
  return REQUIREMENTS.filter((requirement) => !met[requirement]);
}
