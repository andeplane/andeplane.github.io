"""Regenerate the CO2 emissions series from OWID's co2-data repo (Global Carbon Budget 2026).

Run:
  /home/claude/data-staging/_scripts/venv/bin/python -I fetch.py \
      --download-dir /home/claude/data-staging/_downloads/owid-co2 [--no-download]
"""
import argparse
import os
import sys

sys.path.insert(0, "/home/claude/data-staging/_scripts")
import pandas as pd  # noqa: E402
from common import download, iso_from_iso3, sha256, write_aggregates, write_series  # noqa: E402

SHA = "22d9a01321ddec951b36f2bfc66e05dc6ad50ad8"  # owid/co2-data master, holds GCB 2026 release
BASE = f"https://raw.githubusercontent.com/owid/co2-data/{SHA}/"
REF_YEAR = 2025          # latest GCB year; 220 countries/territories for every year 2018-2025
CONS_REF_YEAR = 2024     # consumption-based CO2 ends one year earlier (120 countries)

SERIES = {
    # series-id: (column, unit, ref_year)
    "co2-total": ("co2", "Mt CO2", REF_YEAR),
    "co2-per-capita": ("co2_per_capita", "t CO2 per person", REF_YEAR),
    "co2-coal-total": ("coal_co2", "Mt CO2", REF_YEAR),
    "co2-coal-per-capita": ("coal_co2_per_capita", "t CO2 per person", REF_YEAR),
    "co2-oil-total": ("oil_co2", "Mt CO2", REF_YEAR),
    "co2-oil-per-capita": ("oil_co2_per_capita", "t CO2 per person", REF_YEAR),
    "co2-gas-total": ("gas_co2", "Mt CO2", REF_YEAR),
    "co2-gas-per-capita": ("gas_co2_per_capita", "t CO2 per person", REF_YEAR),
    "co2-cement-total": ("cement_co2", "Mt CO2", REF_YEAR),
    "co2-cement-per-capita": ("cement_co2_per_capita", "t CO2 per person", REF_YEAR),
    "co2-flaring-total": ("flaring_co2", "Mt CO2", REF_YEAR),
    "co2-flaring-per-capita": ("flaring_co2_per_capita", "t CO2 per person", REF_YEAR),
    "co2-consumption-total": ("consumption_co2", "Mt CO2", CONS_REF_YEAR),
    "co2-consumption-per-capita": ("consumption_co2_per_capita", "t CO2 per person", CONS_REF_YEAR),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    out = os.path.dirname(os.path.abspath(__file__))
    src = os.path.join(a.download_dir, "owid-co2-data.csv")
    if not a.no_download:
        download(BASE + "owid-co2-data.csv", src)
        download(BASE + "owid-co2-codebook.csv", os.path.join(a.download_dir, "owid-co2-codebook.csv"))
    print("sha256", sha256(src))

    raw = pd.read_csv(src, dtype=str, keep_default_na=False)
    raw["year"] = raw["year"].astype(int)
    # Kosovo has no iso_code in this release; it is a country row, not an aggregate.
    raw.loc[(raw.country == "Kosovo") & (raw.iso_code == ""), "iso_code"] = "XKX"
    iso = raw.iso_code.map(lambda c: iso_from_iso3(c) if c and not c.startswith("OWID") else None)
    iso[raw.iso_code == "ATA"] = None  # Antarctica: ISO-coded but uninhabited; GCB value 0 is not meaningful on a map
    countries = raw[iso.notna()].copy()
    countries[["iso2", "iso3", "iso_name"]] = pd.DataFrame(iso[iso.notna()].tolist(), index=countries.index)
    # Everything without an ISO code is an aggregate (World, continents, income groups, GCP regions,
    # international aviation/shipping, Kuwaiti oil fires, Ryukyu Islands) and is excluded from rows.

    aggs = []
    for sid, (col, unit, ry) in SERIES.items():
        d = countries[(countries.year == ry) & (countries[col] != "")].copy()
        d["name"] = d["country"]
        d["value_text"] = d[col]
        d["source_code"] = d["iso_code"].where(d["iso_code"] != "", "(none; Kosovo)")
        n = write_series(os.path.join(out, "data", f"{sid}.csv"), d, value_text_col="value_text")
        w = raw[(raw.country == "World") & (raw.year == ry)][col].iloc[0]
        aggs.append({"series": sid, "region": "World", "value": w, "year": ry, "source_code": "OWID World",
                     "note": unit + ("; includes international aviation & shipping (not in any country)" if col in ("co2", "co2_per_capita", "oil_co2", "oil_co2_per_capita") else "")})
        print(f"{sid:30s} {col:28s} year={ry} n={n} world={w}")
    write_aggregates(os.path.join(out, "aggregates.csv"), aggs)


if __name__ == "__main__":
    main()
