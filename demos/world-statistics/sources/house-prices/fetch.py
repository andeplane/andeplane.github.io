"""House prices (partial): BIS selected residential property price series, one quarter for all countries.

Source: BIS WS_SPP (selected residential property prices), reshaped verbatim (OBS_VALUE) by the DataHub
repo github.com/datasets/house-prices-global (scripts/process.py), pinned below.

Run:
  /home/claude/data-staging/_scripts/venv/bin/python -I fetch.py \
      --download-dir /home/claude/data-staging/_downloads/bis-spp [--quarter 2025-Q4] [--no-download]
"""
import argparse
import os
import sys

sys.path.insert(0, "/home/claude/data-staging/_scripts")
import pandas as pd  # noqa: E402
import pycountry  # noqa: E402
from common import download, write_aggregates, write_series  # noqa: E402

SHA = "030955e53e364376294865108132d0226f169cca"
BASE = f"https://raw.githubusercontent.com/datasets/house-prices-global/{SHA}/data/"
SERIES = {
    "house-prices-real-index-2010": ("real_index.csv", "Q:{c}:R:628", "index, 2010 = 100, deflated by CPI"),
    "house-prices-real-yoy-pct": ("real_year.csv", "Q:{c}:R:771", "% change on a year earlier, deflated by CPI"),
    "house-prices-nominal-index-2010": ("nominal_index.csv", "Q:{c}:N:628", "index, 2010 = 100"),
    "house-prices-nominal-yoy-pct": ("nominal_year.csv", "Q:{c}:N:771", "% change on a year earlier"),
}
AGG = {"XM": "Euro area", "XW": "World", "4T": "Emerging market economies", "5R": "Advanced economies"}
Q_END = {"Q1": "03-31", "Q2": "06-30", "Q3": "09-30", "Q4": "12-31"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--quarter", default="2025-Q4")
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    out = os.path.dirname(os.path.abspath(__file__))
    y, q = a.quarter.split("-")
    date = f"{y}-{Q_END[q]}"
    aggs = []
    for sid, (fn, code, unit) in SERIES.items():
        p = os.path.join(a.download_dir, fn)
        if not a.no_download:
            download(BASE + fn, p)
        d = pd.read_csv(p, dtype=str, keep_default_na=False)
        d = d[(d.date == date) & (d.price != "")].copy()
        for r in d[d.country_code.isin(AGG)].itertuples():
            aggs.append({"series": sid, "region": AGG[r.country_code], "value": r.price, "year": int(y),
                         "source_code": code.format(c=r.country_code), "note": f"{unit}; {a.quarter}"})
        d = d[~d.country_code.isin(AGG)]
        c = d.country_code.map(lambda x: pycountry.countries.get(alpha_2=x))
        assert c.notna().all(), set(d.country_code[c.isna()])
        d["iso2"] = d.country_code
        d["iso3"] = [x.alpha_3 for x in c]
        d["name"] = d.country
        d["year"] = int(y)
        d["source_code"] = [code.format(c=x) + f"@{a.quarter}" for x in d.country_code]
        n = write_series(os.path.join(out, "data", f"{sid}.csv"), d, value_text_col="price")
        print(f"{sid:34s} {a.quarter} n={n}")
    write_aggregates(os.path.join(out, "aggregates.csv"), aggs)


if __name__ == "__main__":
    main()
