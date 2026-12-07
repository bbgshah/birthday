ROADMAP

- `index.html` and `src/style.css`: application markup and styles.
- `src/main.ts`: initializes Three.js and loads the application in order.
- `src/setup.ts`: preferences and startup flow.
- `src/bridge.ts`: shared rendering and settings bridge.
- `src/room.ts`: room, audio, and interaction logic.

# Technical Architecture & Wiring Roadmap (`birthday-experience`)

> **Agent Instructions:** Read this file first to locate exact files, state keys, DOM IDs, and function anchors. Do **not** read `dist/` (auto-generated) or `src/bmw-m3.ts` unless specifically modifying traffic cars. When inspecting `src/room.ts`, read only the targeted subsystem section.

---

## 1. Repository & Build Topology
* **Runtime / Bundler:** Vite `^7.0.0`, TypeScript `^5.7.3` (`strict: true`, `target: ES2022`), Three.js `0.128.0`.
* **Build Command:** `npm run build` (`tsc --noEmit && vite build`). Note: `setup.ts`, `bridge.ts`, and `room.ts` have `// @ts-nocheck` at line 1 from single-HTML migration; `main.ts` and `bmw-m3.ts` are strictly typed.
* **File Responsibilities:**
  * `index.html` (4.7 KB): All static DOM containers (`#rot`, `#app`, `#wake`, `#echo`, `#tvr`, `#fx`). No inline scripts.
  * `src/style.css` (23.2 KB): Layout, screen transitions (`.scr.on`), Apple Liquid Glass (`#tvr`), Home Hub tablet (`#echo`), proximity markers (`.pop`), and Dolby typography (`--dfont`).
  * `src/main.ts` (335 B): Assigns `window.THREE = THREE`, then runs sequential `await import()` in strict dependency order: `./setup` → `./bridge` → `./room`.
  * `src/setup.ts` (134.6 KB): Hardware/codec probing, onboarding state machine (`s0`–`s5`, `sv`), savegame resume prompt, and WebGPU bow shader (`#cv`, `#fx`).
  * `src/bridge.ts` (4.6 KB): `window.KittyBridge` state sync (`sessionStorage`) + WebGPU `rgba16float` HDR compositor (`#hdr`).
  * `src/room.ts` (308.0 KB): 3D scene graph, Web Audio synthesizer (`AU`), Ray/Path Tracing shader pipeline, Home Hub UI, YouTube/Piped TV player, Cake/Mic minigame, physics, and autosave.
  * `src/bmw-m3.ts` (13.9 KB): Exports `createBmwM3(): THREE.Group` (single merged vertex-colored mesh).

---

## 2. Global Contracts, State Schemas & Storage

### Window Globals (Cross-File Wiring)
1. `window.THREE` (`main.ts` → `room.ts`): Required before `room.ts` executes its IIFE guard `if (window.THREE)`.
2. `window.KittyBridge` (`bridge.ts` ↔ `setup.ts`, `room.ts`):
   * `settings`: `{ mode: 0|1|2, audio: string, display: string, extOK: boolean|null, pt?: 0|1 }` (`mode`: `0`=SDR, `1`=HDR10/HLG, `2`=Dolby Vision).
   * `peak(m?)`: Maps mode `[0, 1, 2]` → peak luminance multiplier `[1, 2.4, 3.4]`.
   * `sync(o)` / `restore()`: Reads/writes `sessionStorage["kitty-bridge"]`.
   * `presenter(srcCanvas, outCanvas, mode)`: Initializes WebGPU `rgba16float` pipeline (`colorSpace: "display-p3"`, `toneMapping.mode: "extended"`). Returns `{ ok, ext, knee, setMode(v), draw() }` or `null` if unsupported.
3. `window.prepAudio()` (`room.ts` → `setup.ts`): Calls `AU.init()` on user click (`#cCont`, `#cNew`, or `#next` on `#s4`) to unlock Web Audio `AudioContext`.
4. `window.startWakeUp(state)` (`room.ts` → `setup.ts`): Bootstraps 3D world. `state` payload:
   `{ mode: number, st: { a: AudioObj, d: DisplayObj }, extOK: boolean|null, resume?: RoomSave, onWake?: (fadeMs: number) => void }`.
5. `window.Room` (`room.ts`): Public API `{ state: L, screens: SCR, speaker: spk, scenes: Sc, onComputer: fn|null, onConsole: fn|null, refresh, setDoor, tv: TV, tvPlay, tvOpen }`.
6. `window.setBirthdayNote(text)` (`room.ts`): Updates `NOTE_TEXT` and redraws the balcony note canvas texture (`noteT`).

### `localStorage` Keys & Schemas
* `"birthday-save1"`: `{ v: 1, st: { a, d }, mode: number, room: { L: RoomState, x: number, z: number, yaw: number } | null }` — Saved every `2500ms` (when `awake && !sitting && !echoOpen`) and on `pagehide`/`visibilitychange`.
* `"birthday-gfx4"`: `{ q: "low"|"med"|"high"|"ultra", res: "auto"|"0.75"|"1"|"1.5"|"2", an: "1"|"2"|"8"|"16", fps: "0"|"30"|"60", meter: 0|1, drs: 0|1, rt: 0|1, rtm: "sw"|"hw", pt: 0|1, hdrx: 0|1 }`.
* `"birthday-hdr-try"` & `"birthday-hdr-off"`: Boot-loop protection. If enabling `hdrx` crashes WebGL within 15s, next reload sets `"birthday-hdr-off"="1"` and disables `hdrx` and `pt`.

---

## 3. DOM & Screen Lifecycle (`index.html` ↔ `setup.ts` ↔ `room.ts`)

### Boot & Onboarding Flow (`setup.ts`)
1. `#cur` (z-index 50): Pink bow intro (`IMG.bow`). Clicking requests fullscreen; auto-fades after `2000ms`.
2. `caps = detect()`: Checks `ac-3`, `ec-3`, `dvh1.05.06`/`dvhe.05.06`, `(dynamic-range: high)`, `navigator.gpu`.
3. `#sv` *(if `"birthday-save1"` exists)*: `#cCont` calls `resumeSave(SV)` (skips onboarding & wake-up animation, jumps straight to `#wake`); `#cNew` clears save and continues.
4. `#s1` (`3800ms`): Hardware pipeline check spinner → `#s2` (`2300ms`): `"Preferences"` title with peeking bow (`#peek`).
5. `#s3` (Audio): `#cSt` (Stereo 24-bit/48kHz) vs `#cDo` (`#selA` dropdown populated by `AO`: `atmos`, `ddp`, `dd`). Sets `st.a` & `#brand` logo.
6. `#s4` (Display): Calls `initGPU()` to render live WebGPU bow on `#cv` (fallback 2D canvas `#fb`). `#cSd` (SDR, `mode=0`) vs `#cHd` (`#selH` dropdown: `dv` `mode=2`, `hdr10` `mode=1`, `hlg` `mode=1`).
7. `#s5` (`done()` → `trStep()` → `launch()`): Zooms bow onto full-screen WebGPU canvas `#fx` (z-index 90), calls `window.startWakeUp()`, and cross-fades `#fx` out once `room.ts` finishes loading.

### 3D Stage & Overlays (`#wake`, z-index 80)
* `#stage`: Houses `#gl` (Three.js `WebGLRenderer`), `#hdr` (WebGPU HDR output canvas, z-index 1), `#tvl` (CSS3D container, z-index 2), `#black` (fade curtain, z-index 4), `#lids` (2D eyelid blink canvas, z-index 5).
* `#pops` (z-index 6): Dynamic `.pop` markers (dot `.d` morphs into SVG icon `.g` when camera enters `0.85 * p.d`).
* `#toast` (z-index 7): Pill notifications (`toast(msg)`, 1900ms timeout).
* `#stand` (z-index 8): `"Stand up"` button shown when `sitting !== null` (`stand()`).
* `#tvr` (z-index 85): Liquid Glass TV remote overlay (`tvOpen()` / `tvClose()`).
* `#echo` (z-index 95): Rotated landscape iPad/Home Hub overlay (`openEcho()` / `closeEcho()`).

---

## 4. `src/room.ts` Internal Architecture & Wiring

### Coordinate Map (World Units = Meters, `EYE = 1.6`, Ceiling `H = 3.2`)
* **Bedroom Interior:** `x ∈ [-4, 4]`, `z ∈ [-4, 4]`.
  * Ceiling Light (`pg`): `(0, 3.2, 0)` | Rug: `(0, 0.011, 0.3)` | Window & Bench: `(0, *, -3.85)`
  * Desk Group (`dk`): `(-1, 0, 3.6)` (Desk lamp, Laptop, Speaker, Desk chair)
  * TV Wall (`tg`): `(-3.72, 0, 0.5)` (TV screen `tvs`, PS5 console)
  * Bean Bags: `(-1.5, 0.22, -0.1)` & `(-1.45, 0.22, 1.05)`
  * Bed (`bedSpot`): `(3.2, *, 2.95)` | Nightstand (`bd`): `(1.95, 0, 3.4)` (Home Hub `ed`, Bedside lamp)
  * Photo Frame: `(1.15, 1.75, 3.985)` | Bookshelf: `(3.82, 0.95, 0.7)` | Balcony Light Switch: `(3.97, 1.3, -0.55)`
  * Sliding Glass Balcony Door (`dh` on `dg`): `x = 4`, `z ∈ [-2.9, -0.9]` (`DPOS = { x: 4.25, y: 1.2, z: -1.9 }`).
* **Balcony Exterior:** `x ∈ [4.2, 8.2]`, `z ∈ [-4.5, 0.5]`.
  * Table & Cake (`BX = 6.1, BZ = -1.9, TY = 0.762`), Note `(BX+0.02, TY, BZ+0.43)`, Chairs `(BX, BZ±0.8)`.
* **City Exterior (Active when `QI() >= 2` / High & Ultra):**
  * North Street (`buildCity`): `z = -14`, cars move along `x ∈ [-52, 52]`, traffic signal `"A"`.
  * East Street (`buildCityE`): `x = 15`, cars move along `z ∈ [-52, 52]`, traffic signal `"B"`.

### Subsystem Anchors in `src/room.ts`

1. **Procedural Audio (`AU` IIFE):**
   * Stereo path: `ac` (`AudioContext`) → `master` (`GainNode`, `0.95`) → `cp` (`DynamicsCompressorNode`) → `ac.destination`. Reverb bus: `send` (`0.5`) → `cv` (`ConvolverNode` 2s procedural IR) → `wet` (`0.26` if `surr`, else `0.18`) → `master`. Spatializer: `vox(pos, gain, roll?)` creates `PannerNode` (`panningModel = surr ? "HRTF" : "equalpower"`; `roll` overrides `rolloffFactor`, default `0.9`). `AU.listen()` updates listener position/orientation every frame in `tick()`.
   * **Dolby = real multichannel (`route()` / `buildMc()`):** `AU.setFmt(k)` (`k` ∈ `atmos|ddp|dd`, called from `start()`) sets `surr`; `route()` then checks `ac.destination.maxChannelCount`. If `>= 6` it sets `destination.channelCount = 6` (`dd`, or device max < 8) or `8` (`atmos`/`ddp`), `channelCountMode = "explicit"`, `channelInterpretation = "discrete"`, and builds `mcIn[0..N-1]` (per-channel mono gain → per-channel compressor → `ChannelMergerNode` → `mcOut` → destination). Channel order = Web Audio: 5.1 `L R C LFE SL SR`, 7.1 `L R C LFE BL BR SL SR`. In this mode `vox(pos)` creates a voice `{p, gs[], sg, lf}`: per-speaker gains from `calc()` (azimuth panning law `cos^3`, power-normalised, near-field blend < 0.7 m, same inverse distance model as `PannerNode`), reverb send `sg`, and LFE feed `lf` → `lfeSum` → 110 Hz low-pass → ch 3. Long-lived voices (`v.long`) are re-panned on listener movement (≤ ~30 Hz, in `listen()` and `env()`). Wet reverb is spread to L/R and delayed (17–37 ms) surround channels. Non-positional sounds go to front L/R. Short one-shots (`nz`/`tn`) call `rel()` on `onended` to free voices.
   * **Fallback:** if the device exposes < 6 channels (most phones/laptops/headphones) Dolby still uses HRTF binaural on stereo. Browsers cannot emit a Dolby/Atmos bitstream or object metadata; this is discrete PCM channels only. `AU.layout()` → `{ mc, ch, hrtf }`; `route()` logs the chosen layout via `console.info("[audio] ...")`.
   * Output config (`route()`) can change after `init()` because `prepAudio()` runs before `startWakeUp()` calls `setFmt()`.
   * `visibilitychange` suspends/resumes the `AudioContext`.
   * LFE: every voice sends a copy (`lf`, 0.5 × distance gain; non-positional sounds 0.5) through `lfeSum` → 110 Hz low-pass → channel 3. Main channels stay full-range (no bass management).
   * Meter: `AU.meter()` returns 8 smoothed levels `[L,R,C,LFE,Lb,Rb,Ls,Rs]` (0..1) from per-channel `AnalyserNode`s (`an[]`, tapped after each channel compressor in `tap()`, or after `cp` in `tapSt()` for stereo); `AU.layout().act` says which channels exist (5.1 leaves `Lb/Rb` off). UI: Home Hub **Audio** page (`NAV` `aud`, `audPage()`, bars `#mtB0..7`, updated by `meterTick()` every 66 ms without re-rendering).
   * `AU.keep()` is called from `tick()` while `echoOpen` so the `AudioContext` is resumed if the browser suspends/interrupts it while Settings is open (ambience/env keep running in Settings).
1b. **Night ambience & traffic (`AU.amb(1)` in `start()`, `AU.env(...)` in `tick()` right after `AU.listen`):**
   * Signature: `AU.env(px, pz, outF, door, cars, carsE, dt)` (throttled to ~20 Hz). `outF` = 0 inside → 1 on balcony (from `tick()`), `door` = `L.door`.
   * Noise sources: 5 s looping white/pink/brown buffers (`bufW/bufP/bufB`), loop-crossfaded.
   * Occlusion model (`env()`): `oc` = 0.9 inside with door closed, lowered near the open balcony door (`DPOS` ≈ `(4.1, *, -1.9)`), 0 outside; window proximity (`z ≈ -3.85`) opens up the north street. Each layer has a low-pass (`150 + 19850 * (1 - oc)^3` Hz) + gain so indoors only low rumble gets through and uppers (tyre hiss, crickets, horns) return when outside / door open.
   * Street beds (`mkStreet`): north (`z = -14`) and east (`x = 15`) line sources positioned at the nearest point on the street to the listener. Lows (`lo`, 150 Hz LP brown noise) fall off as `1/(1+d/5)`, mids (`md`) as `^1.6`, uppers (`hi`, >1.8 kHz hiss with air-absorption LP `12 kHz/(1+d/5)`) as `^2.4`, so uppers only appear when close to the road.
   * Pass-bys (`mkSlot`, 3 slots): the 3 nearest visible cars from `cars`/`carsE` (within ~48 m) get a moving voice (sawtooth engine + tyre-noise band) with speed-based pitch, Doppler (from finite-difference velocity) and idle rumble when stopped at the signal. Created lazily once cars exist (`QI() >= 2`).
   * Night layer: 4 positional crickets (`cricket()`: carrier + 25–35 Hz pulse LFO + 1.5–2.5 Hz burst LFO), 3 wind gust voices (`mkWind`), indoor room tone (`rg`, faded out on the balcony), distant horns / rare siren (`far()`, `horn()`, `siren()`, every ~9–25 s) via 2 far-field layers (`amb.fb`).
   * `AU.amb(0)` mutes all ambience layers.
2. **Lighting & Room State (`L` & `lamps[]`):**
   * `L = { room, desk, bed, tv, spk, door, cur, bri, col, strip:[1,1,1,1], bal }`.
   * `lamp(targetFn, applyFn)` registers smooth-damped light transitions updated in `tick()`.
   * Fairy lights (`fairy()`, `stripStep()`): 4 wall strands (`sm[0..3]`, halos `sh[0..3]`) colored by `COL[L.col]` or HSL rainbow cycle.
3. **Ray Tracing & Path Tracing Pipeline (`RTU`, `rtHook`, `rtPasses`):**
   * `RTON()` is `G.rt || G.pt`. Quality parameters come from `RTQ[G.rtm]` or `PTQ[G.rtm]`.
   * **Render Passes per frame (`rtPasses()`):**
     1. `ptStep()` / `shStep()`: Updates 6 shadow maps (`SH.list`) and volumetric light shafts (`PTS` using `PTSV`/`PTSF` shaders).
     2. `cubeStep()`: Renders `cubeCam` into double-buffered `WebGLCubeRenderTarget` (`cubeRT[0..1]`) for `rtMats[]`.
     3. `planarStep()`: Renders mirrored `vcam` into `reflRT` for wood floor specular (`RTFLOOR`).
     4. `extraPasses()`: Runs local cake-table cubemap (`lcStep`), balcony tile reflection (`balPass`), TV glass reflection (`tvPass`), and 24-tap frosted door blur (`frPass`).
   * **Post-Processing (`blRender()` / `rtRender()`):** Renders `scene` into MSAA `BLM.rt`, runs threshold pre-pass (`BLP`), 5–8 mip downsamples (`BLD`), tent-filter upsamples (`BLU`), and final composite + auto-exposure (`BLC`).
   * **Static Batching (`optScene()`):** Deduplicates standard materials (`dedupeMats`), merges static meshes (`mergeByMat`), and batches sprite halos (`batchHalos`) at startup—skipping dynamic groups `[pg, dh, cg[0], cg[1]]`.
4. **Interactive Raycasting & Proximity Popups:**
   * `hit(w,h,d, x,y,z, parent, name, maxRange, callback)` creates invisible raycast boxes in `inter[]`.
   * `tap(cx, cy)` raycasts `inter[]`; if `distance <= userData.r`, executes `userData.f()`, else toasts `"Move closer..."`.
   * `showPops()` projects `inter[]` bounding boxes to screen coordinates every other frame (`1 & popTick++`).
5. **Cake, Mic & Slicing Minigame (Inside IIFE after `skirt`):**
   * 8 slices (`NS = 8`, `secs[]`), 8 candles (`cands[]`), Hello Kitty topper (`kt`), knife (`kn`).
