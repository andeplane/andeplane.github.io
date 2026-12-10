/**
 * Solves Yahtzee exactly (src/yahtzeeSolver.ts) and writes the value table
 * the hints read: public/values/yahtzee.bin.gz, a gzip of
 *
 *   "YHZV" (4 bytes), version 1 (uint8), 3 zero bytes, then 2 x 8192 x 64
 *   float32 little-endian values V[flag][mask][upper].
 *
 *     npx tsx tools/build-yahtzee-table.ts      # from demos/yahtzee/web
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { solveYahtzeeTable, yTableIndex } from "../src/yahtzeeSolver.ts";

const started = Date.now();
const table = solveYahtzeeTable((filled) => process.stdout.write(`layer ${filled} done ${((Date.now() - started) / 1000).toFixed(1)} s\n`));
console.log(`Expected score from the start: ${table[yTableIndex(0, 0, 0)].toFixed(4)}`);
const header = new Uint8Array([0x59, 0x48, 0x5a, 0x56, 1, 0, 0, 0]);
const body = new Uint8Array(table.buffer);
const raw = new Uint8Array(header.length + body.length);
raw.set(header);
raw.set(body, header.length);
mkdirSync(new URL("../public/values/", import.meta.url), { recursive: true });
const out = gzipSync(raw, { level: 9 });
writeFileSync(new URL("../public/values/yahtzee.bin.gz", import.meta.url), out);
console.log(`Wrote public/values/yahtzee.bin.gz (${(out.length / 1e6).toFixed(2)} MB)`);
