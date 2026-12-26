# Verification and performance workflow

## Release gates

Use the existing npm workflow, generated-asset receipt and visual checks together. A passing model test alone does not prove that a phone has enough GPU memory or that a real camera view is correct.

```sh
npm ci
npm test
node scripts/source-audit.mjs --assert-safe-textures --graph /tmp/birthday-source-graph.json
node scripts/bake-receipt.mjs --verify
npm run build
node scripts/build-size-report.mjs --dist dist --out /tmp/birthday-build-size.json
```

Run the full lighting/reflection bake after relevant procedural-source changes and validate its receipt before release. See [lighting and reflection bake](../README.md#lighting-and-reflection-bake), [reflection captures](reflections.md), and the receipt script. The source audit reports static and literal lazy dependencies, potentially unsafe `TextureLoader.load().needsUpdate` patterns, and unreachable *candidates*. It is a token-level review aid, not a proof of module liveness or arbitrary alias/data-flow correctness. Confirm dynamic loads, workers, test entry points and Vite transformations before removing any module. Use the ready-image sampler helper rather than versioning pending loader images.

The build-size report measures uncompressed and gzip JS/CSS chunks from an already generated `dist`. Compare a reviewed previous build with:

```sh
node scripts/build-size-report.mjs --dist dist --baseline /path/to/approved-build.json --out /tmp/current-build.json --fail
```

The default comparison allows 15% plus 16 KiB for aggregate compressed and largest-chunk metrics. Tune the threshold to the project's measured variance; this is a regression signal, not an arbitrary maximum chunk size.

## Browser world regression

Install Python Playwright and Pillow in a suitable development environment. Configure Chromium with `BIRTHDAY_CHROME=/absolute/path/to/chromium` or use Playwright's installed Chromium. Start Vite yourself on a loopback port, then run the test from another terminal:

```sh
npm run dev -- --host 127.0.0.1 --port 4296 --strictPort
python scripts/check-world-regression.py --url http://127.0.0.1:4296 --profile android --backend webgl2 --quality low --output /tmp/world-android --screenshots
```

The runner never targets a deployed page, uses a fresh disposable context and synthetic saved game for each case, and blocks external requests. The default smoke checks foyer, L2 and auditorium; pass `--all` for every fixture, or `--rooms L1,koi,speaker-gallery` for selected routes. `--mode cold` checks saved-position restoration; `--mode warm` starts on the opposite side of each entrance and then enters with the shipped keyboard movement, collision and shared-door controls. The gallery is always entered through its service door because the game intentionally does not save player locations there. Every current room registry entry has a fixture; adding a new registered room requires another route. Route fixtures are versioned in `scripts/world-regression-cases.json` and their bounds/headings have a pure test.

Cold means a fresh browser context, not a physically cold GPU. Warm means an assembled world entered through the gameplay path, not a network-cache claim (Playwright interception disables HTTP caching). Software Chromium can run too slowly for the game's stalled-frame walking guard. For **functional** navigation checks only, `--simulated-walk-clock` advances movement timestamps by at most 100 ms per callback; it is disabled before stationary frame metrics. Do not use that option as evidence of movement responsiveness or real-hardware FPS.

The report records scene/backend type, actual buffer dimensions and tone/update path, median FPS and CPU preparation/submission, optional hardware GPU timestamp samples, worst frame/queue age, draws/triangles, tracked textures/geometry, estimated attachment bytes, and recovery counts. Queue delay is not GPU render time; texture and attachment counters are estimates, not complete driver memory. Mobile's 30 FPS and desktop's 60 FPS are reported as targets, not software-renderer requirements.

Run matching profiles separately to avoid labeling fallback rendering as native:

```sh
python scripts/check-world-regression.py --all --profile desktop --backend webgl2 --quality high --output /tmp/world-webgl --screenshots
python scripts/check-world-regression.py --all --profile desktop --backend webgpu --quality high --hardware --output /tmp/world-webgpu --screenshots
```

The default runner forces SwiftShader. `--hardware` requests the browser's ordinary renderer; verify the actual machine and backend before treating performance as representative. Add `--target-fps 30` or `60` only for the intended hardware/profile. Emulating an iPhone in Chromium does **not** test Safari/Metal or a real iPhone GPU.

For regression comparisons, retain a previously reviewed `world-report.json` and canvas PNGs from the same renderer, viewport, quality, device and fixture. Supply `--baseline path/to/world-report.json --golden-dir path/to/reviewed-images` and a **different** `--output` directory. The tool keeps the golden files untouched. By default it compares matching room/mode metrics using a 20% relative tolerance with small per-metric slack, and compares same-size canvas images with a 24-level pixel threshold, mean RGB difference ≤8 and changed-pixel fraction ≤8%. Treat differences as review candidates; procedural scene changes, GPU shader implementations and browser rendering can legitimately change images. Approve a new baseline only after reviewing the actual difference. The screenshots capture the game canvas, not private phone or party UI.

## Targeted device and renderer checks

Run one Vite-based check at a time; do not run several competing browser/bake servers in the same checkout.

- `python scripts/check-renderer-recovery.py`: real WebGL context loss while a synthetic handset is open; verifies a replacement canvas, preserved room position and phone lifecycle after rotation. `BIRTHDAY_TEST_GPU=1` injects a native queue rejection, **not** a physical device loss.
- `python scripts/check-phone-pull.py` and `node scripts/check-phone-ui.mjs`: actual projected handset open/close/reopen, rotation, lock and Home UI.
- `python scripts/check-shared-app-registry.py`: all lazy shared Phone/TV app modules mount and close in an isolated offline document. External APIs and images are blocked; this is not a service-availability or permission test.
- `node scripts/check-glass-optics.mjs` (also `--mobile`): real architectural panes against bright/dark backgrounds and grazing view.
- `node scripts/check-routing-reflection.mjs`, `check-gallery-material-view.mjs`, `check-hall-light-view.mjs` and `check-studio-light.mjs`: actual room-specific captures, gallery bake compatibility, architectural lighting and control-room circuit values.

Browser-independent tooling tests can run individually:

```sh
python scripts/test_world_regression_tools.py
node --experimental-strip-types --test tests/world-verification-fixtures.test.mjs tests/source-audit.test.mjs tests/build-size-report.test.mjs tests/gallery-bake-integrity.test.mjs
```

## Real-device manual acceptance

Repeat these on an actual Safari iPhone/iPad, Android Chrome, a desktop with native WebGPU, and a desktop forced to WebGL2. Record device class, browser/backend, quality, observed failures and aggregate frame metrics only; do not collect account names, PINs, media URLs or personal media.

1. Cold start, leave the tab hidden for 30 seconds, return, rotate, and reopen the handset repeatedly.
2. Walk ground → upper gallery → a suite → lift → basement; enter and leave Speaker Gallery and L1. Observe the actual room, collisions, glass orientation and load/recovery labels; the gallery must report baked lighting `file`.
3. Sit, open the PC/TV/Home Hub and phone, rotate on mobile, close, stand, and repeat. Test keyboard/controller and reduced-motion settings.
4. In auditorium, switch hall/master/studio breakers, play or pause user-authorized local content, change fit/crop, enter control room/gallery and return. Check that previews retain last good frame during a seek and inactive hardware displays remain black.
5. Run a two-player private test party with synthetic accounts and non-sensitive media. Check door/lift/breaker state, reconnect, seat contention, and hidden phone mirroring; never expect the public remote handset to reveal a PIN.
6. Record frame metrics and screenshots at the same room viewpoints and quality. Repeat after 10 minutes of walking and device use; compare backend, resource growth and recovery latency. A software-emulated pass cannot replace this thermal/memory soak.

## Recovery/error catalog

| Visible symptom | First action |
| --- | --- |
| “Restoring the room…” or “Using WebGL 2 compatibility mode.” | Give recovery time without repeatedly reloading. If the room returns, keep exploring at the selected fallback; lower graphics quality if it recurs. |
| “Graphics reset. Retrying in 15 seconds…” | Wait for the bounded retry. If it repeatedly fails, restart in a compatible browser and lower the graphics preset. |
| “The 3D renderer could not start. Reload in a WebGPU or WebGL 2 browser.” | Close GPU-heavy tabs and verify hardware acceleration/browser support before retrying. |
| “Loading L1…” or “L1 · retrying” | Wait on the landing; the room attaches only after loading. Return to the lift if loading remains unavailable. |
| Gallery door remains shut while room loads | Wait for the speaker gallery to become ready; do not force crossing a closed leaf. Verify network availability. |
| Media unavailable, no signal, or unsupported decoder | Re-select a browser-supported authorized local file, check the correct source/rack power and the Server permission if applicable. Do not treat missing media as a graphics failure. |
| App “Couldn't open this app.” or offline preview | Retry the app once after connection recovers; other local game systems can continue. |

A reproducible report with the room name, backend, quality, error category and `Room.graphicsDiagnostics()` is more useful than a raw console dump containing private URLs or messages.

## Asset provenance and targeted capture recreation

Use descriptive lower-case kebab-case names: room/object, texture role, and detail tier when applicable (for example `mansion-reflections-studio-compact.png` and `mansion-reflections-studio-hd.png`). Generated probe, reflection and gallery files belong in the existing bake workflow and receipt. Maintain source attribution and license terms for any newly added third-party asset; original procedural assets should identify their generator. Existing assets whose provenance is unclear require review before redistribution or reuse. Do not infer permission from a file's presence. Keep user-selected media, local photos and private files outside generated assets and diagnostic output.

On a fresh checkout, install the locked Node dependencies, make Chromium available, and use the documented compiler for the affected payload:

- For a **gallery-only** material capture: `node scripts/bake-gallery-reflection.mjs`. Add `--geometry` when its vertices/LOD stream change; this preserves unrelated mansion probe bytes.
- For a **studio fixture-only** iteration: `node scripts/bake-probe-layers.mjs studioCeiling,studioStrip`. Re-capture reflections as appropriate.
- For ordinary mansion/cinema reflection changes, use `node scripts/bake-lighting.mjs` and the verification commands in [reflections](reflections.md); the current full compiler regenerates the matching rows together. Do not hand-edit one PNG or claim a selective capture unsupported by the compiler.

A final full bake and source/output receipt remain the release gate after procedural geometry or lighting changes. Do not mark a roadmap item verified merely because a script exists. Record actual browser/device outcomes separately from pure-tool tests in the main-branch release summary.
