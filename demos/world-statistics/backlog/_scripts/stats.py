"""Print count / min / median / max (with countries) and sum for every staged series CSV.

usage: python -I stats.py <stat-dir> [series-id ...]
"""
import glob
import os
import sys

import pandas as pd

d = sys.argv[1]
only = set(sys.argv[2:])
for f in sorted(glob.glob(os.path.join(d, "data", "*.csv"))):
    sid = os.path.basename(f)[:-4]
    if only and sid not in only:
        continue
    s = pd.read_csv(f, keep_default_na=False, na_values=[""])
    v = s.value.astype(float)
    lo, hi = s.loc[v.idxmin()], s.loc[v.idxmax()]
    med = v.median()
    zeros = int((v == 0).sum())
    years = s.year.value_counts().sort_index().to_dict()
    print(f"| {sid} | {len(s)} | {lo['name']} {lo.value} | {med:.6g} | {hi['name']} {hi.value} | {v.sum():.6g} | {zeros} | {years} |")
