"""Internet use (% of population): ITU estimates as republished in World Bank WDI (IT.NET.USER.ZS).

Source files are DataHub's archived copies of World Bank API responses
(github.com/datasets/internet-users-by-country, archive/), pinned below.

Run:
  /home/claude/data-staging/_scripts/venv/bin/python -I fetch.py \
      --download-dir /home/claude/data-staging/_downloads/wb-internet [--no-download]
"""
import argparse
import json
import os
import sys

sys.path.insert(0, "/home/claude/data-staging/_scripts")
import pandas as pd  # noqa: E402
from common import download, fmt, iso_from_iso3, pick_year, sha256, write_aggregates, write_series  # noqa: E402

SHA = "15118525f2d9f0d44dc63651efbb2f60a7b4c10f"
BASE = f"https://raw.githubusercontent.com/datasets/internet-users-by-country/{SHA}/archive/"
FILES = {
    "wb-internet-users-pct.json": "070859984f2859a246dd771f98a14dca33c7bb4a34e00560dd811038390ea641",
    "wb-countries.json": "c9acf3932785191a649cbc04c3056af4cf64a236e5c3b49d49be25ddb0440bce",
}
REF_YEAR, MIN_YEAR = 2024, 2020


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    out = os.path.dirname(os.path.abspath(__file__))
    for fn, h in FILES.items():
        p = os.path.join(a.download_dir, fn)
        if not a.no_download:
            download(BASE + fn, p)
        assert sha256(p) == h, fn
    with open(os.path.join(a.download_dir, "wb-countries.json")) as f:
        meta = json.load(f)[1]
    agg_codes = {c["id"] for c in meta if c["region"]["value"] == "Aggregates"}
    with open(os.path.join(a.download_dir, "wb-internet-users-pct.json")) as f:
        j = json.load(f)
    print("WB lastupdated", j["lastupdated"])
    d = pd.DataFrame(j["data"])
    d = d[d.value.notna()].copy()
    world = d[(d.iso3 == "WLD") & (d.year == REF_YEAR)]
    # Income-group rows have an empty iso3 in the API response; drop them with the other aggregates.
    d = d[~d.iso3.isin(agg_codes) & (d.iso3 != "")]
    iso = d.iso3.map(iso_from_iso3)
    assert iso.notna().all(), set(d.iso3[iso.isna()])
    d[["iso2", "iso3", "iso_name"]] = pd.DataFrame(iso.tolist(), index=d.index)
    d["name"] = d.country
    d["source_code"] = d.iso3
    d["value_text"] = d.value.map(fmt)
    d = pick_year(d, REF_YEAR, MIN_YEAR)
    n = write_series(os.path.join(out, "data", "internet-users-pct.csv"), d, value_text_col="value_text")
    print("n", n, d.year.value_counts().sort_index().to_dict())
    write_aggregates(os.path.join(out, "aggregates.csv"), [{
        "series": "internet-users-pct", "region": "World", "value": fmt(world.value.iloc[0]) if len(world) else "",
        "year": REF_YEAR, "source_code": "WLD", "note": "% of population; World Bank aggregate of ITU data"}])


if __name__ == "__main__":
    main()
