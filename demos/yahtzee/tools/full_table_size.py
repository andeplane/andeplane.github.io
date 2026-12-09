#!/usr/bin/env python3
"""Size of the whole solved table, quantized, as a reference for the shards.

    python3 tools/full_table_size.py [--step 0.01]

Every value rounded to a multiple of --step and stored as uint16, delta-coded
along saved rolls (each row minus the row with one saved roll fewer, which
is small and nonnegative because V is nondecreasing in saved rolls), then
gzip level 9 per layer. Prints the raw and gzip sizes.
"""
import argparse
import sys
import zlib
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from table_layout import Layout  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--step", type=float, default=0.01)
    ap.add_argument("--output", default="")
    args = ap.parse_args()
    L = Layout()
    raw_total = 0
    gz_total = 0
    for t in range(21):
        data = L.layer(t)
        comp = zlib.compressobj(9, zlib.DEFLATED, 31)
        gz = 0
        raw = 0
        for F in range(64):
            masks = L.layer_masks[t][(L.layer_masks[t] & 63) == F]
            if len(masks) == 0:
                continue
            for start in range(0, len(masks), 4096):
                X = np.stack([L.block(data, m) for m in masks[start:start + 4096]])
                Q = np.round(X / args.step).astype(np.int64)
                if Q.max() > 65535 or Q.min() < 0:
                    raise SystemExit("values do not fit in uint16 at this step")
                D = Q.copy()
                D[:, 1:] = Q[:, 1:] - Q[:, :-1]
                b = D.astype("<u2").tobytes()
                raw += len(b)
                gz += len(comp.compress(b))
        gz += len(comp.flush())
        raw_total += raw
        gz_total += gz
        print(f"layer {t:2d}: raw {raw / 1e6:8.1f} MB gzip {gz / 1e6:8.1f} MB", flush=True)
    print(f"total: raw uint16 {raw_total / 1e6:.1f} MB, delta+gzip {gz_total / 1e6:.1f} MB")
    if args.output:
        import json
        Path(args.output).write_text(json.dumps(
            {"step": args.step, "rawBytes": raw_total, "gzipBytes": gz_total}, indent=2) + "\n")


if __name__ == "__main__":
    main()
