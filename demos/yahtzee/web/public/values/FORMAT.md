# Hint value shards

Compressed copy of the solver table `V(mask, upper class, saved rolls)` (see
`ALGORITHM.md`), written by `tools/hint_tables.py` and read by
`web/src/valueTable.ts` (browser) and `src/compact.hpp` (native measurement).
Both decoders must give bit-identical doubles; `web/tests/valueTable.test.ts`
checks this against `tests/fixtures/hint-values.json`.

## Files

One file per layer `t` (boxes filled) and set `F` of filled upper boxes
(bit `f-1` = Ones..Sixes, the low six bits of the mask):
`tTT-fFF.bin.gz`, for `t = 1..16` (masks with at least four open boxes). The
browser solves positions with three or fewer open boxes exactly, so they have
no files. A hint at a position with filled mask `M` needs the masks `M | c` of
layer `t + 1`, which lie in at most seven files: `F` and `F | c` for each open
upper box `c`.

Each file is gzip (the browser inflates it with `DecompressionStream`; bytes
that arrive already inflated are used as they are).

## Layout (little-endian, after inflating)

| offset | type | field |
| --- | --- | --- |
| 0 | 4 bytes | magic `MXYV` |
| 4 | u8 | version = 1 |
| 5 | u8 | layer `t` |
| 6 | u8 | upper set `F` |
| 7 | u8 | reserved (0) |
| 8 | u32 | `N`: masks in the file |
| 12 | u8 | `R`: saved-roll rows, `2t + 1` |
| 13 | u8 | `n`: upper classes of `F` |
| 14 | u8 | `ks`: saved-roll basis size |
| 15 | u8 | `kc`: class basis size |
| 16 | f64 | `q`: coefficient step (points) |
| 24 | f32 × `R·ks` | `Bs[s][i]`, row-major |
| … | f32 × `n·kc` | `Bc[a][j]`, row-major |
| … | varints × `ks·kc·N` | coefficients `C[i][j][m]`, `m` fastest |

Masks are the masks of layer `t` with upper part `F`, in increasing numeric
order; mask `m`'s index is the rank of its upper 14 bits (`mask >> 6`) among
the 14-bit numbers with the same number of set bits. Classes are numbered as
in `maxi::Layout` (class 0 = bonus no longer at stake; then the reachable
live totals in increasing order). Coefficients are zigzag-coded integers
(`0, -1, 1, -2, …` → `0, 1, 2, 3, …`) in LEB128 varints (7 bits per byte,
high bit set on all but the last byte).

## Decoding a block

The block of mask `m` is `R × n` values in `[saved][class]` order, the
expected points still to come before the first roll of a turn. In double
precision, summing in index order from 0.0:

```text
inner[i][a] = Σ_j (C[i][j][m] · q) · Bc[a][j]
V[s][a]     = Σ_i Bs[s][i] · inner[i][a]
```

No fused multiply-add (the native build uses `-ffp-contract=off`).
