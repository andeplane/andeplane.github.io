/**
 * Download the raw data into `data-cache/` (gitignored).
 *
 *   npm run fetch-data            download what is missing
 *   npm run fetch-data -- --force download everything again
 *
 * Needs network access to raw.githubusercontent.com. Behind an HTTPS proxy, run it with
 * NODE_USE_ENV_PROXY=1 so that Node's fetch honours HTTPS_PROXY.
 *
 * Nothing downloaded here is executed or unpacked to disk: the PanLex zip is kept as a
 * zip and `build-data` reads the entries it needs straight from memory.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ALL_SOURCES, type Source, cacheDir } from './sources.ts';

const force = process.argv.includes('--force');

async function download(source: Source): Promise<'cached' | 'downloaded'> {
  const dest = join(cacheDir, source.file);
  if (!force && existsSync(dest)) return 'cached';
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(source.url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length === 0) throw new Error('empty response');
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, bytes);
      return 'downloaded';
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`could not download ${source.url}: ${String(lastError)}`);
}

const manifest: Record<string, { url: string; bytes: number; sha256: string }> = {};
let downloaded = 0;
// A few at a time: polite to the server, and still done in under a minute.
const queue = [...ALL_SOURCES];
async function worker(): Promise<void> {
  for (let source = queue.shift(); source; source = queue.shift()) {
    const result = await download(source);
    if (result === 'downloaded') downloaded++;
    const bytes = readFileSync(join(cacheDir, source.file));
    manifest[source.file] = {
      url: source.url,
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    };
    console.log(`${result.padEnd(10)} ${source.file}`);
  }
}
await Promise.all(Array.from({ length: 4 }, worker));

const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(join(cacheDir, 'manifest.json'), JSON.stringify(sorted, null, 2) + '\n');
console.log(`\n${ALL_SOURCES.length} files in data-cache/ (${downloaded} downloaded now)`);
