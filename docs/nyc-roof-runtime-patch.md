# Offline NYC roof runtime patch (three buildings)

This is a **preparation sidecar**, not a renderer or a survey of current roofs.
It uses the three previously accepted partial 2017 NOAA LiDAR roof surfaces
and the exact building tuples in the existing city tile. Nothing in the game
loads this file yet. No new data was fetched for geometry generation.

## Reproducible inputs and coordinates

- Tile `7,4` in `public/nyc-data/row-+01-00.bin`: existing 428,754-byte pack,
  SHA-256 `2ed5ad348c67aee7fde41b10a3d905e2afe35ade3153b169e47c3e482173e46b`.
  Only the 28,997-byte gzip member at offset 16,757 is decompressed;
  SHA-256 `20ab9d9840bb7c92f3ab39b1aa4575b212bfc50a7c23922262e0497a0302a4a8`.
- Approved `scripts/nyc-roof-study/mesh-preview.json`: SHA-256
  `5c3a15665f1f4116fe8ec743f2b3e87d9564f2b4994cf7b80e3288a38409db30`.
  The exact source dates, rights, CRS, selection, LiDAR survey quality
  and limitations are in [the study](nyc-roof-data.md) and
  [the accepted mesh prototype](nyc-roof-mesh-prototype.md). NOAA 9306 /
  InPort 64728, May–July 2017; public NYC OTI Building Footprints,
  143-record official snapshot last rows update 2026-12-21. NOAA
  horizontal NAD83(2011) / UTM 18N EPSG:6347 was transformed to the
  scene's EPSG:32618 shifted UTM convention. Vertical NAVD88 metres
  (EPSG:5703) are **not** transformed or offset in this exporter.
- Building fingerprints are SHA-256 of the exact compact JSON six-field
  runtime tuple `[heightDm,baseDm,year,BIN,approx,poly]`, with no whitespace.
  Match each BIN once, check DOITT and year (pre-2017), approximate flag
  zero, rounded base and height within 0.051 m of prototype metadata.
  Validate the actual runtime footprint, including any interior rings, not
  the original more detailed OTI outline. Reject any positive-area intrusion
  into the rotated fictional mansion or approach, or selected neighboring
  footprints. No change to collision or the fictional parcel.

## Runtime-ready schema 1

`roof-runtime-patch-preview.json` is 17,803 bytes, SHA-256
`06c290537402e381efceaf962c9157ba828d53a18420d8dc41bf3ad9541d2e07`.
The top level is `schema`, `tileId`, `tileOriginM`, `coordinateSystem`,
`source` (pack/offset/length/source hashes/survey year) and `buildings`.
Each building contains BIN, DOITT ID, exact tuple fingerprint, original
decimetre base/height, year, approx flag, two indexed meshes and projected
areas. Both meshes use vertices `[x,y,z]` and triangle indices. Subtract
3584 from scene x and 2048 from scene z for the tile-local coordinates
(the existing tile group positioning restores these offsets); original
NAVD88 y is retained. All faces wind upward in Three.js's x/y/z frame.

- `measured`: original 2 m LiDAR-derived vertices and **all 376 original
  faces verbatim in index order**; x/z translation only, unchanged Y
  and per-vertex `vertex_support` (count and local height dispersion
  as described in the prototype). These are supported estimates of 2017
  surfaces, not building-detail surveys. No interpolation over missing
  cells or new LoD geometry.
- `fallback`: only existing footprint **minus the union of measured
  triangles**, constrained Delaunay triangulated with holes preserved.
  All fallback vertices have y=(baseDm+heightDm)/10, matching the old flat
  massing cap. No roof-on-roof overlay, extrapolated modern roofs, skirts,
  sidewalls, cornice changes, welding or geometry invented to close height
  discontinuities. A future renderer should replace the original complete
  cap for an exact match, use separate measured and fallback groups, and
  fail back to the original cap if validation fails. Do not load both the
  full original cap and the sidecar. Rendering, collision, mobile budget,
  height seams and material/visual evaluation remain primary review work.

| BIN / DOITT | Exact footprint m² | Supported m² (vertices / tris) | Flat remainder m² (vertices / tris) | Existing cap Y / measured Y metres |
|---|---:|---:|---:|---:|
| 1011753 / 441233 | 636.990 | 168 (63 / 84) | 468.990 (44 / 44) | 34.1 / 34.006–34.356 |
| 1011855 / 814614 | 440.900 | 148 (54 / 74) | 292.900 (36 / 36) | 26.6 / 25.546–26.146 |
| 1011862 / 698069 | 900.045 | 436 (137 / 218) | 464.045 (61 / 61) | 23.7 / 23.396–23.566 |
| **Total** | **1977.935** | **752 (254 / 376)** | **1225.935 (141 / 141)** | |

The uncovered flat massing is an approximation, not measured geometry;
these coverage areas use the exact simplified **runtime** footprints, not
the inset fractions in the upstream study. Height differences may make
visible discontinuities (especially BIN 1011855); do not hide these by
inventing vertical surfaces. GEOS checks validity, whole-face containment,
overlap (floating area tolerance 1e-8 m²) and footprint area conservation
(max(1e-5 m², 1e-7 × footprint area)). No overlap or out-of-footprint area
was detected. Every original supported face remains a 2 m grid triangle.

## Run offline

Python 3 and local GEOS C library with constrained Delaunay triangulation
(GEOS 3.10+, verified with 3.13.1). No Python package downloads, external
network, or browser dependencies. The exporter uses the system GEOS C
ABI, with explicit geometry ownership and context cleanup. Tested bytes
are pinned; a different GEOS version may pick different triangulation
diagonals. The deterministic expected-output test detects any drift rather
than silently replacing the accepted sidecar.

From repository root:

```sh
python scripts/nyc-roof-study/export_runtime_patch.py public/nyc-data/row-+01-00.bin scripts/nyc-roof-study/mesh-preview.json /tmp/roof-runtime-patch.json
cmp /tmp/roof-runtime-patch.json scripts/nyc-roof-study/roof-runtime-patch-preview.json
python -m unittest discover -s scripts/nyc-roof-study -p test_runtime_patch.py -v
```

Ten offline tests pass, including two deterministic generations, exact
matched faces and support, drift, missing/duplicate/altered identities,
synthetic hole containment, unsupported/index/winding/nonfinite/overlap
rejection and area conservation. Two separate CLI invocations also
produced byte-identical output. No game/runtime edits, screenshots,
performance or device evidence are claimed; this is an offline change.
