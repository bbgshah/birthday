# Streamed Manhattan façade recipe integration

This runtime uses the accepted [whole-Manhattan offline detail study](nyc-manhattan-building-detail.md) as input to the existing near-street 3D façade renderer, not as a second city or a complete geometry overlay.

The source snapshot covers 334 tiles and 45,168 mapped parts. The JavaScript runtime validator accepts 33,002 qualified procedural records for this iteration, with 12,166 explicit baseline fallbacks (including unknown administrative associations, plain/estimated/invalid/parcel records). The eligibility count is **not** the number of simultaneously rendered buildings or proof of actual façade dimensions. Tax-lot classes and reported floor hints inform plausible window scale and unbranded ground-floor archetypes; actual materials, entrance positions, businesses, tenants and windows remain unknown.

## Streaming and fallback

Vite emits only the original 15 compressed row packs, coverage manifest and shared planar template asset (3,867,075 bytes before HTTP compression). Their content-hashed URLs do not add a network request on startup. Public source pages, Python tools, M1 candidate results and checkpoint remain offline; no duplicate checked-in asset is needed.

CityWorld first presents the current geometry, then requests data only for its bounded close-detail tiles when realistic Auto/Detail is active. At most two active requests on desktop or one on mobile, with a 4 MiB whole-pack LRU when a static host returns HTTP 200 to a Range request. Valid 206 ranges must identify exact member bytes. Manifest/template SHA-256, member compressed and decoded SHA-256, tile ID/count, exact part order/BIN/tuple fingerprint, normalized edge-order and recipe limits must match. Decode and response sizes, timeout, disposal and late tile identity guards prevent an unverified result from replacing already usable geometry. Failure leaves the previous city renderer intact; no real-time source/provider calls, new backend or private data.

Qualified recipes inform existing bounded relief rather than materializing all planar cells or instantiating another wall. Keep the desktop/mobile near-detail radius, edge, cell and triangle budgets; no changes to road, collision, base footprint, estate gate, contact shadows or the three existing historical measured roof replacements. No new LiDAR roof was accepted in the offline study.

## Verification

The standard game suite includes `tests/nyc-detail-sidecars.test.mjs`: whole-map JS validator replay, actual tile tuple/recipe and geometry budgets, missing/unknown/corrupt inputs, hash/range validation, 200 cache reuse and in-flight disposal. `NYC.stats()` reports only aggregate sidecar ready/pending/failed counts, pack bytes, accepted near edges and fallback counts for diagnosis. Browser visual QA is separate from these tests; no hardware FPS, exact current architecture or photorealism is claimed.
