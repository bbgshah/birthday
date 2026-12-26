# Verification index

This is a task-specific starting point, not a 500-item completion claim.
Start with the exact current main commit and matching bake receipt. Follow
only the row relevant to the task. Read the owning source, its focused tests,
then run the applicable actual browser fixture and production build. The
roadmap is a backlog; the number of tests is not the number of completed
roadmap items.

| Area | Native source / entry point | Key verification |
|---|---|---|
| Renderer startup and recovery | `src/rooms/runtime.ts`, `renderer-recovery.ts`, `canvas-mount.ts`, `annex-visibility.ts`, `interaction-warmup.ts` | `tests/renderer-lifecycle.test.mjs`, `canvas-mount.test.mjs`, `annex-visibility.test.mjs`; `scripts/check-world-regression.py` |
| Baked light and reflections | `scripts/bake-lighting.mjs`, `compile-light-probes.ts`, `bake-reflections.ts`, `src/rooms/mansion/light-probes.ts`, `reflection-probes.ts` | `node scripts/bake-receipt.mjs --verify`; `node scripts/check-campus-probes.mjs` (also `--mobile`); `docs/resumable-bake.md` |
| Cinema, gallery and virtual AV | `src/rooms/auditorium`, `src/audio.ts`, `src/net.ts` | `scripts/check-gallery-material-view.mjs`, `check-plant-pbr.mjs`, `check-studio-light.mjs`; `docs/gallery-pbr.md` |
| Phone, touch and privacy | `src/phone.ts`, `phoneos.ts`, `phone-input.ts`, `phone-snapshot.ts`, `src/rooms/pocket.ts` | `scripts/check-phone-edge-privacy.mjs`, `check-phone-haptics.mjs`, `check-phone-capture.mjs`; public mirror and epoch tests |
| Multiplayer and media | `src/net.ts`, `party-state.ts`, `party-drive-recovery.ts`, `party-avatars.ts`, `avatar-motion.ts` | `node scripts/check-party-mesh.mjs` (also `--mobile`); `check-avatar-actor.mjs`, `check-terrace-shared.mjs` |
| Campus rooms | `src/rooms/mansion/campus-layout.ts`, `index.ts`, native room builders and layout modules | `docs/campus.md`, `docs/chef-kitchen.md`; `scripts/check-{campus,fitness,spa,arcade,reception-room,art-gallery,workshop,cinema-terrace,quiet-garden,chef-kitchen}.mjs` |
| Navigation, photos and saved position | `src/house.ts`, `house-map-model.ts`, `src/rooms/{photo-mode,resume-position}.ts` | `tests/{world-verification-fixtures,save-resume,photo-mode,exploration-model}.test.mjs`; `docs/save-resume.md`, `docs/photo-mode.md` |
| Daylight and materials | `src/rooms/mansion/{lighting,curtains,window-daylight-node,decorative-glass}.ts` | `scripts/check-window-daylight.mjs`, `check-decorative-optics.mjs`; `docs/estate-visual-bake.md` |

## Verified release checkpoints

These are examples of verified main commits, not an exhaustive change log.
Inspect subsequent main commits before modifying a module.

- `86a4817` native Speaker Gallery loading repair; `949c9ee` dielectric glazing.
- `4821663` synchronized cinema lighting scenes; `372ad63` spatial remote footsteps and weather audio.
- `af42f8a` actual isolated WebGL photo capture and local album; `2ad7ba5` context-free renderer recovery slot.
- `6dc10e9` dynamic gallery-local PBR finishes; `1be99eb` controlled three-peer media recovery.
- `71379f5` exposure-aware tone and bounded bloom; `7e1806c` studio compact glossy parallax.
- `8729c7c` seven-room campus, matching 53 outputs and eight-circuit actual WebGL chart.
- `38a3d65` native avatar joint motion; `e529ad6` one-hand phone and mirror privacy.
- `0c8d760` bounded native SDR desktop idle shader hints; `dbba05d` first-view culling.
- `16891fd` native procedural observatory chart; `fba78fc` saved-position validation.
- `8740db5` read-only opt-in terrace party picture; `f4b622d` aperture-aware diffuse daylight.
- `1ea31bc` local handset haptic preferences; `f062755` quiet garden, decorative glassware, velvet, material-sensitive indirect lighting, and matched 55 output bake.

## Acceptance and limitations

No isolated shader or mocked browser vibration test proves physical iOS,
Android or desktop GPU performance. The whole-world Android-UA software
run with first-view culling reached campus and completed advancing frame
samples but timed out at the separately requested screenshot. Do not
extrapolate its frame rate to hardware. For actual gameplay acceptance,
run the route regression on the target device/browser with a verified local
origin or approved production access, record the real backend and quality,
cold and warm routes, frame and memory distributions, and recovery events.
The world regression fixture reports an explicit failed stage and bounded
diagnostics rather than treating a missed screenshot as a passed screenshot.

Use direct local installed `tsc` and Vite when package metadata networks
are unavailable. Never require a new install or external fetch merely to
run an existing local test. Do not regenerate unrelated assets for a
runtime-only edit; compare exact output hashes and update receipt provenance
only after demonstrating the rendering/bake conditions are unchanged.

The matched estate release `f062755` subsequently passed the complete
cold quiet-garden restore using Android-UA Chromium / software WebGL2,
Low quality, 460×320 viewport, DPR 2, three stationary timing samples,
without requesting a screenshot. It reached the correct room at
[47,1.6,64.3], advanced to draw serial 180 and reported zero renderer
recoveries. Ready time was 57,796 ms and median software FPS was 10;
the 30 FPS hardware goal was not met in this software test. Treat draw
counter samples reported as zero as unavailable for performance
comparison. This is whole-world route functional evidence, not physical
device performance acceptance.

The independent electrical and moving sealed lift capture release
`6abb016` appends two compact/HD rows while preserving all prior 22
compact atlas rows pixel-identical. The actual regional
`scripts/check-routing-reflection.ts` fixture verified desktop and
Android-UA local capture routing, moving projection, and open-door
restoration. See `docs/reflections.md` for the capture contract.
