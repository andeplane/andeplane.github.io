"""Regenerate electricity-generation series from Ember's Yearly Electricity Data.

Ember's own CSV is fetched from the byte-identical archive copy kept in the DataHub repo
github.com/datasets/electricity-mix (archive/release_generation_yearly_global.csv), pinned to a commit.
Per-person values use UN WPP 2024 population (wpp2024 R package, github.com/PPgp/wpp2024).

Run:
  /home/claude/data-staging/_scripts/venv/bin/python -I fetch.py \
      --download-dir /home/claude/data-staging/_downloads/ember [--no-download]
"""
import argparse
import os
import sys

sys.path.insert(0, "/home/claude/data-staging/_scripts")
import pandas as pd  # noqa: E402
from common import (download, fmt, iso_from_iso3, sha256, wpp_july1_total,  # noqa: E402
                    write_aggregates, write_series)

SHA = "e19aa8c291da6d107dbf5977b97024ac6300e620"  # datasets/electricity-mix, Ember file Last-Modified 2026-12-01
URL = f"https://raw.githubusercontent.com/datasets/electricity-mix/{SHA}/archive/release_generation_yearly_global.csv"
EXPECTED_SHA256 = "130295933e12e7918c64a998b71aef07e7c139d470b1c0f520a937a1767b3f81"
REF_YEAR = 2024   # 194 countries; 2025 has only 95
MIN_YEAR = 2022   # fallback for countries without 2024 (year column shows which)
# Excluded after checks: Ember shows Lesotho hydro = 0.0 TWh for 2023-2024 (0.48 TWh in 2022) so its
# "99.7% solar" mix is a data gap in the source, not reality (Muela hydro station). See CHECKS.md.
EXCLUDE = {"LSO"}

SOURCES = {
    "coal": "Coal", "gas": "Gas", "other-fossil": "Other fossil", "nuclear": "Nuclear",
    "hydro": "Hydro", "wind": "Wind", "solar": "Solar", "bioenergy": "Bioenergy",
    "other-renewables": "Other renewables",
    # Ember's own aggregated sources
    "fossil": "Fossil", "renewables": "Renewables", "clean": "Clean", "wind-and-solar": "Wind and solar",
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    out = os.path.dirname(os.path.abspath(__file__))
    src = os.path.join(a.download_dir, "release_generation_yearly_global.csv")
    if not a.no_download:
        download(URL, src)
    h = sha256(src)
    assert h == EXPECTED_SHA256, f"unexpected file {h}"

    raw = pd.read_csv(src, dtype=str, keep_default_na=False)
    raw["Year"] = raw["Year"].astype(int)
    c = raw[raw["Area type"] == "Country or economy"].copy()
    iso = c["ISO 3 code"].map(iso_from_iso3)
    assert iso.notna().all()
    c[["iso2", "iso3", "iso_name"]] = pd.DataFrame(iso.tolist(), index=c.index)
    c["name"] = c["Area"]
    c["source_code"] = c["ISO 3 code"]

    # Year chosen per country from Total generation, then used for every source so a
    # country's mix is internally consistent.
    tot = c[(c["Electricity source"] == "Total generation") & (c["Generation (TWh)"] != "")
            & (c.Year <= REF_YEAR) & (c.Year >= MIN_YEAR)]
    year_of = tot.sort_values("Year").groupby("iso3").Year.last()
    c = c[(c.Year == c.iso3.map(year_of)) & ~c.iso3.isin(EXCLUDE)]

    pops = {y: wpp_july1_total(y) for y in sorted(year_of.unique())}
    w = raw[(raw.Area == "World") & (raw.Year == REF_YEAR)].set_index("Electricity source")
    world_pop = None  # Ember publishes no population; per-person World value left out

    aggs = []

    def emit(sid, df, value_text, unit, note=""):
        d = df.copy()
        d["value_text"] = value_text
        d = d[d.value_text != ""]
        n = write_series(os.path.join(out, "data", f"{sid}.csv"), d, value_text_col="value_text")
        print(f"{sid:38s} n={n} years={d.year.value_counts().to_dict()}")
        return n

    for label, ember in [("total", "Total generation")] + [(k, v) for k, v in SOURCES.items()]:
        d = c[c["Electricity source"] == ember].rename(columns={"Year": "year"})
        twh = d["Generation (TWh)"]
        emit(f"elec-{label}-twh", d, twh, "TWh")
        pc = [fmt(float(t) * 1e9 / pops[y][i]) if t != "" and i in pops[y] else ""
              for t, y, i in zip(twh, d.year, d.iso3)]
        emit(f"elec-{label}-kwh-per-person", d, pc, "kWh/person")
        aggs.append({"series": f"elec-{label}-twh", "region": "World", "value": w.loc[ember, "Generation (TWh)"],
                     "year": REF_YEAR, "source_code": "Ember World",
                     "note": "TWh; Ember World total includes Ember estimates for non-reporting countries"})
        if label != "total":
            emit(f"elec-{label}-share-pct", d, d["Share of generation (%)"], "%")
            aggs.append({"series": f"elec-{label}-share-pct", "region": "World",
                         "value": w.loc[ember, "Share of generation (%)"], "year": REF_YEAR,
                         "source_code": "Ember World", "note": "% of generation"})
    write_aggregates(os.path.join(out, "aggregates.csv"), aggs)
    print("sha256", h)


if __name__ == "__main__":
    main()
