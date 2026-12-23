# Oslo stability

## Data

`public/data/oslo.json` is built from the owner's `andeplane/taasen` repository. Now it covers 55 streets,
as of 2026-08-17; the same script builds it for all of Oslo from what `collect_oslo.py` there collects.

```bash
python3 tools/build_data.py /path/to/taasen                             # 55 streets
python3 tools/build_data.py /path/to/taasen/oslo/oslo_transfers.json    # all of Oslo
python3 tools/check_data.py THE_SAME_PATH                               # recount from the raw files
python3 -m unittest discover -s tools                                   # tests, no input needed
```

What the figures mean, what is left out and what is withheld for privacy: `sources/SOURCE.md`.
