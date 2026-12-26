# West Village roof geometry feasibility study

Study only; no change to the NYC renderer, asset packs, existing mansion or
deployment. The mansion is fictional. Its mapped centre is from the existing
public game source, not a real mansion or private person's address.

## Recommendation

Start with NOAA's bounded 2017 COPC point cloud. It is downloadable with HTTP
range requests and the sample below has been extracted successfully. Use the
official 2014 DCP district geometry as a complementary roof-shell source if
its local model alignment and elevations can be confirmed; neither is current
photogrammetry or a guarantee of exact present-day rooftop equipment.

### NOAA Digital Coast: dataset 9306

- [Official source and use conditions (InPort 64728)](https://www.fisheries.noaa.gov/inport/item/64728):
  New York City's topographic/topobathymetric acquisition, 3 May–26 July
  2017, covers all five boroughs plus 100 m. The catalogue's west/south/east/north
  envelope is -74.257499, 40.491252, -73.698030, 40.916459. Credit NYC
  Department of Information Technology and Telecommunications / NOAA Office
  for Coastal Management. No access restriction is stated; the use conditions
  warn of changes since acquisition and limitations for critical use. This is
  not a claim of a separate CC0 licence.
- [NOAA bulk index](https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/laz/geoid18/9306/index.html)
  is the authoritative distribution; [EPT metadata](https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/entwine/geoid18/9306/ept.json)
  reports EPSG:6347 NAD83(2011) / UTM 18N and EPSG:5703 NAVD88 metre
  heights. The bulk distribution uses GEOID18 and differs from the catalogue's
  EPSG:6319 geographic ellipsoidal-height record. Do not mix them.
- [XYZ tile index](https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/laz/geoid18/9306/minmax_2017_nyc_topobathy_m9306.csv)
  downloaded 2026-12-26 (336,204 bytes, SHA-256
  `d26973e13f0c34b39bc6670f46f235cac14e35f7359ff10131cad40cdb78c8c3`).
  Its intersecting tile is [20170504_980205.copc.laz](https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/laz/geoid18/9306/20170504_980205.copc.laz).
  The tile index contains Python-style numeric wrappers for some columns; strip
  those as text, never evaluate them. This tile's reported XY bounding box is
  approximately (583149.256, 4509179.694)–(583912.032, 4509949.987).
  HTTP HEAD confirmed 62,866,214 bytes, ETag
  `"b5724365e1c0e084ece1ccbba90f6fe4-8"` and byte-range support. The multipart
  ETag is an entity identifier, not a content SHA-256.
- The classified returns are not a pre-segmented building/roof mesh. Class 1
  encompasses miscellaneous unclassified surfaces (including vegetation);
  class 2 denotes ground. NOAA's quoted non-vegetated ground accuracy of
  0.074 m at 95% confidence describes its ground checks, **not** roof accuracy.
  Bare-earth DEM 9307 is unsuitable as a roof source; it is useful for terrain.

### NYC Department of City Planning district geometry

- [NYC Open Data model by community district](https://data.nyc.gov/City-Government/NYC-3D-Model-by-Community-District/u5j4-zxpn)
  derives from the 2014 aerial survey; DCP published the district/Rhino version
  in 2018 and the catalogue date is not a new survey date. Manhattan Community
  District 02 includes West Village; the city's [official inventory](https://www.nyc.gov/assets/oti/downloads/pdf/reports/open-data-for-all-2020.pdf#page=124)
  lists its [district ZIP](https://www1.nyc.gov/assets/planning/download/zip/data-maps/open-data/nyc-3d-model/nyc_3dmodel_mn02.zip).
- [DCP model metadata](https://www.nyc.gov/assets/planning/download/pdf/data-maps/open-data/nyc-3d-model-metadata.pdf)
  describes separate roof, wall and footprint linework/surface layers; select
  just the roof surfaces. The [underlying OTI metadata](https://github.com/CityOfNewYork/nyc-geo-metadata/blob/main/Metadata/Metadata_3DBuildingModel.md)
  identifies State Plane New York Long Island NAD83, US survey feet
  (EPSG:2263). It is a hybrid of prismatic and more detailed models; smaller
  roof features and some pitched roofs were generalized or omitted. The
  vertical datum and any Rhino origin/unit changes of the district archive
  must be checked from actual file metadata or surveyed control before import;
  this study did **not** download or inspect the district mesh.
- [NYC Open Data public policies](https://cityofnewyork.github.io/opendatatsm/publicpolicies.html)
  allow public data access without a licence requirement, subject to provider
  conditions, attribution, source/version/modification identification and
  as-is disclaimers. Credit DCP Urban Design and original DOITT/OTI survey;
  use the source-specific metadata, not a claim of surveyed modern detail.
  Avoid the entire city-wide 894 MB CityGML or 251 MB multipatch archives for
  this local study.

## Verified bounded extraction

The current city build uses WGS84 UTM 18N (EPSG:32618), x = easting - 580000,
z = 4512000 - northing, all metres. The fictional property centre at
(-74.00782490647022, 40.73450810818671) projects to (583778, 4509759) in EPSG:6347.
The sample is a 250 × 250 m square around it, half-open XY bounds
[583653, 4509634]–[583903, 4509884]. The script uses PROJ with explicit XY order
and transforms horizontally into the game's CRS; the selected NAD83(2011) to
WGS84 operation reports 2 m accuracy, so do not promise centimetre alignment.
Retain the measured NAVD88 Z in metres separately. The game interpolates
terrain from footprint base elevations; reconcile the actual vertical datum
and match ground control before placing a roof, rather than silently shifting
NAVD88 into the current scene.

Two independent ETag-verified HTTP range runs on 2026-12-26 returned
byte-identical JSON (SHA-256
`bc8bed828742a03126d5babaa4477f0725518db6b29b7827ec4026bd9d2f6b40`).
The script does not use paid APIs, accounts or bulk downloads.

| Measurement | Actual result |
| --- | --- |
| Transferred per run | 11,742,006 bytes over 11 HTTP ranges |
| COPC octree requested resolution | 1.0 m |
| Non-withheld finite points in square | 774,669 |
| Class 1 / class 2 | 700,861 / 73,808 |
| Scene x/z envelope, metres | (3653.004, 2116.010)–(3902.994, 2366.000) |
| Observed NAVD88 height range | 0.926–76.236 m |
| Ground class NAVD88 range | 0.926–7.426 m |
| 2 m candidate cells with ≥3 unclassified points | 15,618 |

The 2 m grid contains 90th-percentile **candidate surface** heights; no
building identity or roof polygons are asserted. Foliage, vehicles and
occlusion require a footprint mask and validation. The use of a COPC octree
resolution is not a guarantee of uniform point spacing. Only public-safe
summary metadata and the original study code are checked into this branch;
the downloaded point data, JSON grid, raw archive and generated textures are
not.

## Reproduce

Python 3.12, NumPy 2.3.5, laspy 2.6.1, lazrs 0.7.0, pyproj 3.7.2,
requests 2.32.5. Install into an isolated environment (no repository package
or runtime dependency changes):

```sh
python -m venv /tmp/nyc-roof-study-env
/tmp/nyc-roof-study-env/bin/pip install numpy==2.3.5 laspy==2.6.1 lazrs==0.7.0 pyproj==3.7.2 requests==2.32.5
cd scripts/nyc-roof-study
/tmp/nyc-roof-study-env/bin/python -m unittest -v test_sample.py
/tmp/nyc-roof-study-env/bin/python sample.py --output /tmp/nyc-roof-study-sample.json
sha256sum /tmp/nyc-roof-study-sample.json
```

The remote reader stops if the entity changes, a range is ignored, more than
20 MB of successful data or 250 requests would be needed, or the source CRS
does not match. It does not automatically retry or download the whole
dataset. For offline analysis use `--local /path/to/20170504_980205.copc.laz`
with a previously verified copy; local mode checks size and CRS but cannot
authenticate origin by ETag and labels the result accordingly.

The seven deterministic unit checks cover centre and north/south axes,
candidate-cell filtering/quantile, correct HTTP range response, refusal of
wrong/full ranges, changed entity and request/byte ceilings. The real COPC
extraction was run twice. No runtime city code is modified, so game-specific
rendering or full build is not claimed as tested.

## Next integration (separate task, not implemented)

1. Intersect public building footprints with the bounded surveyed points;
   mask the fictional mansion parcel and remove ground, transient returns,
   trees and edge/occlusion outliers.
2. Fit roof planes only when multiple points support the fit, compare with
   verified DCP roof surfaces where available and keep source/confidence
   provenance per feature. Refuse ambiguous/changed buildings instead of
   inventing surveyed geometry.
3. Reconcile vertical datums against ground controls. Align coordinates with
   existing city and mansion gate; do not displace the fictional house.
4. Encode only local eligible roof shells/details into existing metric tiles,
   preserve old footprint fallback, and measure mobile tile bytes, draw
   calls, memory and visual before/after with real browser/hardware evidence.
   Attribution and survey age stay visible.
