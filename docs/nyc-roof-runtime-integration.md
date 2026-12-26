# Runtime integration of three survey-supported NYC roof patches

This bounded candidate embeds the existing offline study sidecar
`scripts/nyc-roof-study/roof-runtime-patch-preview.json` as a static import,
not a second copied asset or a runtime map request. See the [offline
exporter](nyc-roof-runtime-patch.md) and [2017 mesh study](nyc-roof-mesh-prototype.md)
for source terms, dates, confidence and detailed geometry validation.

Only tile `7,4` has these three partial roofs. The normal range loader verifies
its already-fetched compressed member against the pinned SHA-256 and validates
the three exact runtime building tuples by BIN, heights, year, approximation
flag and compact tuple SHA-256. All patches fail closed to the original flat
caps if a fingerprint, identity, manifest range, crypto API or mesh structure
is unavailable or mismatched. No additional archive fetch or persistent
cache is introduced.

For the three exact matches, the existing roof geometry batch uses the 376
accepted LiDAR-supported triangles and 141 uncovered flat-cap fallback
triangles, instead of the original complete caps. Both retain the shared roof
material, existing texture UV scale and tile-local metric coordinates. Other
buildings, walls, cornices, collisions, land, roads, trees and mansion
geometry are untouched. The fallback is approximate and some visible height
seams are possible; do not invent modern roof detail or hide discrepancies
with additional surveyed-looking surfaces. The data is derived from a 2017
survey, not a new survey, modern exact roof model or photographic façade.

Regression tests check provenance, exact matching/fail-closed behavior,
unchanged tile records, expected triangle multiset (original matching caps
removed, accepted measured and fallback faces added), same roof batch and
identical non-roof geometry. A browser/device visual acceptance is still
required separately from these geometry tests before publication.
