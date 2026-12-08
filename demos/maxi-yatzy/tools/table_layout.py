"""Layout of the solved table (build/solve) for the analysis tools.

Mirrors maxi::Layout in src/solver.hpp: masks of layer t in increasing order,
each a block of (2t + 1) x classes doubles in [saved][class] order.
"""
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
UPPER_BITS = 0x3F


class Layout:
    def __init__(self, layout_path=ROOT / "build/layout.bin"):
        raw = np.fromfile(layout_path, dtype=np.int32)
        self.totals = []
        k = 0
        for _ in range(64):
            n = int(raw[k]); k += 1
            self.totals.append(raw[k:k + n].copy()); k += n
        self.ncls = np.array([len(x) for x in self.totals], dtype=np.int64)
        masks = np.arange(1 << 20, dtype=np.int64)
        self.popcount = np.zeros(1 << 20, dtype=np.int64)
        for b in range(20):
            self.popcount += (masks >> b) & 1
        self.classes = self.ncls[masks & UPPER_BITS]
        self.layer_masks = [masks[self.popcount == t] for t in range(21)]
        self.offset = np.zeros(1 << 20, dtype=np.int64)
        self.layer_size = []
        for t in range(21):
            ms = self.layer_masks[t]
            sizes = (2 * t + 1) * self.classes[ms]
            self.offset[ms] = np.concatenate([[0], np.cumsum(sizes)[:-1]])
            self.layer_size.append(int(sizes.sum()))

    def layer(self, t, solve_dir=ROOT / "build/solve"):
        return np.memmap(Path(solve_dir) / f"layer-{t:02d}.bin", dtype=np.float64, mode="r",
                         offset=64, shape=(self.layer_size[t],))

    def block(self, data, mask):
        t = int(self.popcount[mask]); n = int(self.classes[mask])
        o = int(self.offset[mask])
        return np.asarray(data[o:o + (2 * t + 1) * n]).reshape(2 * t + 1, n)
