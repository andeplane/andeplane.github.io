"""Maternal mortality ratio (SDG 3.1.1): World Bank WDI series SH.STA.MMRT, the modelled estimates of
the UN Maternal Mortality Estimation Inter-Agency Group (WHO, UNICEF, UNFPA, World Bank Group,
UN DESA Population Division), Trends in maternal mortality 2000 to 2023.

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

REF_YEAR, MIN_YEAR = 2023, 2023  # 2023, the latest year of the MMEIG estimates; no fallback
# table: WDI series, unit, how the World Bank aggregates it
SERIES = {
    "maternal-mortality": ("SH.STA.MMRT", "maternal deaths per 100,000 live births", "World Bank weighted average of the MMEIG estimates"),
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
