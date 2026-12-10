import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { DataLoader } from '../src/core/index.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function stubFetch(handler: (url: string) => Response): string[] {
  const calls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    return handler(url);
  }) as typeof fetch;
  return calls;
}

const wordsFile = (id: string) => new Response(JSON.stringify({ id, script: 'Latn', words: 'en to tre' }));

test('a word list is fetched once and then served from the cache', async () => {
  const calls = stubFetch(() => wordsFile('nb'));
  const loader = new DataLoader('/data');
  const first = await loader.words('nb');
  const second = await loader.words('nb');
  assert.equal(first, second);
  assert.deepEqual(first.words, ['en', 'to', 'tre']);
  assert.deepEqual(calls, ['/data/words/nb.json']);
});

test('a failed word-list fetch is not cached, so a retry can succeed', async () => {
  let fail = true;
  const calls = stubFetch(() => (fail ? new Response('nope', { status: 503 }) : wordsFile('sv')));
  const loader = new DataLoader('/data/');
  await assert.rejects(loader.words('sv'), /words\/sv\.json: HTTP 503/);
  fail = false;
  const list = await loader.words('sv');
  assert.equal(list.id, 'sv');
  assert.equal(calls.length, 2);
});

test('a network error is not cached either', async () => {
  let fail = true;
  globalThis.fetch = (async () => {
    if (fail) throw new TypeError('Failed to fetch');
    return wordsFile('da');
  }) as typeof fetch;
  const loader = new DataLoader('/data/');
  await assert.rejects(loader.words('da'), /Failed to fetch/);
  fail = false;
  assert.equal((await loader.words('da')).id, 'da');
});
