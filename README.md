# Zaina’s Birthday

[Play the game](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

A first-person birthday room with a furnished bedroom, balcony, interactive devices, and a six-room house wing.

## Controls

- On desktop, click the scene to capture the mouse, use WASD or the arrow keys to move, and click to interact at the center of the view. Press Escape to release the mouse.
- On touch screens, drag horizontally to turn, drag vertically to walk, and tap objects to interact.
- Tap the passage door beside the desk to reach the hallway. The room IDs below count toward the stairs.

## 1. Repository and build

```sh
npm ci
npm run dev
npm run build -- --base=./
git diff --check
```

GitHub Pages builds on pushes to `main`. The [deploy workflow](.github/workflows/deploy.yml) uses Node 20, installs from the lockfile, and publishes the generated `dist/` directory. The project uses Vite, TypeScript and Three.js 0.128.0.

| Source | Responsibility |
| --- | --- |
| [`index.html`](index.html), [`src/style.css`](src/style.css) | Page structure, onboarding, room overlays and interaction markers |
| [`src/main.ts`](src/main.ts) | Registers Three.js, then loads `prefs → setup → bridge → room → phone → phoneos → hdrui`. Loads the laptop module on the first `room:computer` event and replays the event. |
| [`src/prefs.ts`](src/prefs.ts), [`src/setup.ts`](src/setup.ts) | Preferences, device capability checks, onboarding and save resume |
| [`src/bridge.ts`](src/bridge.ts), [`src/hdrui.ts`](src/hdrui.ts) | Shared display and audio preferences, WebGPU HDR presentation, and HDR treatment for selected DOM overlays |
| [`src/room.ts`](src/room.ts), [`src/shaders.ts`](src/shaders.ts) | Furnished bedroom, balcony, camera, object interactions, graphics passes and autosave |
| [`src/rooms/index.ts`](src/rooms/index.ts), [`src/house.ts`](src/house.ts) | Room IDs, room authoring, shared house geometry, collision, doors, lights and visibility |
| [`src/tvos.ts`](src/tvos.ts), [`src/tvos.css`](src/tvos.css), [`src/tvos/`](src/tvos) | Projected TV interface, dock, media playback, and standalone apps |
| [`src/phone.ts`](src/phone.ts), [`src/phone.css`](src/phone.css), [`src/phoneos.ts`](src/phoneos.ts) | Held phone, lock screen, instructions note, passcode, Home Screen, apps and app switcher |
| [`src/windows.ts`](src/windows.ts), [`src/windows.css`](src/windows.css) | Projected laptop OS, boot, lock screen, PIN and desktop |
| [`src/home-hub.css`](src/home-hub.css), [`src/assets/home-hub.webp`](src/assets/home-hub.webp) | Home Hub dashboard styling and wallpaper used by the Hub interface and idle 3D screen |
| [`src/audio.ts`](src/audio.ts), [`src/cake.ts`](src/cake.ts), [`src/icons.ts`](src/icons.ts), [`src/bmw-m3.ts`](src/bmw-m3.ts) | Spatial audio, birthday wish, interaction icons and traffic car mesh |

## 2. Global Contracts, State Schemas & Storage

### Window Globals (Cross-File Wiring)
1. `window.THREE` (`main.ts` → `room.ts`): Required before `room.ts` executes its IIFE guard `if (window.THREE)`.
2. `window.KittyBridge` (`bridge.ts` ↔ `setup.ts`, `room.ts`):
   * `settings`: `{ mode: 0|1|2, audio: string, display: string, extOK: boolean|null, pt?: 0|1 }` (`mode`: `0`=SDR, `1`=HDR10, `2`=Dolby Vision).
   * `peak(m?)`: Maps mode `[0, 1, 2]` → peak luminance multiplier `[1, 2.4, 3.4]`.
   * `sync(o)` / `restore()`: Reads/writes `sessionStorage["kitty-bridge"]`.
   * `presenter(srcCanvas, outCanvas, mode)`: Initializes WebGPU `rgba16float` pipeline (`colorSpace: "display-p3"`, `toneMapping.mode: "extended"`). Returns `{ ok, ext, knee, setMode(v), draw() }` or `null` if unsupported.
3. `window.prepAudio()` (`room.ts` → `setup.ts`): Calls `AU.init()` on user click (`#cCont`, `#cNew`, or `#next` on `#s4`) to unlock Web Audio `AudioContext`.
4. `window.startWakeUp(state)` (`room.ts` → `setup.ts`): Bootstraps 3D world. `state` payload:
   `{ mode: number, st: { a: AudioObj, d: DisplayObj }, extOK: boolean|null, resume?: RoomSave, onWake?: (fadeMs: number) => void }`.
5. `window.Room` (`room.ts`): Public API includes room inspection (`rooms`), light/device state (`state`), scenes, speaker controls and the TV controller.
6. `window.setBirthdayNote(text)` (`room.ts`): updates the birthday card texture via `paintPaper()`. The card and the note on the balcony chair both use `inspectPaper()` and the `#keep` button.
7. `window.LAP` / `window.LAPF` (`room.ts` ↔ `windows.ts`): `LAP.q()` returns the projected laptop screen corners. `LAPF` updates the overlay each frame while the laptop is on.

### `localStorage` Keys & Schemas
* `"birthday-save1"`: `{ v: 1, st: { a, d }, mode: number, room: { L: RoomState, x: number, z: number, yaw: number } | null }` — Saved every `2500ms` (when `awake && !sitting && !echoOpen`) and on `pagehide`/`visibilitychange`.
* `room.L.interiorDoors` and `room.L.interiorLights` save door states in L1–L3, R1–R3 order and ceiling states in L2, L3, R1, R2, R3 order. L1 uses `room.L.room`. Saves that predate the wing default to closed passage doors and lit empty rooms.
* `"birthday-gfx5"`: `{ q: "low"|"med"|"high"|"ultra", res: "auto"|"0.75"|"1"|"1.5"|"2", an: "1"|"2"|"8"|"16", fps: "0"|"30"|"60", meter: 0|1, drs: 0|1, rt: 0|1, rtm: "sw"|"hw", pt: 0|1, hdrx: 0 }` (`hdrx` is a legacy key with no settings UI; forced to `0` on load).
* `"birthday-hdr-try"` & `"birthday-hdr-off"`: Path Tracing startup recovery. If the next load finds the `birthday-hdr-try` marker, it disables Path Tracing and sets `birthday-hdr-off`.

---

## 3. DOM & Screen Lifecycle (`index.html` ↔ `setup.ts` ↔ `room.ts`)

### Boot & Onboarding Flow (`setup.ts`)
1. `#cur` (z-index 50): Pink bow intro (`IMG.bow`). Starts once `main.ts` fires `app:ready` and the image has decoded, then fades after `2000ms`.
2. `caps = detect()`: Checks `ac-3`, `ec-3`, `dvh1.05.06`/`dvhe.05.06`, `(dynamic-range: high)`, `navigator.gpu`.
3. `#sv` *(if `"birthday-save1"` exists)*: `#cCont` calls `resumeSave(SV)` (skips onboarding & wake-up animation, jumps straight to `#wake`); `#cNew` clears save and continues.
4. `#s1` (`3800ms`): Hardware pipeline check spinner → `#s2` (`2300ms`): `"Preferences"` title with peeking bow (`#peek`).
5. `#s3` (Audio): `#cSt` (Stereo 24-bit/48kHz) vs `#cDo` (`#selA` dropdown populated by `AO`: `atmos`, `dd`). If neither codec is supported, only Stereo is offered. Sets `st.a` & `#brand` logo.
6. `#s4` (Display): Calls `initGPU()` to render live WebGPU bow on `#cv` (fallback 2D canvas `#fb`). `#cSd` (SDR, `mode=0`) vs `#cHd` (`#selH` dropdown: `dv` `mode=2`, `hdr10` `mode=1`).
7. `#s5` (`done()` → `trStep()` → `gfxStage()`): Zooms the bow onto full-screen WebGPU canvas `#fx` (z-index 90) as the loading screen. After `ms+hold` the bow shrinks/blurs away (`#fx` CSS transition) and `#s7` (Graphics & Sound, `OB2.run`, left-aligned small type) flows in (`fluIn`). `Continue` → `fromGfx()` saves the game, brings the bow back and calls `launch()` → `window.startWakeUp()` (so `buildRoom` reads the chosen `birthday-gfx5`); `#fx` cross-fades out once `room.ts` finishes loading.

### 3D Stage & Overlays (`#wake`, z-index 80)
* `#stage`: Houses `#gl` (Three.js `WebGLRenderer`), `#hdr` (WebGPU HDR output canvas, z-index 1), `#tvl` (projected TV document, z-index 2), `#black` (fade curtain, z-index 4), `#lids` (2D eyelid blink canvas, z-index 5).
* `#pops` (z-index 6): Dynamic `.pop` markers (dot `.d` morphs into SVG icon `.g` when camera enters `0.85 * p.d`).
* `#toast` (z-index 7): Pill notifications (`toast(msg)`, 1900ms timeout). Used for system notices and the cake wish prompts.
* `#stand` (z-index 8): `"Stand up"` button shown when `sitting !== null` (`stand()`).
* `#keep` (z-index 8, same glass style as `#stand`, pill-shaped, `index.html` + `style.css`): `"Keep"` button returns the tea cup to the desk or puts an inspected paper back.
* `#echo` (z-index 95): Home Hub screen interface (`openEcho()` / `closeEcho()`). Pages (`NAV`, `ePage`): `home`, `lights`, `dev`, `scn`, `gfx` (`gfxPage()`), `av` (Audio & Video). Page body is built in `render()`. The interface (`#escr`, 512 × 320) is styled in `src/home-hub.css`; `hubStep()` pins it onto the 3D screen with `matrix3d`. `hubPose()` moves the camera to frame the 3D Hub screen and, in portrait, rolls it into landscape as the interface travels with the screen. `SCecho` draws the idle screen texture to match the home page, so change both together. Tap outside the frame, tap the close button or press Escape to leave. `home-hub.css` scopes `#echo .sw` so the phone's global switch styles don't hide the toggles. HDR treatment applies to `#escr`. The home page shows local time, Bellerose weather, scenes, and four live room controls. The landscape wallpaper is shared with the bedside display texture.

---

## 4. `src/room.ts` Internal Architecture & Wiring

### Coordinate Map (World Units = Meters, `EYE = 1.6`, Ceiling `H = 3.2`)
* **L1 (furnished bedroom):** `x ∈ [-4, 4]`, `z ∈ [-4, 4]`.
  * Ceiling Light (`pg`): `(0, 3.2, 0)` | Rug: `(0, 0.011, 0.3)` | Window & Bench: `(0, *, -3.85)`
  * Desk Group (`dk`): `(-1, 0, 3.6)` (Desk lamp, laptop, pink tea cup, speaker and desk chair. `chairFit()` adjusts the seated camera for the viewport aspect ratio)
  * TV Wall (`tg`): `(-3.72, 0, 0.5)` (TV screen `tvs`, thin bezel)
  * Bean Bags: `(-1.5, 0.22, -0.1)` & `(-1.45, 0.22, 1.05)`
  * Bed (`bedSpot`): `(3.2, *, 2.95)` | Nightstand (`bd`): `(1.95, 0, 3.4)` (Home Hub `ed`, thin bezel; Bedside lamp)
  * Photo Frame: `(1.15, 1.75, 3.985)` | Bookshelf: `(3.82, 0.95, 0.7)` | Balcony Light Switch: `(3.97, 1.3, -0.55)`
  * Sliding Glass Balcony Door (`dh` on `dg`): `x = 4`, `z ∈ [-2.9, -0.9]` (`DPOS = { x: 4.25, y: 1.2, z: -1.9 }`).
* **Hall and bedrooms (`src/house.ts`):** The passage door left of the desk opens into a lit hallway. Three 8 × 8 × 3.2 m rooms open on either side, with the furnished bedroom first on the left. The second bay starts beyond the balcony. The stairwell at the far end turns left and descends to a lower landing. All six rooms use the same ceiling-light controls.
* **Balcony Exterior:** `x ∈ [4.2, 8.2]`, `z ∈ [-4.2, 0.5]` (the north railing line sits flush with the house's north wall plane `z = -4.2`; slab, planters, bulbs and the floor mirror plane follow it).
  * Table & Cake (`BX = 6.1, BZ = -1.9, TY = 0.762`), Note `(BX+0.02, TY, BZ+0.43)`, Chairs `(BX, BZ±0.8)`.
* **City Exterior (Active when `QI() >= 2` / High & Ultra):**
  * North Street (`buildCity`): `z = -14`, cars move along `x ∈ [-52, 52]`, traffic signal `"A"`.
  * East Street (`buildCityE`): `x = 15`, cars move along `z ∈ [-52, 52]`, traffic signal `"B"`.

### Room IDs and authoring

IDs start beside the furnished bedroom and count toward the stairs. The coordinate pairs below are the world `(x, z)` of each room's floor center.

| Bay | Left | Right |
| --- | --- | --- |
| 1 | `L1` (0, 0), furnished bedroom | `R1` (0, 10.6) |
| 2 | `L2` (12.45, 0) | `R2` (12.45, 10.6) |
| 3 | `L3` (20.65, 0) | `R3` (20.65, 10.6) |

* Add a room-specific `build(contents)` callback to its entry in `src/rooms/index.ts`. Add Three.js objects to `contents` using local meters with `(0, 0, 0)` at that room's floor center. As a room grows, import its callback from a file named for the room ID. Shared walls, doors, lights, collision, and visibility are in `src/house.ts`. Existing L1 furniture and devices are wired in `src/room.ts`.
* In the browser console after entering the game, use `Room.rooms.current()` for the camera's zone or `Room.rooms.inspect("R2")` for its bounds, door and light state, contents visibility, and authored object names. `Room.rooms.ids` lists the six IDs.

### Scene, lighting and render passes

- `houseZone(x, z)` maps world coordinates to a room ID, `hall`, `stairs`, or `null`. `home.move()` checks wing collision and `home.step()` updates door hinges.
- `home.view()` uses the room ID, door opening and camera frustum to decide which room interiors to render. The corridor, stairwell and five empty rooms share two pooled point lights. `optScene()` batches static house geometry by section so hidden rooms can be culled independently.
- `rtPasses()` drives the bedroom shadows, environment probes, floor and TV reflections, balcony reflection, and frosted glass. Captures exclude the wing and pause in the hall, empty rooms and stairs. `shStep()` reuses shadow maps between staggered updates, and the room and balcony probes refresh on separate frames. `src/tracing.ts` lets reflections reuse a capture when the camera is nearly still and refreshes after changes to projection, target size or quality. The TV glass reflection only runs with the screen off.
- `rtRender()` composites the main 3D view and post-processing. `KittyBridge.presenter()` presents the game on `#hdr` for supported HDR modes. `hdrui.ts` targets specific overlay elements and leaves the viewport-sized TV wrapper out of the HDR UI pass.
- `lamp()` registers light transitions updated in `tick()`. `fairy()` and `stripStep()` update L1's four LED strands. `toggleCeiling()` is shared by L1 and the other five rooms.
- `hit()` registers a raycast box, action, and maximum range. `pick()` and `tap()` route center-screen desktop clicks and positional touch taps. `showPops()` updates proximity markers. `cakeSeen()` and balcony visibility gate off-screen animation updates.

## 5. Editing Guide & Code Anchors

When editing `room.ts`, search for the specific symbol or UI label first. Its long lines bundle related subsystems, and TypeScript skips this file because it uses `@ts-nocheck`. Copy an edited `room.ts` to a temporary `.mjs` and run `node --check` in addition to the build. There is no automated test suite. Exercise changed interactions in a browser and check SDR and HDR on supported hardware for renderer changes.

### Settings / Home Hub (`src/room.ts`)
* **Performance notes:** the WebGL renderer requests `powerPreference:"high-performance"`. First-run defaults in `G` are Ultra, render scale 2, anisotropy 16, hardware Ray Tracing on, and Dynamic Resolution and Path Tracing off. Saved settings override those defaults. Shaders are pre-compiled once before the first frame (`renderer.compile`), and 3D rendering is skipped while the maximized laptop OS (`window.WINFULL`, set by `setFull` in `windows.ts`) covers the screen. It keeps running behind the Home Hub interface so the room stays visible.
* Pages: `NAV` array (`home`, `lights`, `dev`, `scn`, `gfx`, `av`) → `render()` picks the page body → `gfxPage()` builds Graphics. The audio format is set during onboarding; the `av` page changes volume, sound and device options, saved to `localStorage["birthday-av2"]` by `avSet()`.
* Helpers: `seg(key, title, options)` (button group), `sw(value, action, title, description, disabled)` (toggle), `rtSel()` (select titled "Ray / Path Tracing Mode", `data-sel="rtm"`, disabled unless `RTON()`).
* Graphics page layout: presets/render scale → anisotropy/fps → toggles (Dynamic Resolution, FPS Counter, Ray Tracing, Path Tracing) → small-font Path Tracing note (bulleted RTX 40 / RX 7000 recommendation) → `rtSel()`. No descriptions sit under the mode selector.
* Click handling is delegated on `eEl` via `data-a="g:<key>:<value>"` → `setGfx(k, v)`, which persists `G` to `localStorage["birthday-gfx5"]`.
* `G` defaults are assigned right where `"birthday-gfx5"` is loaded. HDR presentation follows the onboarding display mode. `hdrCfg()` configures floating-point render targets for Path Tracing when supported.

### Room haptics

The iOS **Haptic Feedback** setting controls Taptic Engine feedback on successful room-object taps. [`src/haptics.ts`](src/haptics.ts) forwards the actual tap to a native switch after `tap()` accepts the interaction. The browser needs a trusted tap, so footsteps generated by the movement loop cannot play this feedback. Android uses no vibration setting or vibration API.

### Audio

[`src/audio.ts`](src/audio.ts) exposes `window.AU` and is wired into `room.ts` through `prepAudio()`, `AU.listen()` and `AU.env()`. `route()` chooses stereo or discrete 5.1/7.1 PCM based on the selected format and the device channel count. If multichannel output is unavailable, the surround mode uses stereo HRTF. `vox()` positions sounds and the LFE feed is low-passed at 110 Hz. Traffic pass-bys, horns and sirens are the main outdoor sound cues.

### Cake and wish

[`buildCake(ctx)`](src/cake.ts) builds the balcony cake, bow tails, four candles and sparkle halos, and returns `cakeStepFn(dt, now)`. Tap the cake to start the wish. Blow into the mic when permission is granted, or tap the cake again. `finishWish()` stops microphone capture, extinguishes the candles, plays the chime and starts confetti.

### Phone

- `PHN` in `room.ts` owns the 3D phone on the bed and its pickup/put-down animation. The same model projects its screen corners into `PhoneIntro.place()` when held. Maximizing (double-tap) sets `PHN.mx`, which moves that same 3D phone face-on to the centre of the view, sized to fit; the screen DOM keeps following it, so the maximized phone has the same body, bezel and buttons as the held one. The side-button hotspot (`.pho-side` on `#phdev`) locks the phone or puts it down while maximized.
- `phone.ts` owns the lock-screen DOM, double-tap maximize and the instructions note. The notification clears the room's unread marker through `ntf:read`. The lock screen displays weather and light controls. The Dynamic Island uses `window.TVC` for the TV's Now Playing controls.
- `phoneos.ts` owns passcode entry (`0201`), the Home Screen and the app switcher. Its media apps include Music, YouTube, Shorts, Radio and Netflix. The YouTube app mirrors the iOS layout (header with bell badge, tab chips, full-bleed cards, watch page with the player flush to the top edge, actions row and top comment). Its player is cropped and non-interactive so no YouTube overlays show: it autoplays muted, unmutes through the iframe API once playing, and is paused or resumed with a tap on the video (`.yx-tp`). Its flows are animated: the search bar slides in and out, results load behind shimmer placeholders and rise in staggered, and the watch page slides up over the dimmed feed with the thumbnail fading into the player. App launches and closes use spring easings sampled into CSS `linear()` (`SPR`, and `SPV` for swipe-velocity closes); closing hands the swipe's Home Screen opacity and scale into the fade-in so there is no jump. Search results come from Piped and Invidious. The watch page adds likes and comments from Piped when available. The Home Screen lays icons out on iOS metrics (60u icons, 27u margins). Its Room app calls `PhoneIntro.close()` to put the phone down. The Music app can control TV playback through `TVC`.

### Laptop

Tap the laptop while seated to boot or shut it down. `windows.ts` owns the boot, lock, PIN (`0201`) and desktop screens. Double-tap the screen to switch between the projected screen and the maximized in-page landscape view. Files in `desktop/` are bundled through `import.meta.glob("/desktop/*")`.

`place()` projects the laptop DOM through a per-frame `matrix3d` transform. Keep filters and backdrop filters off the projected screen (`#win.scr`) to avoid oversized raster surfaces. `window.WINFULL` pauses scene rendering while maximized.

### Drawers (`DR` / `DRW` in `src/room.ts`)
* `DR(parent,x,y,z,w,h,th,mat,handleLen,handleY,trayDepth,outDist)` (defined just above `buildDesk`) builds one drawer: a group `g` holding the front, a metal handle and an open tray behind it, plus a dark cavity plate fixed to the body so the opening reads as a hole. Meshes are not flagged `userData.st`, so `optScene` never merges them and they can move.
* Used for the two desk drawers (`buildDesk`), the three TV-stand doors (`buildTV`) and the three window-bench doors (`buildBench`); all slide out along the parent's local `+z`.
* Each drawer registers a tap target named `"Drawer"` (`hit(...)`, child of `g`, so it follows the drawer); `buildPops` skips that name so no pop markers appear. A tap toggles it: opening eases out with a slight overshoot (520 ms), closing eases in-out (420 ms). `window.DRW.step()` animates all drawers and is called every frame next to `PHN.step(now)` in the main loop.

### Tea cup (`cupG` in `src/room.ts`, right after `window.LAP`)
* Hollow pink cup (`lathe` body + arc-torus handle, material `pinkM`) in the desk group at `(.62, .775, .05)`, with a tea volume (`teaS` front + `teaS2` back-side cap, in group `teaP`, a lathe of the cup interior, `teaM` amber) at `cupLv` (full = `.068`, hidden below `.02`). Tap target: `hit(.13,.16,.13,.62,.83,.05,dk,"Tea cup",2.4,cupSip)`.
* `cupSip()` runs one cycle on its own `requestAnimationFrame` loop (the cup is `scene.attach`ed for the cycle and `dk.attach`ed back in `fin()`): lift to the mouth point in front of the camera (800 ms) → tilt (550 ms) → sip (550 ms, `cupLv -= .009`) → untilt (500 ms) → return to the desk (800 ms; refills to full if the cup was empty). `cupBusy` ignores taps during the cycle and for 1 s after `fin()`. `cupSet()` updates the world-space clipping plane `teaPl` (needs `renderer.localClippingEnabled`) so the tea surface stays level while the cup tilts, capped at the lower rim so it never pokes through the cup wall; the back-face material `teaB` fills the cut as a flat cap. `#keep` skips straight to the return phase (`cupRet`).

### Home Hub 3D screen
* The bedside Home Hub uses a silver chassis and dark glass bezel above a woven, lathed speaker base. The `ep` screen draws the `SCecho` dashboard texture.
* `SCecho` is drawn at 1536x960 (3x the 512x320 layout; `SCecho.def` wraps the original draw function in `ctx.scale(3,3)` so all coordinates stay in 512x320 units), repainted only when the clock, date, weather or wallpaper changes, once after backing out, and never while the Hub is in use. The texture uses `anisotropy = 8`, and the `ep` material sets `toneMapped: false` to bypass scene tone mapping.

### Balcony furniture
* Round table: pedestal `lathe` (72 segments), three tube feet (32 x 20 segments) and a bull-nose table top `lathe` (192 segments) at `(BX, .71, BZ)`. The tablecloth is one perfectly round `lathe` mesh (`skirt`, also `clothTop`, 192 segments, `userData.st = 0`, material `clothM`): rounded top corner, 9 mm thickness, a gently flared drape down to y = .42 and a rolled hem. Folds are normal-only (`sin(14a + ...)` tilt of the vertex normals below the top corner), so the silhouette and hem stay a true circle. The `solids` collision box is still a square.
* `bchair(x, z, rotY, sitYaw)` builds each chair (wood material `cw`, grain texture `grainT`); chairs are bare wood with no seat cushions. Instances: `bchair(BX, BZ-.8, 0, Math.PI)` and `bchair(BX, BZ+.8, Math.PI, 0)`.

---

### TV OS

- `createTVOS()` projects a 1120 × 630 iframe onto the TV through `matrix3d`. `tvStep()` updates its position, input state and spatial volume. Operate the TV directly on the screen in L1 when it is on. The phone, Home Hub and maximized laptop take priority over TV input.
- `mountTV()` provides the shared `Ctx` to the apps. Music, YouTube, Shorts, Radio, Netflix and Settings live in `tvos.ts` alongside shared TV state. The other 14 apps live in `src/tvos/apps/`. Register a new app by exporting a `TVApp` factory and adding it to the `A` array.
- `bindSearch()` handles native search form submission in Music, YouTube, Radio and Weather. The dock has six columns, generates rows from the app count, and expands with an up-swipe or ArrowDown on the last row. The first row uses icons with accessible labels. Lower rows show names.
- The wallpaper targets 60 FPS on mobile devices and 120 FPS on desktop via the TV iframe’s animation loop. It pauses when the TV or tab is hidden or an app covers it. DOM animations follow the browser’s refresh cadence, and the TV projection follows the 3D camera. The clock checks the time every five seconds while the document is visible and updates its labels when the displayed minute changes.

## 6. Split Candidates (for easier development)

These are possible future splits. For systems in `buildRoom`, use `buildCake(ctx)` as a reference for passing dependencies across modules.

| Candidate | Where it lives now | Suggested file | Risk |
|---|---|---|---|
| TV media apps (Music, YouTube, Shorts, Radio, Netflix) vs. player state | `src/tvos.ts` | `tvos/apps/*` + a shared `tvos/player.ts` (needs the player/queue state moved behind the ctx) | Med |
| Dock/home/focus vs. wallpaper | `src/tvos.ts` | `tvos/home.ts`, `tvos/wallpaper.ts` | Low-Med |
| Phone lock-screen UI vs. hand/zoom animation | `src/phone.ts` (`mode: off/hold/down`, plus a `big` flag) | `phone-ui.ts` + `phone-zoom.ts` | Low-Med |
| Onboarding screens (`s0`–`s5`, `sv`) vs. codec/hardware probing | `src/setup.ts` | `onboarding.ts` + `probe.ts` | Low-Med |
| Windows OS apps/windows vs. boot/lock/PIN state machine | `src/windows.ts` | `windows-apps.ts` + `windows-boot.ts` | Low-Med |
| Home Hub / Settings UI | `src/room.ts` | `hub.ts` (ctx-based) | Med |
| Drawers (`DR`/`DRW`), Tea cup (`cupG`), Balcony | `src/room.ts` | `drawers.ts`, `cup.ts`, `balcony.ts` (ctx-based) | Med |
| Ray/Path-tracing pipeline + autosave | `src/room.ts` | `render.ts`, `save.ts` | High |
