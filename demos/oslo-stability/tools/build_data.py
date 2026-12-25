#!/usr/bin/env python3
"""Build public/data/oslo.json, the page's only data file.

  python3 tools/build_data.py PATH/oslo_transfers.json [--out FILE]

The input is written by collect_oslo.py in andeplane/taasen: every dwelling in Oslo from
Kartverket, and every home's latest registered transfer from 1881.

Standard library only. The same input gives the same bytes: the reference date is the
input's own meta.generated, never today's date.

What counts as a home, and what is left out, is explained in sources/SOURCE.md. Nothing about
a single home leaves this script: the output holds counts per year for groups of at least
five homes, and public address points.
"""

import argparse
import gzip
import json
import math
import re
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
LAST_BIN = 60  # 60 years or more
DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"
DAYS_PER_YEAR = 365.25

TYPES = ("house", "semi", "row", "flat")
# Kartverket's building types. 15x (student housing, care homes) are not ordinary homes.
TYPE_OF_BUILDING = {**dict.fromkeys(range(111, 114), "house"), **dict.fromkeys(range(121, 125), "semi"),
                    **dict.fromkeys(range(131, 137), "row"), **dict.fromkeys(range(141, 147), "flat")}
SHARED_LIVING = range(151, 160)
# 1881's property types, from the form filled in at the transfer.
TYPE_ON_FORM = {"Frittliggende bolig": "house", "Tomannsbolig": "semi", "Rekkehus/kjede": "row",
                "Blokkleilighet": "flat"}
BUSINESS = {"Forretning/kontor", "Industri/Bergverk"}

# One title may cover a house with a basement flat, but not a building of flats.
MAX_DWELLINGS_IN_ONE_HOME = 2
# Under this part of a co-op's shares listed, something other than time explains the rest.
MIN_LISTED = 0.4

# Dwellings left out, by reason.
EXCLUSIONS = (
    "oneOwner",      # three or more under one title: rented and municipal blocks, share flats
    "undated",       # a home of its own, but no transfer is known
    "second",        # the second dwelling of a home, such as a basement flat
    "unclear",       # co-operatives whose shares and sections cannot be told apart
    "business",      # 1881 has it as a shop, an office or a workshop
    "sharedLiving",  # student housing, care homes and the like
    "notSearched",   # in a street 1881's list is not complete for
)
KINDS = ("own", "section", "share")


# ---------- which dwellings are homes ----------


def natural_key(value):
    return [(0, int(part), "") if part.isdigit() else (1, 0, part.casefold())
            for part in re.split(r"(\d+)", str(value)) if part]


def read(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    if data["meta"].get("format") != "oslo-transfers-v2":
        raise ValueError(f"{path}: not an oslo-transfers-v2 file")
    return data


class Property:
    """One gnr/bnr/fnr: its dwellings from Kartverket and its transfers from 1881."""

    def __init__(self):
        self.dwellings = defaultdict(list)  # section (0: none): [(address, type, count)]
        self.other = defaultdict(list)  # the same for units in buildings that are not dwellings
        self.sections, self.own, self.shares = {}, None, []

    def count(self, section):
        return sum(n for _, _, n in self.dwellings.get(section, ()))


def find_homes(data):
    """Returns (homes, left out).

    homes: [(address, date or None, kind, type)]. None: no transfer since the register of
    co-op shares began in 2006. left out: Counter of dwellings by reason.
    """
    searched = set(data["searched"])
    properties, left_out = defaultdict(Property), Counter()
    at_address = defaultdict(set)
    for address, gnr, bnr, fnr, snr, code, count in data["units"]:
        kind = TYPE_OF_BUILDING.get(code)
        if code in SHARED_LIVING and data["addresses"][address][0] in searched:
            left_out["sharedLiving"] += count
        one = properties[gnr, bnr, fnr]
        (one.dwellings if kind else one.other)[snr].append((address, kind, count))
        if kind:
            at_address[address].add((gnr, bnr, fnr))
    for _, address, gnr, bnr, fnr, snr, share, day, form, use, *_ in data["homes"]:
        key = gnr, bnr, fnr
        if share and not gnr:  # some shares come without a property number
            if address is None or len(at_address[address]) != 1:
                continue
            key = next(iter(at_address[address]))
        if key not in properties:
            continue
        if share:
            properties[key].shares.append((int(share) if share.isdigit() else 0, address, day))
        elif snr:
            properties[key].sections[snr] = day, form, use
        else:
            properties[key].own = day, form, use

    homes = []
    for key in sorted(properties):
        one = properties[key]
        places = {place for units in one.dwellings.values() for place, _, _ in units}
        if any(data["addresses"][place][0] not in searched for place in places):
            left_out["notSearched"] += sum(one.count(section) for section in one.dwellings)
            continue
        if one.shares and one.dwellings:
            homes += co_op(one, left_out)
        elif one.sections or any(one.dwellings):
            homes += sections(one, left_out)
        elif one.dwellings:
            homes += own_title(one, left_out)
    return homes, left_out


def own_title(one, left_out):
    """An undivided property is one home, if it holds a dwelling or two."""
    units, count = one.dwellings[0], one.count(0)
    if count > MAX_DWELLINGS_IN_ONE_HOME:
        left_out["oneOwner"] += count
    elif one.own is None:
        left_out["undated"] += count
    elif one.own[2] in BUSINESS:
        left_out["business"] += count
    else:
        left_out["second"] += count - 1
        address, kind, _ = min(units)
        return [(address, one.own[0], "own", kind)]
    return []


def sections(one, left_out):
    """Each section with a dwelling in it is a home."""
    homes = []
    for section in sorted(set(one.dwellings) - {0}):
        count = one.count(section)
        title = one.sections.get(section)
        if count > MAX_DWELLINGS_IN_ONE_HOME:
            left_out["oneOwner"] += count
        elif title is None:
            left_out["undated"] += count
        elif title[2] in BUSINESS:
            left_out["business"] += count
        else:
            left_out["second"] += count - 1
            address, kind, _ = min(one.dwellings[section])
            homes.append((address, title[0], "section", kind))
    # Flats above shops may lie in a building that counts as an office. There the form decides.
    for section in sorted(set(one.other) - {0} - set(one.dwellings)):
        title = one.sections.get(section)
        if title and title[1] in TYPE_ON_FORM and title[2] not in BUSINESS and len(one.other[section]) == 1:
            homes.append((one.other[section][0][0], title[0], "section", TYPE_ON_FORM[title[1]]))
    # Some dwellings on a divided property are not tied to their section. As many of the
    # sections without a dwelling are homes as there are such dwellings, those the form calls
    # a dwelling first. The rest are garages, storerooms and shops.
    loose = [(address, kind) for address, kind, count in sorted(one.dwellings.get(0, ())) for _ in range(count)]
    spare = [(title[1] not in TYPE_ON_FORM, section, title[0]) for section, title in one.sections.items()
             if section not in one.dwellings and section not in one.other and title[2] not in BUSINESS]
    for (address, kind), (_, _, day) in zip(loose, sorted(spare)):
        homes.append((address, day, "section", kind))
    left_out["undated"] += max(0, len(loose) - len(spare))
    return homes


def co_op(one, left_out):
    """Each share is a home. Shares that never changed hands are missing at 1881.

    The dwellings that belong to the co-operative are those outside any section, and those in
    sections with many dwellings. They tell how many shares there are, unless the highest share
    number says fewer. Shares without a transfer have had none since 1 July 2006.
    """
    listed = len(one.shares)
    highest = max(number for number, _, _ in one.shares)
    large = {section for section in one.dwellings if section and one.count(section) > MAX_DWELLINGS_IN_ONE_HOME}
    everything = sum(one.count(section) for section in one.dwellings)
    own = sum(one.count(section) for section in large | {0})
    homes = []
    if listed > own and own < everything:
        # The co-operative owns ordinary sections, so its homes are listed as both.
        shares = max(listed, min(everything, highest))
        if shares <= 0.1 * everything:
            one.shares = []
            return sections(one, left_out)
        if shares < 0.9 * everything:
            left_out["unclear"] += everything
            return []
        large, own = set(one.dwellings), everything
    elif set(one.dwellings) - large - {0}:
        rest = Property()
        rest.dwellings.update({s: units for s, units in one.dwellings.items() if s and s not in large})
        rest.sections = {s: title for s, title in one.sections.items() if s in rest.dwellings}
        homes += sections(rest, left_out)

    shares = max(listed, min(own, highest))
    if listed < MIN_LISTED * shares:
        left_out["unclear"] += own
        return homes
    room, kinds = Counter(), {}
    for section in large | {0}:
        for address, kind, count in one.dwellings.get(section, ()):
            room[address] += count
            kinds.setdefault(address, kind)
    usual = Counter(kinds.values()).most_common(1)[0][0]
    nearest = min(room)
    for _, address, day in sorted(one.shares, key=str):
        address = nearest if address is None else address
        room[address] -= 1
        homes.append((address, day, "share", kinds.get(address, usual)))
    # The unlisted shares are where dwellings are left over, the emptiest address first.
    free = sorted((-count, address) for address, count in room.items() if count > 0)
    spots = [address for count, address in free for _ in range(-count)]
    unlisted = shares - listed
    homes += [(address, None, "share", kinds[address]) for address in spots[:unlisted]]
    left_out["oneOwner"] += max(0, own - shares)
    return homes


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


def slug(name):
    text = name.casefold()
    for a, b in (("å", "aa"), ("ø", "oe"), ("æ", "ae"), ("é", "e"), ("ü", "u"), ("ö", "oe"),
                 ("ä", "ae")):
        text = text.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def street_order(name):
    """Norwegian alphabetical order."""
    return name.casefold().replace("æ", "{").replace("ø", "|").replace("å", "}"), name


def figures(homes, as_of):
    """n: homes. h: how many by whole years since the latest transfer. o: with none since 2006.
    t and ot: the same per type. Under MIN_HOMES homes there is only n."""
    def counted(members):
        dated = histogram(year_bin(tenure_days(day, as_of)) for _, day, _, _ in members if day)
        return dated, sum(day is None for _, day, _, _ in members)

    out = {"h": None, "n": len(homes), "t": {}}
    if len(homes) < MIN_HOMES:
        return out
    out["h"], older = counted(homes)
    if older:
        out["o"] = older
    for kind in TYPES:
        members = [home for home in homes if home[3] == kind]
        if len(members) >= MIN_HOMES:
            out["t"][kind], older = counted(members)
            if older:
                out.setdefault("ot", {})[kind] = older
    return out


def commonest(counter):
    return [name for name, _ in sorted(counter.items(),
                                       key=lambda item: (-item[1], street_order(item[0])))][:3]


def build(data):
    as_of, names = data["meta"]["generated"], data["streets"]
    homes, left_out = find_homes(data)
    # Points are the addresses with a dwelling, in the streets that were searched.
    dwelt = {home[0] for home in homes} | {row[0] for row in data["units"] if TYPE_OF_BUILDING.get(row[5])}
    searched = set(data["searched"])
    addresses = {index: {"street": names[street], "nr": nr, "post": post, "lon": lon, "lat": lat}
                 for index, (street, nr, post, lon, lat) in enumerate(data["addresses"])
                 if index in dwelt and street in searched}

    by_street, by_area, by_block = defaultdict(list), defaultdict(list), defaultdict(list)
    street_rows, area_rows, block_streets = defaultdict(list), defaultdict(Counter), defaultdict(Counter)
    for row in addresses.values():
        row["hex"] = hexagon(*metres(row))
        street_rows[row["street"]].append(row)
        area_rows[row["post"]][row["street"]] += 1
        block_streets[row["hex"]][row["street"]] += 1
    for home in homes:
        row = addresses[home[0]]
        by_street[row["street"]].append(home)
        by_area[row["post"]].append(home)
        by_block[row["hex"]].append(home)

    streets, used = [], Counter()
    for name in sorted(street_rows, key=street_order):
        rows = sorted(street_rows[name], key=lambda row: (natural_key(row["nr"]), row["post"]))
        base = slug(name)
        used[base] += 1
        posts = Counter(row["post"] for row in rows)
        area = sorted(posts, key=lambda post: (-posts[post], post))
        street = {
            "id": base if used[base] == 1 else f"{base}-{used[base]}", "name": name, "area": area,
            **figures(by_street[name], as_of), "addr": len(rows),
            "p": delta_encode([to_units(row["lon"], row["lat"]) for row in rows]),
        }
        if len(area) > 1:  # which of them each point is in, one digit (0-9, a-z) a point
            street["pa"] = "".join(DIGITS[area.index(row["post"])] for row in rows)
        streets.append(street)
    areas = [{"id": post, "name": post, "around": commonest(area_rows[post]),
              **figures(by_area[post], as_of), "addr": sum(area_rows[post].values())}
             for post in sorted(area_rows)]
    blocks = []
    for q, r in sorted(by_block):
        if len(by_block[q, r]) < MIN_HOMES:
            continue
        x, y = hexagon_centre(q, r)
        blocks.append({
            "id": f"b{q}_{r}", **figures(by_block[q, r], as_of),
            "c": [round(x / METRES_PER_DEGREE_LON / UNIT), round(y / METRES_PER_DEGREE_LAT / UNIT)],
            "streets": commonest(block_streets[q, r]),
        })
    kinds = Counter(home[2] for home in homes)
    return {
        "asOf": as_of,
        "coverage": {
            "scope": data["meta"]["scope"], "streets": len(streets), "addresses": len(addresses),
            "homes": len(homes), "kinds": {kind: kinds[kind] for kind in KINDS},
            "excluded": {name: left_out[name] for name in EXCLUSIONS},
        },
        "origin": list(ORIGIN),
        "hex": {"r": HEX_RADIUS, "mx": METRES_PER_DEGREE_LON, "my": METRES_PER_DEGREE_LAT},
        "types": list(TYPES),
        "all": figures(homes, as_of),
        "areas": areas, "streets": streets, "blocks": blocks,
    }


# ---------- reporting ----------


def summary(output, size):
    coverage, whole = output["coverage"], output["all"]
    lines = [f"as of {output['asOf']}, {coverage['scope']}: {coverage['streets']} streets, "
             f"{coverage['addresses']} addresses, {coverage['homes']} homes counted ("
             + ", ".join(f"{kind} {count}" for kind, count in coverage["kinds"].items()) + ")",
             "dwellings left out: " + ", ".join(
                 f"{name} {count}" for name, count in coverage["excluded"].items())]

    def shares(h, n):
        return ", ".join(f"{years} years {100 * sum(h[:years]) / n:.1f} %" for years in (3, 5, 10, 20))

    if whole["h"] is not None:
        lines.append(f"within {shares(whole['h'], whole['n'])}; no transfer since 2006: {whole.get('o', 0)}")
        for kind, h in whole["t"].items():
            n = sum(h) + whole.get("ot", {}).get(kind, 0)
            lines.append(f"  {kind}: {n} homes, within {shares(h, n)}")
    for layer in ("areas", "streets"):
        units = output[layer]
        few = sum(unit["h"] is None for unit in units)
        lines.append(f"{layer}: {len(units)}, {few} with fewer than {MIN_HOMES} homes")
    lines.append(f"blocks: {len(output['blocks'])} with figures, "
                 f"holding {sum(block['n'] for block in output['blocks'])} homes")
    lines.append(f"{size} bytes, {len(gzip.compress(encode(output), mtime=0))} gzipped")
    return "\n".join(lines)


def encode(output):
    return (json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("path", type=Path, help="oslo_transfers.json")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    output = build(read(args.path))
    content = encode(output)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(content)
    print(summary(output, len(content)))


if __name__ == "__main__":
    main()
