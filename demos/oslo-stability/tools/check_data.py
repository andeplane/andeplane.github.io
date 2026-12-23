#!/usr/bin/env python3
"""Recount public/data/oslo.json from the raw files and stop at the first disagreement.

  python3 tools/check_data.py PATH [--data FILE]

PATH is the same input build_data.py was given. Nothing is imported from build_data.py: the
raw files are read another way (houses.json through its graph edges, not its map features)
and every figure is counted again with plain loops.
"""

import argparse
import json
import math
import re
from datetime import date
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "public" / "data" / "oslo.json"
LABEL = {"Enebolig": "house", "Tomannsbolig": "semi", "Rekkehus/småhus": "row"}


def need(condition, message):
    if not condition:
        raise SystemExit(f"DISAGREES: {message}")


def years_since(day, as_of):
    """Whole years of 365.25 days, by counting up."""
    days = date.fromisoformat(as_of).toordinal() - date.fromisoformat(day).toordinal()
    years = 0
    while (years + 1) * 365.25 <= days and years < 60:
        years += 1
    return years


def raw_houses(root):
    """(as of, [(street, postcode, lon, lat)], [(street, postcode, lon, lat, years, type)])"""
    graph = json.loads((root / "houses.json").read_text(encoding="utf-8"))
    points = {"addr:" + f["properties"]["adresse"]: f["geometry"]["coordinates"]
              for f in json.loads((root / "houses.geojson").read_text(encoding="utf-8"))["features"]}
    node = {n["id"]: n for n in graph["nodes"]}
    as_of = graph["meta"]["generated"]
    residents, buildings = {}, {}
    for edge in graph["edges"]:
        if edge["rel"] == "LOCATED_ON":
            residents.setdefault(edge["to"], []).append(edge["from"])
        else:
            buildings.setdefault(edge["from"], []).append(node[edge["to"]]["bygningstype"])
    addresses, homes = [], []
    for prop, at in residents.items():
        for a in at:
            addresses.append((node[a]["street"], node[a]["postnr"], *points[a]))
        p = node[prop]
        if len(at) == 1 and not p["seksjonert"] and p["tinglysingsdato"]:
            kind = LABEL.get(p["boligtype"])
            if p["boligtype"] == "Annet bolig":
                kind = "semi" if any(b.startswith("124 ") for b in buildings[prop]) else None
            elif kind is None:
                continue
            homes.append((*addresses[-1], years_since(p["tinglysingsdato"], as_of), kind))
    return as_of, addresses, homes


def raw_oslo(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    as_of, names, searched = data["meta"]["generated"], data["streets"], data["searched"]
    addresses, homes, on = [], [], {}
    for s, nr, post, g, b, f, lon, lat, units in data["addresses"]:
        on.setdefault(f"{g}/{b}/{f}", []).append((names[s], post, lon, lat, units or 0, s in searched))
        if s in searched:
            addresses.append((names[s], post, lon, lat))
    split = {}
    for g, b, f, snr, day, seen in data["transfers"]:
        if snr > 0:
            split[f"{g}/{b}/{f}"] = split.get(f"{g}/{b}/{f}", 0) + 1
    for g, b, f, snr, day, seen in data["transfers"]:
        key = f"{g}/{b}/{f}"
        here = [a for a in on.get(key, []) if a[5]]
        known = data.get("types", {}).get(key, {})
        if not here:
            continue
        if snr == 0:
            if key in split or known.get("sectioned") or len(on[key]) != 1 or here[0][4] > 2:
                continue
            if known.get("type") not in (None, "Annet bolig", *LABEL):
                continue
            homes.append((*here[0][:4], years_since(day, as_of), LABEL.get(known.get("type"))))
            continue
        flat = max(split[key], sum(a[4] for a in on[key])) >= 3 * len(on[key])
        found = {names[s] for s in seen} & {a[0] for a in here} or {a[0] for a in here}
        most = max(sum(a[0] == name for a in here) for name in found)
        street = sorted(name for name in found if sum(a[0] == name for a in here) == most)[0]
        here = [a for a in here if a[0] == street]
        x0 = sum(a[2] for a in here) / len(here)
        y0 = sum(a[3] for a in here) / len(here)
        away = [math.hypot((a[2] - x0) * 55880, (a[3] - y0) * 111412) for a in here]
        near = here[away.index(min(away))]
        place = near[2:4] if max(away) <= 75 else (None, None)
        homes.append((street, near[1], *place, years_since(day, as_of), "flat" if flat else None))
    return as_of, addresses, homes


def tally(homes):
    out = []
    for home in homes:
        out += [0] * (home[4] + 1 - len(out))
        out[home[4]] += 1
    return out


def check_unit(name, unit, homes):
    need(unit["n"] == len(homes), f"{name}: n {unit['n']}, recount {len(homes)}")
    if unit["h"] is None:
        need(not unit["t"], f"{name}: types without a total")
        return
    need(len(homes) >= 5, f"{name}: figures for {len(homes)} homes")
    need(unit["h"] == tally(homes), f"{name}: histogram")
    for kind, h in unit["t"].items():
        part = [home for home in homes if home[5] == kind]
        need(len(part) >= 5 and h == tally(part), f"{name}: {kind}")
    rest = len(homes) - sum(sum(h) for h in unit["t"].values())
    need(not unit["t"] or rest == 0 or rest >= 3, f"{name}: {rest} homes left when types are subtracted")


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("path", type=Path)
    parser.add_argument("--data", type=Path, default=DATA)
    args = parser.parse_args()
    text = args.data.read_text(encoding="utf-8")
    data = json.loads(text)
    as_of, addresses, homes = raw_houses(args.path) if args.path.is_dir() else raw_oslo(args.path)

    need(data["asOf"] == as_of, "date")
    cover = data["coverage"]
    need(cover["addresses"] == len(addresses) and cover["homes"] == len(homes), "coverage")
    need(cover["streets"] == len({a[0] for a in addresses}) == len(data["streets"]), "streets")
    if args.path.is_dir():
        need(sum(cover["excluded"].values()) == len(addresses) - len(homes), "exclusions")
    check_unit("all", data["all"], homes)

    lon0, lat0 = data["origin"]
    groups = {}  # published units as sets of home numbers, for the subtraction check
    for layer, column in (("streets", 0), ("areas", 1)):
        rows, members = {}, {}
        for a in addresses:
            rows.setdefault(a[column], []).append(a)
        for number, home in enumerate(homes):
            members.setdefault(home[column], []).append(number)
        need(len({u["id"] for u in data[layer]}) == len(data[layer]) == len(rows), f"{layer}: ids")
        for unit in data[layer]:
            mine = members.get(unit["name"], [])
            check_unit(unit["name"], unit, [homes[n] for n in mine])
            need(unit["addr"] == len(rows[unit["name"]]), f"{unit['name']}: addresses")
            if unit["h"] is not None:
                groups[layer, unit["name"]] = set(mine)
            if layer == "streets":
                need(set(unit["area"]) == {a[1] for a in rows[unit["name"]]}, f"{unit['name']}: area")
                x = y = 0
                points = []
                for dx, dy in zip(unit["p"][::2], unit["p"][1::2]):
                    x, y = x + dx, y + dy
                    points.append((x, y))
                raw = [((a[2] - lon0) * 1e5, (a[3] - lat0) * 1e5) for a in rows[unit["name"]]]
                need(len(points) == len(raw), f"{unit['name']}: number of points")
                for (x, y), (u, v) in zip(sorted(points), sorted((round(u), round(v)) for u, v in raw)):
                    need(abs(x - u) <= 1 and abs(y - v) <= 1, f"{unit['name']}: points")

    # Hexagons: a home belongs to the nearest centre of the whole lattice.
    mx, my, r = data["hex"]["mx"], data["hex"]["my"], data["hex"]["r"]
    members = {}
    for number, home in enumerate(homes):
        if home[2] is None:
            continue
        x, y = (home[2] - lon0) * mx, (home[3] - lat0) * my
        row = round(y / (1.5 * r))
        best = min(((math.hypot(x - r * math.sqrt(3) * (q + k / 2), y - 1.5 * r * k), q, k)
                    for k in range(row - 2, row + 3)
                    for q in range(int(x / r / math.sqrt(3) - k / 2) - 2,
                                   int(x / r / math.sqrt(3) - k / 2) + 4)))
        members.setdefault(f"b{best[1]}_{best[2]}", []).append(number)
    for block in data["blocks"]:
        need(block["h"] is not None, f"{block['id']}: no figures")
        check_unit(block["id"], block, [homes[n] for n in members.get(block["id"], [])])
        need(1 <= len(block["streets"]) <= 3, f"{block['id']}: streets")
        groups["blocks", block["id"]] = set(members[block["id"]])

    # No published total may give away a small group when smaller units are subtracted.
    groups["all", ""] = set(range(len(homes)))
    owner = {layer: {} for layer in ("streets", "areas", "blocks")}
    for (layer, name), mine in groups.items():
        for number in mine if layer != "all" else ():
            owner[layer][number] = name
    for (layer, name), mine in groups.items():
        for inner in owner:
            if inner == layer:
                continue
            names = {owner[inner][n] for n in mine if n in owner[inner]}
            parts = [groups[inner, other] for other in names if groups[inner, other] <= mine]
            rest = len(mine) - sum(map(len, parts))
            need(not parts or rest == 0 or rest >= 5, f"{layer} {name}: {rest} homes left without its {inner}")

    # Nothing personal: the only date is the data's own, and only the agreed keys exist.
    need(re.findall(r"\d{4}-\d{2}-\d{2}", text) == [as_of], "a date in the output")
    need(set(re.findall(r'"([A-Za-z0-9]+)":', text)) <= {
        "asOf", "coverage", "scope", "streets", "addresses", "homes", "excluded", "sectioned",
        "shared", "type", "undated", "origin", "hex", "r", "mx", "my", "types", "all", "areas",
        "blocks", "h", "n", "t", "house", "semi", "row", "flat", "id", "name", "around", "addr",
        "area", "p", "c"}, "an unknown key in the output")
    print(f"recount agrees: {len(homes)} homes, {len(addresses)} addresses, "
          f"{len(data['streets'])} streets, {len(data['areas'])} areas, {len(data['blocks'])} blocks")


if __name__ == "__main__":
    main()
