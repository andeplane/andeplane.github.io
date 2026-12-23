"""University degrees: share of people aged 25 and over with at least a bachelor's or equivalent
degree (ISCED 2011 level 6 or higher). UNESCO Institute for Statistics (UIS), as republished in the
World Bank's World Development Indicators: SE.TER.CUAT.BA.ZS (both sexes), .FE.ZS (women) and
.MA.ZS (men), via open-numbers' automated DDF copy of the WDI bulk CSV (commit pinned in
backlog/_scripts/common.py: WDI_DDF_SHA).

Each country gets its latest figure from MIN_YEAR on, in each series separately. The source has no
world figure, so aggregates.csv holds only its header.

Run (from anywhere; downloads go to the directory you name, never into this folder):
  python3 -I fetch.py --download-dir <scratch>/dl [--no-download]
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backlog", "_scripts"))
from common import WDI_DDF_SHA, pick_year, sha256, wdi_series, write_aggregates, write_series  # noqa: E402

REF_YEAR, MIN_YEAR = 2024, 2015  # latest figure of the last ten years (the newest in WDI is 2024)
SERIES = {
    "university-degrees-both": "SE.TER.CUAT.BA.ZS",
    "university-degrees-women": "SE.TER.CUAT.BA.FE.ZS",
    "university-degrees-men": "SE.TER.CUAT.BA.MA.ZS",
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    print("open-numbers commit", WDI_DDF_SHA)
    for sid, code in SERIES.items():
        d, agg = wdi_series(a.download_dir, code, a.no_download)
        assert agg.empty, f"{code} now has aggregates: {sorted(set(agg.economy))}"
        assert d.year.max() <= REF_YEAR, f"{code} now has figures after {REF_YEAR}"
        d = pick_year(d, REF_YEAR, MIN_YEAR)
        n = write_series(os.path.join(HERE, "data", f"{sid}.csv"), d, value_text_col="value_text")
        key = code.lower().replace(".", "_")
        dp = os.path.join(a.download_dir, f"ddf--datapoints--{key}--by--economy--year.csv")
        print(f"{sid:26s} {code:22s} n={n} years={d.year.value_counts().sort_index().to_dict()} sha256={sha256(dp)}")
    print("entities sha256", sha256(os.path.join(a.download_dir, "ddf--entities--economy--country.csv")))
    write_aggregates(os.path.join(HERE, "aggregates.csv"), [])


if __name__ == "__main__":
    main()
