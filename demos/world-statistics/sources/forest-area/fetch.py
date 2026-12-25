"""Forest area: World Bank WDI series AG.LND.FRST.ZS (percent of land area) and AG.LND.FRST.K2
(square kilometres), both the FAO's figures, via open-numbers' automated DDF copy of the WDI bulk
CSV (commit pinned in backlog/_scripts/common.py: WDI_DDF_SHA).

Tables written to data/:
  forest-area-share   the share of the land area, 2024 (2023 for the few that end there), as published
  forest-area-change  100 * (area 2025 / area 2000 - 1), computed here from the two tables below
  forest-area-2000    the area in 2000, square kilometres, as published (a record, not on the page)
  forest-area-2025    the area in 2025, square kilometres, as published (a record, not on the page)

The change leaves out every place with less than MIN_FOREST_KM2 of forest in 2000 (SOURCE.md).

Run (from anywhere; downloads go to the directory you name, never into this folder):
  python3 -I fetch.py --download-dir <scratch>/dl [--no-download]
"""
import argparse
import os
import sys
from decimal import Decimal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backlog", "_scripts"))
from common import WDI_DDF_SHA, pick_year, sha256, wdi_series, write_aggregates, write_series  # noqa: E402

SHARE, AREA = "AG.LND.FRST.ZS", "AG.LND.FRST.K2"
SHARE_YEAR, SHARE_MIN_YEAR = 2024, 2023
FROM_YEAR, TO_YEAR = 2000, 2025
MIN_FOREST_KM2 = Decimal(50)  # below this a few square kilometres make tens of percent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    print("open-numbers commit", WDI_DDF_SHA)
    table = lambda name: os.path.join(HERE, "data", f"{name}.csv")  # noqa: E731

    share, agg = wdi_series(a.download_dir, SHARE, a.no_download)
    picked = pick_year(share, SHARE_YEAR, SHARE_MIN_YEAR)
    print("share", write_series(table("forest-area-share"), picked, value_text_col="value_text"),
          dict(picked.year.value_counts()))

    area, _ = wdi_series(a.download_dir, AREA, a.no_download)
    start, end = area[area.year == FROM_YEAR], area[area.year == TO_YEAR]
    print(FROM_YEAR, write_series(table(f"forest-area-{FROM_YEAR}"), start, value_text_col="value_text"))
    print(TO_YEAR, write_series(table(f"forest-area-{TO_YEAR}"), end, value_text_col="value_text"))

    before = {r.iso3: Decimal(r.value_text) for r in start.itertuples()}
    small = sorted(i for i in set(end.iso3) & set(before) if before[i] < MIN_FOREST_KM2)
    change = end[end.iso3.map(lambda i: before.get(i, Decimal(0)) >= MIN_FOREST_KM2)].copy()
    change["change_text"] = [
        format((100 * (Decimal(r.value_text) / before[r.iso3] - 1)).quantize(Decimal("0.0001")), "f")
        for r in change.itertuples()
    ]
    print("change", write_series(table("forest-area-change"), change, value_text_col="change_text"))
    print(f"left out of the change, under {MIN_FOREST_KM2} km2 in {FROM_YEAR}:", len(small), *small)
    print(f"no figure for {FROM_YEAR}:", *sorted(set(share.iso3) - set(before)))
    print(f"no figure for {TO_YEAR}:", *sorted(set(before) - set(end.iso3)))

    # Kept as a record only: the World Bank's own world row ends in 2023 (SOURCE.md, "World figure").
    world = agg[agg.economy == "wld"].sort_values("year").iloc[-1]
    write_aggregates(os.path.join(HERE, "aggregates.csv"), [{
        "series": "forest-area-share", "region": "World", "value": world.value_text, "year": int(world.year),
        "source_code": "WLD", "note": "% of land area; World Bank weighted average, latest year; not used on the page",
    }])
    for code in (SHARE, AREA):
        key = code.lower().replace(".", "_")
        print(code, sha256(os.path.join(a.download_dir, f"ddf--datapoints--{key}--by--economy--year.csv")))
    print("entities", sha256(os.path.join(a.download_dir, "ddf--entities--economy--country.csv")))


if __name__ == "__main__":
    main()
