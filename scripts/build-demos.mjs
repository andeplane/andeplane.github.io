/**
 * Build every self-contained demo under `demos/` and stage it for the site.
 *
 * Each demo is its own Vite app with its own dependencies, because they have nothing to
 * do with the site's React stack and should not be entangled with it. The output is
 * copied into `public/demos/<name>/`, which Vite then copies verbatim into `dist/`, so
 * the site build needs no special knowledge of what a demo contains.
 *
 * Demos are served from a subpath, so each is built with BASE_PATH set accordingly.
 *
 * Every demo is tracked: once a demo is staged, the site's tracker snippet is added to
 * each HTML page it ships (scripts/demo-tracker.mjs), and the shared tracker it loads
 * is bundled to `public/demos/site-tracker.js`. A demo does nothing to get this, so a
 * new demo cannot be forgotten. The only demos left out are those listed, with the
 * reason, in TRACKING_EXCLUSIONS.
 *
 * A demo that was renamed keeps its old address: for every entry of DEMO_REDIRECTS
 * (scripts/demo-redirects.mjs) a forwarding page is written to `public/demos/<old name>/`.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, loadEnv } from 'vite';
import { DEMO_REDIRECTS, demoRedirectPage, demoRedirectProblems } from './demo-redirects.mjs';
import { TRACKER_FILE, TRACKING_EXCLUSIONS, injectTracker, isExcluded } from './demo-tracker.mjs';
import { routerPaths } from './routes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const demosDir = join(root, 'demos');
const stageDir = join(root, 'public', 'demos');

if (!existsSync(demosDir)) {
  console.log('no demos/ directory — nothing to build');
  process.exit(0);
}

const names = readdirSync(demosDir).filter((name) =>
  statSync(join(demosDir, name)).isDirectory(),
);

rmSync(stageDir, { recursive: true, force: true });
mkdirSync(stageDir, { recursive: true });

// The same variables, read the same way, as the homepage's own build (Vite's env
// files and the environment), so a demo and the homepage always share one Mixpanel
// project. Without a token nothing is tracked and the tracker is not even requested.
const env = loadEnv('production', root, 'VITE_');
const trackingEnabled = Boolean(env.VITE_MIXPANEL_TOKEN);

/** Every .html file under a directory. */
function htmlFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.html'))
    .map((entry) => join(entry.parentPath, entry.name));
}

/** Add the tracker to every page of a staged demo. Returns how many pages got it. */
function trackDemo(name) {
  const pages = htmlFiles(join(stageDir, name));
  for (const file of pages) {
    try {
      writeFileSync(file, injectTracker(readFileSync(file, 'utf8'), { demo: name, enabled: trackingEnabled }));
    } catch (error) {
      throw new Error(`demos/${name}: ${relative(stageDir, file)}: ${error.message}`);
    }
  }
  return pages.length;
}

/** Bundle src/demo-tracker/tracker.ts into the one file every demo page loads. */
async function buildTracker() {
  // What the homepage app serves, so the tracker can tell it from other pages here.
  const sections = [...new Set((await routerPaths()).map((path) => path.split('/').filter(Boolean)[0]).filter(Boolean))];
  await build({
    configFile: false,
    root,
    mode: 'production',
    logLevel: 'warn',
    // The output goes into public/; do not copy public/ into it.
    publicDir: false,
    define: { __HOMEPAGE_SECTIONS__: JSON.stringify(sections) },
    build: {
      outDir: stageDir,
      emptyOutDir: false,
      target: 'es2019',
      lib: {
        entry: join(root, 'src/demo-tracker/tracker.ts'),
        name: 'SiteTracker',
        formats: ['iife'],
        fileName: () => TRACKER_FILE,
      },
    },
  });
}

for (const name of names) {
  const dir = join(demosDir, name);
  if (!existsSync(join(dir, 'package.json'))) continue;

  const run = (...args) =>
    execFileSync('npm', args, {
      cwd: dir,
      stdio: 'inherit',
      // Vite reads this to prefix asset URLs; the demo lives under a subpath.
      env: { ...process.env, BASE_PATH: `/demos/${name}/`, BROADSIDE_PUBLIC_BUILD: '1' },
    });

  console.log(`\n=== demos/${name} ===`);
  // `npm ci` needs a lockfile and is what CI should use; fall back for a fresh checkout
  // that has not committed one yet.
  run(existsSync(join(dir, 'package-lock.json')) ? 'ci' : 'install');
  run('run', 'build');

  cpSync(join(dir, 'dist'), join(stageDir, name), { recursive: true });
  if (isExcluded(name)) {
    console.log(`staged → public/demos/${name}/ (NOT tracked: ${TRACKING_EXCLUSIONS[name]})`);
  } else {
    const pages = trackDemo(name);
    if (pages === 0) throw new Error(`demos/${name} ships no HTML page, so it cannot be tracked`);
    console.log(`staged → public/demos/${name}/ (tracker added to ${pages} page${pages === 1 ? '' : 's'})`);
  }
}

// Old addresses of renamed demos forward to the new ones.
const redirectProblems = demoRedirectProblems(names.filter((name) => existsSync(join(demosDir, name, 'package.json'))));
if (redirectProblems.length > 0) throw new Error(`scripts/demo-redirects.mjs: ${redirectProblems.join('; ')}`);
for (const [name, redirect] of Object.entries(DEMO_REDIRECTS)) {
  mkdirSync(join(stageDir, name), { recursive: true });
  writeFileSync(join(stageDir, name, 'index.html'), demoRedirectPage(name));
  console.log(`\n/demos/${name}/ forwards to /demos/${redirect.to}/`);
}

console.log(`\n=== demo tracker ===`);
await buildTracker();
console.log(
  trackingEnabled
    ? `built public/demos/${TRACKER_FILE}; demos send their events to Mixpanel`
    : `built public/demos/${TRACKER_FILE}; no VITE_MIXPANEL_TOKEN, so tracking is off in this build`,
);

console.log(`\nbuilt ${names.length} demo(s)`);
