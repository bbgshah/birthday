# Cinema visual review

The detailed cinema pass preserves the authored 42-speaker layout, six seats, frameless curved picture, curtain open/close control, glass guards and walkable floors. It introduces physically scaled upholstery welts/stitches, recessed perforated fixed-speaker faces and retained angled moving-speaker louvers, satin/velvet fibre shading, more accurate curtain pattern UVs and gathering tension, compact amber stair lenses, non-illuminating route plaques, rear ceiling diffusion fins, and a subtly darker traffic-runner section using the existing wool texture. The player-facing speaker and seat positions do not move.

The compact path uses fewer stitch vertices (1,363 rather than 2,589 per chair for the three sewn panels), 1,694 rather than 3,258 dynamic curtain vertices per leaf, and one 64² grille colour tile instead of desktop's 128² colour and relief tiles. No live light, alternate media material, new control channel or screen frame is introduced. Existing hall and studio fixtures continue their baked lighting and breaker behavior.

## Repeatable camera route

`BIRTHDAY_HALL_ROUTE_CHARTS=/tmp/hall-detail node scripts/check-hall-detail-route.mjs` creates a six-view actual WebGL2 visual check. Append `--mobile` to exercise compact geometry. The script builds the real authored auditorium, uses the shipped light probes, and captures the views below. It rejects a blank image and prints measured brightness. Inspect the output PNGs for visible panel seams, grille readability, material response and clipping; the command does not claim photorealism from average luminance alone.

| View | Cinema-local eye / aim (metres) | Verify |
| --- | --- | --- |
| Wide hall | `(-16.2,5,8.6)` / `(-27.8,6.6,4.4)` | Hall balance, ceiling, acoustic grilles, no screen frame |
| Upholstery | `(-19.9,4.59,6.4)` / `(-20.8,3.95,6.05)` | Welt curves, distinct thread, hardware and leather contact |
| Side stair | `(-21.65,4.85,-2.5)` / `(-18.1,5.95,-3.05)` | Small amber lenses, shoe collars, original stairs remain open |
| Screen/curtain | `(-26.5,5.4,5.5)` / `(-32.4,7.9,2.9)` | Continuous curved normals, textile highlights and pleats |
| Piano | `(-24.25,1.55,3.85)` / `(-25,.9,5.5)` | Fan-stair context and untouched piano geometry |
| Dim wayfinding | `(-21.6,4.85,-2.1)` / `(-21.01,4.7,-3.8)` | Route plate legibility with main hall lights off |

The exact route is in `src/rooms/auditorium/hall-camera-route.ts`; developer cameras are not player movement/teleport commands. The unit tests verify sewing bounds, compact detail budgets, perforation texture depth and tiling, full curtain travel and conservative culling, radial screen normals, and all six seat sightlines over the front guard. Actual rendered screenshot validation is a separate step.

Static hall decoration changes alter the cinema/studio reflection captures, so regenerate those rows and their combined atlas as part of the next coordinated reflection bake. No fixture position/intensity, collision occluder or gallery vertex order was modified by this pass; the existing light-probe data model does not need a new layer for these details.
