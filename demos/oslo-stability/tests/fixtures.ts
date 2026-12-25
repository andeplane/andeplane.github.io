/** A small made-up file in the form of public/data/oslo.json, and the real one when it is there. */
import { existsSync, readFileSync } from 'node:fs';
import { type Dataset, readDataset } from '../src/core/data.ts';

/** Three streets in two postcodes, one too small for a figure, and two blocks. */
export function sampleRaw(): Record<string, unknown> {
  return {
    asOf: '2026-08-17',
    coverage: { scope: '3 streets', streets: 3, addresses: 40, homes: 33, kinds: { own: 20, section: 9, share: 4 }, excluded: { oneOwner: 4, undated: 1, second: 2, business: 0 } },
    origin: [10.75, 59.95],
    hex: { r: 75, mx: 55880, my: 111412 },
    types: ['house', 'semi', 'row', 'flat'],
    all: { h: [3, 2, 1, 0, 0, 4, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10], n: 33, t: { house: [2, 1, 1, 0, 0, 2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], semi: [1, 1, 0, 0, 0, 2, 0, 0, 0, 0, 2] } },
    areas: [
      { id: '0880', name: '0880', around: ['Alfaveien', 'Betaveien'], h: [3, 2, 1, 0, 0, 4, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5], n: 20, t: {}, addr: 24 },
      { id: '0881', name: '0881', around: ['Betaveien'], h: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10], n: 13, t: {}, addr: 16 },
    ],
    streets: [
      { id: 'alfaveien', name: 'Alfaveien', area: ['0880'], h: [3, 2, 1, 0, 0, 4], n: 10, t: { house: [2, 1, 1, 0, 0, 2] }, addr: 12, p: [100, 200, 10, 5, 10, 5, -30, 2] },
      { id: 'betaveien', name: 'Betaveien', area: ['0881', '0880'], h: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8], n: 21, t: {}, addr: 24, p: [400, 600, 20, 0, 20, 0], pa: '010' },
      { id: 'aasen-gata', name: 'Åsen gata', area: ['0881'], h: null, n: 2, t: {}, addr: 4, p: [-50, -80, 5, 5] },
    ],
    blocks: [
      { id: 'b0_0', h: [3, 2, 1], n: 6, t: {}, c: [0, 0], streets: ['Alfaveien'] },
      { id: 'b1_0', h: [0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 5], n: 9, t: {}, c: [232, 0], streets: ['Betaveien', 'Alfaveien'] },
    ],
  };
}

export function sample(): Dataset {
  return readDataset(sampleRaw());
}

const realPath = new URL('../public/data/oslo.json', import.meta.url);

/** The file the page ships, when the data has been built; null before that. */
export function shipped(): Dataset | null {
  if (!existsSync(realPath)) return null;
  return readDataset(JSON.parse(readFileSync(realPath, 'utf8')));
}

/** Histograms of the page's first edition (55 streets, 17 August 2026), for the check values worked out for it. */
export function firstEdition(): Record<string, number[]> {
  return JSON.parse(readFileSync(new URL('./first-edition.json', import.meta.url), 'utf8'));
}
