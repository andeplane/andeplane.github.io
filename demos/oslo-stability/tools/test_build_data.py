"""Tests for build_data.py on small invented data. Run: python3 -m unittest discover -s tools"""

import json
import re
import subprocess
import sys
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as b  # noqa: E402

AS_OF = "2026-08-17"
CHECKER = Path(__file__).resolve().parent / "check_data.py"


def ago(years, extra_days=0):
    return (date.fromisoformat(AS_OF) - timedelta(days=int(years * 365.25) + extra_days)).isoformat()


class Houses:
    """Writes an invented houses.json and houses.geojson, shaped as taasen's."""

    def __init__(self):
        self.properties, self.rows = {}, []

    def prop(self, gnr, bnr, kind="Enebolig", day=None, sectioned=False, building="111 - Enebolig"):
        self.properties[gnr, bnr] = {"kind": kind, "day": day, "sectioned": sectioned,
                                     "building": building}
        return gnr, bnr

    def at(self, key, street, nr, post="0999", lon=10.75, lat=59.95):
        self.rows.append((key, street, str(nr), post, lon, lat))

    def write(self, root):
        nodes, edges, features = [], [], []
        for key, street, nr, post, lon, lat in self.rows:
            address, prop = f"{street} {nr}", f"matrikkel:0301-{key[0]}-{key[1]}"
            nodes.append({"id": f"addr:{address}", "type": "Address", "street": street,
                          "number": nr, "postnr": post})
            edges.append({"from": f"addr:{address}", "to": prop, "rel": "LOCATED_ON"})
            features.append({"geometry": {"coordinates": [lon, lat]}, "properties": {
                "adresse": address, "gate": street, "husnr": nr, "postnr": post,
                "gnrbnr": f"{key[0]}/{key[1]}", "registrert_kjoper": "Kari Oppdiktet"}})
        for (gnr, bnr), p in self.properties.items():
            prop = f"matrikkel:0301-{gnr}-{bnr}"
            nodes.append({"id": prop, "type": "Property", "gnr": gnr, "bnr": bnr,
                          "boligtype": p["kind"], "seksjonert": p["sectioned"],
                          "antall_adresser": sum(row[0] == (gnr, bnr) for row in self.rows),
                          "tinglysingsdato": p["day"], "registrert_kjoper": "Kari Oppdiktet"})
            nodes.append({"id": f"bygg:{prop}:{p['building']}", "type": "Building",
                          "bygningstype": p["building"]})
            edges.append({"from": prop, "to": f"bygg:{prop}:{p['building']}", "rel": "HAS_BUILDING"})
        (root / "houses.json").write_text(json.dumps(
            {"meta": {"generated": AS_OF}, "nodes": nodes, "edges": edges}), encoding="utf-8")
        (root / "houses.geojson").write_text(json.dumps({"features": features}), encoding="utf-8")


def sample_houses():
    data = Houses()
    for n in range(1, 8):  # seven plain houses
        data.at(data.prop(1, n, day=ago(n, 3)), "Åsveien", n, lon=10.75 + n * 1e-4)
    data.at(data.prop(1, 20, "Annet bolig", ago(4, 1), building="124 - Våningshus, tomannsb."),
            "Åsveien", "8")
    data.at(data.prop(1, 21, day=None), "Åsveien", "9")  # undated
    data.at(data.prop(1, 22, "Ukjent/annet", ago(1), building="219 - Lager"), "Åsveien", "10")
    coop = data.prop(2, 1, "Rekkehus/småhus", ago(0, 20))  # a co-op: one property, many homes
    for n in range(1, 13):
        data.at(coop, "Borettslagsveien", n)
    split = data.prop(3, 1, "Tomannsbolig", ago(1), sectioned=True)
    data.at(split, "Åsveien", "11A")
    data.at(split, "Åsveien", "11B")
    pair = data.prop(3, 2, "Tomannsbolig", ago(2))  # two addresses share gnr/bnr
    data.at(pair, "Åsveien", "12A")
    data.at(pair, "Åsveien", "12B")
    for n in range(1, 5):  # four homes: too few to show
        data.at(data.prop(4, n, day=ago(30, n)), "Kortveien", n, post="0998")
    for n in range(1, 6):
        data.at(data.prop(5, n, day=ago(12, n)), "Lillegata", n, post="0997", lon=10.77)
    return data


def oslo(addresses, transfers, types=None, searched=None, scope="all Oslo"):
    """addresses: (street, nr, post, (g, b, f), lon, lat, units); transfers: (g, b, f, s, day, streets)"""
    names = sorted({a[0] for a in addresses})
    return {
        "meta": {"format": "oslo-transfers-v1", "generated": AS_OF, "scope": scope},
        "streets": names,
        "searched": [names.index(s) for s in (searched or names)],
        "addresses": [[names.index(s), nr, post, *key, lon, lat, units]
                      for s, nr, post, key, lon, lat, units in addresses],
        "transfers": [[g, bn, f, s, day, [names.index(x) for x in seen]]
                      for g, bn, f, s, day, seen in transfers],
        "types": types or {},
    }


class FromHouses(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.root = Path(self.folder.name)
        sample_houses().write(self.root)
        self.output, _ = b.build(b.read_houses(self.root))
        self.streets = {s["name"]: s for s in self.output["streets"]}

    def test_only_homes_with_a_date_of_their_own_count(self):
        self.assertEqual(self.output["coverage"]["excluded"],
                         {"sectioned": 2, "shared": 14, "type": 1, "undated": 1})
        self.assertEqual(self.output["coverage"]["homes"], 17)
        self.assertEqual(self.output["coverage"]["addresses"], 35)

    def test_a_co_op_sale_does_not_make_a_street_unstable(self):
        self.assertEqual((self.streets["Borettslagsveien"]["n"], self.streets["Borettslagsveien"]["h"]),
                         (0, None))
        self.assertEqual(self.streets["Borettslagsveien"]["addr"], 12)

    def test_histogram(self):
        self.assertEqual(self.streets["Åsveien"]["h"], [0, 1, 1, 1, 2, 1, 1, 1])

    def test_fewer_than_five_homes_get_no_figures(self):
        street = self.streets["Kortveien"]
        self.assertEqual((street["n"], street["h"], street["t"]), (4, None, {}))

    def test_what_subtraction_would_reveal_is_withheld_too(self):
        # The total minus Åsveien and Lillegata would give away Kortveien's four homes, so the
        # smaller of the two gives way, though it has five.
        areas = {a["id"]: a for a in self.output["areas"]}
        self.assertEqual([areas[post]["h"] is None for post in ("0997", "0998", "0999")],
                         [True, True, False])
        self.assertEqual((self.streets["Lillegata"]["n"], self.streets["Lillegata"]["h"]), (5, None))
        self.assertNotIn("semi", self.streets["Åsveien"]["t"])
        self.assertNotIn("house", self.streets["Åsveien"]["t"])  # total minus houses = one home

    def test_no_names_and_no_dates(self):
        text = b.encode(self.output).decode()
        self.assertNotIn("Oppdiktet", text)
        self.assertEqual(re.findall(r"\d{4}-\d\d-\d\d", text), [AS_OF])

    def test_same_input_same_bytes_and_the_recount_agrees(self):
        out = self.root / "oslo.json"
        for _ in range(2):
            again, _days = b.build(b.read_houses(self.root))
            self.assertEqual(b.encode(again), b.encode(self.output))
        out.write_bytes(b.encode(self.output))
        run = subprocess.run([sys.executable, CHECKER, self.root, "--data", out],
                             capture_output=True, text=True)
        self.assertEqual(run.returncode, 0, run.stderr)
        broken = json.loads(out.read_text(encoding="utf-8"))
        broken["streets"][-1]["h"][1] += 1
        out.write_text(json.dumps(broken), encoding="utf-8")
        run = subprocess.run([sys.executable, CHECKER, self.root, "--data", out],
                             capture_output=True, text=True)
        self.assertNotEqual(run.returncode, 0)

    def test_streets_are_in_norwegian_order_with_plain_ids(self):
        self.assertEqual([s["id"] for s in self.output["streets"]],
                         ["borettslagsveien", "kortveien", "lillegata", "aasveien"])

    def test_points_decode_to_the_addresses(self):
        p, x, y, points = self.streets["Åsveien"]["p"], 0, 0, []
        for dx, dy in zip(p[::2], p[1::2]):
            x, y = x + dx, y + dy
            points.append((x, y))
        self.assertEqual(points[:7], [(10 * n, 0) for n in range(1, 8)])
        self.assertEqual(len(points), self.streets["Åsveien"]["addr"])


class FromOslo(unittest.TestCase):
    def build(self, data):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "oslo_transfers.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            output, _ = b.build(b.read_oslo(path))
            out = Path(folder) / "oslo.json"
            out.write_bytes(b.encode(output))
            run = subprocess.run([sys.executable, CHECKER, path, "--data", out],
                                 capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stderr)
        return output

    def test_each_section_is_a_home_and_a_block_is_flats(self):
        output = self.build(oslo(
            [("Blokkgata", "1", "0500", (5, 1, 0), 10.75, 59.95, 6)],
            [(5, 1, 0, s, ago(s, 2), ["Blokkgata"]) for s in range(1, 7)]
            # The transfer from before the property was divided is no home.
            + [(5, 1, 0, 0, ago(40), ["Blokkgata"])]))
        street = output["streets"][0]
        self.assertEqual((street["n"], street["h"]), (6, [0, 1, 1, 1, 1, 1, 1]))
        self.assertEqual(street["t"], {"flat": [0, 1, 1, 1, 1, 1, 1]})
        self.assertEqual(sum(block["n"] for block in output["blocks"]), 6)

    def test_a_divided_house_is_not_called_a_flat(self):
        output = self.build(oslo(
            [("Tunet", str(n), "0500", (6, n, 0), 10.75, 59.95, 2) for n in range(1, 4)],
            [(6, n, 0, s, ago(3, 5), ["Tunet"]) for n in range(1, 4) for s in (1, 2)]))
        self.assertEqual((output["streets"][0]["n"], output["streets"][0]["t"]), (6, {}))

    def test_co_op_blocks_are_left_out(self):
        homes = [("Gata", str(n), "0500", (7, n, 0), 10.75, 59.95, 1) for n in range(1, 6)]
        rows = [(7, n, 0, 0, ago(9, 5), ["Gata"]) for n in range(1, 6)]
        output = self.build(oslo(
            homes + [("Gata", "20", "0500", (8, 1, 0), 10.75, 59.95, 24),  # one entrance, 24 homes
                     ("Gata", "21", "0500", (8, 2, 0), 10.75, 59.95, None),  # two entrances
                     ("Gata", "23", "0500", (8, 2, 0), 10.75, 59.95, None)],
            rows + [(8, 1, 0, 0, ago(0, 5), ["Gata"]), (8, 2, 0, 0, ago(0, 9), ["Gata"])]))
        self.assertEqual(output["coverage"]["excluded"],
                         {"sectioned": 0, "shared": 3, "type": 0, "undated": 0})
        self.assertEqual(output["streets"][0]["h"], [0] * 9 + [5])

    def test_types_when_they_were_fetched(self):
        types = {f"7/{n}/0": {"type": "Enebolig", "sectioned": False} for n in range(1, 6)}
        types["7/6/0"] = {"type": "Leilighetsbygg", "sectioned": False}
        types["7/7/0"] = {"type": "Enebolig", "sectioned": True}
        output = self.build(oslo(
            [("Gata", str(n), "0500", (7, n, 0), 10.75, 59.95, None) for n in range(1, 8)],
            [(7, n, 0, 0, ago(2, 5), ["Gata"]) for n in range(1, 8)], types))
        self.assertEqual(output["streets"][0]["t"], {"house": [0, 0, 5]})
        self.assertEqual(output["coverage"]["excluded"],
                         {"sectioned": 1, "shared": 0, "type": 1, "undated": 0})

    def test_leasehold_numbers_are_separate_properties(self):
        output = self.build(oslo(
            [("Feste", str(n), "0500", (9, 1, n), 10.75, 59.95, 1) for n in range(1, 7)],
            [(9, 1, 0, 0, ago(0, 1), ["Feste"])]  # the landowner's own transfer
            + [(9, 1, n, 0, ago(11, 5), ["Feste"]) for n in range(1, 6)]))
        self.assertEqual(output["streets"][0]["h"], [0] * 11 + [5])
        self.assertEqual(output["coverage"]["excluded"]["undated"], 1)

    def test_a_partial_collection_covers_only_the_searched_streets(self):
        rows = [("Ferdig", str(n), "0500", (1, n, 0), 10.75, 59.95, 1) for n in range(1, 7)]
        # Ferdig 6 shares its property with an address in a street not collected yet.
        rows += [("Venter", "1", "0500", (1, 6, 0), 10.75, 59.95, 1)]
        output = self.build(oslo(rows, [(1, n, 0, 0, ago(1, 5), ["Ferdig"]) for n in range(1, 7)],
                                 searched=["Ferdig"], scope="1 street"))
        self.assertEqual([s["name"] for s in output["streets"]], ["Ferdig"])
        self.assertEqual(output["coverage"]["excluded"]["shared"], 1)
        self.assertEqual(output["streets"][0]["n"], 5)

    def test_a_corner_property_goes_to_the_street_that_listed_the_section(self):
        rows = [("Alfa", "1", "0500", (3, 3, 0), 10.75, 59.95, 3),
                ("Alfa", "3", "0500", (3, 3, 0), 10.7501, 59.95, 3),
                ("Beta", "2", "0501", (3, 3, 0), 10.7502, 59.95, 3)]
        output = self.build(oslo(rows, [(3, 3, 0, s, ago(2, 5), ["Beta"]) for s in range(1, 6)]
                                 + [(3, 3, 0, s, ago(2, 5), ["Alfa", "Beta"]) for s in range(6, 12)]))
        self.assertEqual({s["name"]: s["n"] for s in output["streets"]}, {"Alfa": 6, "Beta": 5})

    def test_sections_of_a_wide_property_are_in_no_block(self):
        rows = [("Lang", "1", "0500", (3, 3, 0), 10.75, 59.95, 9),
                ("Lang", "99", "0500", (3, 3, 0), 10.76, 59.95, 9)]
        output = self.build(oslo(rows, [(3, 3, 0, s, ago(2, 5), ["Lang"]) for s in range(1, 8)]))
        self.assertEqual((output["streets"][0]["n"], output["blocks"]), (7, []))


class Parts(unittest.TestCase):
    def test_year_edges(self):
        def years(days):
            return b.year_bin(b.tenure_days(
                (date.fromisoformat(AS_OF) - timedelta(days=days)).isoformat(), AS_OF))
        self.assertEqual([years(d) for d in (0, 365, 366, 730, 731, 1460, 1461)], [0, 0, 1, 1, 2, 3, 4])
        self.assertEqual(years(int(60 * 365.25) - 1), 59)
        self.assertEqual(years(int(60 * 365.25)), 60)
        self.assertEqual(years(90 * 366), 60)

    def test_a_date_after_the_data_was_made_stops_the_build(self):
        with self.assertRaises(ValueError):
            b.tenure_days("2026-08-18", AS_OF)

    def test_histogram_has_no_trailing_zeros(self):
        self.assertEqual(b.histogram([0, 2, 2]), [1, 0, 2])
        self.assertEqual(b.histogram([]), [])

    def test_delta_encoding(self):
        self.assertEqual(b.delta_encode([(5, -3), (7, -3), (0, 0)]), [5, -3, 2, 0, -7, 3])

    def test_natural_order(self):
        self.assertEqual(sorted(["10", "2B", "2", "2A", ""], key=b.natural_key), ["", "2", "2A", "2B", "10"])

    def test_a_hexagon_holds_its_centre_and_not_the_next(self):
        for q, r in ((0, 0), (3, -7), (-12, 5)):
            x, y = b.hexagon_centre(q, r)
            for dx, dy in ((0, 0), (64, 0), (-64, 0), (0, 74), (0, -74)):
                self.assertEqual(b.hexagon(x + dx, y + dy), (q, r))
            self.assertEqual(b.hexagon(x + 66, y), (q + 1, r))

    def test_binned_median(self):
        self.assertEqual(b.binned_median([2, 2]), 1)
        self.assertEqual(b.binned_median([0, 4]), 1.5)
        self.assertIsNone(b.binned_median([]))

    def test_ids_stay_unique(self):
        self.assertEqual(b.slug("Øvre Langås vei"), "oevre-langaas-vei")
        rows = [{"street": s, "nr": "1", "post": "0500", "lon": 10.75, "lat": 59.95}
                for s in ("Aas vei", "Ås vei")]
        output, _ = b.build({"asOf": AS_OF, "scope": "", "addresses": rows, "homes": [], "excluded": {}})
        self.assertEqual([s["id"] for s in output["streets"]], ["aas-vei", "aas-vei-2"])


if __name__ == "__main__":
    unittest.main()
