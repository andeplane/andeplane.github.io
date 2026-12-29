"""Unemployment (SDG 8.5.2): World Bank WDI series SL.UEM.TOTL.ZS (total), SL.UEM.TOTL.FE.ZS
(women) and SL.UEM.TOTL.MA.ZS (men), the International Labour Organization's modelled estimates
(ILOEST).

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

REF_YEAR, MIN_YEAR = 2024, 2024  # 2024, the latest year that is an estimate in ILOEST; 2025 is a projection
# table: WDI series, unit, how the World Bank aggregates it
SERIES = {
    "unemployment-total": ("SL.UEM.TOTL.ZS", "% of the labour force", "World Bank weighted average of the ILO modelled estimates"),
    "unemployment-women": ("SL.UEM.TOTL.FE.ZS", "% of the female labour force", "World Bank weighted average of the ILO modelled estimates"),
    "unemployment-men": ("SL.UEM.TOTL.MA.ZS", "% of the male labour force", "World Bank weighted average of the ILO modelled estimates"),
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
