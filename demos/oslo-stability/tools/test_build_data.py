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

AS_OF = "2026-12-25"
CHECKER = Path(__file__).resolve().parent / "check_data.py"
HOUSE, SEMI, ROW, FLAT, OFFICE, STUDENTS = 111, 121, 131, 142, 311, 152


def ago(years, extra_days=0):
    return (date.fromisoformat(AS_OF) - timedelta(days=int(years * 365.25) + extra_days)).isoformat()


class Town:
    """An invented oslo_transfers.json."""

    def __init__(self):
        self.places, self.units, self.listed = [], [], []

    def at(self, street, nr, area="Dalen", lon=10.75, lat=59.95):
        place = street, str(nr), "0999", lon, lat, area
        if place not in self.places:
            self.places.append(place)
        return self.places.index(place)

    def dwell(self, place, prop, code, count=1, section=0):
        self.units.append([place, 1, prop, 0, section, code, count])

    def sold(self, place, prop, day, section=0, share="", form="Uoppgitt", use="Uoppgitt", gnr=1,
             sale="Fritt salg"):
        self.listed.append([place, gnr, prop if gnr else 0, 0, section, share, day, form, use, sale])

    def co_op(self, street, prop, dwellings, listed, first=1, code=FLAT, section=0, years=3):
        """A co-op at one address, with shares numbered from first."""
        place = self.at(street, 1)
        self.dwell(place, prop, code, dwellings, section)
        for number in range(first, first + listed):
            self.sold(place, prop, ago(years, 5), share=str(number))
        return place

    def data(self, searched=None):
        names = sorted({place[0] for place in self.places})
        index = [names.index(name) for name in (searched or names)]
        return {"meta": {"format": "oslo-transfers-v3", "generated": AS_OF,
                         "scope": f"{len(index)} streets" if searched else "all Oslo"},
                "streets": names, "searched": index,
                "addresses": [[names.index(place[0]), *place[1:]] for place in self.places],
                "units": self.units,
                "homes": [[None if home[0] is None else names.index(self.places[home[0]][0]), *home, 0, 1]
                          for home in self.listed]}


class Case(unittest.TestCase):
    def build(self, town, searched=None):
        """Builds, and has the separate recount agree."""
        data = town.data(searched)
        output = b.build(data)
        with tempfile.TemporaryDirectory() as folder:
            raw, out = Path(folder) / "raw.json", Path(folder) / "oslo.json"
            raw.write_text(json.dumps(data), encoding="utf-8")
            out.write_bytes(b.encode(output))
            run = subprocess.run([sys.executable, CHECKER, raw, "--data", out], capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stderr)
        self.excluded = {k: v for k, v in output["coverage"]["excluded"].items() if v}
        return output

    def street(self, output, name):
        return next(street for street in output["streets"] if street["name"] == name)


class OwnTitle(Case):
    def houses(self, count=5):
        town = Town()
        for n in range(1, count + 1):
            place = town.at("Åsveien", n, lon=10.75 + n * 1e-4)
            town.dwell(place, n, HOUSE)
            town.sold(place, n, ago(n, 3))
        return town

    def test_houses(self):
        output = self.build(self.houses())
        street = self.street(output, "Åsveien")
        self.assertEqual((street["n"], street["h"], street["t"]), (5, [0, 1, 1, 1, 1, 1], {"house": [0, 1, 1, 1, 1, 1]}))
        self.assertEqual(output["coverage"]["kinds"], {"own": 5, "section": 0, "share": 0})
        self.assertNotIn("o", street)

    def test_under_five_homes_there_is_only_their_number(self):
        output = self.build(self.houses(4))
        street = self.street(output, "Åsveien")
        self.assertEqual((street["n"], street["h"], street["t"], output["blocks"]), (4, None, {}, []))

    def test_the_building_tells_the_type_and_not_the_form(self):
        town = self.houses()
        town.listed = [[*home[:7], "Annen bygning.", "Annen anv. av grunn", home[9]] for home in town.listed]
        self.assertEqual(sum(self.build(town)["all"]["t"]["house"]), 5)

    def test_a_basement_flat_is_no_second_home(self):
        town = self.houses()
        town.dwell(0, 1, HOUSE)
        output = self.build(town)
        self.assertEqual((output["coverage"]["homes"], self.excluded), (5, {"second": 1}))

    def test_what_is_left_out(self):
        town = self.houses()
        place = town.at("Åsveien", 20)
        town.dwell(place, 20, FLAT, 12)  # a rented block
        town.sold(place, 20, ago(0, 5))
        town.dwell(place, 21, SEMI)  # never sold
        town.dwell(place, 22, HOUSE)  # a doctor's office
        town.sold(place, 22, ago(1), use="Forretning/kontor")
        town.dwell(place, 23, STUDENTS, 40)
        town.dwell(place, 24, OFFICE, 3)
        town.sold(place, 24, ago(1))
        town.sold(place, 25, ago(1))  # a plot without a building
        output = self.build(town)
        self.assertEqual(output["coverage"]["homes"], 5)
        self.assertEqual(self.excluded, {"oneOwner": 12, "undated": 1, "business": 1, "sharedLiving": 40})


class Sections(Case):
    def test_each_section_is_a_home_and_the_land_is_not(self):
        town = Town()
        place = town.at("Gata", 1)
        for section in range(1, 7):
            town.dwell(place, 1, FLAT, section=section)
            town.sold(place, 1, ago(section, 3), section=section)
        town.sold(place, 1, ago(40))  # from before it was divided
        town.sold(place, 1, ago(0, 9), section=7, use="Forretning/kontor")
        town.sold(place, 1, ago(0, 9), section=8)  # a garage: no dwelling is missing its section
        output = self.build(town)
        self.assertEqual(output["all"]["t"], {"flat": [0, 1, 1, 1, 1, 1, 1]})
        self.assertEqual(output["coverage"]["kinds"], {"own": 0, "section": 6, "share": 0})

    def test_dwellings_not_tied_to_their_section(self):
        town = Town()
        place = town.at("Gata", 1)
        town.dwell(place, 1, FLAT, 6)
        for section in range(1, 6):
            town.sold(place, 1, ago(2, section), section=section, form="Blokkleilighet", use="Bolig")
        town.sold(place, 1, ago(9, 5), section=6)
        town.sold(place, 1, ago(0, 5), section=7)  # one more than there are dwellings
        output = self.build(town)
        self.assertEqual(output["all"]["h"], [0, 0, 5, 0, 0, 0, 0, 0, 0, 1])
        self.assertEqual(output["coverage"]["homes"], 6)

    def test_flats_in_an_office_building_count_when_the_form_says_so(self):
        town = Town()
        place = town.at("Gata", 1)
        for section in range(1, 8):
            town.dwell(place, 1, OFFICE, section=section)
            town.sold(place, 1, ago(2, section), section=section,
                      form="Blokkleilighet" if section < 6 else "Uoppgitt")
        self.assertEqual(self.build(town)["all"], {"h": [0, 0, 5], "n": 5, "t": {"flat": [0, 0, 5]}})


class CoOps(Case):
    def test_shares_never_sold_count_as_older(self):
        town = Town()
        town.co_op("Gata", 1, dwellings=20, listed=14, first=7)
        output = self.build(town)
        self.assertEqual(output["all"], {"h": [0, 0, 0, 14], "o": 6, "n": 20, "t": {"flat": [0, 0, 0, 14]},
                                         "ot": {"flat": 6}})
        self.assertEqual(output["coverage"]["kinds"]["share"], 20)

    def test_the_highest_share_number_bounds_the_co_op(self):
        town = Town()
        town.co_op("Gata", 1, dwellings=30, listed=10)  # shares 1 to 10; the other 20 are rented
        self.assertEqual((self.build(town)["all"]["n"], self.excluded), (10, {"oneOwner": 20}))

    def test_too_few_listed_to_be_explained_by_time(self):
        town = Town()
        town.co_op("Gata", 1, dwellings=71, listed=21, first=51)
        self.assertEqual((self.build(town)["all"]["n"], self.excluded), (0, {"unclear": 71}))

    def test_unlisted_shares_go_where_dwellings_are_left(self):
        town = Town()
        for nr, listed in ((1, 6), (3, 2)):
            place = town.at("Gata", nr, lon=10.75 + nr / 100)
            town.dwell(place, 1, FLAT, 6)
            for n in range(listed):
                town.sold(place, 1, ago(1, 5), share=str(20 + 10 * nr + n))
        blocks = self.build(town)["blocks"]
        self.assertEqual([(block["n"], block.get("o", 0)) for block in blocks], [(6, 0), (6, 4)])

    def test_a_co_op_in_one_section_beside_ordinary_sections(self):
        town = Town()
        place = town.co_op("Gata", 1, dwellings=12, listed=9, first=4, section=2)
        town.sold(place, 1, ago(0, 5), section=2)  # the co-op's own title is no home
        for section in (3, 4):
            town.dwell(place, 1, FLAT, section=section)
            town.sold(place, 1, ago(8, 5), section=section)
        output = self.build(town)
        self.assertEqual((output["all"]["h"], output["all"]["o"]), ([0, 0, 0, 9, 0, 0, 0, 0, 2], 3))

    def owned_sections(self, sections, shares):
        """A house where a co-op owns some of the sections, so its flats are listed as both."""
        town = Town()
        place = town.at("Gata", 1)
        for section in range(1, sections + 1):
            town.dwell(place, 1, FLAT, section=section)
            town.sold(place, 1, ago(10, section), section=section)
        for number in range(1, shares + 1):
            town.sold(place, 1, ago(1, 5), share=str(number))
        return self.build(town)["all"]

    def test_a_co_op_that_owns_every_section(self):
        self.assertEqual(self.owned_sections(20, 20)["h"], [0, 20])

    def test_a_co_op_that_owns_a_few_sections(self):
        self.assertEqual(self.owned_sections(20, 2)["h"], [0] * 10 + [20])

    def test_a_co_op_that_owns_half_the_sections_cannot_be_counted(self):
        self.assertEqual((self.owned_sections(20, 10)["n"], self.excluded), (0, {"unclear": 20}))

    def test_a_share_without_a_property_number_is_placed_by_its_address(self):
        town = Town()
        place = town.co_op("Gata", 1, dwellings=6, listed=5)
        town.sold(place, 0, ago(2, 5), share="6", gnr=0)
        self.assertEqual(self.build(town)["all"]["h"], [0, 0, 1, 5])


class Together(Case):
    def block(self, count, sale="Fritt salg", others=0, share=False):
        """count homes transferred on one day, and others on days of their own."""
        town = Town()
        place = town.at("Gata", 1)
        for n in range(1, count + others + 1):
            number = {"share": str(n)} if share else {"section": n}
            town.dwell(place, 1, FLAT, section=0 if share else n)
            town.sold(place, 1, ago(12, 0 if n <= count else n), sale=sale if n <= count else "Fritt salg", **number)
        return self.build(town)["all"]["n"]

    def test_a_whole_block_sold_on_one_day_is_one_buyer(self):
        self.assertEqual((self.block(8, others=6), self.excluded), (6, {"together": 8}))

    def test_some_flats_sold_on_one_day_are_flats_sold(self):
        self.assertEqual(self.block(6, others=8), 14)
        self.assertEqual(self.block(4), 4)

    def test_five_that_merge_or_are_given_away_on_one_day_are_one_transfer(self):
        self.assertEqual(self.block(5, "Fusjon/Fisjon", others=30), 30)
        self.assertEqual(self.block(5, "Gave", others=30), 30)
        self.assertEqual(self.block(4, "Gave", others=30), 34)

    def test_shares_sold_on_one_day_are_flats_sold(self):
        self.assertEqual(self.block(8, others=6, share=True), 14)

    def test_shares_moved_together_are_still_listed_shares(self):
        town = Town()
        place = town.co_op("Gata", 1, dwellings=20, listed=10, first=3)
        for n in range(13, 21):
            town.sold(place, 1, ago(5), share=str(n), sale="Annen omsetningstype")
        output = self.build(town)
        self.assertEqual((output["all"]["n"], output["all"]["o"], self.excluded), (12, 2, {"together": 8}))

    def test_houses_under_one_gnr(self):
        town = Town()
        for n in range(1, 13):
            place = town.at("Gata", n)
            town.dwell(place, n, ROW)
            town.sold(place, n, ago(3, 7 if n < 7 else n), sale="Skifteoppgjør" if n < 7 else "Fritt salg")
        self.assertEqual((self.build(town)["all"]["n"], self.excluded), (6, {"together": 6}))


class New(Case):
    def test_a_property_with_nothing_older_than_ten_years(self):
        for count, oldest, new in ((10, 9, 10), (9, 9, 0), (10, 10, 0)):
            town = Town()
            place = town.at("Gata", 1)
            for section in range(1, count + 1):
                town.dwell(place, 1, FLAT, section=section)
                town.sold(place, 1, ago(oldest if section == 1 else 2, section), section=section)
            self.assertEqual(self.build(town)["all"].get("new", 0), new)

    def test_a_co_op_with_unsold_shares_is_not_new(self):
        town = Town()
        town.co_op("Gata", 1, dwellings=12, listed=11, first=2)
        self.assertNotIn("new", self.build(town)["all"])


class Output(Case):
    def town(self):
        town = Town()
        for n in range(1, 13):
            place = town.at("Åsveien", n, area="Torshov rode 2" if n < 9 else "Torshov rode 11" if n < 11 else "Øvre Fossum", lon=10.75 + n * 1e-4)
            town.dwell(place, n, HOUSE)
            town.sold(place, n, ago(n, 3))
        town.co_op("Dalen", 50, dwellings=6, listed=6)
        return town

    def test_points_and_their_areas(self):
        output = self.build(self.town())
        street = self.street(output, "Åsveien")
        self.assertEqual((street["area"], street["pa"]), (["torshov", "oevre-fossum"], "000001000001"))
        self.assertEqual(street["p"][:6], [20, 0, 20, 0, 20, 0])  # numbers 2, 4, 6
        self.assertNotIn("pa", self.street(output, "Dalen"))
        self.assertEqual({area["name"]: area["n"] for area in output["areas"]},
                         {"Dalen": 6, "Torshov": 10, "Øvre Fossum": 2})

    def test_no_date_but_the_datas_own(self):
        text = b.encode(self.build(self.town())).decode()
        self.assertEqual(re.findall(r"\d{4}-\d\d-\d\d", text), [AS_OF])

    def test_same_input_same_bytes(self):
        self.assertEqual(b.encode(b.build(self.town().data())), b.encode(b.build(self.town().data())))

    def test_a_street_not_searched_is_left_out_with_all_that_reaches_into_it(self):
        town = self.town()
        town.dwell(town.at("Venter", 1), 50, FLAT, 6)  # the co-op goes on there
        output = self.build(town, searched=["Dalen", "Åsveien"])
        self.assertEqual({s["name"]: s["n"] for s in output["streets"]}, {"Dalen": 0, "Åsveien": 12})
        self.assertEqual(self.excluded, {"notSearched": 12})

    def test_the_recount_notices_a_wrong_figure(self):
        data = self.town().data()
        output = b.build(data)
        self.street(output, "Åsveien")["h"][3] += 1
        with tempfile.TemporaryDirectory() as folder:
            raw, out = Path(folder) / "raw.json", Path(folder) / "oslo.json"
            raw.write_text(json.dumps(data), encoding="utf-8")
            out.write_bytes(b.encode(output))
            run = subprocess.run([sys.executable, CHECKER, raw, "--data", out], capture_output=True, text=True)
        self.assertIn("DISAGREES: Åsveien: histogram", run.stderr)

    def test_streets_are_in_norwegian_order_with_unique_plain_ids(self):
        town = Town()
        for name in ("Ås vei", "Aas vei", "Østgata", "Zoo"):
            town.dwell(town.at(name, 1), 1, HOUSE)
        self.assertEqual([s["id"] for s in b.build(town.data())["streets"]], ["aas-vei", "zoo", "oestgata", "aas-vei-2"])


class Parts(unittest.TestCase):
    def test_year_edges(self):
        def years(days):
            return b.year_bin(b.tenure_days(
                (date.fromisoformat(AS_OF) - timedelta(days=days)).isoformat(), AS_OF))
        self.assertEqual([years(d) for d in (0, 365, 366, 730, 731, 1460, 1461)], [0, 0, 1, 1, 2, 3, 4])
        self.assertEqual([years(int(60 * 365.25) - 1), years(int(60 * 365.25)), years(90 * 366)], [59, 60, 60])

    def test_a_date_after_the_data_was_made_stops_the_build(self):
        with self.assertRaises(ValueError):
            b.tenure_days("2026-12-26", AS_OF)

    def test_delta_encoding(self):
        self.assertEqual(b.delta_encode([(5, -3), (7, -3), (0, 0)]), [5, -3, 2, 0, -7, 3])

    def test_area_names(self):
        for name, area in (("Torshov rode 12", "Torshov"), ("Åsen Rode 9", "Åsen"), ("Sentrum 2 - Rode 10", "Sentrum"),
                           ("Ensjø nord", "Ensjø nord"), ("østre Høybråten", "Østre Høybråten"),
                           ("St.Hanshaugen rode 1", "St. Hanshaugen")):
            self.assertEqual(b.area_name(name), area)

    def test_natural_order(self):
        self.assertEqual(sorted(["10", "2B", "2", "2A", ""], key=b.natural_key), ["", "2", "2A", "2B", "10"])

    def test_a_hexagon_holds_its_centre_and_not_the_next(self):
        for q, r in ((0, 0), (3, -7), (-12, 5)):
            x, y = b.hexagon_centre(q, r)
            for dx, dy in ((0, 0), (64, 0), (-64, 0), (0, 74), (0, -74)):
                self.assertEqual(b.hexagon(x + dx, y + dy), (q, r))
            self.assertEqual(b.hexagon(x + 66, y), (q + 1, r))


if __name__ == "__main__":
    unittest.main()
