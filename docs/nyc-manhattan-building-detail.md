# Manhattan building-detail offline pipeline

This is a checkpointed, offline asset-generation assignment. The original
city map and primary runtime are not modified. Historical measured roof
surfaces, official administrative attributes, generic procedural detail,
and unmeasured fallback must remain separate, including unknowns.

## M1: exact historical roof expansion checkpoint

The original 2017 NOAA acquisition, source and limits remain as described
in [the roof study](nyc-roof-data.md), [mesh prototype](nyc-roof-mesh-prototype.md)
and [runtime patch](nyc-roof-runtime-patch.md). NYC OTI [official building
footprints](https://data.cityofnewyork.us/City-Government/BUILDING/5zhs-2jue)
snapshot was reproduced byte-for-byte (143 records, 98,704 B, SHA-256
`f2adfa43b568f1728f6dd4e63a8ba2dd8c7c6941ab37e07a822852a976bfa4c7`).
The same [NOAA COPC tile](https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/laz/geoid18/9306/20170504_980205.copc.laz)
verified exact ETag, 11 ranges totaling 11,742,006 B (including one
identical repeated decoder request), 774,706 decoded points, 774,669
in the exact half-open bounds. No additional area/HEAD/retry; one
footprint GET. Total actual data bytes 11,840,710, 12 requests. Source
EPSG:6347 to scene EPSG:32618 shift; original EPSG:5703 NAVD88 vertical
metres unchanged. Refer to the earlier docs for rights and uncertainty;
this is not a modern roof survey. No raw points or full dataset committed.

Of the 20 existing [typology sample](nyc-facade-typology.md) buildings,
12 highest-ranked eligible unique candidates were measured against the
unchanged prior conservative geometry gates; four ambiguous typology
matches and four beyond the limit were explicitly unknown. **Zero
additional roofs qualified.** Ten failed the original footprint, inset
or historical eligibility gate; BIN 1011747 (226 eligible returns /
10 coherent cells) and BIN 1011744 (1,149 returns / 13 coherent cells)
failed robust plane support (zero plane-supported cells). No support
thresholds were relaxed. Their original cap remains unchanged.
The three previously accepted measured geometries were regenerated
from the exact cached source and matched their accepted preview records;
the existing runtime patch regenerated identically.

M1 checkpoint `offline/nyc-building-detail/m1-roofs.json`: 6,356 B,
SHA-256 `f995ead0a47f72d7613498fa754e61a8d8267fb5f4c519a643320167e59b75e0`.
Two independent offline exports from the fixed range cache byte-identical;
26 existing offline tests and four new M1 tests passed. New tests include
source mismatch and duplicate candidate rejection, exact supported/fallback
partition with a footprint hole, and explicit zero accepted. This is the
completed M1 milestone, **not completion of the entire assignment**.

Reproduce with the previously pinned packages (NumPy 2.3.5, laspy 2.6.1,
lazrs 0.7.0, pyproj 3.7.2, requests 2.32.5, Shapely 2.1.2, local GEOS
3.13.1). From repo root, use the source cache first; the optional bounded
fetch refuses nonmatching range or footprint hashes, no retries.

```sh
python scripts/nyc-manhattan-building-detail/m1_fetch.py --cache /tmp/nyc-roof-cache --footprints /tmp/nyc-footprints.geojson
python scripts/nyc-manhattan-building-detail/m1_roofs.py --cache /tmp/nyc-roof-cache --footprints /tmp/nyc-footprints.geojson --output /tmp/m1-roofs.json
cmp /tmp/m1-roofs.json offline/nyc-building-detail/m1-roofs.json
python -m unittest discover -s scripts/nyc-manhattan-building-detail -p test_m1_roofs.py -v
```

Remaining work at this checkpoint: M2 whole-area inventory and bounded
official metadata, M3 compact per-part procedural recipe/LOD sidecars,
M4 optional additional bounded historical windows, M5 reproducibility and
coverage validation. No runtime, rendering, performance or deployment claim.
