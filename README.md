# the gng house

[Play](https://pidailey.github.io/birthday/) · [Manhattan exterior](docs/nyc-exterior.md) · [Development](#development) · [Verification](#verification)

A first-person glass mansion with five bedrooms (including the original L1), an underground cinema and a walkable Manhattan exterior. Estate watch parties support up to six players. The mansion is a fictional property inserted near Charles and Washington Streets in the West Village; the surrounding city is based on public geographic data.

## Start and explore

- **First visit:** enter your username and party PIN, then complete the original introduction and audio/display setup. Back revises audio without losing the display selection. Reduced motion skips the introduction; returning visits restore saved preferences and a validated position.
- **Controls:** WASD or arrow keys to move; click to look, Esc to release mouse capture. Drag to look if capture is unavailable. On touch, drag to move or look and tap to interact. Choose **Stand up** to leave a seat. Releasing the cursor clears held movement keys.
- **Ground floor and upper gallery:** kitchen, dining, billiards, table tennis and lounges; upstairs, four suites with TVs, Home Hubs, PCs, chairs, operable curtains and the front balcony. Powered-off screens are dark. Double-tap/click a monitor to enlarge it. The original in-world PC and L1 keypad code is 0201; it is not the party sign-in PIN.
- **Lift:** call beside the steel doors; **1** is the upper gallery, **G** the ground floor, **B** the auditorium. To visit the original L1, use the cabin's rear L1 keypad at G and the rear landing door. Its enclosed pink balcony retains the cake and tappable candles. Call the rear lift doors or choose **Return to lift** to leave.
- **Manhattan:** leave through the mansion's Charles Street gate and walk the city on foot. Walk back through the same gate to return. There is no standalone public Manhattan button on the sign-in page. The same-tab gate route is navigation continuity, not an additional authentication mechanism.
- **Photo mode:** F8 or Phone House Map opens a local camera with lens/exposure controls. Take PNGs, save viewpoints, favorite rooms/seats and discoveries without moving the multiplayer player pose. See [photo mode](docs/photo-mode.md) and [saved-position recovery](docs/save-resume.md).

### Manhattan rendering and source accuracy

The former outdoor garden, pools, waterfall and detached estate pavilions are no longer mounted as playable scenery. City geometry around the custom parcel is visible through the mansion's clear glass, and the separate city view streams the same mapped neighborhood.

- Manhattan buildings, streets, land, parks and recorded tree locations use the [documented geographic inventory](public/nyc-data/credits.json). Tile packs and local textures are checked in; normal gameplay does not fetch new map data from public providers.
- The original rendering adds plausible façade windows, recesses, storefront detail, roof caps, bark, foliage, street furniture and lighting at bounded distances. These are illustrative, not surveyed façades, current business identities, or photographs. The [three survey-supported roof patches](docs/nyc-roof-runtime-integration.md) use 2017 LiDAR in a small exact-match area and fail closed to the original cap when validation fails. Other roofs remain approximate, not a city-wide modern roof survey.
- City Auto, Detail and Performance set the detail budget. Mansion graphics settings also bound its nearby city detail. WebGPU is preferred with WebGL2 fallback; desktop Detail adds supported contact/lighting effects, while mobile uses bounded geometry and fewer expensive effects.
- The Sky control offers Local sky, Clear, Cloudy, Rain, Night and Night rain. Existing estate rain and city settings share same-tab continuity; photographed CC0 sky panoramas, procedural cloud/lighting, wet street and window effects do not represent live NYC weather. [Sky credits](public/nyc-data/sky/credits.json) · [Material credits](public/nyc-data/textures/credits.json).

Read [Manhattan exterior](docs/nyc-exterior.md) for current architecture, the data/quality limits and gate routing. Offline [roof source study](docs/nyc-roof-data.md), [mesh prototype](docs/nyc-roof-mesh-prototype.md), [runtime exporter](docs/nyc-roof-runtime-patch.md) and [façade typology study](docs/nyc-facade-typology.md) document provenance, not additional live features.

### Phone and desktop

- Phones support portrait and landscape; the sign-in panel can scroll with the keyboard open. Swipe up from either lower edge to pull out the handset one-handed; Phone controls choose left, right or off. Keyboard Tab stays in the visible handset; Shift+Enter on its bottom bar opens the app switcher.
- Bedroom PC touch views are full-screen. Desktop monitor-background double-click enlarges the view; drag windows by their title bars. Esc closes the Start menu or frontmost window first.
- Phone Settings → Appearance & HUD has local appearance, room labels, route guidance and interaction hints. Comfort controls include optional local sound captions and arrival labels; Settings → Sounds & Haptics previews supported device vibration. Local preferences do not alter shared state.
- App notices clear when leaving, locking or backgrounding their app. Radio operations retain only the current request, so stale responses cannot surface in another screen.
- Tap a studio monitor to focus. **Leave PC** keeps its session running; **Shut down** cuts Studio supply. Restore supply to boot both PCs and sequence the rack. Picture size offers Fit, Fill, Stretch and Native with aspect overrides.

## Cinema, power and friends

Take the lift to B. Enter the piano bay for Speaker Gallery access or use studio consoles for playback. Anyone in an estate party can operate Server playback. Local files stay on the device that opened them.

- [Cinema/studio tour, speaker gallery and power plant](docs/auditorium.md)
- [Server media in Drive](docs/drive-cinema.md) and [multichannel audio setup](docs/auditorium-audio.md)
- [Gallery PBR](docs/gallery-pbr.md), [rack workflow](docs/rack-workflow.md), [cinema lighting scenes](docs/cinema-lighting-scenes.md)

**Watch party:** Home Hub shows your name/connection status; the first player hosts. Named avatars, room movement, shared power, doors, lift, rack settings, cable state and supported devices synchronize. Press C, two-finger swipe down or choose **Watch party → Open chat** for party chat; the last 100 messages remain only in memory and are not sent to late joiners. The Copy game link action copies the current entry origin/path without credentials, query or fragment.

Shared TV/cinema playback synchronizes supported transport and timing, not local media pixels/files. Everyone opens the same local file when using that mode. AV PCs share supported controls, while PIN digits, private files and live video pixels stay local. Held phone mirrors are privacy-filtered; private apps use a placeholder, and Hide my screen from party keeps a physical phone with a private display. See [party media recovery](docs/party-drive-recovery.md) and [avatar motion](docs/party-avatar-motion.md).

**Graphics:** Home Hub Graphics reports actual WebGPU/WebGL2, SDR/HDR, render scale, buffer and post-processing, separately from the selected preset. Welcome HDR10/Dolby Vision are preview presets; true extended-range output requires compatible browser, display, WebGPU and canvas. Mobile uses constrained allocation, bounded texture/reflection tiers and reduced overhead (iPhone/iPad use SDR; room frame rate is capped while the phone is active). Actual device performance is not guaranteed by software-browser timings.

### Deployment credentials

`VITE_DRIVE_API_KEY` is browser-visible. Restrict its HTTP referrers to the deployed site and enable only Drive access. Configure GitHub Actions `TURN_ENDPOINT` with an HTTPS endpoint returning short-lived RTCIceServer records; keep long-lived credentials on the issuing server and rotate previously bundled relay credentials. Without relay support, direct ICE may fail on restrictive networks. Never commit secrets or personal files.

## Development

The repository builds a static browser client. Estate party coordination uses peers; Drive and TURN are external dependencies, not an application server deployed here. Start with [coding instructions](CLAUDE.md) and the task-specific code map below; open only the owning file, not every generated asset or historical document.

Use Node 22.13+ on the Node 22 line, or Node 24. The [Pages workflow](.github/workflows/deploy.yml) tests and builds main using the relative base before deployment.

```sh
npm ci
npm test
npm run dev
npm run build -- --base=./
git diff --check
```

Vite splits dynamic imports. The build checks that the original splash does not import gameplay or phone interfaces before setup; load the phone shell before the phone OS. WebGPU prepares the starting view, while WebGL compiles on demand. Hidden tabs skip rendering; bounded GPU queues and recovery handle stalled/failing completion where supported.

### Code map

| Area | Owner |
|---|---|
| Entry/setup and game navigation | [index.html](index.html), [setup](src/setup.ts), [house](src/house.ts), [room registry](src/rooms/index.ts), [runtime](src/rooms/runtime.ts) |
| Mansion, collisions and original L1 | [mansion entry](src/rooms/mansion/index.ts), [L1 layout](src/rooms/mansion/legacy-room/), [resume validation](src/rooms/resume-position.ts), [map layout](src/house-map-layout.ts) |
| City, gate and data | [site transform](src/nyc/site.ts), [estate exterior](src/nyc/estate-exterior.ts), [city entry](src/nyc/entry.ts), [streaming world](src/nyc/world.ts), [data](src/nyc/data.ts), [mesh](src/nyc/mesh.ts), [near façade](src/nyc/near-facade.ts), [roof validation](src/nyc/roof-patches.ts) |
| Cinema and power | [auditorium](src/rooms/auditorium/), [screen lighting](src/rooms/mansion/screen-light.ts), [power](src/rooms/mansion/power.ts), [panel](src/rooms/auditorium/power-panel.ts) |
| Rendering and sound | [renderer](src/rooms/renderer.ts), [runtime reflection capture](src/rooms/mansion/baked-reflections.ts), [house audio](src/audio.ts) |
| Phone, TV, peers | [phone](src/phone.ts), [phone OS](src/phoneos.ts), [shared TV/phone registry](src/tvos/shared-apps.ts), [party sync](src/net.ts) |
| Rack/audio pipeline | [engine](src/rooms/auditorium/studio/engine.ts), [patching](src/rooms/auditorium/studio/patching.ts), [spatial](src/rooms/auditorium/studio/spatial.ts), [hall gain](src/rooms/auditorium/studio/hall-gain.ts), [room tail](src/rooms/auditorium/studio/hall-room.ts), [devices](src/rooms/auditorium/studio/devices/), [object worklet](src/rooms/auditorium/studio/object-worklet.ts), [discrete worklet](src/rooms/auditorium/studio/discrete-worklet.ts), [speakers](src/rooms/auditorium/hall-speakers.ts) |

Debug: `Room.rooms.current()`, `Room.rooms.ids`, `Room.rooms.inspect("L2")`. Preserve saved door/light slot order and L1 collision bounds before its interior loads.

### Lighting and reflection bake

Generated lighting and active indoor captures are shipped. Do not rebake for unrelated documentation or NYC changes. Read [reflection contract](docs/reflections.md), [estate bake notes](docs/estate-visual-bake.md) and [resumable bake](docs/resumable-bake.md) before changing geometry, fixed lights or reflective materials. Historical outdoor captures remain offline fixtures; the runtime loads only the active indoor rows, not the combined archive.

For a necessary bake, install Node dependencies and use Chromium; `BIRTHDAY_CHROME` selects the executable and `BIRTHDAY_BAKE_TIMEOUT_MS` can raise the six-minute default to fifteen minutes. The existing scripts support scoped recalculation:

```sh
node scripts/bake-lighting.mjs
node scripts/bake-receipt.mjs --verify
node scripts/check-compact-rows.mjs
```

- `node scripts/bake-probe-layers.mjs studioCeiling,studioStrip --dry-run` verifies a selected fixture-layer change before writing; omit dry-run only when a bake is needed.
- `node scripts/bake-gallery-reflection.mjs` recaptures the gallery using matching vertex lighting; `--geometry` regenerates both vertex tiers while preserving the estate probe bytes. `node scripts/optimize-baked-pngs.mjs` recompresses supported images only if they become smaller.
- [mansion-lighting.bin](src/assets/mansion-lighting.bin) stores seven directional layers and gallery data. [gallery-reflection.png](src/assets/gallery-reflection.png) loads on demand. `galleryLighting` in the gallery group's userData is `file` for matching baked data or `fallback` for fixed shading.
- [mansion-reflections.png](src/assets/mansion-reflections.png) is the offline combined compact atlas; current separate indoor compact/HD rows are demand-loaded, retried safely and retained without an HD downgrade. Exterior glass uses the city sky environment. Keep all intentional matching output and receipt changes together; don't delete archived fixtures to silence validation.

## Verification

Use the [task-specific verification index](docs/verification-index.md) and [verification/performance notes](docs/verification.md) to find the owning focused tests and applicable browser fixture. Some older fixture rows exercise retired estate scenery offline; do not treat historical passes or plans as current live feature claims.

- City source/data, geometry and quality regressions run in `npm test` (notably [NYC realism](tests/nyc-realism.test.mjs) and [roof runtime](tests/nyc-roof-patches.test.mjs)). The [map build script](scripts/build-nyc-data.py) documents reproduction from public sources; ordinary gameplay/build uses checked-in assets.
- Match actual browser checks to the change: gate/return and saved position, architecture through clear panes, weather/sky mode, settled city scene and movement, actual renderer/quality, mobile layout and fallback. Use the existing focused scripts for glass, collision, gallery, studio, sound and phone behavior. A build, geometry assertion or submitted draw is not a measured hardware FPS result.
- For the reviewed roof/façade integration, 636 game tests and 11 offline typology tests passed, and the Pages build passed. The [isolated visual QA run](https://github.com/pidailey/birthday/actions/runs/51997459472) captured actual street and roof views and movement on software WebGL2; the [production run](https://github.com/pidailey/birthday/actions/runs/51999348456) completed successfully. This is bounded functional and visual evidence, not proof of photorealism or every device/weather/route.

### Historical estate work

The previous outdoor landscape, court, garden, greenhouse, observatory, detached screening/music pavilions and leisure campus are retired from active gameplay. Their source, offline fixtures, capture records and development notes remain for regression/provenance and Git history. Do not load them as a second city mode or remove archived resources just because the live scene does not use them.

Historical references: [campus](docs/campus.md), [greenhouse](docs/greenhouse.md), [screening pavilion](docs/screening-pavilion.md), [spa](docs/spa.md), [fitness](docs/fitness-studio.md), [quiet/outdoor and reflection records](docs/reflections.md). The [development roadmap](docs/development-roadmap.md) is a backlog and record, not a current feature checklist.
