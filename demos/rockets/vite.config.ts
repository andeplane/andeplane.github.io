import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from 'katex';
import { defineConfig, type Plugin } from 'vite';
import { chapterListHtml, footerHtml, headHtml, headerHtml, pagerHtml, titleHtml, trajectoryHtml, type PageInfo } from './src/shell/partials.ts';
import { CHAPTERS } from './src/series.ts';

const root = dirname(fileURLToPath(import.meta.url));

// The site build injects BASE_PATH=/demos/rockets/; the fallback keeps a standalone
// `vite preview` working.
const base = process.env.BASE_PATH ?? '/demos/rockets/';

/** Every page of the series: the index, and one folder per chapter that has been written. */
function pages(): Record<string, string> {
  const input: Record<string, string> = { index: resolve(root, 'index.html') };
  // ONLY=<slug> builds the index and that one chapter, so that a chapter can be built
  // and checked while others are still being written.
  const only = process.env.ONLY;
  for (const chapter of CHAPTERS) {
    if (only && chapter.slug !== only) continue;
    const file = resolve(root, chapter.slug, 'index.html');
    if (existsSync(file)) input[chapter.slug] = file;
  }
  return input;
}

const decode = (text: string): string => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/**
 * Fills in the page shell and typesets the maths while the page is built.
 *
 *   <!--shell:head-->  <!--shell:header-->  <!--shell:title-->  <!--shell:pager-->
 *   <!--shell:footer-->  <!--shell:trajectory-->  <!--shell:chapters-->
 *
 *   <x-tex>F = \dot m v_e</x-tex>          inline
 *   <x-tex block>F = \dot m v_e</x-tex>    on its own line
 *
 * Maths is rendered here with KaTeX, so the shipped page needs no maths script. A
 * mistake in the TeX fails the build instead of showing a red error to a reader.
 */
function shell(): Plugin {
  return {
    name: 'rockets-shell',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const directory = relative(root, dirname(context.filename)).split(sep).join('/');
        const slug = directory === '' ? null : directory;
        const page: PageInfo = { slug, base, written: Object.keys(pages()).filter((name) => name !== 'index') };
        const parts: Record<string, () => string> = {
          head: () => headHtml(page),
          header: () => headerHtml(page),
          title: () => titleHtml(page),
          pager: () => pagerHtml(page),
          footer: () => footerHtml(page),
          trajectory: () => trajectoryHtml(page),
          chapters: () => chapterListHtml(page),
        };
        let out = html.replace(/<!--\s*shell:([a-z]+)\s*-->/g, (_all, name: string) => {
          const part = parts[name];
          if (!part) throw new Error(`${context.filename}: unknown shell part "${name}"`);
          return part();
        });
        out = out.replace(/<x-tex(\s+block)?\s*>([\s\S]*?)<\/x-tex>/g, (_all, block: string | undefined, tex: string) => {
          try {
            const rendered = katex.renderToString(decode(tex).trim(), { displayMode: Boolean(block), throwOnError: true, output: 'htmlAndMathml' });
            return block ? `<div class="math-block">${rendered}</div>` : rendered;
          } catch (error) {
            throw new Error(`${context.filename}: TeX "${tex.trim().slice(0, 60)}": ${(error as Error).message}`);
          }
        });
        // Links between pages of the series are written from the series root.
        return out.replace(/href="~\//g, `href="${base}`);
      },
    },
  };
}

/** In development, serve /<chapter>/ from <chapter>/index.html like the built site does. */
function devPages(): Plugin {
  return {
    name: 'rockets-dev-pages',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const url = request.url ?? '';
        const path = url.split('?')[0];
        if (path.startsWith(base) && path.endsWith('/') && path !== base) request.url = `${path}index.html`;
        next();
      });
    },
  };
}

export default defineConfig({
  base,
  plugins: [shell(), devPages()],
  build: {
    target: 'es2022',
    rollupOptions: { input: pages() },
  },
});

// Guard: a chapter folder without a declared chapter is a mistake worth failing on.
for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  // Build output (dist, dist-<slug> from per-chapter builds), screenshots and tooling hold no chapters.
  if (['node_modules', 'src', 'tests', 'docs', 'public', 'tools', 'shots'].includes(entry.name) || /^dist(-|$)/.test(entry.name) || entry.name.startsWith('.')) continue;
  if (existsSync(join(root, entry.name, 'index.html')) && !CHAPTERS.some((chapter) => chapter.slug === entry.name)) {
    throw new Error(`rockets: ${entry.name}/index.html is not a chapter in src/series.ts`);
  }
}
