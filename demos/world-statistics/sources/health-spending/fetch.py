"""Current health expenditure: World Bank WDI series SH.XPD.CHEX.PP.CD (per person, PPP, current
international $) and SH.XPD.CHEX.GD.ZS (% of GDP), from the World Health Organization's Global
Health Expenditure Database (GHED, update of 12 December 2025).

Via open-numbers' automated DDF copy of the WDI bulk CSV (commit pinned in
backlog/_scripts/common.py: WDI_DDF_SHA). The World rows are the World Bank's aggregates as
published in the WDI (code WLD), never computed here.

Run (from anywhere; downloads go to the directory you name, never into this folder):
  python3 -I fetch.py --download-dir <scratch>/dl [--no-download]
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backlog", "_scripts"))
from common import WDI_DDF_SHA, pick_year, sha256, wdi_series, write_aggregates, write_series  # noqa: E402

REF_YEAR, MIN_YEAR = 2023, 2021  # 2023, else 2022 or 2021 for the few economies without a 2023 figure
# table: WDI series, unit, how the World Bank aggregates it
SERIES = {
    "health-spending-per-person": ("SH.XPD.CHEX.PP.CD", "current international $ (PPP) per person", "World Bank weighted average of the WHO GHED figures"),
    "health-spending-gdp": ("SH.XPD.CHEX.GD.ZS", "% of GDP", "World Bank weighted average of the WHO GHED figures"),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    print("open-numbers commit", WDI_DDF_SHA)
    aggs = []
    for sid, (code, unit, how) in SERIES.items():
        d, agg = wdi_series(a.download_dir, code, a.no_download)
        d = pick_year(d, REF_YEAR, MIN_YEAR)
        n = write_series(os.path.join(HERE, "data", f"{sid}.csv"), d, value_text_col="value_text")
        w = agg[(agg.economy == "wld") & (agg.year == REF_YEAR)]
        if len(w) == 1:
            aggs.append({"series": sid, "region": "World", "value": w.value_text.iloc[0], "year": REF_YEAR,
                         "source_code": "WLD", "note": f"{unit}; {how} ({code})"})
        key = code.lower().replace(".", "_")
        dp = os.path.join(a.download_dir, f"ddf--datapoints--{key}--by--economy--year.csv")
        years = d.year.value_counts().sort_index().to_dict()
        print(f"{sid:28s} {code:22s} n={n} years={years} WLD={w.value_text.iloc[0] if len(w) else None} sha256={sha256(dp)}")
    print("entities sha256", sha256(os.path.join(a.download_dir, "ddf--entities--economy--country.csv")))
    write_aggregates(os.path.join(HERE, "aggregates.csv"), aggs)


if __name__ == "__main__":
    main()
