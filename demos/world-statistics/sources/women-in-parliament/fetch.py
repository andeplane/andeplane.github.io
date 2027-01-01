"""Women in parliament: World Bank WDI series SG.GEN.PARL.ZS (percent of the seats in the
single or lower chamber held by women), compiled by the Inter-Parliamentary Union (IPU),
via open-numbers' automated DDF copy of the WDI bulk CSV (commit pinned in
backlog/_scripts/common.py: WDI_DDF_SHA).

Run (from anywhere; downloads go to the directory you name, never into this folder):
  python3 -I fetch.py --download-dir <scratch>/dl [--no-download]
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backlog", "_scripts"))
from common import WDI_DDF_SHA, pick_year, sha256, wdi_series, write_aggregates, write_series  # noqa: E402

SID, CODE = "women-in-parliament", "SG.GEN.PARL.ZS"
REF_YEAR = 2025  # no fallback: a country without a 2025 figure is left out, not shown with an old one


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    print("open-numbers commit", WDI_DDF_SHA)
    d, agg = wdi_series(a.download_dir, CODE, a.no_download)
    last = d.groupby("name").year.max()
    print("left out, latest year:", last[last < REF_YEAR].to_dict())
    d = pick_year(d, REF_YEAR, REF_YEAR)
    n = write_series(os.path.join(HERE, "data", f"{SID}.csv"), d, value_text_col="value_text")
    w = agg[(agg.economy == "wld") & (agg.year == REF_YEAR)]
    assert len(w) == 1
    write_aggregates(os.path.join(HERE, "aggregates.csv"), [{
        "series": SID, "region": "World", "value": w.value_text.iloc[0], "year": REF_YEAR, "source_code": "WLD",
        "note": "% of seats in single or lower chambers; World Bank weighted average"}])
    dp = os.path.join(a.download_dir, f"ddf--datapoints--{CODE.lower().replace('.', '_')}--by--economy--year.csv")
    print(f"{SID} {CODE} n={n} world={w.value_text.iloc[0]} sha256={sha256(dp)}")
    print("entities sha256", sha256(os.path.join(a.download_dir, "ddf--entities--economy--country.csv")))


if __name__ == "__main__":
    main()
