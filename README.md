# Birthday

[Play the game](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

First-person birthday room: furnished bedroom, balcony, interactive devices and a six-room wing.

## Controls

| Context | Desktop |
| --- | --- |
| Walk | **W / ↑** forward, **S / ↓** back, **A / ←** left, **D / →** right. |
| Look and interact | Click the room to capture the mouse, move to look, left-click nearby objects at the centre. **Esc** frees the cursor. **Stand up** leaves a chair or bed. |
| Use the TV | Power on via **Home Hub**. Face the L1 screen, press **Esc**, click the TV. Click an app or use **arrows + Enter**. |
| Scroll the TV | **Wheel** or **two-finger scroll**. Down through the rows expands the dock; up from the top row shows the clock. **Browse all apps** opens the dock. In apps use the wheel or **↑ / ↓**; in Shorts arrows switch clips. |
| Back out of the TV | **×**, **Esc** or **Backspace** closes the app, clock or dock. **Esc** at TV Home releases focus. Click the room to recapture the mouse. |
| Phone | Click to pick up, double-click to maximize/restore. Click, drag or scroll. Side control locks or puts it down. |
| Laptop | Sit at the desk, click to power on, double-click to maximize/restore. Maximized **Esc** closes Start, the top window, then the laptop. |
| Home Hub | Click to open, use the on-screen controls. **×** or **Esc** closes it. |

Touch: drag sideways to turn, vertically to walk, tap nearby objects; swipe in apps to scroll; on TV Home swipe up/down to expand/collapse the dock. The door beside the desk leads to the hallway.

## Develop and deploy

```sh
npm ci
npm run dev
npm run build -- --base=./
git diff --check
```

The [Pages workflow](.github/workflows/deploy.yml) builds `dist/` from `main` on Node 20. Stack: Vite, TypeScript, Three.js 0.128.0. Verification is manual: try changed interactions in a browser and check display changes on HDR hardware. For `l1.ts` (`@ts-nocheck`) run `node --check` on a temporary `.mjs` copy.

## Where to edit

| Area | Files and entry points |
| --- | --- |
| Startup and settings | [`main.ts`](src/main.ts) loads `prefs → setup → bridge → room → phone → phoneos → hdrui`, then fires `app:ready`. [`setup.ts`](src/setup.ts): bow, formats, resume. [`prefs.ts`](src/prefs.ts): Graphics & Sound onboarding. |
| L1 and interactions | [`l1.ts`](src/rooms/l1.ts) owns camera, bedroom, balcony, frame loop. [`city-textures.ts`](src/city-textures.ts) makes skyline textures. `hit()` registers targets, `tap()` checks range and acts, `showPops()` updates markers. |
| House wing | [`rooms/index.ts`](src/rooms/index.ts) is the registry for all six rooms (bays, bounds, doors, light slots). Each room has its own file with an empty `build(contents)`: [`l2.ts`](src/rooms/l2.ts), [`l3.ts`](src/rooms/l3.ts), [`r1.ts`](src/rooms/r1.ts), [`r2.ts`](src/rooms/r2.ts), [`r3.ts`](src/rooms/r3.ts). L1 lives in `l1.ts`. [`house.ts`](src/house.ts) owns shared geometry and lights, `home.move()` (collision), `home.step()` (doors), `home.view()` (doorway visibility). |
| Graphics | [`tracing.ts`](src/tracing.ts): profiles, capture reuse. [`shaders.ts`](src/shaders.ts): lighting, bloom. [`l1.ts`](src/rooms/l1.ts): `rtPasses()`, `rtRender()`. |
| HDR | [`bridge.ts`](src/bridge.ts) exposes `KittyBridge`, presents WebGL on `#hdr` where supported. [`hdrui.ts`](src/hdrui.ts) applies HDR to DOM screens and overlays. |
| Home Hub | [`home-hub.css`](src/home-hub.css), [`home-hub.webp`](src/assets/home-hub.webp) style it. `hubPose()` frames it, `hubStep()` projects `#escr`, open and idle in L1. Outside L1 the panel shows only the wallpaper. |
| Phone | [`phone.ts`](src/phone.ts), [`phone.css`](src/phone.css): lock screen, instructions, projected display. [`phoneos.ts`](src/phoneos.ts), [`phoneos.css`](src/phoneos.css): passcode, Home Screen, apps, app switcher. |
| TV | [`tvos.ts`](src/tvos.ts), [`tvos.css`](src/tvos.css), [`tvos/apps/`](src/tvos/apps): dock, player, apps. Register an app by adding a `TVApp` factory to the `A` array. |
| Laptop | [`windows.ts`](src/windows.ts), [`windows.css`](src/windows.css), [`desktop/`](desktop): laptop OS and files. `main.ts` loads it on the first `room:computer` event, then replays it. |
| Sound, cake, props | [`audio.ts`](src/audio.ts): spatial sound, discrete PCM where available. [`cake.ts`](src/cake.ts): wishes, mic/tap candle blow-out, confetti. [`icons.ts`](src/icons.ts): markers. [`bmw-m3.ts`](src/bmw-m3.ts): traffic mesh. |

## Rooms and coordinates

Rooms are 8 × 8 × 3.2 m, numbered from the furnished bedroom toward the stairs. Coordinates are world floor centres `(x, z)`.

| Bay | Left | Right |
| --- | --- | --- |
| 1 | `L1` (0, 0), furnished bedroom | `R1` (0, 11) |
| 2 | `L2` (12.45, 0) | `R2` (12.45, 11) |
| 3 | `L3` (20.65, 0) | `R3` (20.65, 11) |

Add assets in that room's file (e.g. `src/rooms/r2.ts`) inside `build<ID>(contents)`, placed relative to the floor centre (`y` up). `Room.rooms.current()` gives the camera zone; `Room.rooms.inspect("R2")` gives bounds, lighting, door state, visibility, authored objects.

The hall is 2.6 m wide (`HALL_NEAR`/`HALL_FAR` in `rooms/index.ts`).

### L1

Anchors in [`src/rooms/l1.ts`](src/rooms/l1.ts): desk `dk` `(-1, 0, 3.6)`, TV wall `tg` `(-3.72, 0, 0.5)`, nightstand `bd` `(1.95, 0, 3.4)`. Balcony bounds `x = 4.2–8.2`, `z = -4.2–0.5`, table centre `(BX, BZ) = (6.1, -1.9)`. Both city streets appear on High and Ultra.

## Runtime details

- **Rendering.** The wing batches by section and shares two point lights that stay in the scene, so the light count is constant. `warmUp()` pre-draws the scene. Bedroom captures exclude the wing and pause beyond L1 and the balcony. The hanging fixture uses damped substeps. Shadow maps rotate updates, probes run on separate frames, stationary reflections reuse captures. Ultra hardware tracing raises probe resolution and refresh rate. A powered TV uses its projected UI and skips TV-glass reflections. With a YouTube watch player open on mobile, room rendering caps at 30 FPS and skips phone lighting readbacks. While the phone is maximized on a video (`PHVID`), room rendering stops, backdrop blur is off and the phone HDR layer is removed. Video and device UI render independently.
- **Home Hub.** `openEcho()`/`closeEcho()` control the overlay. `NAV` selects `home`, `lights`, `dev`, `scn`, `gfx` or `av`. `setGfx()` applies graphics changes; `avSet()` saves Audio & Video settings.
- **Idle Hub.** `hubGate()` swaps the panel to a canvas clock texture (black, white time, redrawn each minute by `hubSync()`); no DOM is built or projected until `openEcho()`. `hubFly()` glides the time into the header; `closeEcho()` flies it back with `hubBack()`.
- **Phone.** `PhoneIntro.place()` projects the DOM onto `PHN`. Double-tap sets `PHN.mx`. The side control locks or puts it down; Room calls `PhoneIntro.close()`. Dynamic Island and Music control TV playback via `TVC`. The instructions notification clears the unread marker via `ntf:read`. YouTube searches Piped and Invidious, keeps the query in results, and restores the Home feed and scroll via Back. The watch view uses the iframe API: tap shows/hides controls, double-tap a half seeks 10 s, the gear sets quality (720p default), speed, loop and audio only. Exiting unloads the player.
- **TV.**
  - L1 uses a 1120 × 630 projected iframe. `tvStep()` syncs projection and spatial volume.
  - Wallpaper targets 60 FPS mobile, 120 FPS desktop within 3.4 m of the TV, 15 FPS beyond; it pauses while hidden or covered by an app.
  - Native forms share `bindSearch()`. Input needs a visible screen, a free mouse and being within 3.4 m.
  - The overlay is DOM and cannot be depth-tested, so `tvos.ts` raycasts (about 11 Hz, nine points, against small solid props within 8 m of the screen from the scene passed as `scene`; large merged meshes are skipped) and hides it while scenery is in front of the screen. Glass and other transparent meshes do not occlude.
- **Laptop.** Tap seated to boot, double-tap to maximize in-page. `LAP.q()` gives corners; `LAPF` updates the overlay. Avoid CSS filters on projected `#win.scr` to limit raster size. `WINFULL` pauses room rendering.
- **iOS haptics.** [`haptics.ts`](src/haptics.ts) forwards accepted object taps to a native switch when Haptic Feedback is on. Safari requires a trusted tap, ruling out movement-loop footsteps.
- **Furniture and cake.** `DRW.step()` animates drawers, `cupSip()` plays the tea animation, `inspectPaper()` brings letters to the camera. Cup and letters share `#keep`. Tap the cake to start the wish, then blow into the mic or tap again.

## State and saves

| Key or API | Purpose |
| --- | --- |
| `birthday-save1` | Versioned onboarding save with optional room state `{ L, x, z, yaw }`. `saveRoom()` writes about every 2.5 s while walking and on page lifecycle events. |
| `L.interiorDoors`, `L.interiorLights` | Door order: L1, L2, L3, R1, R2, R3. Lights: L2, L3, R1, R2, R3, with L1 in `L.room`. Preserve these slots. |
| `birthday-gfx5`, `birthday-av2` | Graphics and Audio & Video preferences. |
| `birthday-hdr-try`, `birthday-hdr-off` | Recover from a failed Path Tracing startup by disabling it on the next load. |
| `KittyBridge` | Shares display mode (0 SDR, 1 HDR10, 2 Dolby Vision) and audio preferences via `sessionStorage["kitty-bridge"]`. |
| `startWakeUp(state)`, `prepAudio()` | Scene and audio entry points called by onboarding or resume. |
| `Room`, `setBirthdayNote(text)` | Console inspection and device state; birthday-note texture updater. |

## Next splits

`l1.ts` shares one closure across rendering, state, input and Home Hub; `phoneos.ts` and `tvos.ts` also have extraction targets.

| Priority | Boundary |
| --- | --- |
| 1 | Extract Home Hub markup and settings actions from `l1.ts`; pass room state and setters explicitly. |
| 2 | Move Phone OS YouTube feed and playback into an app module; keep gestures, app windows and the switcher in `phoneos.ts`. |
| 3 | Split TV wallpaper and dock from the player and media apps; preserve the iframe-facing controller used by the room and phone. |
| 4 | Isolate capture orchestration once the settings boundary is stable; keep WebGL state restoration and HDR fallbacks together. |

Use [`buildCake(ctx)`](src/cake.ts) for dependency passing. Validate each boundary before extracting more of the frame loop.
