"""Cross-check: recompute median age from WPP 2024 single-year-of-age population (wpp2024 R package)
with the textbook convention (age a = interval [a, a+1), uniform within the year of age) and compare
with the UN's published MedianAgePop. Prints the distribution of the difference. Writes nothing.

usage: _scripts/venv/bin/python -I derive_check.py --un-dir ../_downloads/un-wpp2024 [--year 2024]
"""
import argparse
import sys

sys.path.insert(0, "/home/claude/data-staging/_scripts")
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import common  # noqa: E402


def median_age(v):
    n = v.sum()
    c = np.cumsum(v)
    a = int(np.searchsorted(c, n / 2))
    return a + (n / 2 - (c[a - 1] if a else 0.0)) / v[a]


ap = argparse.ArgumentParser()
ap.add_argument("--un-dir", required=True)
ap.add_argument("--year", type=int, default=2024)
a = ap.parse_args()
y = a.year
p0 = common.wpp_pop_by_age_dec31(y - 1)   # = 1 Jan y
p1 = common.wpp_pop_by_age_dec31(y)       # = 1 Jan y+1
m = p0.merge(p1, on=["country_code", "age"], suffixes=("0", "1")).sort_values(["country_code", "age"])
m["jul"] = (m.popM0 + m.popF0 + m.popM1 + m.popF1) / 2
m["jan"] = m.popM0 + m.popF0
der = m.groupby("country_code").apply(lambda g: pd.Series({"jul": median_age(g.jul.values),
                                                            "jan": median_age(g.jan.values)}))
un = pd.read_csv(f"{a.un_dir}/WPP2024_Demographic_Indicators_Medium.csv.gz", low_memory=False)
un = un[(un.Time == y) & (un.LocTypeName.isin(["Country/Area", "World"]))].set_index("LocID")
j = der.join(un[["Location", "MedianAgePop"]], how="inner")
j["diff_jul"] = j.jul - j.MedianAgePop
print(j.diff_jul.describe())
print(j.loc[[900, 380, 372, 840, 392, 578]][["Location", "MedianAgePop", "jul", "jan", "diff_jul"]])
