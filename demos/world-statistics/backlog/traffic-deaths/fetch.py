"""Road traffic deaths per 100,000 population (WHO estimates, SDG 3.6.1) as published in World Bank WDI
(SH.STA.TRAF.P5), via open-numbers' automated DDF copy of the WDI bulk CSV.

Run:
  /home/claude/data-staging/_scripts/venv/bin/python -I fetch.py \
      --download-dir /home/claude/data-staging/_downloads/wdi [--no-download]
"""
import argparse
import os
import sys

sys.path.insert(0, "/home/claude/data-staging/_scripts")
from common import pick_year, wdi_series, write_aggregates, write_series  # noqa: E402

REF_YEAR, MIN_YEAR = 2019, 2019  # WDI's latest year for this series; no fallback needed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    out = os.path.dirname(os.path.abspath(__file__))
    d, agg = wdi_series(a.download_dir, "SH.STA.TRAF.P5", a.no_download)
    print("years available:", d.groupby("year").size().tail(6).to_dict())
    d = pick_year(d, REF_YEAR, MIN_YEAR)
    n = write_series(os.path.join(out, "data", "road-deaths-per-100k.csv"), d, value_text_col="value_text")
    w = agg[(agg.economy == "wld") & (agg.year == REF_YEAR)]
    write_aggregates(os.path.join(out, "aggregates.csv"), [{
        "series": "road-deaths-per-100k", "region": "World", "value": w.value_text.iloc[0] if len(w) else "",
        "year": REF_YEAR, "source_code": "WLD", "note": "deaths per 100,000; World Bank weighted average"}])
    print("n", n)


if __name__ == "__main__":
    main()
