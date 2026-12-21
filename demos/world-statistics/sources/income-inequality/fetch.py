"""Income inequality: the Gini index (World Bank, Poverty and Inequality Platform) as published in
World Bank WDI (SI.POV.GINI), via open-numbers' automated DDF copy of the WDI bulk CSV.

Run (from anywhere; downloads go to --download-dir, never into the repository):
  python3 -I fetch.py --download-dir <scratch>/wdi [--no-download]
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# The shared staging helpers, kept in the repository at demos/world-statistics/backlog/_scripts.
sys.path.insert(0, os.path.join(HERE, "..", "..", "backlog", "_scripts"))
from common import pick_year, wdi_series, write_aggregates, write_series  # noqa: E402

# Latest survey year per country, from 2015 (the last ten or so years) to 2025, the newest
# survey year in this release. Older surveys are left out rather than shown as current.
REF_YEAR, MIN_YEAR = 2025, 2015


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    d, agg = wdi_series(a.download_dir, "SI.POV.GINI", a.no_download)
    assert agg.empty, "WDI publishes no aggregate (world or regional) Gini; found " + str(sorted(set(agg.economy)))
    d = pick_year(d, REF_YEAR, MIN_YEAR)
    n = write_series(os.path.join(HERE, "data", "gini-index.csv"), d, value_text_col="value_text")
    # No world row: the World Bank publishes no world Gini in WDI (country Ginis cannot be averaged).
    write_aggregates(os.path.join(HERE, "aggregates.csv"), [])
    print("n", n, "years", d.year.value_counts().sort_index().to_dict())


if __name__ == "__main__":
    main()
