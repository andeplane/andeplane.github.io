"""Population (UN WPP 2024): indicators TPopulation1July ("Total Population, as of 1 July
(thousands)", written here in people by moving the decimal point three places; the UN's
figures have three decimals, so this is exact) and PopDensity ("Population Density, as of 1 July (persons per square km)").

Reads the UN Population Division's own CSV WPP2024_Demographic_Indicators_Medium.csv.gz and the
January 2026 interim update for Togo (WPP2024_CSV_files_update.zip), both kept byte-identical in
github.com/datasets/world-population-prospects/archive (pinned below).

Run (from anywhere; downloads go to the directory you name, never into this folder):
  python3 -I fetch.py --download-dir <scratch>/dl [--year 2025] [--no-download]
"""
import argparse
import os
import sys
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "backlog", "_scripts"))
import pandas as pd  # noqa: E402
from common import download, iso_from_iso3, sha256, write_aggregates, write_series  # noqa: E402

SHA = "1e906c9e4b5ad3403ca5d1a7f78b0e539c9f0514"
BASE = f"https://raw.githubusercontent.com/datasets/world-population-prospects/{SHA}/archive/"
FILES = {
    "WPP2024_Demographic_Indicators_Medium.csv.gz": "286ac36bb1415e2e1ade03acfef0a29f0e4c087e2f78e38c48f50c5df89082bc",
    "WPP2024_CSV_files_update.zip": "eb7846bf5d937ee15060198e1130e770b885e58c24035b314966681ed929ca9f",
    "WPP2024_Demographic_Indicators_notes.csv": "c6063ba18b23e899c02bb7f9c78b6e410f25b30cb9d40b66eda032e1127bea49",
}


def shift(text: str, places: int) -> str:
    """Move the decimal point of a number written as text, exactly (no float): shift("5623.071", 3)
    is "5623071", shift("2218000", -6) is "2.218"."""
    neg = text.startswith("-")
    digits = text.lstrip("-")
    whole, _, frac = digits.partition(".")
    s = whole + frac
    point = len(whole) + places
    if point <= 0:
        s, point = "0" * (1 - point) + s, 1
    elif point > len(s):
        s += "0" * (point - len(s))
    out = (s[:point].lstrip("0") or "0") + ("." + s[point:] if s[point:] else "")
    if "." in out:
        out = out.rstrip("0").rstrip(".")
    return ("-" if neg else "") + out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--year", type=int, default=2025)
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
    # table: indicator, unit
    tables = {"population-total": ("TPopulation1July", "people"),
              "population-density": ("PopDensity", "people per km²")}
    world = d[(d.Time == y) & (d.Location == "World")]
    assert len(world) == 1
    aggs = []
    for table, (col, unit) in tables.items():
        t = c[c[col] != ""].copy()
        if col == "TPopulation1July":  # thousands -> people, by moving the decimal point (exact)
            t[col] = t[col].map(lambda v: shift(v, 3))
        n = write_series(os.path.join(out, "data", f"{table}.csv"), t, value_text_col=col)
        w = world[col].iloc[0]
        if col == "TPopulation1July":
            w = shift(w, 3)
        aggs.append({"series": table, "region": "World", "value": w, "year": y, "source_code": "900",
                     "note": f"{unit}; UN world aggregate (not revised for the Togo interim update)"})
        print(f"{table} {col} year={y} n={n} world={w} period={'estimate' if int(y) <= 2023 else 'medium-variant projection'}")
    write_aggregates(os.path.join(out, "aggregates.csv"), aggs)


if __name__ == "__main__":
    main()
