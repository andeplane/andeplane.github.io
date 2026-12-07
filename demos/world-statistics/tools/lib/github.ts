/**
 * Download a file of a public GitHub repository at a pinned commit into `data-cache/`
 * (gitignored), and read it from there afterwards.
 *
 * A statistic's build tool names its sources as `{ repo, commit, path }`. A commit never
 * changes, so the same tool gives byte-identical input every time; the cache only saves
 * the download. Nothing downloaded is executed or unpacked to disk.
 *
 * Needs network access to raw.githubusercontent.com. Behind an HTTPS proxy, run the tool
 * with NODE_USE_ENV_PROXY=1 so that Node's fetch honours HTTPS_PROXY.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cacheDir } from '../sources.ts';

export interface PinnedFile {
  /** `owner/name` of a public repository. */
  readonly repo: string;
  /** The full 40-character commit hash. Never a branch or tag: those move. */
  readonly commit: string;
  /** Path of the file inside the repository. */
  readonly path: string;
}

const COMMIT = /^[0-9a-f]{40}$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;

export function pinnedUrl(file: PinnedFile): string {
  if (!REPO.test(file.repo)) throw new Error(`"${file.repo}" is not an owner/name repository`);
  if (!COMMIT.test(file.commit)) throw new Error(`"${file.commit}" is not a full commit hash; pin sources to a commit`);
  if (file.path.startsWith('/') || file.path.split('/').includes('..')) throw new Error(`bad path "${file.path}"`);
  return `https://raw.githubusercontent.com/${file.repo}/${file.commit}/${file.path}`;
}

/** Where a pinned file is kept below `data-cache/`. */
export function cachePath(file: PinnedFile): string {
  return join(cacheDir, 'github', file.repo, file.commit, file.path);
}

export interface FetchedFile {
  readonly bytes: Buffer;
  readonly url: string;
  readonly sha256: string;
  readonly fromCache: boolean;
}

/** The bytes of a pinned file: from the cache when present, otherwise downloaded (three tries). */
export async function fetchPinned(file: PinnedFile, options: { force?: boolean } = {}): Promise<FetchedFile> {
  const url = pinnedUrl(file);
  const dest = cachePath(file);
  let fromCache = true;
  if (options.force || !existsSync(dest)) {
    fromCache = false;
    let lastError: unknown;
    let bytes: Buffer | null = null;
    for (let attempt = 1; attempt <= 3 && !bytes; attempt++) {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const body = Buffer.from(await response.arrayBuffer());
        if (body.length === 0) throw new Error('empty response');
        bytes = body;
      } catch (error) {
        lastError = error;
      }
    }
    if (!bytes) {
      throw new Error(
        `could not download ${url}: ${String(lastError)}. Behind a proxy, run with NODE_USE_ENV_PROXY=1.`,
      );
    }
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, bytes);
  }
  const bytes = readFileSync(dest);
  return { bytes, url, sha256: createHash('sha256').update(bytes).digest('hex'), fromCache };
}
