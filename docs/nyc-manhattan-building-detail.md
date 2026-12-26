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

## M2: full canonical inventory and official metadata

All **334 existing canonical tiles** (including tiles with zero buildings),
15 original row packs (3,688,027 bytes) and **45,168 building parts**
were decoded and checked against every pinned pack's Git blob and the
manifest's exact size, tile identity, member bounds and disjoint coverage.
There are 45,167 distinct mapped BINs. The official footprint response has
45,169 distinct BINs: two source-only IDs 1078248 and 1088425 and one
mapped BIN 1011845 with two distinct parts. This explains the count
difference exactly; the pinned files do not prove the reason for the two
omissions, so no missing building was invented. No map-only ID exists.
Both parts of the repeated BIN are retained separately and their
administrative association is unknown.

Sources (December 26, 2026):
- NYC OTI [Building Footprints](https://data.cityofnewyork.us/City-Government/BUILDING/5zhs-2jue):
  45,169 Manhattan rows, last modified December 21 03:00:09 GMT.
  Projected BIN/DOITT, base and MapPLUTO BBL, construction year, record
  status/edited date, roof height and base elevation, in source feet.
- NYC DCP [PLUTO](https://data.cityofnewyork.us/City-Government/Primary-Land-Use-Tax-Lot-Output-PLUTO-/64uk-42ks):
  42,550 Manhattan tax-lot rows, version **26v3** (November 23
  20:31:37 GMT), BBL, building class, land-use code, number of buildings,
  year built, version, reported floors. Mapping follows the actual
  [26v3 Appendix D](https://s-media.nyc.gov/agencies/dcp/assets/files/pdf/data-tools/bytes/pluto_datadictionary.pdf#page=55).
  Administrative classes are not observed current use, tenants or actual
  facade characteristics. NYC Open Data [terms and public policies](https://cityofnewyork.github.io/opendatatsm/publicpolicies.html)
  permit public reuse with attribution/source version/modifications as
  applicable, subject to NYC.gov/agency terms, no accuracy warranty.
  This is not a claim of CC0 or a survey of present conditions.

All retained pages in `source-metadata/` contain only these public
structural/administrative identifiers and attributes (no names, addresses,
owners, financial data, images, or tenant data). The exact query URLs,
alias projection, paging, source dates, each response SHA-256 and
compressed SHA-256 are in `source-metadata/evidence.json`. Stable
ascending BIN/DOITT or BBL pages, same Last-Modified throughout, strict
boundary ordering and exact counts validated; no source revision changed.
A sandbox reset after the first complete 16-page acquisition lost those
temporary pages; one bounded recovery fetched the same revisions using
compact field aliases and durably retained the 16 verified pages. Both
acquisitions count: **33 metadata GETs / 27,274,362 decoded bytes**,
including M1's 98,704-byte GeoJSON, below 40 GETs / 30 MB. The initial
16 pages contributed 16,739,161 bytes, the retained 16 pages 10,436,497.
Raw discarded pages cannot be independently replayed; exact retained
pages can. No further fetches are required or authorized beyond budget.
The separate NOAA range budget remains 11 ranges / 11,742,006 bytes.

Only exact unique BIN/DOITT, equal base/MapPLUTO lot, single-building
lot and matching year/status/version/dimensions/class and land-use are
accepted. 33,182 parts have verified **administrative** joins; 11,986
are explicitly unknown: 6,493 shared BBL, 3,355 differing billing lot,
1,145 footprint year/status mismatch, 886 PLUTO year/version mismatch,
34 unknown class, 29 unverified dimensions, 22 multi/unknown building
lot, 20 missing PLUTO, and 2 repeated game BIN parts. 45,049 parts have
official height and base consistent to within 0.051 m of the original
decimetre tuple (original feet × 0.3048), 76 original approximate heights,
43 other unknown dimensions (the source has 59 missing bases with overlap
among these categories). Source edit year counts and unknowns are
explicit per tile, not a claim of current conditions. Actual use
categories: 3,965 one/two-family, 10,237 walk-up, 3,962 elevator
multifamily, 9,011 mixed, 3,637 commercial, 162 industrial, 113
transport/utility, 1,925 public institutions, 19 open space, 150 parking,
1 vacant, 11,986 unknown. No use inferred from building height alone.

## M3–M5: full-area asset and measured/procedural separation

`coverage-manifest.json` indexes 334 individually gzip-decodable tile
sidecars in 15 compact `detail-row-*.bin` packs. Each tile contains one
record per **exact original building part**, keyed by tile and part index,
BIN and compact original tuple SHA-256. Stable metadata identifiers,
administrative code/confidence/unknown reason, dimension provenance,
geometry/footprint area, and procedural facade recipe are stored separately.
Do not infer exact windows, facade materials, doors, signs, shop or
occupancy from the category. Procedural appearance is labeled, not
source-measured. The shared unit-space indexed triangle templates provide
material-slot partitions (wall, trim, glazing) for three levels of detail;
the `facade_quads` API maps them onto existing metric edge/height bounds.
Profile, bay count and represented vertical bands derive from conservative
scale, tax-lot category only where qualified, or neutral generic fallback.
Even an administrative reported floor count is merely a hint when
consistent with height, never a claim of exact floor or window positions.
No façade geometry extends beyond an original edge or height envelope,
and inner courtyard rings have the correct outward wall orientation.
Template cells partition coplanar original wall area; they **replace** wall
faces, not overlay them. No wall is opened, no collision changes,
protrusions, actual door placement or storefront imagery. Neutral
procedural shading/edge cues stay on original flat caps (with existing
holes), not invented roof volumes.

44,875 parts have detailed procedural partitions; 278 keep plain
original-scale facade/roof recipes (76 estimated-height, 199 short or
plain category, 3 short edge/budget). 15 retain unchanged original
fallback: 7 invalid outlines (4 invalid rings, 3 invalid hole placements)
and 8 touching the fictional parcel/approach. 45,161 footprints passed
integer self-intersection, duplicate vertex, nonzero area, and hole
containment/non-overlap checks. No geometry outside original mapped parts
or new road/parcel geometry. Exact preexisting three measured roof
patches are **referenced**, not duplicated: use the prior exact patch
replacement for matching tile/BIN/tuple only, never overlay the original
full cap. 45,150 parts retain original flat caps and 15 unchanged
fallbacks. M4 optional extra historical windows was intentionally not
taken: the defined M1 area yielded zero additional support-qualified roofs;
there is no need to spend more raw range budget or imply new roof truth.
All other roofs remain flat approximate original massing. No additional
survey claim is made.

Actual compressed generic assets: **3,604,621 bytes**, largest tile
**52,202 bytes** (<128 KiB). Retained compressed public source pages plus
evidence: 1,411,746 bytes. With coverage manifest and templates, the
offline data total is 5,278,821 bytes before the small M1/checkpoint files
(<10 MB). Full coverage manifest SHA-256
`76fd3739187d1e20114ce0b4b3e5c3acb3f68cb592e674b22ba2673ba3654781`.
Geometry recipes are bounded at 256 detailed cells and 40 represented
bands per building with 16 bays maximum per edge. Total theoretical
facade triangles if one materialized every part at once:
LOD0 121,526,996; LOD1 18,003,604; LOD2 778,740. **Never instantiate all
LOD0/1**; use only near-field, capped streaming and appropriate tiered
budgets in primary runtime integration. Actual memory/FPS/visuals are
not measured by these offline totals.

## Reproducibility and verification

Use retained source pages, no re-fetch. For a fresh output folder, use
the Python standard library for M2/M3 plus previously restored requests
for optional source acquisition. M1 needs earlier pinned LiDAR packages.
Run batches separately to preserve intermediate tile checkpoints; every
batch generates each tile twice, checks byte equality, and saves an
exact batch hash and tile IDs/counts. A second independent run with
different batch sizes (12 then 32 versus 64) generated byte-identical
15 output packs, manifest and template file. Full readback independently
reassociated metadata, retested footprint validity and recipe geometry,
verified every part fingerprint, compressed/decompressed hash and
per-tile/global counter. 42 tests total (26 previous, 4 M1, 12 full-area),
including synthetic duplicate/missing/conflict, invalid/hole/winding,
partition, nonfinite/degenerate and bounded recipe checks, source drift,
actual representative facade mesh generation across profiles and all 334
canonical tile decodes. Reproduction:

```sh
for start in 0 64 128 192 256 320; do
  python scripts/nyc-manhattan-building-detail/generate.py --root . --source offline/nyc-building-detail/source-metadata --batches /tmp/nyc-detail-batches --output /tmp/nyc-detail-result --start "$start" --count 64
done
python scripts/nyc-manhattan-building-detail/generate.py --root . --source offline/nyc-building-detail/source-metadata --batches /tmp/nyc-detail-batches --output /tmp/nyc-detail-result --assemble --verify
cmp /tmp/nyc-detail-result/coverage-manifest.json offline/nyc-building-detail/coverage-manifest.json
python -m unittest discover -s scripts/nyc-manhattan-building-detail -p test_pipeline.py -v
```

This completes the **offline** assignment only. Runtime loader,
camera/screenshots, lighting, mobile browser performance, integration,
visual evaluation, and deployment remain primary's responsibility.
