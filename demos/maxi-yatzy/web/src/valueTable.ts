/**
 * The value source for hints: a compressed copy of the native solver's table
 * of exact values V(mask, upper class, saved rolls), shipped as small gzip
 * shards in public/values/ (format: public/values/FORMAT.md), plus an exact
 * solve in the browser near the end of the game.
 *
 * - Positions with at most ENDGAME_OPEN_LIMIT open boxes are solved exactly
 *   here, by the turn dynamic program (turnSolver.ts) down to the end of the
 *   game. The shards hold no such positions.
 * - Every other position is read from its shard: one shard per layer t
 *   (boxes filled) and set F of filled upper boxes. A shard stores the blocks
 *   (saved rolls x upper classes) of all its masks as a shared pair of bases
 *   and a small matrix of integer coefficients per mask (a Tucker-2
 *   decomposition, see tools/hint_tables.py). Decoding is the same
 *   arithmetic, in the same order, as src/compact.hpp, so the browser and the
 *   native measurement (src/hint_quality.cpp) play exactly the same hints.
 *
 * A hint at a position needs V only for the positions after filling one more
 * box, so `prepare(mask)` fetches at most seven shards (the layer after, its
 * own upper set and one per open upper box) before the synchronous hint runs.
 */
import { BONUS_THRESHOLD, CATEGORY_COUNT, DICE_COUNT, FACES } from "./engine.ts";
import type { ValueSource } from "./provisionalValue.ts";
import { canonicalUpper, FULL_MASK, TurnSolver, type ValueFunction } from "./turnSolver.ts";

export const ENDGAME_OPEN_LIMIT = 3;
const UPPER_COUNT = 6;
const UPPER_BITS = (1 << UPPER_COUNT) - 1;

export const popcount = (x: number): number => {
  let n = 0;
  for (let v = x; v; v &= v - 1) n++;
  return n;
};
const openCount = (mask: number): number => CATEGORY_COUNT - popcount(mask);

// ------------------------------------------------------------ upper classes

/**
 * Upper classes of a set F of filled upper boxes, as in maxi::Layout: class 0
 * is "bonus no longer at stake", classes 1.. are the reachable totals below
 * 84 from which 84 can still be reached, in increasing order.
 */
export interface UpperClasses {
  count: number;
  /** classOfTotal[total] for totals 0..83 (0 = unreachable or hopeless). */
  classOfTotal: Int32Array;
}
const upperClassTable: UpperClasses[] = [];
for (let F = 0; F < 64; F++) {
  let reachable = [true];
  let remaining = 0;
  for (let f = 1; f <= FACES; f++) {
    if (!((F >> (f - 1)) & 1)) {
      remaining += DICE_COUNT * f;
      continue;
    }
    const next = Array<boolean>(reachable.length + DICE_COUNT * f).fill(false);
    reachable.forEach((ok, s) => {
      if (ok) for (let k = 0; k <= DICE_COUNT; k++) next[s + f * k] = true;
    });
    reachable = next;
  }
  const classOfTotal = new Int32Array(BONUS_THRESHOLD);
  let count = 1;
  for (let s = 0; s < reachable.length && s < BONUS_THRESHOLD; s++)
    if (reachable[s] && s + remaining >= BONUS_THRESHOLD) classOfTotal[s] = count++;
  upperClassTable.push({ count, classOfTotal });
}
export const upperClasses = (F: number): UpperClasses => upperClassTable[F];

/** Upper class of a position; upperTotal >= 84 (bonus credited) is class 0. */
export function classOf(mask: number, upperTotal: number): number {
  if (upperTotal >= BONUS_THRESHOLD) return 0;
  return upperClassTable[mask & UPPER_BITS].classOfTotal[upperTotal];
}

// ------------------------------------------------------------ shards

/** One shard: every mask of layer t whose filled upper boxes are F. */
export interface Group {
  t: number;
  F: number;
  /** Masks in the shard, in increasing numeric order. */
  N: number;
  /** Saved-roll rows (2t + 1) and upper classes. */
  R: number;
  n: number;
  ks: number;
  kc: number;
  q: number;
  Bs: Float64Array; // R x ks, float32 values
  Bc: Float64Array; // n x kc, float32 values
  coef: Int32Array; // [i][j][mask]
}

export const shardName = (t: number, F: number): string =>
  `t${String(t).padStart(2, "0")}-f${String(F).padStart(2, "0")}.bin.gz`;

export function parseShard(raw: Uint8Array): Group {
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  if (raw.byteLength < 24 || String.fromCharCode(raw[0], raw[1], raw[2], raw[3]) !== "MXYV" || raw[4] !== 1)
    throw new Error("Not a value shard");
  const group: Group = {
    t: raw[5],
    F: raw[6],
    N: view.getUint32(8, true),
    R: raw[12],
    n: raw[13],
    ks: raw[14],
    kc: raw[15],
    q: view.getFloat64(16, true),
    Bs: new Float64Array(0),
    Bc: new Float64Array(0),
    coef: new Int32Array(0),
  };
  let p = 24;
  const floats = (count: number) => {
    if (p + 4 * count > raw.byteLength) throw new Error("Truncated value shard");
    const out = new Float64Array(count);
    for (let k = 0; k < count; k++, p += 4) out[k] = view.getFloat32(p, true);
    return out;
  };
  group.Bs = floats(group.R * group.ks);
  group.Bc = floats(group.n * group.kc);
  const coef = new Int32Array(group.ks * group.kc * group.N);
  for (let k = 0; k < coef.length; k++) {
    let z = 0;
    let scale = 1;
    for (;;) {
      if (p >= raw.byteLength) throw new Error("Truncated value shard");
      const b = raw[p++];
      z += (b & 0x7f) * scale;
      if (b < 0x80) break;
      scale *= 128;
    }
    coef[k] = z % 2 === 0 ? z / 2 : -(z + 1) / 2;
  }
  if (p !== raw.byteLength) throw new Error("Trailing bytes in value shard");
  group.coef = coef;
  return group;
}

/** The block of one mask, R x n values in [saved][class] order; see FORMAT.md. */
export function decodeBlock(g: Group, index: number): Float64Array {
  const inner = new Float64Array(g.ks * g.n);
  for (let i = 0; i < g.ks; i++)
    for (let a = 0; a < g.n; a++) {
      let acc = 0;
      for (let j = 0; j < g.kc; j++) {
        const cq = g.coef[(i * g.kc + j) * g.N + index] * g.q;
        acc += cq * g.Bc[a * g.kc + j];
      }
      inner[i * g.n + a] = acc;
    }
  const out = new Float64Array(g.R * g.n);
  for (let s = 0; s < g.R; s++)
    for (let a = 0; a < g.n; a++) {
      let acc = 0;
      for (let i = 0; i < g.ks; i++) acc += g.Bs[s * g.ks + i] * inner[i * g.n + a];
      out[s * g.n + a] = acc;
    }
  return out;
}

/** Rank of each 14-bit lower part among the lower parts with the same popcount. */
const LOWER_BITS = CATEGORY_COUNT - UPPER_COUNT;
const lowerRank = (() => {
  const rank = new Int32Array(1 << LOWER_BITS);
  const seen = new Int32Array(LOWER_BITS + 1);
  for (let x = 0; x < 1 << LOWER_BITS; x++) rank[x] = seen[popcount(x)]++;
  return rank;
})();
/** Index of a mask within its shard (masks of the same layer and upper set, ascending). */
export const indexInGroup = (mask: number): number => lowerRank[mask >>> UPPER_COUNT];

/** gzip bytes are inflated; bytes that were already inflated (e.g. by the server) pass through. */
export async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Fetches the raw (possibly gzip) bytes of a shard by file name. */
export type ShardLoader = (name: string) => Promise<Uint8Array>;

export function fetchLoader(baseUrl: string): ShardLoader {
  return async (name) => {
    const response = await fetch(new URL(name, baseUrl));
    if (!response.ok) throw new Error(`Could not load hint data (${response.status})`);
    return new Uint8Array(await response.arrayBuffer());
  };
}

/** A small least-recently-used map. */
class Lru<K, V> {
  private readonly map = new Map<K, V>();
  constructor(private readonly limit: number) {}
  get(key: K): V | undefined {
    const value = this.map.get(key);
    if (value !== undefined) {
      this.map.delete(key);
      this.map.set(key, value);
    }
    return value;
  }
  set(key: K, value: V): void {
    this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.limit) this.map.delete(this.map.keys().next().value as K);
  }
  get size(): number {
    return this.map.size;
  }
}

export interface TableSourceOptions {
  /** Shards kept decoded (each up to about 1 MB of coefficients). */
  maxGroups?: number;
  /** Decoded mask blocks kept (each at most 41 x 44 values). */
  maxBlocks?: number;
}

/** The shipped value source: shards for most positions, exact in the endgame. */
export class TableValueSource implements ValueSource {
  readonly name = "solver table";
  private readonly loader: ShardLoader;
  private readonly groups: Lru<string, Group>;
  private readonly loading = new Map<string, Promise<Group>>();
  private readonly blocks: Lru<number, Float64Array>;
  private readonly endgame = new Map<string, number>();
  private readonly solver: TurnSolver;
  readonly value: ValueFunction;

  constructor(loader: ShardLoader, options: TableSourceOptions = {}) {
    this.loader = loader;
    this.groups = new Lru(options.maxGroups ?? 24);
    this.blocks = new Lru(options.maxBlocks ?? 512);
    this.value = (mask, upperTotal, savedRolls) => this.lookup(mask, upperTotal, savedRolls);
    this.solver = new TurnSolver(this.value);
  }

  /** Exact where the browser solves the rest of the game. */
  isExact(mask: number): boolean {
    return openCount(mask) <= ENDGAME_OPEN_LIMIT;
  }

  /** True when V for this mask comes from a shard (not solved in the browser). */
  static fromShard(mask: number): boolean {
    return openCount(mask) > ENDGAME_OPEN_LIMIT;
  }

  private group(t: number, F: number): Promise<Group> {
    const key = shardName(t, F);
    const ready = this.groups.get(key);
    if (ready) return Promise.resolve(ready);
    let pending = this.loading.get(key);
    if (!pending) {
      pending = this.loader(key)
        .then(inflate)
        .then((raw) => {
          const group = parseShard(raw);
          if (group.t !== t || group.F !== F) throw new Error(`Shard ${key} holds another group`);
          this.groups.set(key, group);
          return group;
        })
        .finally(() => this.loading.delete(key));
      this.loading.set(key, pending);
    }
    return pending;
  }

  /** Loads every shard a hint at this filled mask needs. */
  async prepare(mask: number): Promise<void> {
    const needed = new Set<number>();
    for (let c = 0; c < CATEGORY_COUNT; c++) {
      if (mask & (1 << c)) continue;
      const next = mask | (1 << c);
      if (TableValueSource.fromShard(next)) needed.add(next & UPPER_BITS);
    }
    const t = popcount(mask) + 1;
    await Promise.all([...needed].map((F) => this.group(t, F)));
  }

  /** The decoded block of a mask whose shard is loaded. */
  block(mask: number): Float64Array {
    let block = this.blocks.get(mask);
    if (block) return block;
    const group = this.groups.get(shardName(popcount(mask), mask & UPPER_BITS));
    if (!group) throw new Error("Hint data is not loaded yet");
    block = decodeBlock(group, indexInGroup(mask));
    this.blocks.set(mask, block);
    return block;
  }

  private lookup(mask: number, upperTotal: number, savedRolls: number): number {
    if (mask === FULL_MASK) return 0;
    if (!TableValueSource.fromShard(mask)) return this.solveEndgame(mask, upperTotal, savedRolls);
    const block = this.block(mask);
    const n = upperClasses(mask & UPPER_BITS).count;
    const rows = block.length / n;
    if (!Number.isInteger(savedRolls) || savedRolls < 0 || savedRolls >= rows)
      throw new Error("Saved rolls out of range");
    return block[savedRolls * n + classOf(mask, upperTotal)];
  }

  private solveEndgame(mask: number, upperTotal: number, savedRolls: number): number {
    const upper = canonicalUpper(mask, upperTotal);
    const key = `${mask}:${upper}:${savedRolls}`;
    let result = this.endgame.get(key);
    if (result === undefined) {
      if (this.solver.size > 3000) {
        this.solver.clear();
        this.endgame.clear();
      }
      result = this.solver.context(mask, upper).startValue(savedRolls);
      this.endgame.set(key, result);
    }
    return result;
  }
}
