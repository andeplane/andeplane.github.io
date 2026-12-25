# Source notes: how often homes in Oslo change hands

## Input

`oslo_transfers.json`, written by `collect_oslo.py` in the owner's repository `andeplane/taasen`, collected
on 25 December 2026. It has a transfer date for each home, so it is not committed, here or there.

```bash
python3 tools/build_data.py /path/to/taasen/oslo/oslo_transfers.json    # writes public/data/oslo.json
python3 tools/check_data.py /path/to/taasen/oslo/oslo_transfers.json    # recounts by a separate route
python3 -m unittest discover -s tools                                   # tests, no input needed
```

## Where the facts come from

| Fact | Publisher | Address |
|---|---|---|
| Every dwelling: address, position, basic statistical area, property and section number | Kartverket, Matrikkelen – Adresse Leilighetsnivå, 24 December 2026, CC BY 4.0 | https://nedlasting.geonorge.no/geonorge/Basisdata/MatrikkelenAdresseLeilighetsniva/ |
| Every building and its type | Kartverket, Matrikkelen – Bygningspunkt, 24 December 2026, CC BY 4.0 | https://nedlasting.geonorge.no/geonorge/Basisdata/MatrikkelenBygning/ |
| Latest registered transfer of each home, co-op shares included | 1881 Eiendomspriser, which says its "Dato solgt" is the registration date | https://www.eiendomspriser.no |

1881's terms of use were not checked.

## What the number is

For each home: the time from its latest registered transfer to 25 December 2026, in whole years of 365.25
days. "Changed hands within 10 years" is the share of counted homes with less than 10 years.

- `h` counts homes by those years. The last bin is 60 years or more.
- `o` counts co-op homes with no transfer since the register of co-op shares began on 1 July 2006. They
  belong in the denominator, and are never among those that changed hands within 20 years.
- `new` counts homes in new buildings: properties with ten or more counted homes, all of them transferred
  in the last ten years.

## What it is not

- **Not a count of sales.** Only the latest transfer is used. A home sold in 2010 and 2024 shows 2024.
- **Not only sales.** Three in four latest transfers are sales on the open market. The rest are estates,
  gifts, a spouse taking over, company transactions, and older ones of unknown kind. About one in eleven
  is of a part of a home, such as half.
- **Not people moving.** Tenants are invisible, and an owner may live elsewhere.
- **Not fair to new buildings.** A building from 2020 has changed hands "within 10 years" by being sold
  for the first time. The streets with the highest figures are mostly new. `new` tells how many homes that
  concerns: 19,207 of 272,918. Without them the city's figure for 10 years is 55.1 %, not 58.2 %.

## Which homes count

A home counts if it can change hands by itself:

| Kind | Homes | What it is |
|---|--:|---|
| own title | 34,186 | an undivided property with one or two dwellings |
| section | 127,481 | a section (eierseksjon) with one or two dwellings |
| co-op share | 111,251 | a share in a housing co-operative (borettslag), 22,067 of them without a transfer since 2006 |

The type of home is the type of its building at Kartverket (codes 111–113 house, 121–124 semi-detached,
131–136 row house, 141–146 flat). The type at 1881 comes from the form filled in at the transfer. Until
1991 the form had none, so going by it would make houses with old owners disappear.

Dwellings left out:

| Reason | Dwellings | Why |
|---|--:|---|
| `oneOwner` | 40,858 | three or more under one title: rented and municipal blocks, and share flats (aksjeleiligheter), which are not in the source |
| `sharedLiving` | 15,520 | student housing, care homes and the like |
| `together` | 9,656 | transferred with their neighbours on one day (see below) |
| `undated` | 8,041 | 1881 has no transfer |
| `unclear` | 7,468 | co-operatives whose shares cannot be matched to dwellings (see below) |
| `second` | 6,293 | the second dwelling of a home, such as a basement flat |
| `business` | 1,534 | a shop, office or workshop at 1881 |

### Transferred together

Some buildings have one date for every flat: a company merger, the municipality moving its flats to a
company in 2004, a gift or an estate registered on all sections of a property at once. None of these is a
home changing hands, and in some the date hides the real one. Left out are:

- five or more homes on one property (houses: under one gnr) with the same date and a kind of transfer
  that is not a sale;
- five or more sections sold on one date that make up at least half of the property. That is one buyer, or
  a new building handed over.

A few flats in a new building may be lost this way.

### Co-operatives: homes that were never sold

1881 lists a share only if it has changed hands since 1 July 2006. Counting only those listed gives 76.2 %
within 10 years; with the missing ones it is 61.1 %. So the number of homes in each co-operative is taken from
Kartverket: the dwellings on its property outside any section, or in a section with more than two
dwellings. If the highest share number is lower, it counts instead, for then the rest are not co-op homes.
Homes minus listed shares have had no transfer since 2006.

How well that holds:

- Of 850 co-operatives with at least ten listed shares, numbered from about 1 on one property, the highest share
  number equals the number of dwellings in 422, is up to three lower in 161 and more than three lower in
  28. In 239 it is higher, as when the co-operative goes on at another property.
- Only 23 of 1,858 properties without sections list more shares than they have dwellings.
- Share of flats transferred within 20 years: 81.0 % of co-op flats, 85.1 % of flats that are sections,
  where every date is known. Counting only listed shares it would be 100 %.

Left out as `unclear`: co-operatives with under 40 % of their shares listed, which time alone hardly
explains, and buildings where a co-operative owns some of the ordinary sections, so that the same flats
are listed twice (unless it owns under a tenth, when the sections count, or over nine tenths, when the
shares do).

An unlisted share has no address. It is placed where the property has more dwellings than listed shares.

### Sections

In some buildings Kartverket has not tied the dwellings to their sections. There as many of 1881's
sections count as there are such dwellings, those registered as dwellings first. Flats in buildings that
are mainly offices count if 1881 has them as dwellings.

## Areas, points and hexagons

Areas are Statistics Norway's basic statistical areas (grunnkretser), as named in Kartverket's address
file. The inner city's are numbered pieces, such as "Torshov rode 1" to "Torshov rode 12"; pieces with the
same name before "rode" are joined, and "Sentrum 1", "2" and "3" with them. Other names are kept, also
those with a compass point, such as "Ensjø nord". The 590 with street addresses become 389 areas with dwellings. Every address has one, so
every home is placed. In 22 areas there are fewer than five homes, and so no figure.

A street that spans several areas has `pa`: for each point, one digit (0–9, then a–z) that says which of
the areas in the street's `area` it is in. Points are the addresses with a dwelling.

Hexagons measure 75 m from centre to corner, with corners to the north and south, laid out from the fixed
point 59.95° N, 10.75° E in a flat local projection (1° east = 55,880 m, 1° north = 111,412 m).

## Privacy

No names, and no date but the day of collection. Points are public addresses and carry no figure of their
own. Under five homes only their number is given.

## Checks

- `check_data.py` recounts every figure from `oslo_transfers.json` with its own code; it agrees.
- 1881 was asked until it had given as many homes as it announced: five of about 303,700 are missing.
- The 1,220 houses in the owner's earlier data for 55 streets (17 August 2026) are all found, 1,201 with
  the same date and 18 with a later one. For those houses alone 33.3 % changed hands within 10 years,
  against 33.4 % then. All 3,267 homes in the same streets, flats and co-op homes included, give 46.1 %.
