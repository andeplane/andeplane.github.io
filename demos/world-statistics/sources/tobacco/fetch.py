"""Tobacco use (SDG 3.a.1): World Bank WDI series SH.PRV.SMOK (both sexes), SH.PRV.SMOK.FE
(women) and SH.PRV.SMOK.MA (men), all three estimated by the World Health Organization, via
open-numbers' automated DDF copy of the WDI bulk CSV (commit pinned in
backlog/_scripts/common.py: WDI_DDF_SHA).

The World rows are not the World Bank's aggregates but the WHO's own published figures, typed
in below with their addresses (see SOURCE.md, "Which world figure").

Run (from anywhere; downloads go to the directory you name, never into this folder):
  python3 -I fetch.py --download-dir <scratch>/dl [--no-download]
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "backlog", "_scripts"))
from common import WDI_DDF_SHA, pick_year, sha256, wdi_series, write_aggregates, write_series  # noqa: E402

REF_YEAR, MIN_YEAR = 2024, 2024  # every economy with a figure has one for 2024; no fallback
HUB = "https://extranet.who.int/fctcapps/fctcapps/fctc/kh/TIInterference/news/tobacco-use-falls-below-20-100-million-now-vape-who-warns"
NEWS = "https://www.who.int/news/item/06-10-2025-who-tobacco-trends-report-1-in-5-adults-still-addicted-to-tobacco"
REPORT = "https://iris.who.int/server/api/core/bitstreams/2eca3aea-b772-4272-a2ae-6fa26f3f9cd5/content"
# table: WDI series, unit, the WHO's world figure for 2024, where it was read
SERIES = {
    "tobacco-both": ("SH.PRV.SMOK", "% of people aged 15+", "19.5", HUB),
    "tobacco-women": ("SH.PRV.SMOK.FE", "% of women aged 15+", "6.6", NEWS),
    "tobacco-men": ("SH.PRV.SMOK.MA", "% of men aged 15+", "32.5", REPORT),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download-dir", required=True)
    ap.add_argument("--no-download", action="store_true")
    a = ap.parse_args()
    print("open-numbers commit", WDI_DDF_SHA)
    aggs = []
    for sid, (code, unit, who_world, url) in SERIES.items():
        d, agg = wdi_series(a.download_dir, code, a.no_download)
        d = pick_year(d, REF_YEAR, MIN_YEAR)
        n = write_series(os.path.join(HERE, "data", f"{sid}.csv"), d, value_text_col="value_text")
        w = agg[(agg.economy == "wld") & (agg.year == REF_YEAR)]
        assert len(w) == 1, sid
        wb = w.value_text.iloc[0]
        aggs.append({"series": sid, "region": "World", "value": who_world, "year": REF_YEAR, "source_code": "WHO",
                     "note": f"{unit}; the WHO's own world figure, {url}; not the World Bank's average of the "
                             f"economies in the WDI ({code}, WLD: {wb})"})
        key = code.lower().replace(".", "_")
        dp = os.path.join(a.download_dir, f"ddf--datapoints--{key}--by--economy--year.csv")
        print(f"{sid:14s} {code:15s} n={n} WLD={wb} WHO={who_world} sha256={sha256(dp)}")
    print("entities sha256", sha256(os.path.join(a.download_dir, "ddf--entities--economy--country.csv")))
    write_aggregates(os.path.join(HERE, "aggregates.csv"), aggs)


if __name__ == "__main__":
    main()
