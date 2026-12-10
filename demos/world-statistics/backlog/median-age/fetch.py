"""Median age (UN WPP 2024, indicator MedianAgePop "Median Age, as of 1 July (years)").

Reads the UN Population Division's own CSV WPP2024_Demographic_Indicators_Medium.csv.gz and the
January 2026 interim update for Togo (WPP2024_CSV_files_update.zip), both kept byte-identical in
github.com/datasets/world-population-prospects/archive (pinned below).

Run:
  /home/claude/data-staging/_scripts/venv/bin/python -I fetch.py \
      --download-dir /home/claude/data-staging/_downloads/un-wpp2024 [--year 2024] [--no-download]
"""
import argparse
import os
import sys
import zipfile

sys.path.insert(0, "/home/claude/data-staging/_scripts")
import pandas as pd  # noqa: E402
from common import download, iso_from_iso3, sha256, write_aggregates, write_series  # noqa: E402

SHA = "1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514"
BASE = f"https://raw.githubusercontent.com/datasets/world-population-prospects/{SHA}/archive/"
FILES = {
    "WPP2024_Demographic_Indicators_Medium.csv.gz": "286ac36bb1415e2e1ade03acfef0a29f0e4c087e2f78e38c48f50c5df89082bc",
    "WPP2024_CSV_files_update.zip": "eb7846bf5d937ee15060198e1130e770b885e58c24035b314966681ed929ca9f",
    "WPP2024_Demographic_Indicators_notes.csv": "c6063ba18b23e899c02bb7f9c78b6e410f25b30cb9d40b66eda032e1127bea49",
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--year", type=int, default=2024)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    out = os.path.dirname(os.path.abspath(__file__))
    for fn, h in FILES.items():
        p = os.path.join(a.download_dir, fn)
        if not a.no_download:
            download(BASE + fn, p)
        assert sha256(p) == h, f"hash mismatch {fn}"

    d = pd.read_csv(os.path.join(a.download_dir, "WPP2024_Demographic_Indicators_Medium.csv.gz"),
                    dtype=str, keep_default_na=False)
    with zipfile.ZipFile(os.path.join(a.download_dir, "WPP2024_CSV_files_update.zip")) as z:
        upd = pd.read_csv(z.open("WPP2024_Demographic_Indicators_Medium_Update.csv"), dtype=str, keep_default_na=False)
    y = str(a.year)
    c = d[(d.Time == y) & (d.LocTypeName == "Country/Area")].copy()
    # Interim update (UN release note rev.1, Jan 2026) replaces Togo's rows.
    u = upd[upd.Time == y]
    assert set(u.LocID) == {"768"}, "update file expected to hold Togo only"
    c = pd.concat([c[c.LocID != "768"], u[u.columns.intersection(c.columns)]], ignore_index=True)
    iso = c.ISO3_code.map(iso_from_iso3)
    assert iso.notna().all(), c[iso.isna()].Location.tolist()
    c[["iso2", "iso3", "iso_name"]] = pd.DataFrame(iso.tolist(), index=c.index)
    assert (c.iso2 == c.ISO2_code).all()
    c["name"] = c.Location
    c["year"] = int(y)
    c["source_code"] = c.LocID
    c = c[c.MedianAgePop != ""]
    n = write_series(os.path.join(out, "data", "median-age.csv"), c, value_text_col="MedianAgePop")
    w = d[(d.Time == y) & (d.Location == "World")].MedianAgePop.iloc[0]
    write_aggregates(os.path.join(out, "aggregates.csv"), [{
        "series": "median-age", "region": "World", "value": w, "year": y, "source_code": "900",
        "note": "years; UN world aggregate (not revised for the Togo interim update)"}])
    print(f"median-age year={y} n={n} world={w} period={'estimate' if int(y) <= 2023 else 'medium-variant projection'}")


if __name__ == "__main__":
    main()
