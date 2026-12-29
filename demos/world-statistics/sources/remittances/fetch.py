"""Personal remittances received, % of GDP: World Bank WDI series BX.TRF.PWKR.DT.GD.ZS (World Bank
staff estimates based on IMF balance of payments data) and BX.TRF.PWKR.CD.DT (current US$, written here in millions
by moving the decimal point six places; no rounding).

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

REF_YEAR, MIN_YEAR = 2024, 2022  # 2024, else 2023 or 2022 for the few economies without a 2024 figure
# table: WDI series, unit, how the World Bank aggregates it
SERIES = {
    "remittances-gdp": ("BX.TRF.PWKR.DT.GD.ZS", "% of GDP", "World Bank weighted average"),
    "remittances-usd": ("BX.TRF.PWKR.CD.DT", "millions of current US$", "World Bank sum"),
}


def shift(text: str, places: int) -> str:
    """Move the decimal point of a number written as text, exactly (no float): shift("5623.071", 3)
    is "5623071", shift("2218000", -6) is "2.218"."""
    neg = text.startswith("-")
    digits = text.lstrip("-")
    whole, _, frac = digits.partition(".")
    s = whole + frac
    point = len(whole) + places
    if point <= 0:
        s, point = "0" * (1 - point) + s, 1
    elif point > len(s):
        s += "0" * (point - len(s))
    out = (s[:point].lstrip("0") or "0") + ("." + s[point:] if s[point:] else "")
    if "." in out:
        out = out.rstrip("0").rstrip(".")
    return ("-" if neg else "") + out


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
        if code == "BX.TRF.PWKR.CD.DT":  # US$ -> millions of US$, by moving the decimal point
            d["value_text"] = d.value_text.map(lambda t: shift(t, -6))
            agg["value_text"] = agg.value_text.map(lambda t: shift(t, -6))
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
