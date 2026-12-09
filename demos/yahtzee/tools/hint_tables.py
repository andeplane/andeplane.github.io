#!/usr/bin/env python3
"""Compress the solved value table (build/solve) into small hint shards.

    python3 tools/hint_tables.py --out DIR [--rmse 0.05] [--q 0.2]
                                 [--first-layer 1] [--last-layer 16]

For every layer t (boxes filled) and every set F of filled upper boxes, the
masks of layer t with upper part F share one shape: rows = 2t + 1 saved-roll
counts by n upper classes. Their blocks X_m (rows x n) are compressed with a
shared pair of orthonormal bases (a Tucker-2 / higher-order SVD):

    X_m  ~  Bs  C_m  Bc^T,   Bs: rows x ks,  Bc: n x kc,  C_m: ks x kc

ks and kc are chosen per group as the smallest product whose estimated
truncation error stays below --rmse points (root mean square over the
group). The coefficients are rounded to multiples of --q. Each group is one
shard file, gzip-compressed; the format is documented in
web/public/values/FORMAT.md and decoded by src/compact.hpp and
web/src/valueTable.ts (which must agree bit for bit).

Layers after --last-layer are not written: the browser solves positions
with at most 20 - (last-layer + 1) open boxes exactly.
"""
import argparse
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from table_layout import Layout  # noqa: E402

MAGIC = b"MXYV"
VERSION = 1


def zigzag_varints(values: np.ndarray) -> bytes:
    """LEB128 varints of zigzag-coded integers (0, -1, 1, -2, ... -> 0, 1, 2, 3, ...)."""
    z = np.where(values >= 0, 2 * values, -2 * values - 1).astype(np.uint64)
    nbytes = np.ones(len(z), dtype=np.int64)
    r = z >> np.uint64(7)
    while (r > 0).any():
        nbytes += r > 0
        r = r >> np.uint64(7)
    offsets = np.concatenate([[0], np.cumsum(nbytes)[:-1]]).astype(np.int64)
    buf = np.zeros(int(nbytes.sum()), dtype=np.uint8)
    rest = z.copy()
    k = 0
    while True:
        sel = nbytes > k
        if not sel.any():
            break
        more = (nbytes > k + 1).astype(np.uint8)
        buf[offsets[sel] + k] = ((rest[sel] & np.uint64(0x7F)).astype(np.uint8) | (more[sel] << 7))
        rest = rest >> np.uint64(7)
        k += 1
    return buf.tobytes()


def choose_ranks(eig_s, eig_c, total_count, rmse):
    """Smallest ks * kc whose HOSVD tail estimate stays below rmse."""
    eig_s = np.clip(eig_s[::-1], 0, None)
    eig_c = np.clip(eig_c[::-1], 0, None)
    tail_s = np.concatenate([np.cumsum(eig_s[::-1])[::-1], [0.0]])  # tail_s[k] = sum eig[k:]
    tail_c = np.concatenate([np.cumsum(eig_c[::-1])[::-1], [0.0]])
    budget = rmse * rmse * total_count
    best = None
    for ks in range(1, len(eig_s) + 1):
        for kc in range(1, len(eig_c) + 1):
            if tail_s[ks] + tail_c[kc] <= budget:
                if best is None or ks * kc < best[0] * best[1] or (
                    ks * kc == best[0] * best[1] and ks < best[0]
                ):
                    best = (ks, kc)
                break
    return best or (len(eig_s), len(eig_c))


def build_group(X, rmse, q):
    """X: masks x rows x n. Returns (Bs, Bc, Q) with float32 bases, int coefficients."""
    N, R, n = X.shape
    w_s, Bs = np.linalg.eigh(np.einsum("mrc,mqc->rq", X, X))
    w_c, Bc = np.linalg.eigh(np.einsum("mrc,mrd->cd", X, X))
    ks, kc = choose_ranks(w_s, w_c, X.size, rmse)
    Bs = Bs[:, ::-1][:, :ks].astype(np.float32)
    Bc = Bc[:, ::-1][:, :kc].astype(np.float32)
    C = np.einsum("rq,mrc,cd->mqd", Bs.astype(np.float64), X, Bc.astype(np.float64))
    Q = np.round(C / q).astype(np.int64)
    return Bs, Bc, Q


def decode_group(Bs, Bc, Q, q):
    """Reference reconstruction in the documented order (see FORMAT.md)."""
    Bs64 = Bs.astype(np.float64)
    Bc64 = Bc.astype(np.float64)
    # inner[m, i, a] = sum_j (Q[m,i,j] * q) * Bc[a,j], summed in j order.
    Cq = Q.astype(np.float64) * q
    inner = np.zeros((Q.shape[0], Q.shape[1], Bc.shape[0]))
    for j in range(Q.shape[2]):
        inner += Cq[:, :, j:j + 1] * Bc64[None, None, :, j]
    out = np.zeros((Q.shape[0], Bs.shape[0], Bc.shape[0]))
    for i in range(Q.shape[1]):
        out += Bs64[None, :, i:i + 1] * inner[:, i:i + 1, :]
    return out


def write_shard(path, t, F, masks, Bs, Bc, Q, q):
    N = len(masks)
    R, ks = Bs.shape
    n, kc = Bc.shape
    header = MAGIC + struct.pack("<BBBBIBBBBd", VERSION, t, F, 0, N, R, n, ks, kc, q)
    body = Bs.astype("<f4").tobytes() + Bc.astype("<f4").tobytes()
    # Coefficient-major: for each (i, j), the value of every mask in order.
    stream = Q.transpose(1, 2, 0).reshape(-1)
    raw = header + body + zigzag_varints(stream)
    data = gzip.compress(raw, compresslevel=9, mtime=0)
    path.write_bytes(data)
    return len(raw), len(data)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--rmse", type=float, default=0.05)
    ap.add_argument("--q", type=float, default=0.2)
    ap.add_argument("--first-layer", type=int, default=1)
    ap.add_argument("--last-layer", type=int, default=16)
    ap.add_argument("--layers", type=str, default="")
    args = ap.parse_args()
    L = Layout()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    layers = range(args.first_layer, args.last_layer + 1)
    if args.layers:
        layers = [int(x) for x in args.layers.split(",")]
    summary = {"rmse": args.rmse, "q": args.q, "layers": {}}
    total_gz = 0
    for t in layers:
        data = L.layer(t)
        err2 = 0.0
        count = 0
        worst = 0.0
        gz_layer = 0
        coefs = 0
        for F in range(64):
            masks = L.layer_masks[t][(L.layer_masks[t] & 63) == F]
            if len(masks) == 0:
                continue
            X = np.stack([L.block(data, m) for m in masks])
            Bs, Bc, Q = build_group(X, args.rmse, args.q)
            Y = decode_group(Bs, Bc, Q, args.q)
            e = Y - X
            err2 += float((e * e).sum())
            count += e.size
            worst = max(worst, float(np.abs(e).max()))
            coefs += Q.size
            _, gz = write_shard(out / f"t{t:02d}-f{F:02d}.bin.gz", t, F, masks, Bs, Bc, Q, args.q)
            gz_layer += gz
        total_gz += gz_layer
        summary["layers"][t] = {
            "rmse": (err2 / count) ** 0.5,
            "maxError": worst,
            "values": count,
            "coefficients": coefs,
            "gzipBytes": gz_layer,
        }
        print(f"layer {t:2d}: rmse {(err2 / count) ** 0.5:.4f} max {worst:.3f} "
              f"coef/value {coefs / count:.3f} gzip {gz_layer / 1e6:.2f} MB", flush=True)
    summary["gzipBytes"] = total_gz
    (out / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    print(f"total gzip {total_gz / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
