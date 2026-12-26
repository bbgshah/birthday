# NYC facade typology: bounded official-data study

This offline sample is a reference for future *illustrative* facade variation
near the fictional glass Mansion on Charles Street. It is not a survey of
current facade geometry, materials, doors, windows, tenants, occupancy or
storefronts. It does not add or change anything in the runtime, nor does it
assert the existence of a specific shop.

## Source evidence and terms

Two unauthenticated HTTPS data queries on December 26, 2026 (19:15 UTC), both
limited to 101 records (truncation rejected) and smaller than 200 KB per
response. Actual **2 requests, 6,087 response bytes** combined. Public source
fields were projected on the server: no personal addresses, owner names,
tenant names, tax amounts, permits, photos or imagery were requested or
stored. Source response bytes and exact query URLs are embedded in
`scripts/nyc-typology-study/typology-preview.json` to permit offline replay;
the data responses are only the explicitly listed non-personal identifiers
and classification fields.

| Source | Observed version/date | Fields | Actual result |
|---|---|---|---|
| [NYC OTI BUILDING / Building Footprints](https://data.cityofnewyork.us/City-Government/BUILDING/5zhs-2jue), [API](https://data.cityofnewyork.us/resource/5zhs-2jue.json) | HTTP Last-Modified Dec 21, 2026 03:00:09 GMT; record edits in sample 2017–2022 | bin, doitt_id, base_bbl, mappluto_bbl, construction_year, last_status_type, last_edited_date | 20 rows, 3,938 bytes; SHA-256 `24b16c8caf83d2dfb9d3d32ec61218c36e0f69a511ac8f033e7be5e55ea1daf2` |
| [NYC DCP Primary Land Use Tax Lot Output (PLUTO)](https://data.cityofnewyork.us/City-Government/Primary-Land-Use-Tax-Lot-Output-PLUTO-/64uk-42ks), [API](https://data.cityofnewyork.us/resource/64uk-42ks.json) | Every returned version 26v3; HTTP Last-Modified Nov 23, 2026 20:31:37 GMT | bbl, bldgclass, landuse, numbldgs, yearbuilt, version | 19 rows, 2,149 bytes; SHA-256 `c43098072e23f4fc9e9a1824e3cca1b6911c92a045f11d2f82c4c941351a4b4c` |

Both datasets come from NYC Open Data. [Public policies and terms](https://cityofnewyork.github.io/opendatatsm/publicpolicies.html)
describe public reuse without a standalone license requirement under
NYC Administrative Code §23-502(d), subject to NYC.gov and agency terms
and source/version/modification identification; no warranty of accuracy
or fitness is provided. No claim of CC0 or ownership is made.
See [DCP's PLUTO overview/readme](https://s-media.nyc.gov/agencies/dcp/assets/files/pdf/data-tools/bytes/pluto_readme.pdf)
for tax-lot and condominium aggregation limitations (the available document
is August 2026 26v2, not the 26v3 data response), and
[the DCP data dictionary, Appendix D, January 2026 25v4](https://s-media.nyc.gov/agencies/dcp/assets/files/pdf/data-tools/bytes/pluto_datadictionary.pdf#page=53)
for the classification mapping. The [DOF building class reference](https://www.nyc.gov/assets/finance/jump/hlpbldgcode.html)
also describes the underlying codes. We use only the bounded observed
codes (the explicit allowlist in `study.py`); codes outside it remain unknown.
Modifications are selection, deterministic integer identifier normalization,
strict record join and coarse classification. No new geometry is derived.

## Exact game inputs and method

The four read-only files are pinned by Git blob SHA:
`public/nyc-data/manifest.json` 356b74e0b7354d2ed1a96736c9e6e8c1c09afce2;
`public/nyc-data/row-+01-00.bin` 5b706545379039e5fb7e0a65c103a0d5a9c442e9;
`src/nyc/model.ts` 5d1beb730f78cca448367db21d90535087386036;
`docs/nyc-exterior.md` 479c67a09a49d625132328e240d6996474405770.
The tile 7,4 is the existing 512 m tile at x/z origin 3584/2048 in
the scene's metric shifted-UTM coordinates. The 28,997-byte member at
offset 16,757 of the pinned pack has SHA-256
`20ab9d9840bb7c92f3ab39b1aa4575b212bfc50a7c23922262e0497a0302a4a8`.
The pack has SHA-256
`2ed5ad348c67aee7fde41b10a3d905e2afe35ade3153b169e47c3e482173e46b`.
No new coordinate conversion, surveyed elevation or geometry is used;
see [existing scene limitations](nyc-exterior.md).

Rank established, unique Manhattan BINs in the exact tile by the mean of
the simplified outer-ring vertices relative to the fictional site center
from the manifest, stable tie-break by numeric BIN. Select the closest 20
(approx. 22–65 m using this proxy, not exact facade/entrance distance).
For each, require one exact official BIN row, unique DOITT ID,
constructed status and matching tile/footprint year. Require equal
valid base and MapPLUTO BBL, no other sample footprint linked to that
lot, one exact PLUTO row, a reported single building on that lot,
matching year/version, and agreement of building class and land-use
category. The latter is consistency of related administrative data,
not independent confirmation of use. No fuzzy matching, address lookup,
geometry edits, inferred missing values, or choosing one duplicate.

## Observed classifications

**16 of 20** meet the conservative single-building-lot criteria; four
remain unknown.

| Administrative use category (not an observed facade) | Count | Future possible *generic* variation, if independently approved |
|---|---:|---|
| 01 one-/two-family | 7 | Residential-scale bay rhythm; avoid automatic commercial cues. |
| 02 multifamily walk-up | 3 | Generic recurring residential bays, no inferred exact count. |
| 03 multifamily elevator | 1 | Generic repeated residential massing detail; no inferred mechanical features. |
| 04 residential/commercial mixed use | 3 | Neutral adaptable ground-level treatment; no assumption of shop, entrance or signage. |
| 05 commercial/office | 1 | Generic commercial-scale facade treatment; no business or storefront identity. |
| 10 parking | 1 | Neutral utilitarian massing detail; no inferred actual garage opening or access point. |
| Unknown | 4 | Preserve existing generic fallback. |

BIN 1011842, 1080230 and 1080231 have differing base and MapPLUTO BBLs;
the latter two share the same aggregate lot. BIN 1078247 has two
reported buildings on its tax lot. These links are intentionally not
resolved to a building-specific classification. Even accepted records
are only source-backed, unique administrative associations at the
snapshot date, **not current use**, visual observation, per-unit activity
or a ground-truth facade. Do not infer an actual material or color
from B1 or an actual shop from C7/S2/S3 or K1. Tax-lot year consistency
does not establish architectural style or present condition. Confidence
labels describe join quality only, not a numeric probability.

## Offline reproducibility

The preview is 19,142 bytes (below the 30 KB cap), SHA-256
`9fed3ab8226f7684278eb611ed4c2a0a91b7cfa3661dfac48c3cd1284d84b7fd`.
Schema 1 contains the exact tile/game pins, source evidence (including
filtered response text and exact SHA-256), stable BIN/tuple SHA/DOITT and
BBL where verifiable, administrative class/use codes where unambiguous,
selection distance, a non-probabilistic confidence label and rejection reason.
Unknown records have null typology. Runtime consumers must independently
match the tuple hash and preserve generic defaults for absent/unknown or
changed records; no consumer is added here.

From repository root, offline with Python 3 standard library:

```sh
python scripts/nyc-typology-study/study.py --output /tmp/typology-repeat.json
cmp /tmp/typology-repeat.json scripts/nyc-typology-study/typology-preview.json
python -m unittest discover -s scripts/nyc-typology-study -p test_study.py -v
```

Eleven actual tests passed, covering exact game and source pins,
selection stability, source-projection constraints, deterministic replay,
unambiguous synthetic matches, duplicate/missing, changed identifier,
multi-building/unknown, date/version/class conflict and input drift.
Two independent CLI runs produced identical bytes. Only docs and
three offline study files are added. No change to asset packs, runtime,
deployment or mansion; no browser screenshots, FPS or photorealism claim.
