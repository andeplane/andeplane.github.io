"""Access to electricity (SDG 7.1.1): World Bank WDI series EG.ELC.ACCS.ZS (whole population),
EG.ELC.ACCS.UR.ZS (urban) and EG.ELC.ACCS.RU.ZS (rural), via open-numbers' automated DDF copy of
the WDI bulk CSV (commit pinned in backlog/_scripts/common.py: WDI_DDF_SHA).

Run (from anywhere; downloads go to the directory you name, never into this folder):
  python3 -I fetch.py --download-dir <scratch>/dl [--no-download]
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backlog", "_scripts"))
from common import WDI_DDF_SHA, pick_year, sha256, wdi_series, write_aggregates, write_series  # noqa: E402

REF_YEAR, MIN_YEAR = 2024, 2024  # every country with a figure has one for 2024; no fallback
SERIES = {
    "electricity-access-total": ("EG.ELC.ACCS.ZS", "% of population"),
    "electricity-access-urban": ("EG.ELC.ACCS.UR.ZS", "% of urban population"),
    "electricity-access-rural": ("EG.ELC.ACCS.RU.ZS", "% of rural population"),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    print("open-numbers commit", WDI_DDF_SHA)
    aggs = []
    for sid, (code, unit) in SERIES.items():
        d, agg = wdi_series(a.download_dir, code, a.no_download)
        d = pick_year(d, REF_YEAR, MIN_YEAR)
        n = write_series(os.path.join(HERE, "data", f"{sid}.csv"), d, value_text_col="value_text")
        w = agg[(agg.economy == "wld") & (agg.year == REF_YEAR)]
        aggs.append({"series": sid, "region": "World", "value": w.value_text.iloc[0] if len(w) else "",
                     "year": REF_YEAR, "source_code": "WLD", "note": f"{unit}; World Bank population-weighted average"})
        key = code.lower().replace(".", "_")
        dp = os.path.join(a.download_dir, f"ddf--datapoints--{key}--by--economy--year.csv")
        print(f"{sid:28s} {code:18s} n={n} sha256={sha256(dp)}")
    print("entities sha256", sha256(os.path.join(a.download_dir, "ddf--entities--economy--country.csv")))
    write_aggregates(os.path.join(HERE, "aggregates.csv"), aggs)


if __name__ == "__main__":
    main()
