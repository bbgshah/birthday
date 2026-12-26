# Manhattan infrastructure review · v1

**Offline only.** Base `bf0ead4b1171834dcc65f8614f4284aa3c3ad4f6` on pidailey/birthday.
The proposed packs are outside public and the Vite dependency graph. No route is enabled.
The geometry describes historical evidence and physical clearance candidates. Public access,
crossing permission, signals, barriers, closures, wheelchair suitability and current safety remain unknown.

[Coverage and discrepancies](../offline/nyc-infrastructure/v1/coverage.json) ·
[Source URLs, byte counts and SHA-256](../offline/nyc-infrastructure/sources.json) ·
[Range index](../offline/nyc-infrastructure/v1/index.json) ·
[2017 sample summaries](../offline/nyc-infrastructure/lidar.json)

![Charles Street clearance and sidewalk comparison](../offline/nyc-infrastructure/v1/gate.svg)

## Findings and priorities

1. **Repair continuity at the gate, then replace inferred paving locally.** The fictional lot
   was cut from real footprints. At estate (18, 28.18), the default 0.32 m collision radius
   catches a self-intersecting fragment of BIN 1011845. The offset return via (17, 30)
   and (17, 28) clears the existing directional trigger. The spawn sits in an OTI
   right-of-way sidewalk, 2.442 m from the planimetric roadbed. CSCL physical ID 643
   gives 24 ft of pavement. DCP reports mapped width "50" on Charles Street. Preserve
   that separate text field, including ranges elsewhere. Neither a road buffer nor half
   the difference defines a sidewalk. Within the 160 × 110 m plate, sidewalk area is
   2,730.4 m² mapped versus 1,643.0 m² inferred. Intersection over union is 0.3622
   for sidewalks and 0.8377 for roadbeds. Grid height at spawn is 5.417 m versus
   4.9 m on the approach. The replay observes an abrupt >0.4 m step exiting either way.
   Resolve the transition before adopting any route. No change to controls or entry here.
2. **Prioritize curb geometry and junction evidence.** The two same-block traces run
   54.49 m toward Washington and 43.07 m toward Greenwich. They end 0.15 and 0.30 m
   from DOT points 258627 and 256987. Search is limited to the single mapped ROW polygon,
   land plus the existing apron, excluding buildings, lot, hydrography and roadbed. A
   0.5 m four-neighbour search uses 0.36 m inset and visibility shortcuts. Final cm
   polylines pass a 0.34 m swept buffer and 5 cm game replay. A ramp alone cannot
   establish an opposite curb connection. Collect paired crossings and signal evidence
   before extending the block. No inferred shortcuts through interiors.
3. **Review grade separation and waterfront first on longer walks.** 441 named
   park path pieces total 15,028.1 m across five park property IDs. These are separate
   components, including 12 in Central Park and two in Carl Schurz Park. Require
   constructed CSCL kind 6, ground levels, explicit endpoints, no nonped value,
   a named path or reservoir loop and a 0.35 m corridor inside both the property
   and game park, clear of known hazards and all buffered game bridge surfaces.
   Unknown nonped semantics prevent a positive access decision. M144 East River Park
   has a self-intersecting source ring and is quarantined. WPAA points alone cannot
   open private waterfront parcels. Verify remaining shore gaps before connecting them.
4. **Hold bridge travel.** 49 Brooklyn Bridge pedestrian-labelled CSCL records form
   one source component with three terminal nodes. The Manhattan filter has 34 records.
   The full network including spurs is 2,533.81 m, with 1,142.77 m beyond a 0.5 m
   buffer of the 1,390.49 m packed bridge lines. Two far ends lack tiles (10,11 and 10,12).
   209.56 m of packed line lies outside the planimetric structure, potentially including
   approaches. No XY footprint contact was found for those packed lines. The game marker
   lies 2.43 m from the mapped pedestrian network. [NYC DOT](https://www.nyc.gov/html/dot/html/infrastructure/brooklyn-bridge.shtml)
   confirms a promenade separate from the bike lane. Clearance above water cannot supply
   deck height. For an adjacent pilot, acquire only the Brooklyn landing corridor after
   confirming owner scope, matching street, land, building, step and ramp sources and a
   continuous independent vertical profile for the correct path. Repeat seam and obstacle
   tests on both sides before considering a borough expansion.

## Audit and confidence

* **Source-backed horizontal evidence.** All 334 v1 cells and 3,688,027 compressed base
  bytes validate against the existing reader. 45,169 credited input buildings produced
  45,168 packed parts. All three historical roof tuples still match, the existing detail
  manifest covers the same tile set and 62,427 tree tuples remain untouched. No duplicate
  building, roof, tree or terrain asset. Only height controls at building bases support
  the existing inverse-distance grid. The game accepts non-null ground outside its
  mansion shell and resident building obstacles, so walkability alone says nothing
  about the public status of yards, driveways or bridge lanes.
* **Derived.** The v1 exporter buffers widths and adds a 2.1 m sidewalk strip for
  selected classes. Among 14,116 CSCL rows it reports 2,253 estimated widths and 502
  omitted non-surface records. Replay of clipping and simplification uniquely identifies
  19,574 of 19,688 packed fragments from 13,526 distinct objects. Max sampled symmetric
  deviation 0.347 m using densified Hausdorff distances, without a survey guarantee.
  Missing or ambiguous matches keep zero IDs and null widths. 236 fragments have repeated
  geometry including reversals. 414 swept centrelines touch building obstacles, 276
  leave local land and 93 meet selected hydrography. These sets overlap and include
  legitimate grade-separated features. 234 of 1,413 bridge fragments meet water or
  leave land. No deck is enabled.
* **Topology.** Exact lon/lat and ordinal level yield 9,221 source nodes, 51 components,
  487 degree-one nodes and 1,053 XY locations with multiple levels across included kinds.
  Three demapped records are excluded. The tile scan flags 81 interior crossing pairs,
  95 distinct endpoint pairs within 0.75 m, and 57 unmatched internal ports. Such pairs
  are review leads. Neither a crossing nor proximity creates a turn. 3,169 object/XY
  border keys occur in two tiles and 60 in one. Exact grid seam disagreements abort.
  The 32 m triangulated grid spans −4.0 to 78.6 m. 1,577 cells and 264 ground
  fragments exceed a 20% grade review threshold. This is a screening choice,
  independent of any legal accessibility standard.
* **Unresolved geometry.** Seven malformed building parts use conservative envelopes.
  Invalid game polygon counts are 745 sidewalk, 250 road, 277 path, 73 park and
  three partial land polygons, including the gate cell. GEOS linework repair is for
  diagnostics only. Count polygon/obstacle pairs above 0.01 m² separately to avoid
  suggesting unique occupied area. The scan finds 1,322 sidewalk, 263 road and
  110 path pairs. Two newly quantized polygons were rejected. Treat affected layers
  as incomplete. Omitted hazards, simplified boundaries, tree pits and private
  permissions cannot be resolved by geometry alone.
* **Controls.** Independent API extractions from the same agencies check the transform
  and packing, with no independent field survey. Three building BIN centroid differences
  are 0.007–0.041 m. Central Park polygon M010 intersects game parks over 94.51%
  of its area after road subtraction. West Village shoreline to game land edge has
  117 vertex/segment samples, median 0.892 m, p95 5.232 m, max 13.245 m. DCP land
  symmetric difference is 4,808 m² including the estate cut. The raw Inwood marker
  falls in a footprint. The game's nearby search can relocate it. Report arrays for
  controls give min, median, p95, max.

### Cross-tile road spot checks

For each raw place marker in main.ts, find the nearest named, constructed type 1
CSCL street in the borough response. Compare distance to the nearest same-name
type 1 line in the marker tile **and eight neighbours**. These checks test the
map transform, not the accuracy of tourism labels. Searching the Times Square
tile alone gives 2.236 m. At the river the nearest qualifying segment is in a
neighbour. Highways and paths were excluded.

| Marker | Street | Physical ID | Source m | Packed m |
| --- | --- | ---: | ---: | ---: |
| Times Square | 7 Ave | 1363 | 1.876 | 1.891 |
| Central Park South | 5 Ave | 1960 | 15.414 | 15.432 |
| Financial District | New St | 96893 | 1.736 | 1.739 |
| Harlem | Adam Clayton Powell Jr Blvd | 19166 | 4.107 | 4.091 |
| Inwood | Broadway | 3058 | 28.295 | 28.304 |
| Hudson riverfront | Charles St | 642 | 58.463 | 58.459 |

## Provenance and limits

Acquired 2026-12-26 UTC. Dataset-specific filters, provider names, row-update
timestamps, response lengths and digests are in the source lock. The XZ archives
concatenate the exact unauthenticated API responses at the listed uncompressed
offsets. Reopen those bytes for reproducibility. Live endpoints can change and
tie order is not guaranteed. Total selected SODA payload 8,308,306 bytes.
No imagery, person records, account data or keys. [NYC Open Data policy](https://opendata.cityofnewyork.us/wp-content/uploads/NYC_OpenData_TechnicalStandardsManual.pdf)
§2.3.3 describes unrestricted public use without licensing requirements.
Observe [City terms](https://www.nyc.gov/home/terms-of-use.page) and agency caveats.
Attribution and modifications are retained here. No separate CC0 claim.

| Source | Coverage and vintage | Meaning and limits |
| --- | --- | --- |
| [OTI CSCL](https://data.cityofnewyork.us/d/inkn-q76z) | Dec 2026 rows, borough 1 and separate Brooklyn Bridge name query | Roadbed vector lines, constructed status 2, paved width in ft × 0.3048, levels relative to 13. No inferred metres from a level or pedestrian grant from null. |
| [DCP mapped centreline](https://data.cityofnewyork.us/d/g6zj-tzgn) | May 2024 rows, 61 local features | Street map context. Planned streets and text width ranges require individual review. |
| [Sidewalk](https://data.cityofnewyork.us/d/52n9-sdep) · [roadbed](https://data.cityofnewyork.us/d/i36f-5ih7) · [transport structures](https://data.cityofnewyork.us/d/r9cu-9r7b) | OTI 2022 update, Apr 2024 publication, 74 sidewalks and 100 roadbeds intersect the West Village window, one Brooklyn Bridge outline | [Capture rules](https://github.com/CityOfNewYork/nyc-planimetrics/blob/main/Capture_Rules.md) allow gap completion and omit small openings. 380000 ROW versus 380010 interior. No claim of exact curb heights. |
| [DOT ramps](https://data.cityofnewyork.us/d/ufzp-rrqu) · [DCP waterfront entrances](https://data.cityofnewyork.us/d/9y58-8zvz) | 240 local points Oct 2021, 29 bounding-box hits Nov 2023 | Context only. Bounding box can include neighbouring boroughs. [Access footprints](https://data.cityofnewyork.us/d/bug9-xeqp) are a future check, zero feature bytes used. |
| [Shore](https://data.cityofnewyork.us/d/59xk-wagz) · [hydrography](https://data.cityofnewyork.us/d/pjs3-c3z5) · [DCP borough](https://data.cityofnewyork.us/d/gthc-hcne) | Apr 2024 OTI layers, Nov 2026 borough land | West Village shoreline, Hudson transect hit, 43 box-contained features including East River and inland waters. Incomplete water mask. Tides and piers can disagree with borough edges. |
| [Parks](https://data.cityofnewyork.us/d/enfh-gkve) · [buildings](https://data.cityofnewyork.us/d/5zhs-2jue) | Dec 2026 rows, 11 property and three BIN controls | Administrative extents and footprint samples. No ownership or open-hours inference. |

SODA coordinate arrays are WGS84 longitude, latitude. Vector positional accuracy
is unverified. Project with EPSG:32618, x = E − 580000, z = 4512000 − N in metres.
Tile origin uses floor division by 512, including negative z. Game rings are local
decimetres. The estate is centred at (3778, 2241), angle atan2(24,112) with
the exact inverse sign conventions from site.ts. Never use Web Mercator widths.

[NYC DoITT / NOAA OCM 2017 topobathy](https://www.fisheries.noaa.gov/inport/item/64728)
covers the five boroughs. Open distribution with historical limitations and no
critical-use assurance. The [GEOID18 metadata](https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/entwine/geoid18/9306/ept.json)
reports EPSG:6347 and NAVD88 heights EPSG:5703. The accepted sample transcript
covers 5,665,876 bytes across four COPC files. This excludes exploratory requests,
headers and catalogues. No full cloud download. Optional sample_lidar.py needs laspy
2.7.0, lazrs 0.8.2 and requests 2.34.2. Run separately in an empty scratch directory.
Each ±55 m window is capped at 90 requests and 4 MB, checked by ETag and Content-Range.
SHA-256 covers ordered ASCII start-end plus LF then response bytes per request.
Readers may choose different ranges. ETags identify entities, not file hashes.

Class 2 query resolution 4.5 m, class 17 at 8 or 2.5 m. These are requested LODs.
Each retained cell stores centre E/N, count and p10/median/p90 centimetres from at
least five non-withheld samples. 30 ground cells at 20 m near the estate show median
game-minus-ground −0.412 m. No datum correction applied to the game. Cross-datum
registration and aggregation introduce additional uncertainty. 52 bridge cells at
10 m range from 13.11 to 41.60 m median NAVD88. Return classes can mix roads and
promenade surfaces. One query had zero qualifying cells. No interpolation across gaps.
[NYC 2010 one-foot DEM](https://data.cityofnewyork.us/d/dpc8-z3jc) and
[USGS 3DEP](https://www.usgs.gov/3d-elevation-program/) are deferred bare-earth
alternatives, zero raster bytes retrieved. Require product-specific date, horizontal
and vertical datum, resolution, licence and transfer cap before selecting tiles.

## Decode and integration handoff

* Use the new index only on demand after an existing tile is resident. Confirm
  index and source-lock hashes before trusting ranges. Tile entries are pack number,
  offset, compressed and decoded sizes, then SHA-256 of each. Require exact
  Content-Range, abort stale requests, limit fallback HTTP 200 to one verified pack
  ≤450,000 bytes. Decode one gzip member with a hard 256,000-byte ceiling. Require
  v1, tile ID, matching compressed base tile SHA-256 and matching centre count.
  The two packs total 537,126 bytes, index 54,279. Largest member 85,018 compressed
  and 207,263 decoded. With two decoded payloads, one whole pack and index, raw
  buffers need at most 1,016,279 bytes under the caps, before JS object, stream
  and parser overhead. Prefer bounded typed arrays. No startup dependency.
* Each edge matches the original centre at the same ordinal. Its tuple is
  `[objectid,part,clip,physicalid,fromLevel,toLevel,pavementMm,flags,peakPermille,start,end]`.
  Source IDs are snapshot-scoped. Multiple physical IDs repeat, so retain object,
  source part, tile and clip. Original tile holds geometry, kind, display width,
  name, park polygons, grid and bridge lines. No second LOD for collision.
  Seam keys combine port with absolute integer dm XY. Positive ports use the
  minimum incident 2 × objectid + end bit at an exact source coordinate and
  level. Negative ports are source-local cuts and multipart joins, accepted only
  in pairs. Zero is disconnected. Never connect by proximity, by label or by XY alone.
* Flags add 1 ambiguous, 2 repeated geometry, 4 footprint proximity, 8 off game
  land, 16 known water, 32 steep or unknown grade, 64 bridge, 128 status and
  256 non-ground or unknown levels. Null grade means no assessment. Zero flags
  still convey no permission. `steep` contains row-major grid cells exceeding
  the threshold on either terrain triangle. The peak calculation splits at grid
  and diagonal boundaries. Elevated deck Y remains unknown.
* `walk`, `road`, `water` are [source array index, rings] with implicit closure,
  holes after shell, alternating local cm. Water uses river then hydro. Clip before
  rounding, no extra simplification. `unknown` lists rejection counts for walk,
  water, road in that order. Points carry layer, row index and cm pair.
  `parkStudy` pairs centre ordinal with property ID. `study_cm` gives local
  traces for 7,4 only. These are diagnostic overlays. On absent, stale, invalid
  or ambiguous evidence retain existing game behavior and withhold new routes.
  Any eventual adoption needs an independent owner review of crossings, grade
  transitions, temporary restrictions and a resident-neighbour collision check.

## Reproduce from repository root

Tested Linux x86-64, CPython 3.12.16, GEOS 3.13.1, PROJ 9.5.1, zlib 1.4 and Node 24.24.
Pin the same stack for binary comparisons. No network in generation or tests after
dependencies are installed. Use two fresh output directories outside the checkout.

```sh
python -m pip install -r scripts/nyc-infrastructure/requirements.txt
export PYTHONDONTWRITEBYTECODE=1
scratch=$(mktemp -d)
python scripts/nyc-infrastructure/build.py "$scratch/a"
PYTHONHASHSEED=909 python scripts/nyc-infrastructure/build.py "$scratch/b"
diff -qr "$scratch/a" "$scratch/b"
diff -qr "$scratch/a" offline/nyc-infrastructure/v1
python -m unittest discover -s scripts/nyc-infrastructure
npm test
npm run build -- --base=./
git diff --check
```

Observed peak offline RSS 264,840 KiB in the measured build. Output coverage SHA-256
`971cb2e52c2c7c11a848d3f252b32179bcc4bcb9e62ac650a76cc710ec108815`.
The coverage file binds the index and SVG. The index binds all compressed and raw
members. The independent JS checks replayed 77,048 park samples at ≤0.2 m and
the offset return and two gate approaches at ≤0.05 m. These checks establish
collision behavior for this snapshot only. No browser performance or current access claim.
