"""Extreme poverty: World Bank Poverty and Inequality Platform (PIP) headcount ratios at the three
international poverty lines ($3.00, $4.20 and $8.30 a day at 2021 PPP), as published in the World
Development Indicators (SI.POV.DDAY, SI.POV.LMIC, SI.POV.UMIC), via open-numbers' automated DDF copy
of the WDI bulk CSV.

Each country gets its latest survey year from MIN_YEAR on (the WDI country series hold survey years
only, so years differ per country). The World row is the World Bank's own aggregate for WORLD_YEAR.

Run (from this folder, helpers in ../../backlog/_scripts):
  python3 -I fetch.py --download-dir <scratch>/wdi [--no-download]
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backlog", "_scripts"))
from common import pick_year, wdi_series, write_aggregates, write_series  # noqa: E402

REF_YEAR, MIN_YEAR = 2025, 2015  # latest survey of the last ten years (the newest in WDI is 2025)
WORLD_YEAR = 2024  # the World Bank's latest world estimate in this release
SERIES = {
    "poverty-3-00": ("SI.POV.DDAY", "% of population below $3.00 a day (2021 PPP)"),
    "poverty-4-20": ("SI.POV.LMIC", "% of population below $4.20 a day (2021 PPP)"),
    "poverty-8-30": ("SI.POV.UMIC", "% of population below $8.30 a day (2021 PPP)"),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    aggs = []
    for sid, (code, unit) in SERIES.items():
        d, agg = wdi_series(a.download_dir, code, a.no_download)
        d = pick_year(d, REF_YEAR, MIN_YEAR)
        n = write_series(os.path.join(HERE, "data", f"{sid}.csv"), d, value_text_col="value_text")
        w = agg[(agg.economy == "wld") & (agg.year == WORLD_YEAR)]
        aggs.append({"series": sid, "region": "World", "value": w.value_text.iloc[0] if len(w) else "",
                     "year": WORLD_YEAR, "source_code": "WLD", "note": unit + "; World Bank estimate"})
        print(f"{sid:14s} {code:12s} n={n} years={d.year.value_counts().sort_index().to_dict()}")
    write_aggregates(os.path.join(HERE, "aggregates.csv"), aggs)


if __name__ == "__main__":
    main()
