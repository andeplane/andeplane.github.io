"""Child mortality: UN IGME estimates of under-five and infant mortality, as republished in the
World Bank's World Development Indicators (SH.DYN.MORT, SP.DYN.IMRT.IN), retrieved via
open-numbers' automated DDF copy of the WDI bulk file (pinned below).

Standard library only. Downloads are parsed as CSV, never executed.

Run (from anywhere; downloads go to --download-dir, outside the repository):
  python3 -I fetch.py --download-dir <dir> [--year 2024] [--no-download]
"""
import argparse
import csv
import hashlib
import os
import subprocess

SHA = "4252d91d988efc0f116d4fa48e92357b778729e5"  # open-numbers/ddf--world_bank--world_development_indicators, 2026-10-14
BASE = f"https://raw.githubusercontent.com/open-numbers/ddf--world_bank--world_development_indicators/{SHA}/"
FILES = {
    "ddf--entities--economy--country.csv": "4a949d4ff018be208a0e504a26cf6570c88820c79b4f35bd7d65d32e9c5071b5",
    "datapoints/ddf--datapoints--sh_dyn_mort--by--economy--year.csv": "cf5b3d78f231b6eb3e8165da00913b8a32831c62c1371cfe138394b968c78c5d",
    "datapoints/ddf--datapoints--sp_dyn_imrt_in--by--economy--year.csv": "b356ed8f2dab16503dc98126f07687549a4dd8294d8d60aa0ee5aa861af54933",
}
# table name -> (WDI series, column in the DDF file, unit)
SERIES = {
    "under-five-mortality": ("SH.DYN.MORT", "sh_dyn_mort", "deaths before age 5 per 1,000 live births"),
    "infant-mortality": ("SP.DYN.IMRT.IN", "sp_dyn_imrt_in", "deaths before age 1 per 1,000 live births"),
}
# Historical economies kept by the DDF entity file, and the Channel Islands (no ISO 3166-1 code).
SKIP = {"chi", "csk", "ant", "yug", "sun", "yugf"}


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def read(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def trim(s):
    """The DDF export pads to 10 decimals ('37.4000000000'); drop trailing zeros only."""
    return s.rstrip("0").rstrip(".") if "." in s else s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--year", type=int, default=2024)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    out = os.path.dirname(os.path.abspath(__file__))
    paths = {}
    for fn, h in FILES.items():
        p = os.path.join(a.download_dir, os.path.basename(fn))
        if not a.no_download:
            os.makedirs(a.download_dir, exist_ok=True)
            subprocess.run(["curl", "-sS", "-f", "-L", "-o", p, BASE + fn], check=True)
        assert sha256(p) == h, f"hash mismatch {fn}"
        paths[fn] = p

    economies = {}
    for e in read(paths["ddf--entities--economy--country.csv"]):
        if e["country"] in SKIP:
            continue
        iso2 = "XK" if e["country"] == "xkx" else e["2_alpha_code"]
        # Taiwan has no 2-letter code in the file; it has no figure either (asserted below).
        economies[e["country"]] = (iso2, e["country"].upper(), e["name"])

    y = str(a.year)
    aggregates = []
    for table, (code, col, unit) in SERIES.items():
        rows = [r for r in read(paths[f"datapoints/ddf--datapoints--{col}--by--economy--year.csv"])
                if r["year"] == y and r[col] != ""]
        countries = sorted((r for r in rows if r["economy"] in economies), key=lambda r: r["economy"])
        os.makedirs(os.path.join(out, "data"), exist_ok=True)
        with open(os.path.join(out, "data", f"{table}.csv"), "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(["iso2", "iso3", "name", "value", "year", "source_code"])
            for r in countries:
                iso2, iso3, name = economies[r["economy"]]
                assert len(iso2) == 2, f"no ISO code for {r['economy']}"
                w.writerow([iso2, iso3, name, trim(r[col]), y, iso3])
        world = [r for r in rows if r["economy"] == "wld"]
        assert len(world) == 1
        aggregates.append({"series": table, "region": "World", "value": trim(world[0][col]), "year": y,
                           "source_code": "WLD", "note": f"{unit}; UN IGME world estimate as published in WDI ({code})"})
        print(f"{table:22s} {code:15s} year={y} n={len(countries)} world={trim(world[0][col])}")
    with open(os.path.join(out, "aggregates.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["series", "region", "value", "year", "source_code", "note"], lineterminator="\n")
        w.writeheader()
        w.writerows(aggregates)


if __name__ == "__main__":
    main()
