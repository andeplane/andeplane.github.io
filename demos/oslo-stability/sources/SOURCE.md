# Source notes: how often homes in Oslo change hands

## Input

No raw input is committed here. It holds a transfer date for each property, and in the owner's files
buyers' names, so it stays in the owner's own repository.

- **Now (55 streets):** `houses.json` and `houses.geojson` in `andeplane/taasen`, commit
  `f9ccf17460716594ca19ff8437a828a62d06c572`, generated 2026-08-17.
- **Later (all of Oslo):** `oslo/oslo_transfers.json`, written by `collect_oslo.py` in the same repository
  (not committed there either).

```bash
python3 tools/build_data.py ../../../taasen                             # 55 streets
python3 tools/build_data.py ../../../taasen/oslo/oslo_transfers.json    # all of Oslo
python3 tools/check_data.py PATH_YOU_BUILT_FROM                         # recount by a separate route
python3 -m unittest discover -s tools                                   # needs no input files
```

## Where the facts come from

| Fact | Publisher | Address |
|---|---|---|
| Addresses, coordinates, postcodes, property numbers (gnr/bnr/fnr) | Kartverket, through Geonorge's address API | https://ws.geonorge.no/adresser/v1/ |
| Building type, whether a property is divided into sections | Kartverket, Eiendomsregisteret | https://eiendomsregisteret.kartverket.no |
| Date of the latest registered transfer | 1881 Eiendomspriser, which says its "Dato solgt" is the registration date | https://www.eiendomspriser.no |

The data was read from the taasen repository. The three services were not opened again for this page, and
their terms of use were not checked here.

## What the number is

For each home: the time from the latest transfer registered in the land register (tinglysingsdato) to the
day the data was collected. Years are days / 365.25, counted in whole years. "Changed hands within 10
years" is the share of counted homes with less than 10 years. The median on the page is interpolated
within a year, so it can differ from the exact one by a few tenths of a year at most when the group is
large, more when it is small (all 55 streets: 15.12 against an exact 15.20).

## What it is not

- **Not a count of sales.** Only the latest transfer is known. A home sold in 2010 and in 2024 shows 2024.
- **Not only sales.** Inheritance, gifts and divorce settlements are registered transfers too.
- **Not people moving.** Tenants are invisible, and an owner may live elsewhere.
- **Not history.** It cannot show whether a street was more or less stable before.
- **Not every home.** See below: what is left out is mostly flats and co-op homes, which may change hands
  at another rate.

## Which homes count

A home counts only if it has a transfer date of its own. On a property with many homes the register's
latest date is that of whichever home sold last, so counting it once per address makes a co-op street look
as if everybody had just moved in (Jutulveien: 75 % within five years).

**55 streets.** 2,426 addresses, 1,220 homes counted. Each other address is listed under the first reason
that applies, in this order:

| Left out | Addresses | Why |
|---|--:|---|
| type | 205 | block of flats, or no known dwelling type |
| sectioned | 672 | divided into sections; the data has one date for the whole property |
| shared | 296 | several addresses on one undivided property, such as a housing co-operative |
| undated | 33 | no registered transfer found |

Counted: 755 detached houses, 325 semi-detached, 140 row houses. One home that taasen files under "Annet
bolig" has building code 124, a house for two households, and is counted as semi-detached.

**All of Oslo.** 1881's records carry the section number, so each section is a home of its own.
- *Sectioned* then means divided properties without any dated section.
- A section is called a flat when its property has at least three sections (or dwellings) per address.
  Other sections, such as those of a divided row of houses, count in the totals without a type.
- An undivided property is one home if it has one address and at most two registered dwellings.
- Without the collector's `--types`, houses have no type, and an undivided property with one address
  may be a shop, a nursery or a small co-op block. It is then counted as a home unless the address
  register lists three or more dwellings there. This cannot be told apart from the address and transfer
  data alone.
- Sections that are not dwellings (shops, garages, storage) cannot be told from flats, with or without
  `--types`.
- Homes in co-operatives (borettslag) and share-owned flats (aksjeleiligheter) have no property number of
  their own and are left out. They are a large part of Oslo's flats.
- A section is known by its property, not its entrance. If the property is wider than one hexagon, its
  sections count in the street and the postcode but in no hexagon.

## Areas and hexagons

Areas are postcodes. Hexagons measure 75 m from centre to corner, with corners to the north and south,
laid out from the fixed point 59.95° N, 10.75° E in a flat local projection (1° east = 55,880 m,
1° north = 111,412 m), so a hexagon keeps its id when more streets are added.

## Privacy

- The output has no names and no date other than the day of collection. Address points are public
  addresses and are not marked as counted or left out.
- No figure is given for fewer than five homes; only how many there are.
- Figures are also withheld where simple subtraction would give a small group away: a unit minus the
  streets, postcodes or hexagons inside it may not leave one to four homes, and a total minus its types
  may not leave one or two. This hides two units that have enough homes themselves (Ugleveien and
  postcode 0881), and several types. More elaborate combinations are not checked.

## Checks run on the 55 streets

`build_data.py` stops unless it finds the values worked out independently for this data: median 15.2
years; 9.5, 17.9, 33.4 and 63.4 % within 3, 5, 10 and 20 years; within 10 years Åmotveien 5 of 35,
Staudeveien 2 of 16, Lersolveien 9 of 14, postcode 0880 74 of 241 and 0855 36 of 88. `check_data.py`
recounts every figure from the raw files with its own code.
