"""Income per person: World Bank WDI series, via open-numbers' automated DDF copy of the WDI bulk CSV.

Run:
  /home/claude/data-staging/_scripts/venv/bin/python -I fetch.py \
      --download-dir /home/claude/data-staging/_downloads/wdi [--no-download]
"""
import argparse
import os
import sys

sys.path.insert(0, "/home/claude/data-staging/_scripts")
from common import pick_year, wdi_series, write_aggregates, write_series  # noqa: E402

REF_YEAR, MIN_YEAR = 2024, 2020
SERIES = {
    "income-gni-per-capita-ppp": ("NY.GNP.PCAP.PP.CD", "current international $ (PPP)"),
    "income-gdp-per-capita-ppp": ("NY.GDP.PCAP.PP.KD", "constant 2021 international $ (PPP)"),
    "income-gni-per-capita-atlas": ("NY.GNP.PCAP.CD", "current US$, Atlas method"),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    out = os.path.dirname(os.path.abspath(__file__))
    aggs = []
    for sid, (code, unit) in SERIES.items():
        d, agg = wdi_series(a.download_dir, code, a.no_download)
        d = pick_year(d, REF_YEAR, MIN_YEAR)
        n = write_series(os.path.join(out, "data", f"{sid}.csv"), d, value_text_col="value_text")
        w = agg[(agg.economy == "wld") & (agg.year == REF_YEAR)]
        aggs.append({"series": sid, "region": "World", "value": w.value_text.iloc[0] if len(w) else "",
                     "year": REF_YEAR, "source_code": "WLD", "note": unit})
        print(f"{sid:30s} {code:18s} n={n} years={d.year.value_counts().sort_index().to_dict()}")
    write_aggregates(os.path.join(out, "aggregates.csv"), aggs)


if __name__ == "__main__":
    main()
