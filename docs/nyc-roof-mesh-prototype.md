# Real roof surface prototype: Charles Street neighbourhood

**Offline research asset only.** Three current official building footprints
were matched to coherent 2017 aerial LiDAR returns near the fictional mansion.
This is a partial roof-surface mesh, not a closed building, modern survey,
photorealistic rendering, or reconstructed façade. No mansion, city renderer,
configuration, runtime assets, or deployment changed. Holes are intentional:
no measured support means no triangle.

## Provenance and bounds

- NOAA Digital Coast [InPort 64728](https://www.fisheries.noaa.gov/inport/item/64728),
  NYC topographic/topobathymetric acquisition 3 May–26 July 2017 (NYC
  DOITT/NOAA OCM). Data access is unrestricted; the metadata cautions that
  conditions may have changed and against critical reliance. The source
  [COPC tile](https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/laz/geoid18/9306/20170504_980205.copc.laz)
  is the same ETag-verified tile from [the previous study](nyc-roof-data.md).
  The actual LAS header has NAD83(2011) UTM 18N (EPSG:6347) plus NAVD88
  height in metres (EPSG:5703, GEOID18 distribution).
- NYC OTI [BUILDING dataset 5zhs-2jue](https://data.cityofnewyork.us/City-Government/Building-Footprints/5zhs-2jue)
  and [official feature metadata](https://github.com/CityOfNewYork/nyc-geo-metadata/blob/main/Metadata/Metadata_BuildingFootprints.md).
  Public GeoJSON snapshot retrieved 2026-12-26, source rows updated
  2026-12-21 03:00:10 UTC, 143 intersecting records, 98,704 decoded bytes,
  SHA-256 `f2adfa43b568f1728f6dd4e63a8ba2dd8c7c6941ab37e07a822852a976bfa4c7`.
  The catalogue identifies individual feature edit dates, not a guaranteed
  rooftop measurement date. It describes roof height relative to base,
  ground elevation in feet (modern sources generally NAVD88), and
  photogrammetric horizontal accuracy around ±2 ft. The city
  [open data policies](https://cityofnewyork.github.io/opendatatsm/publicpolicies.html)
  provide public use with source/version/changes, agency conditions and
  as-is limitations. Credits: NYC OTI and NOAA OCM/NYC DOITT, not a separate
  CC0 assertion.
- Square in source UTM: easting 583653–583903, northing 4509634–4509884
  (250 × 250 m). GeoJSON query bounding rectangle (lon/lat):
  west -74.00932176, south 40.73336946, east -74.00632800, north 40.73564674.
  The game uses WGS84 UTM (EPSG:32618); scene x=easting−580000,
  z=4512000−northing. PROJ reports a 2 m datum-transform accuracy;
  keep NAVD88 y separate from the runtime's interpolated terrain.
  Ground-class medians near each building were compared to the published
  base, not used to shift roofs. The sample's largest difference is 0.749 m;
  survey and model datum/epoch must still be reconciled for integration.

The preview embeds only the selected public footprints and derived triangle
data, per-record hashes, IDs, construction/feature dates and aggregate support
statistics. No private records, public address strings, full footprint
snapshot or raw cloud is committed.

## Conservative extraction

Only photogrammetric ordinary buildings recorded as completed before 2017,
with valid single-polygon geometry and known base/height, are eligible.
Construction-year estimates for old buildings are imprecise; a current
footprint plus historical LiDAR is not evidence of unchanged roof today.
The game's exact rotated 36 × 42 m fictional parcel *and* entrance polygon
are reproduced from its pinned city source. A 2.75 m buffer excludes any
intersecting footprint, and all accepted roof support lies ≥2.75 m inside
its footprint. This is a conservative horizontal alignment guard, not a
claim of survey accuracy. Ground class 2 must provide ≥20 nearby points
and have median base discrepancy ≤2 m.

Class 1 alone is not a roof classification. Use only finite, non-withheld,
single first returns in the inset and plausible official height band. Reject
a 2 m cell with fewer than six returns or 10–90 percentile spread >0.85 m.
A robust single plane requires ≥12 cells, ≥65% support, ≤0.4 m residual per
accepted cell, ≤0.25 m RMS, slope ≤0.35, and median within 4 m of official
roof-top estimate. This suppresses vegetation/multiple echoes, gross
outliers, unstable roof edges and unsupported levels; it cannot prove every
surviving single return is a building material.

Mesh vertices sit at cell centres with measured-return **medians** (derived
estimates, not individual surveyed point coordinates). Triangulate only
complete supported grid quads with bounded height step and polygon coverage.
All faces wind toward +Y, are finite/non-degenerate, and do not overlap.
The 4 m LOD is a strict subset supported by all intermediate 2 m quads, so
it cannot bridge a fine-level gap. No extrapolation to the footprint edge or
attempt to invent chimneys, roof detail or facades. Keep the existing roof
fallback for uncovered area and separately review how a future renderer
would avoid double surfaces.

## Actual extraction and structural evidence

27 records passed the initial eligibility gates; three passed the geometry
and ground-support gates. Selection is deterministic nearest-to-insertion,
then DOITT_ID, refusing overlaps. Both complete real COPC extractions each
read 11,742,006 bytes in 11 verified ranges and 774,706 decoded candidate
source points before footprint/validity filtering (including boundary
rounding); combined with the local bounded footprint snapshot <20 MB per
run. Two executions generated byte-identical compact JSON, 20,073 bytes
(SHA-256 `5c3a15665f1f4116fe8ec743f2b3e87d9564f2b4994cf7b80e3288a38409db30`).

| DOITT_ID / BIN | Distance from fictional insertion | Eligible returns | Coherent / plane cells | 2m vertices / tris; area | 4m vertices / tris; area | Inset coverage |
| --- | ---: | ---: | ---: | --- | --- | ---: |
| 698069 / 1011862 | 41.291 m | 3040 | 142 / 142 | 137 / 218; 436 m² | 33 / 42; 336 m² | 72.46% |
| 441233 / 1011753 | 58.029 m | 2013 | 69 / 64 | 63 / 84; 168 m² | 15 / 12; 96 m² | 43.97% |
| 814614 / 1011855 | 60.678 m | 1261 | 55 / 55 | 54 / 74; 148 m² | 14 / 12; 96 m² | 65.40% |
| Total | | 6314 | 266 / 261 | 254 / 376; 752 m² | 62 / 66; 528 m² | partial |

| DOITT_ID | NAVD88 2m vertex height range | Ground comparison | Plane residual RMS |
| --- | --- | --- | ---: |
| 698069 | 23.396–23.566 m | 1841 points, +0.280 m | 0.0323 m |
| 441233 | 34.006–34.356 m | 2165 points, −0.085 m | 0.0443 m |
| 814614 | 25.546–26.146 m | 880 points, +0.749 m | 0.1490 m |

The plane residuals measure internal fit coherence, not absolute vertical
accuracy. The coverage denominator is the eroded footprint, not a whole
roof. NOAA's ground-survey accuracy does not establish roof accuracy.
Vertices and triangles have real measured support but represent derived
surfaces. There is no claim to exact current roof detail or renderer
performance.

## Reproduce and review

Use the same isolated dependencies as the first study plus Shapely 2.1.2.
Fetch only this narrow official public query (no credentials):

```sh
curl --fail --location --max-time 45 --max-filesize 2000000 --compressed \
  --get 'https://data.cityofnewyork.us/resource/5zhs-2jue.geojson' \
  --data-urlencode '$select=the_geom,doitt_id,bin,construction_year,feature_code,geom_source,ground_elevation,height_roof,last_edited_date,last_status_type' \
  --data-urlencode "\$where=intersects(the_geom, 'POLYGON ((-74.00932176 40.73336946, -74.00632800 40.73336946, -74.00632800 40.73564674, -74.00932176 40.73564674, -74.00932176 40.73336946))')" \
  --data-urlencode '$limit=500' --data-urlencode '$order=doitt_id' \
  -o /tmp/nyc-footprints.geojson
sha256sum /tmp/nyc-footprints.geojson
python -m venv /tmp/nyc-mesh-env
/tmp/nyc-mesh-env/bin/pip install numpy==2.3.5 laspy==2.6.1 lazrs==0.7.0 pyproj==3.7.2 requests==2.32.5 shapely==2.1.2
cd scripts/nyc-roof-study
/tmp/nyc-mesh-env/bin/python -m unittest -v test_sample.py test_mesh.py
/tmp/nyc-mesh-env/bin/python mesh.py --footprints /tmp/nyc-footprints.geojson --output /tmp/mesh-preview.json
sha256sum /tmp/mesh-preview.json
```

The script fails closed if the current snapshot differs from the pinned
SHA-256. Public records change; review a new snapshot rather than disguising
it as the historical run. The committed preview includes exact selected
geometry for independent offline provenance and structural review. The
COPC range stream reserves ≥2 MB of the 20 MB budget for the footprint
snapshot, caps requests and verifies HTTP content range and ETag. Neither
the raw cloud nor a full COPC download is required.

Sixteen tests (seven existing sample tests and nine mesh tests) pass,
including missing-support coarse-hole rejection, footprint hole clipping,
winding and determinism, steep-cell/outlier rejection, snapshot identity and
real preview geometry/face overlap/LOD subset validation. Two live runs are
byte-identical. No runtime is changed; browser screenshots, game build,
movement, GPU and live deployment were not performed for this offline-only
asset. Primary must independently review and integrate only under its scope.
