#!/usr/bin/env python3
"""Recount public/data/oslo.json from oslo_transfers.json and stop at the first disagreement.

  python3 tools/check_data.py PATH/oslo_transfers.json [--data FILE]

Nothing is imported from build_data.py. That script goes property by property through grouped
counts; this one writes out every dwelling as a line of its own, crosses the lines off against
1881's list, and counts what is left with plain loops.
"""

import argparse
import json
import math
import re
from datetime import date
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "public" / "data" / "oslo.json"
FORMS = {"Blokkleilighet": "flat", "Rekkehus/kjede": "row", "Tomannsbolig": "semi", "Frittliggende bolig": "house"}


def need(condition, message):
    if not condition:
        raise SystemExit(f"DISAGREES: {message}")


def neighbourhood(name):
    """Basic statistical area without its number: "Sentrum 2 - Rode 10" is in Sentrum."""
    words = name.replace("St.H", "St. H").split()
    if len(words) > 2 and words[-1].isdigit() and words[-2].lower() == "rode":
        words = words[:-2]
        if words[-1] == "-":
            words = words[:-2]
    return " ".join([words[0][0].upper() + words[0][1:], *words[1:]])


def building(code):
    for first, last, kind in ((111, 113, "house"), (121, 124, "semi"), (131, 136, "row"), (141, 146, "flat")):
        if first <= code <= last:
            return kind
    return None


def one_deed(data, lines):
    """Rows that share their date with neighbours in a way that is not each one's own sale."""
    marked = set()
    same_day = {}
    for row in data["homes"]:
        same_day.setdefault((row[2], row[7]), []).append(row)
    for (gnr, _), rows in same_day.items():
        if gnr == 0 or len(rows) < 5:
            continue
        for row in rows:
            size = len(lines.get(tuple(row[2:5]), ()))
            kind = 2 if row[6] else 1 if row[5] else 0
            if kind == 0 and size not in (1, 2):
                continue
            sale = row[10] in ("Fritt salg", "Uoppgitt")
            like = [r for r in rows if (r[10] in ("Fritt salg", "Uoppgitt")) == sale
                    and (2 if r[6] else 1 if r[5] else 0) == kind
                    and (r[2:5] == row[2:5] if kind else len(lines.get(tuple(r[2:5]), ())) in (1, 2))]
            if len(like) >= 5 and (not sale or kind == 1 and len(like) >= size / 2):
                marked.add(id(row))
    return marked


def years_since(day, as_of):
    """Whole years of 365.25 days, by counting up; None for no transfer since 2006."""
    if day is None:
        return None
    days = date.fromisoformat(as_of).toordinal() - date.fromisoformat(day).toordinal()
    years = 0
    while (years + 1) * 365.25 <= days and years < 60:
        years += 1
    return years


def recount(data):
    """(homes, dwellings left out): homes as (address, day or None, kind, type, property)."""
    street_of = [row[0] for row in data["addresses"]]
    searched = set(data["searched"])
    lines, offices, home_of, out = {}, {}, {}, {}

    def leave(reason, number=1):
        out[reason] = out.get(reason, 0) + number

    for place, g, b, f, s, code, count in data["units"]:
        if building(code):
            lines.setdefault((g, b, f), []).extend([(place, building(code), s)] * count)
            home_of.setdefault(place, set()).add((g, b, f))
        else:
            offices.setdefault((g, b, f), []).append((s, place))
            if 151 <= code <= 159 and street_of[place] in searched:
                leave("sharedLiving", count)
    titles, shares, marked = {}, {}, one_deed(data, lines)
    for row in data["homes"]:
        _, place, g, b, f, s, share, day, form, use, *_ = row
        day = "together" if id(row) in marked else day  # counted for now, and taken out below
        if share == "":
            titles.setdefault((g, b, f), {})[s] = (day, form, use in ("Forretning/kontor", "Industri/Bergverk"))
        elif g:
            shares.setdefault((g, b, f), []).append((int(re.sub(r"\D.*", "", share) or 0), place, day))
        elif len(home_of.get(place, ())) == 1:
            shares.setdefault(next(iter(home_of[place])), []).append((int(re.sub(r"\D.*", "", share) or 0), place, day))

    homes = []
    for key in {*lines, *offices}:
        dwellings, title = sorted(lines.get(key, [])), titles.get(key, {})
        if any(street_of[place] not in searched for place, _, _ in dwellings):
            leave("notSearched", len(dwellings))
            continue
        size = {}
        for _, _, s in dwellings:
            size[s] = size.get(s, 0) + 1
        listed = shares.get(key, []) if dwellings else []
        pooled = [d for d in dwellings if d[2] == 0 or size[d[2]] > 2]  # what a co-op would own
        if listed and len(listed) > len(pooled) and len(pooled) < len(dwellings):
            total = max(len(listed), min(len(dwellings), max(n for n, _, _ in listed)))
            if 10 * total <= len(dwellings):
                listed = []  # a few sections owned by a co-op
            elif 10 * total < 9 * len(dwellings):
                leave("unclear", len(dwellings))
                continue
            else:
                pooled = dwellings
        if listed:
            total = max(len(listed), min(len(pooled), max(n for n, _, _ in listed)))
            dwellings = [d for d in dwellings if d not in pooled]
            title = {s: t for s, t in title.items() if s in {d[2] for d in dwellings}}
            if 10 * len(listed) < 4 * total:
                leave("unclear", len(pooled))
            else:
                left = {}
                for place, kind, _ in pooled:
                    left[place] = left.get(place, 0) + 1
                order = ("house", "semi", "row", "flat")
                kind_at = {}
                for place in left:
                    here = [d[1] for d in pooled if d[0] == place]
                    kind_at[place] = sorted(order, key=lambda k: (-here.count(k), order.index(k)))[0]
                everywhere = [d[1] for d in pooled]
                most = sorted(order, key=lambda k: (-everywhere.count(k), order.index(k)))[0]
                for _, place, day in listed:
                    place = min(left) if place is None else place
                    left[place] = left.get(place, 0) - 1
                    homes.append((place, day, "share", kind_at.get(place) or most, key))
                for place in sorted(left, key=lambda p: (-left[p], p)):
                    for _ in range(left[place]):
                        if total > len(listed):
                            homes.append((place, None, "share", kind_at[place], key))
                            listed.append((0, place, None))
                leave("oneOwner", max(0, len(pooled) - total))
        elif not title.keys() - {0} and not size.keys() - {0}:
            if not dwellings:
                continue
            if len(dwellings) > 2:
                leave("oneOwner", len(dwellings))
            elif 0 not in title:
                leave("undated", len(dwellings))
            elif title[0][2]:
                leave("business", len(dwellings))
            elif title[0][0] == "together":
                leave("together", len(dwellings))
            else:
                homes.append((dwellings[0][0], title[0][0], "own", dwellings[0][1], key))
                leave("second", len(dwellings) - 1)
            continue
        # Sections: cross the dwellings off one by one.
        met = set()
        loose = []
        for place, kind, s in dwellings:
            if s == 0:
                loose.append((place, kind))
            elif size[s] > 2:
                leave("oneOwner")
            elif s not in title:
                leave("undated")
            elif title[s][2]:
                leave("business")
            elif title[s][0] == "together":
                leave("together")
            elif s in met:
                leave("second")
            else:
                met.add(s)
                homes.append((place, title[s][0], "section", kind, key))
        if listed:
            continue
        inside = [s for s, _ in offices.get(key, [])]
        lone = [s for s in title if s and s not in size and not title[s][2]]
        for s, place in offices.get(key, []):
            if s in lone and inside.count(s) == 1 and title[s][1] in FORMS:
                homes.append((place, title[s][0], "section", FORMS[title[s][1]], key))
        lone = [s for s in lone if s not in inside]
        for s in sorted(s for s in lone if title[s][1] in FORMS) + sorted(s for s in lone if title[s][1] not in FORMS):
            if loose:
                place, kind = loose.pop(0)
                homes.append((place, title[s][0], "section", kind, key))
        leave("undated", len(loose))
    leave("together", sum(home[1] == "together" for home in homes))
    return [home for home in homes if home[1] != "together"], out


def tally(homes):
    out = []
    for home in homes:
        if home[1] is not None:
            out += [0] * (home[1] + 1 - len(out))
            out[home[1]] += 1
    return out


def check_unit(name, unit, homes):
    need(unit["n"] == len(homes), f"{name}: n {unit['n']}, recount {len(homes)}")
    need((unit["h"] is None) == (len(homes) < 5), f"{name}: figures for {len(homes)} homes")
    if unit["h"] is None:
        need(not unit["t"] and not {"o", "ot", "new"} & set(unit), f"{name}: figures without a total")
        return
    need(unit["h"] == tally(homes), f"{name}: histogram")
    need(sum(unit["h"]) + unit.get("o", 0) == len(homes), f"{name}: older homes")
    need(unit.get("new", 0) == sum(home[4] for home in homes), f"{name}: new homes")
    for kind in ("house", "semi", "row", "flat"):
        part = [home for home in homes if home[3] == kind]
        need((kind in unit["t"]) == (len(part) >= 5), f"{name}: {kind}")
        if kind in unit["t"]:
            need(unit["t"][kind] == tally(part), f"{name}: {kind}")
            need(sum(unit["t"][kind]) + unit.get("ot", {}).get(kind, 0) == len(part), f"{name}: older {kind}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("path", type=Path)
    parser.add_argument("--data", type=Path, default=DATA)
    args = parser.parse_args()
    text = args.data.read_text(encoding="utf-8")
    data, raw = json.loads(text), json.loads(args.path.read_text(encoding="utf-8"))
    as_of = raw["meta"]["generated"]
    homes, out = recount(raw)
    homes = [(place, years_since(day, as_of), kind, form, key) for place, day, kind, form, key in homes]
    ages = {}
    for home in homes:
        ages.setdefault(home[4], []).append(99 if home[1] is None else home[1])
    homes = [(*home[:4], len(ages[home[4]]) >= 10 and max(ages[home[4]]) < 10) for home in homes]

    need(data["asOf"] == as_of, "date")
    cover = data["coverage"]
    need(cover["homes"] == len(homes), f"homes: {cover['homes']}, recount {len(homes)}")
    for reason, count in cover["excluded"].items():
        need(out.pop(reason, 0) == count, f"left out: {reason}")
    need(not any(out.values()), f"left out but not told: {out}")
    for kind, count in cover["kinds"].items():
        need(sum(home[2] == kind for home in homes) == count, f"kind {kind}")
    check_unit("all", data["all"], homes)

    names, searched = raw["streets"], set(raw["searched"])
    inhabited = {unit[0] for unit in raw["units"] if building(unit[5])} | {home[0] for home in homes}
    places = {n: (names[row[0]], neighbourhood(row[5]), row[3], row[4]) for n, row in enumerate(raw["addresses"])
              if n in inhabited and row[0] in searched}
    need(cover["addresses"] == len(places), "addresses")
    need(cover["streets"] == len(data["streets"]) == len({p[0] for p in places.values()}), "streets")
    lon0, lat0 = data["origin"]
    area_name = {area["id"]: area["name"] for area in data["areas"]}
    for layer, column in (("streets", 0), ("areas", 1)):
        rows, members = {}, {}
        for place in places.values():
            rows.setdefault(place[column], []).append(place)
        for home in homes:
            members.setdefault(places[home[0]][column], []).append(home)
        need(len({u["id"] for u in data[layer]}) == len(data[layer]) == len(rows), f"{layer}: ids")
        for unit in data[layer]:
            name, mine = unit["name"], rows[unit["name"]]
            check_unit(name, unit, members.get(name, []))
            need(unit["addr"] == len(mine), f"{name}: addresses")
            if layer == "streets":
                need({area_name[area] for area in unit["area"]} == {place[1] for place in mine}, f"{name}: area")
                x = y = 0
                points = []
                codes = unit.get("pa") or "0" * unit["addr"]
                need(len(unit["p"]) == 2 * unit["addr"] == 2 * len(codes), f"{name}: number of points")
                for n, code in enumerate(codes):
                    x, y = x + unit["p"][2 * n], y + unit["p"][2 * n + 1]
                    points.append((area_name[unit["area"][int(code, 36)]], x, y))
                need(sorted(points) == sorted((area, round((lon - lon0) / 1e-5), round((lat - lat0) / 1e-5))
                                              for _, area, lon, lat in mine), f"{name}: points")

    # Hexagons: a home belongs to the nearest centre of the whole lattice.
    mx, my, r = data["hex"]["mx"], data["hex"]["my"], data["hex"]["r"]
    members, nearest = {}, {}
    for home in homes:
        if home[0] not in nearest:
            _, _, lon, lat = places[home[0]]
            x, y = (lon - lon0) * mx, (lat - lat0) * my
            row = round(y / (1.5 * r))
            best = min((math.hypot(x - r * math.sqrt(3) * (q + k / 2), y - 1.5 * r * k), q, k)
                       for k in range(row - 2, row + 3)
                       for q in range(int(x / r / math.sqrt(3) - k / 2) - 2, int(x / r / math.sqrt(3) - k / 2) + 4))
            nearest[home[0]] = f"b{best[1]}_{best[2]}"
        members.setdefault(nearest[home[0]], []).append(home)
    need({block["id"] for block in data["blocks"]} == {name for name, m in members.items() if len(m) >= 5}, "blocks")
    for block in data["blocks"]:
        check_unit(block["id"], block, members[block["id"]])
        need(1 <= len(block["streets"]) <= 3, f"{block['id']}: streets")

    # Nothing personal: the only date is the data's own, and only the agreed keys exist.
    need(re.findall(r"\d{4}-\d{2}-\d{2}", text) == [as_of], "a date in the output")
    need(set(re.findall(r'"([A-Za-z0-9]+)":', text)) <= {
        "asOf", "coverage", "scope", "streets", "addresses", "homes", "kinds", "own", "section", "share",
        "excluded", "oneOwner", "undated", "together", "second", "unclear", "business", "sharedLiving", "notSearched",
        "origin", "hex", "r", "mx", "my", "types", "all", "areas", "blocks", "h", "o", "ot", "new", "n", "t",
        "house", "semi", "row", "flat", "id", "name", "addr", "area", "p", "pa", "c"},
        "an unknown key in the output")
    print(f"recount agrees: {len(homes)} homes, {len(places)} addresses, "
          f"{len(data['streets'])} streets, {len(data['areas'])} areas, {len(data['blocks'])} blocks")


if __name__ == "__main__":
    main()
