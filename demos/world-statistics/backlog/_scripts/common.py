"""Shared helpers for the World Statistics data-staging fetch scripts.

Only standard library + pandas + pycountry. Downloaded files are treated as
untrusted data: they are only ever parsed as CSV / RDA, never executed.
"""
from __future__ import annotations

import csv
import hashlib
import os
import subprocess

import pandas as pd
import pycountry

# Codes that are in common use but not (or not yet) in ISO 3166-1.
# Kosovo: XK / XKX are user-assigned codes used by the EU, World Bank, IMF, OWID.
EXTRA = {
    "XKX": ("XK", "Kosovo"),
}
OWID_TO_ISO3 = {"OWID_KOS": "XKX"}


def iso_from_iso3(iso3: str):
    """Return (iso2, iso3, iso_name) or None if not an ISO 3166-1 country/territory."""
    if not isinstance(iso3, str):
        return None
    iso3 = OWID_TO_ISO3.get(iso3, iso3).upper()
    if iso3 in EXTRA:
        a2, nm = EXTRA[iso3]
        return a2, iso3, nm
    c = pycountry.countries.get(alpha_3=iso3)
    if c is None:
        return None
    return c.alpha_2, c.alpha_3, c.name


def iso_from_numeric(num) -> tuple | None:
    n = str(int(num)).zfill(3)
    if n == "412":  # UN M49 code for Kosovo
        return "XK", "XKX", "Kosovo"
    c = pycountry.countries.get(numeric=n)
    if c is None:
        return None
    return c.alpha_2, c.alpha_3, c.name


def download(url: str, dest: str) -> str:
    """Download with curl (respects the proxy env), return sha256 of the file."""
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    subprocess.run(["curl", "-sS", "-f", "-L", "-o", dest, url], check=True)
    return sha256(dest)


def sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def latest_per_country(df: pd.DataFrame, value_col: str, ref_year: int, min_year: int,
                       key: str = "iso3", year_col: str = "year") -> pd.DataFrame:
    """For each country take the value at ref_year, else the latest earlier year >= min_year."""
    d = df[df[value_col].notna() & (df[year_col] <= ref_year) & (df[year_col] >= min_year)]
    d = d.sort_values([key, year_col]).groupby(key, as_index=False).tail(1)
    return d


def fmt(v) -> str:
    """Full-precision text for a float (shortest repr that round-trips)."""
    if v is None or (isinstance(v, float) and pd.isna(v)):
        return ""
    if isinstance(v, (int,)):
        return str(v)
    f = float(v)
    if f.is_integer() and abs(f) < 1e15:
        return str(int(f)) if not isinstance(v, str) else v
    return repr(f)


def write_series(path: str, rows: pd.DataFrame, source_code_col: str = "source_code",
                 value_text_col: str | None = None) -> int:
    """Write the standard series CSV: iso2, iso3, name, value, year, source_code.

    rows must have iso2, iso3, name, value, year, source_code. If value_text_col
    is given, that column (already a string exactly as in the source) is used
    verbatim for `value` so that no precision is lost or invented.
    """
    os.makedirs(os.path.dirname(path), exist_ok=True)
    rows = rows.sort_values("iso3")
    assert rows.iso3.is_unique, f"duplicate countries in {path}"
    assert rows.iso2.notna().all() and (rows.iso2.str.len() == 2).all(), path
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["iso2", "iso3", "name", "value", "year", "source_code"])
        for r in rows.itertuples(index=False):
            val = getattr(r, value_text_col) if value_text_col else fmt(r.value)
            w.writerow([r.iso2, r.iso3, r.name, val, int(r.year), getattr(r, source_code_col)])
    return len(rows)


def write_aggregates(path: str, records: list[dict]) -> None:
    cols = ["series", "region", "value", "year", "source_code", "note"]
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, lineterminator="\n")
        w.writeheader()
        for r in records:
            w.writerow({k: r.get(k, "") for k in cols})


WPP_DIR = "/home/claude/dl/wpp2024/repo/data"  # git clone of github.com/PPgp/wpp2024


def _load_rda(name: str):
    import warnings

    import rdata
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        obj = rdata.conversion.convert(rdata.parser.parse_file(f"{WPP_DIR}/{name}.rda"))[name]
    obj["country_code"] = obj["country_code"].astype(int)
    obj["year"] = obj["year"].astype(int)
    return obj


def wpp_pop_by_age_dec31(year: int):
    """Single-year-of-age population (thousands) at 31 Dec of `year` (= 1 Jan year+1 in UN terms).

    The wpp2024 package labels population at 31 December; estimates cover <=2023, the medium
    variant projection 2024+.
    """
    name = "popAge1dt" if year <= 2023 else "popprojAge1dt"
    d = _load_rda(name)
    return d[d.year == year][["country_code", "age", "popM", "popF"]]


def wpp_july1_total(year: int) -> dict:
    """UN WPP 2024 total population (persons) at 1 July `year`, as the mean of 1 Jan `year`
    and 1 Jan `year+1` (package years year-1 and year). Keyed by ISO3."""
    a = wpp_pop_by_age_dec31(year - 1).groupby("country_code")[["popM", "popF"]].sum().sum(axis=1)
    b = wpp_pop_by_age_dec31(year).groupby("country_code")[["popM", "popF"]].sum().sum(axis=1)
    out = {}
    for code, v in ((a + b) / 2 * 1000).items():
        iso = iso_from_numeric(code)
        if iso:
            out[iso[1]] = float(v)
    return out


# ---- World Bank WDI via open-numbers' automated DDF conversion of the WDI bulk CSV ----
WDI_DDF_SHA = "4252d91d988efc0f116d4fa48e92357b778729e5"  # open-numbers/ddf--world_bank--world_development_indicators, 2026-10-14
WDI_DDF_BASE = f"https://raw.githubusercontent.com/open-numbers/ddf--world_bank--world_development_indicators/{WDI_DDF_SHA}/"
# Historical economies kept by the DDF entity file, and Channel Islands (no ISO 3166-1 code).
WDI_SKIP = {"chi", "csk", "ant", "yug", "sun", "yugf"}


def wdi_series(download_dir: str, code: str, no_download: bool = False) -> pd.DataFrame:
    """Return country rows (iso2, iso3, name, year, value_text, source_code) for a WDI series code
    such as 'NY.GNP.PCAP.PP.CD'. Aggregates (regions, income groups, World) are excluded because
    they are not in the DDF country entity file."""
    key = code.lower().replace(".", "_")
    ent = os.path.join(download_dir, "ddf--entities--economy--country.csv")
    dp = os.path.join(download_dir, f"ddf--datapoints--{key}--by--economy--year.csv")
    if not no_download:
        download(WDI_DDF_BASE + "ddf--entities--economy--country.csv", ent)
        download(WDI_DDF_BASE + f"datapoints/ddf--datapoints--{key}--by--economy--year.csv", dp)
    e = pd.read_csv(ent, dtype=str, keep_default_na=False)
    names = dict(zip(e.country, e.name))
    d = pd.read_csv(dp, dtype=str, keep_default_na=False)
    d = d[d[key] != ""]
    d["year"] = d.year.astype(int)
    agg = d[~d.economy.isin(names)].copy()
    d = d[d.economy.isin(names) & ~d.economy.isin(WDI_SKIP)].copy()
    iso = d.economy.map(iso_from_iso3)
    assert iso.notna().all(), set(d.economy[iso.isna()])
    d[["iso2", "iso3", "iso_name"]] = pd.DataFrame(iso.tolist(), index=d.index)
    d["name"] = d.economy.map(names)
    d["value_text"] = d[key].map(_trim_ddf)
    d["source_code"] = d.economy.str.upper()
    agg["value_text"] = agg[key].map(_trim_ddf)
    return d, agg


def _trim_ddf(s: str) -> str:
    """The DDF export pads to 10 decimals ('98.9999776400'); drop trailing zeros only."""
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return s


def pick_year(d: pd.DataFrame, ref_year: int, min_year: int) -> pd.DataFrame:
    d = d[(d.year <= ref_year) & (d.year >= min_year)]
    return d.sort_values("year").groupby("iso3", as_index=False).tail(1)
