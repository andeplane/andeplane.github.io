import { copyFile, cp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStarter } from './starter/build.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const game = join(root, 'game');
const outDir = join(root, 'dist');
const [gamePage, guide] = await Promise.all([
  readFile(join(game, 'index.html'), 'utf8'),
  readFile(join(root, 'guide.html'), 'utf8'),
]);

const headClose = /<\/head>/i;
const bodyClose = /<\/body>/i;
if (!headClose.test(gamePage) || !bodyClose.test(gamePage)) {
  throw new Error('The Listelusk game page must have closing head and body tags.');
}

const page = gamePage
  .replace(headClose, () => '  <link rel="stylesheet" href="./guide.css">\n  </head>')
  .replace(bodyClose, () => `${guide.trim()}\n    <script type="module" src="./guide.js"></script>\n  </body>`);

await rm(outDir, { recursive: true, force: true });
await cp(game, outDir, { recursive: true });
await Promise.all([
  writeFile(join(outDir, 'index.html'), page),
  copyFile(join(root, 'guide.css'), join(outDir, 'guide.css')),
  copyFile(join(root, 'guide.js'), join(outDir, 'guide.js')),
  buildStarter(outDir),
]);

// Serve the offline HTML as a file download so the site builder treats it as an asset.
await rename(join(outDir, 'listelusk-starter.html'), join(outDir, 'listelusk-starter.txt'));
