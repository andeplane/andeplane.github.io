#!/usr/bin/env python3
"""Build public/data/oslo.json, the page's only data file.

  python3 tools/build_data.py PATH [--out FILE]

PATH is either
  - a checkout of andeplane/taasen (its houses.json and houses.geojson: 55 streets), or
  - oslo_transfers.json, written by collect_oslo.py in that repository (all of Oslo).

Standard library only. The same input gives the same bytes: the reference date is the
input's own meta.generated, never today's date.

The rules (what counts as a home, what is left out, what is withheld for privacy) are
explained in sources/SOURCE.md. Nothing about a single home leaves this script: the output
holds counts per year for groups of at least five homes, and public address points.
"""

import argparse
import json
import math
import re
import statistics
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

DEFAULT_OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "oslo.json"

# A fixed origin, so that a hexagon keeps its place and its id when more streets are added.
ORIGIN = (10.75, 59.95)
UNIT = 1e-5  # degrees per step of the integer coordinates
METRES_PER_DEGREE_LAT = 111_412.0  # at 60 degrees north
METRES_PER_DEGREE_LON = 55_880.0  # at 59.95 degrees north
HEX_RADIUS = 75  # metres from the centre to a corner; two corners point north and south
MIN_HOMES = 5
MIN_TYPE_REST = 3
LAST_BIN = 60  # 60 years or more
DAYS_PER_YEAR = 365.25

TYPES = ("house", "semi", "row", "flat")
TYPE_OF = {"Enebolig": "house", "Tomannsbolig": "semi", "Rekkehus/småhus": "row"}
# "Annet bolig" is a home, but of no type the page shows, unless its building code says more:
# taasen's grouping passes over 124, which is a house for two households (group 12).
SEMI_CODE = "124"
HOME_TYPES = {*TYPE_OF, "Annet bolig"}
EXCLUSIONS = ("sectioned", "shared", "type", "undated")

# A sectioned property with at least this many sections per address is a block of flats.
FLAT_SECTIONS_PER_ADDRESS = 3
# An undivided property with one address but more dwellings than this is a small block with
# one owner or a housing co-operative, not a home with a transfer date of its own.
MAX_UNITS_IN_ONE_HOME = 2

# Independently computed for the 55 streets as of 2026-08-17. The build stops if it disagrees.
CHECK = {
    "asOf": "2026-08-17",
    "coverage": {"streets": 55, "addresses": 2426, "homes": 1220},
    "excluded": {"sectioned": 672, "shared": 296, "type": 205, "undated": 33},
    "median": 15.2,
    "within": {3: 9.5, 5: 17.9, 10: 33.4, 20: 63.4},
    "streets10": {"Åmotveien": (5, 35), "Staudeveien": (2, 16), "Lersolveien": (9, 14)},
    "areas10": {"0880": (74, 241), "0855": (36, 88)},
}


# ---------- reading ----------
# Both readers return {"asOf", "scope", "addresses", "homes", "excluded"}:
#   addresses: {"street", "nr", "post", "lon", "lat"}
#   homes: {"street", "post", "at": address index or None, "date", "type"}


def natural_key(value):
    return [(0, int(part), "") if part.isdigit() else (1, 0, part.casefold())
            for part in re.split(r"(\d+)", str(value)) if part]


def read_houses(root):
    """The 55 streets of the taasen repository."""
    graph = json.loads((root / "houses.json").read_text(encoding="utf-8"))
    features = json.loads((root / "houses.geojson").read_text(encoding="utf-8"))["features"]
    properties = {f"{node['gnr']}/{node['bnr']}": node
                  for node in graph["nodes"] if node["type"] == "Property"}
    semi = {edge["from"] for edge in graph["edges"] if edge["rel"] == "HAS_BUILDING"
            and edge["to"].split(":")[-1].startswith(SEMI_CODE)}
    addresses, homes, excluded = [], [], Counter()
    for feature in features:
        row = feature["properties"]
        node = properties[row["gnrbnr"]]
        lon, lat = feature["geometry"]["coordinates"]
        addresses.append({"street": row["gate"], "nr": row["husnr"], "post": row["postnr"],
                          "lon": lon, "lat": lat})
        # Each address is counted under the first reason that applies.
        if node["boligtype"] not in HOME_TYPES:
            excluded["type"] += 1
        elif node["seksjonert"] is not False:
            excluded["sectioned"] += 1
        elif node["antall_adresser"] != 1:
            excluded["shared"] += 1
        elif not node["tinglysingsdato"]:
            excluded["undated"] += 1
        else:
            kind = TYPE_OF.get(node["boligtype"]) or ("semi" if node["id"] in semi else None)
            homes.append({"street": row["gate"], "post": row["postnr"], "at": len(addresses) - 1,
                          "date": node["tinglysingsdato"], "type": kind})
    streets = len({row["street"] for row in addresses})
    return {"asOf": graph["meta"]["generated"], "scope": f"{streets} streets",
            "addresses": addresses, "homes": homes, "excluded": excluded}


def read_oslo(path):
    """The file written by collect_oslo.py. A section is a home of its own here."""
    data = json.loads(path.read_text(encoding="utf-8"))
    if data["meta"].get("format") != "oslo-transfers-v1":
        raise ValueError(f"{path}: not an oslo-transfers-v1 file")
    names = data["streets"]
    searched = set(data["searched"])  # streets whose transfers were collected
    every = [{"street": names[s], "nr": nr, "post": post, "key": (gnr, bnr, fnr),
              "lon": lon, "lat": lat, "units": units, "on": s in searched}
             for s, nr, post, gnr, bnr, fnr, lon, lat, units in data["addresses"]]
    # A property's addresses are counted over the whole city, also on streets not searched.
    on_property = defaultdict(list)
    for index, row in enumerate(every):
        on_property[row["key"]].append(index)
    whole, sections = {}, defaultdict(list)
    for gnr, bnr, fnr, snr, day, seen in data["transfers"]:
        if snr:
            sections[gnr, bnr, fnr].append((snr, day, {names[s] for s in seen}))
        else:
            whole[gnr, bnr, fnr] = day
    types = {tuple(int(part) for part in key.split("/")): value
             for key, value in data.get("types", {}).items()}

    addresses = [{k: row[k] for k in ("street", "nr", "post", "lon", "lat")}
                 for row in every if row["on"]]
    position = {}
    for index, row in enumerate(every):
        if row["on"]:
            position[index] = len(position)
    homes, excluded = [], Counter()
    for key in sorted(on_property):
        everywhere = on_property[key]
        rows = [index for index in everywhere if every[index]["on"]]
        if not rows:
            continue
        known = types.get(key) or {}
        if key in sections:
            units = sum(every[index]["units"] or 0 for index in everywhere)
            block = max(units, len(sections[key])) >= FLAT_SECTIONS_PER_ADDRESS * len(everywhere)
            for _, day, seen in sorted(sections[key], key=lambda item: item[:2]):
                street, post, at = place_section(every, rows, seen)
                homes.append({"street": street, "post": post,
                              "at": None if at is None else position[at],
                              "date": day, "type": "flat" if block else None})
        elif known.get("sectioned"):
            excluded["sectioned"] += len(rows)
        elif len(everywhere) > 1 or (every[rows[0]]["units"] or 0) > MAX_UNITS_IN_ONE_HOME:
            excluded["shared"] += len(rows)
        elif known.get("type") and known["type"] not in HOME_TYPES:
            excluded["type"] += 1
        elif key not in whole:
            excluded["undated"] += 1
        else:
            row = every[rows[0]]
            homes.append({"street": row["street"], "post": row["post"], "at": position[rows[0]],
                          "date": whole[key], "type": TYPE_OF.get(known.get("type"))})
    return {"asOf": data["meta"]["generated"], "scope": data["meta"]["scope"],
            "addresses": addresses, "homes": homes, "excluded": excluded}


def place_section(every, rows, seen):
    """Street, postcode and address of a section: the register gives only its property.

    On a property with addresses in several streets, the street whose search returned the
    section decides, then the street with most of the addresses. A property that is more
    than one hexagon wide gives no address, so its sections count in no block.
    """
    counts = Counter(every[index]["street"] for index in rows)
    street = min(set(counts) & seen or set(counts), key=lambda name: (-counts[name], name))
    rows = [index for index in rows if every[index]["street"] == street]
    points = {index: metres(every[index]) for index in rows}
    middle = tuple(sum(point[axis] for point in points.values()) / len(points) for axis in (0, 1))
    nearest = min(rows, key=lambda index: (math.dist(points[index], middle), index))
    wide = any(math.dist(point, middle) > HEX_RADIUS for point in points.values())
    return street, every[nearest]["post"], None if wide else nearest


# ---------- geometry ----------


def metres(row):
    return ((row["lon"] - ORIGIN[0]) * METRES_PER_DEGREE_LON,
            (row["lat"] - ORIGIN[1]) * METRES_PER_DEGREE_LAT)


def hexagon(x, y, radius=HEX_RADIUS):
    """Axial coordinates (q, r) of the hexagon that holds a point."""
    q = (math.sqrt(3) / 3 * x - y / 3) / radius
    r = (2 / 3 * y) / radius
    s = -q - r
    rq, rr, rs = round(q), round(r), round(s)
    dq, dr, ds = abs(rq - q), abs(rr - r), abs(rs - s)
    if dq > dr and dq > ds:
        rq = -rr - rs
    elif dr > ds:
        rr = -rq - rs
    return rq, rr


def hexagon_centre(q, r, radius=HEX_RADIUS):
    return radius * math.sqrt(3) * (q + r / 2), radius * 1.5 * r


def to_units(lon, lat):
    return round((lon - ORIGIN[0]) / UNIT), round((lat - ORIGIN[1]) / UNIT)


def delta_encode(points):
    out, last = [], (0, 0)
    for point in points:
        out += [point[0] - last[0], point[1] - last[1]]
        last = point
    return out


# ---------- counting ----------


def tenure_days(day, as_of):
    days = (date.fromisoformat(as_of) - date.fromisoformat(day)).days
    if days < 0:
        raise ValueError(f"a transfer is dated after the data's own date {as_of}")
    return days


def year_bin(days):
    return min(int(days / DAYS_PER_YEAR), LAST_BIN)


def histogram(bins):
    counts = Counter(bins)
    return [counts[year] for year in range(max(counts) + 1)] if counts else []


def withhold(layers, types):
    """Decide which figures are published. Returns {(type or None, layer, unit)}.

    layers: {layer: {unit: set of home numbers}}. A figure needs MIN_HOMES homes. It is also
    withheld when a plain subtraction of published figures would give away a smaller group:
    a unit minus the units inside it may not leave 1 to 4 homes, and nothing that involves
    types (a unit's total minus its types, a type minus the same type inside) may leave 1 or 2.
    """
    kinds = [None, *TYPES]
    members = {}
    for layer, units in layers.items():
        for unit, homes in units.items():
            for kind in kinds:
                part = homes if kind is None else {h for h in homes if types[h] == kind}
                if part:
                    members[kind, layer, unit] = part
    shown = {key for key, homes in members.items() if len(homes) >= MIN_HOMES}
    where = {layer: {home: unit for unit, homes in units.items() for home in homes}
             for layer, units in layers.items()}

    def smallest(keys):
        return min(keys, key=lambda key: (len(members[key]), str(key)))

    # The units of each finer layer that lie wholly inside a unit.
    inside = {}
    for key, homes in members.items():
        kind, layer, unit = key
        for other in layers:
            if other in (layer, "all"):
                continue
            candidates = {where[other][home] for home in homes if home in where[other]}
            inside[key, other] = [(kind, other, name) for name in sorted(candidates)
                                  if members[kind, other, name] <= homes]
    changed = True
    while changed:
        changed = False
        for key in sorted(shown, key=str):
            if key not in shown:
                continue
            kind, layer, unit = key
            if kind is None:
                parts = [k for k in ((t, layer, unit) for t in TYPES) if k in shown]
                rest = len(members[key]) - sum(len(members[part]) for part in parts)
                if parts and 0 < rest < MIN_TYPE_REST:
                    shown.discard(smallest(parts))
                    changed = True
            elif (None, layer, unit) not in shown:
                shown.discard(key)
                changed = True
                continue
            for other in layers:
                parts = [part for part in inside.get((key, other), ()) if part in shown]
                rest = len(members[key]) - sum(len(members[part]) for part in parts)
                if parts and 0 < rest < (MIN_TYPE_REST if kind else MIN_HOMES):
                    # A block is the least important figure: it gives way to a street.
                    shown.discard(key if layer == "blocks" else smallest(parts))
                    changed = True
                    if key not in shown:
                        break
    return shown


def slug(name):
    text = name.casefold()
    for a, b in (("å", "aa"), ("ø", "oe"), ("æ", "ae"), ("é", "e"), ("ü", "u"), ("ö", "oe"),
                 ("ä", "ae")):
        text = text.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def street_order(name):
    """Norwegian alphabetical order."""
    return name.casefold().replace("æ", "{").replace("ø", "|").replace("å", "}"), name


def build(source):
    as_of, addresses, homes = source["asOf"], source["addresses"], source["homes"]
    days = [tenure_days(home["date"], as_of) for home in homes]
    bins = [year_bin(value) for value in days]
    types = [home["type"] for home in homes]

    street_rows, area_rows, block_streets = defaultdict(list), defaultdict(Counter), {}
    for row in addresses:
        street_rows[row["street"]].append(row)
        area_rows[row["post"]][row["street"]] += 1
        row["hex"] = hexagon(*metres(row))
        block_streets.setdefault(row["hex"], Counter())[row["street"]] += 1

    layers = {"all": {"": set(range(len(homes)))}, "areas": defaultdict(set),
              "streets": defaultdict(set), "blocks": defaultdict(set)}
    for number, home in enumerate(homes):
        layers["areas"][home["post"]].add(number)
        layers["streets"][home["street"]].add(number)
        if home["at"] is not None:
            layers["blocks"][addresses[home["at"]]["hex"]].add(number)
    shown = withhold(layers, types)

    def figures(layer, unit):
        members = layers[layer].get(unit, set())
        h = histogram(bins[n] for n in members) if (None, layer, unit) in shown else None
        t = {kind: histogram(bins[n] for n in members if types[n] == kind)
             for kind in TYPES if (kind, layer, unit) in shown}
        return {"h": h, "n": len(members), "t": t}

    def commonest(counter):
        return [name for name, _ in sorted(counter.items(),
                                           key=lambda item: (-item[1], street_order(item[0])))][:3]

    streets, used = [], Counter()
    for name in sorted(street_rows, key=street_order):
        rows = sorted(street_rows[name], key=lambda row: natural_key(row["nr"]))
        base = slug(name)
        used[base] += 1
        posts = Counter(row["post"] for row in rows)
        streets.append({
            "id": base if used[base] == 1 else f"{base}-{used[base]}", "name": name,
            "area": sorted(posts, key=lambda post: (-posts[post], post)),
            **figures("streets", name), "addr": len(rows),
            "p": delta_encode([to_units(row["lon"], row["lat"]) for row in rows]),
        })
    areas = [{"id": post, "name": post, "around": commonest(area_rows[post]),
              **figures("areas", post), "addr": sum(area_rows[post].values())}
             for post in sorted(area_rows)]
    blocks = []
    for q, r in sorted(layers["blocks"]):
        if (None, "blocks", (q, r)) not in shown:
            continue
        x, y = hexagon_centre(q, r)
        blocks.append({
            "id": f"b{q}_{r}", **figures("blocks", (q, r)),
            "c": [round(x / METRES_PER_DEGREE_LON / UNIT), round(y / METRES_PER_DEGREE_LAT / UNIT)],
            "streets": commonest(block_streets[q, r]),
        })
    output = {
        "asOf": as_of,
        "coverage": {
            "scope": source["scope"], "streets": len(streets), "addresses": len(addresses),
            "homes": len(homes),
            "excluded": {name: source["excluded"].get(name, 0) for name in EXCLUSIONS},
        },
        "origin": list(ORIGIN),
        "hex": {"r": HEX_RADIUS, "mx": METRES_PER_DEGREE_LON, "my": METRES_PER_DEGREE_LAT},
        "types": list(TYPES),
        "all": figures("all", ""),
        "areas": areas, "streets": streets, "blocks": blocks,
    }
    return output, days


# ---------- reporting ----------


def within(h, years):
    return sum(h[:years])


def binned_median(h):
    """The median as the page computes it: interpolated within the year it falls in."""
    half, before = sum(h) / 2, 0
    for year, count in enumerate(h):
        if count and before + count >= half:
            return year + (half - before) / count
        before += count
    return None


def check_55_streets(source, output, days):
    """Stop if the known 55-street data no longer gives the independently computed values."""
    def expect(what, got, wanted):
        if got != wanted:
            raise AssertionError(f"check failed: {what}: got {got}, expected {wanted}")

    expect("exclusions", output["coverage"]["excluded"], CHECK["excluded"])
    for name, value in CHECK["coverage"].items():
        expect(name, output["coverage"][name], value)
    expect("median", round(statistics.median(days) / DAYS_PER_YEAR, 1), CHECK["median"])
    for years, share in CHECK["within"].items():
        count = within(output["all"]["h"], years)
        expect(f"count within {years} years", count,
               sum(value / DAYS_PER_YEAR < years for value in days))
        expect(f"share within {years} years", round(100 * count / len(days), 1), share)
    for layer, wanted in (("streets", CHECK["streets10"]), ("areas", CHECK["areas10"])):
        units = {unit["name"]: unit for unit in output[layer]}
        for name, pair in wanted.items():
            expect(f"{name} within 10 years", (within(units[name]["h"], 10), units[name]["n"]), pair)


def summary(output, days, size):
    coverage = output["coverage"]
    lines = [f"as of {output['asOf']}: {coverage['scope']}, {coverage['streets']} streets, "
             f"{coverage['addresses']} addresses, {coverage['homes']} homes counted",
             "addresses left out: " + ", ".join(
                 f"{name} {count}" for name, count in coverage["excluded"].items())]
    h = output["all"]["h"]
    if h:
        lines.append(f"median {statistics.median(days) / DAYS_PER_YEAR:.2f} years "
                     f"({binned_median(h):.2f} from the yearly counts)")
        lines.append("within " + ", ".join(
            f"{years} years {100 * within(h, years) / sum(h):.1f} %" for years in (3, 5, 10, 20)))
    lines.append("types: " + ", ".join(f"{kind} {sum(t)}" for kind, t in output["all"]["t"].items()))
    for layer in ("areas", "streets"):
        units = output[layer]
        few = sum(unit["n"] < MIN_HOMES for unit in units)
        held = [unit["name"] for unit in units if unit["n"] >= MIN_HOMES and unit["h"] is None]
        lines.append(f"{layer}: {len(units)}, {few} with fewer than {MIN_HOMES} homes"
                     + (f", {len(held)} withheld to protect those: {', '.join(held[:10])}"
                        if held else ""))
    lines.append(f"blocks: {len(output['blocks'])} with figures, "
                 f"holding {sum(block['n'] for block in output['blocks'])} homes")
    lines.append(f"{size} bytes")
    return "\n".join(lines)


def encode(output):
    return (json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("path", type=Path, help="taasen checkout, or oslo_transfers.json")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    source = read_houses(args.path) if args.path.is_dir() else read_oslo(args.path)
    output, days = build(source)
    if args.path.is_dir() and source["asOf"] == CHECK["asOf"]:
        check_55_streets(source, output, days)
        print("check values: all agree")
    content = encode(output)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(content)
    print(summary(output, days, len(content)))


if __name__ == "__main__":
    main()
