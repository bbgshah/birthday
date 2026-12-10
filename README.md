# Zaina’s Birthday

[Play the game](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

A first-person birthday room with a furnished bedroom, balcony, interactive devices, and a six-room house wing.

## Controls

| Context | Desktop |
| --- | --- |
| Walk | **W / ↑** forward, **S / ↓** back, **A / ←** left, **D / →** right. |
| Look and interact | Click the room to capture the mouse, move it to look, and left-click a nearby object at the centre of the view. Press **Esc** to free the cursor. Click **Stand up** to get out of a chair or bed. |
| Use the TV | Switch the TV on from the **Home Hub**. Face the screen in L1, press **Esc** if the mouse is captured, then click the TV with the cursor. Click an app, or use **arrow keys** to highlight one and **Enter** to open it. |
| Scroll the TV | Hover over the TV and use the **mouse wheel** or a **two-finger trackpad scroll**. On the home screen, scroll down through the app rows to expand the dock, or up from the top row for the clock. Click **Browse all apps** to expand the dock directly. In scrollable apps, use the wheel or **↑ / ↓**. In Shorts, **↑ / ↓** switches clips. |
| Back out of the TV | Click **×** or press **Esc** or **Backspace** to close the app, clock, or expanded dock. At the TV home screen, **Esc** releases keyboard focus. Click the room outside the TV to recapture the mouse. |
| Phone | Click to pick it up. Double-click the held phone to maximize or restore its size. Click or drag inside the phone and use the wheel or trackpad on scrollable pages. Use the side control to lock or put it down. |
| Laptop | Sit in the desk chair and click the laptop to switch it on. Double-click its screen to maximize or restore it. Use the mouse and keyboard inside the OS. In the maximized view, **Esc** closes the Start menu, top window, or laptop in that order. |
| Home Hub | Click the Hub to open it. Use the on-screen controls and click **×** or press **Esc** to close. |

On touch, drag horizontally to turn and vertically to walk. Tap nearby objects to interact. Swipe inside apps to scroll, swipe up on the TV home screen to expand the dock, and swipe down to collapse it. The passage door beside the desk leads to the hallway.

## Develop and deploy

```sh
npm ci
npm run dev
npm run build -- --base=./
git diff --check
```

The [Pages workflow](.github/workflows/deploy.yml) uses Node 20 and builds `dist/` from `main`. The runtime uses Vite, TypeScript, and Three.js 0.128.0. The repo has no automated test suite. When changing `room.ts`, also run `node --check` on a temporary `.mjs` copy because the file uses `@ts-nocheck`. Exercise affected interactions in a browser and check HDR on supported hardware when changing display code.

## Where to edit

| Area | Files and entry points |
| --- | --- |
| Startup and settings | [`main.ts`](src/main.ts) loads `prefs → setup → bridge → room → phone → phoneos → hdrui`, then fires `app:ready`. [`setup.ts`](src/setup.ts) handles the bow, format selection and save resume. [`prefs.ts`](src/prefs.ts) builds Graphics & Sound onboarding. |
| L1 and interactions | [`room.ts`](src/room.ts) owns the camera, bedroom, balcony and frame loop. [`city-textures.ts`](src/city-textures.ts) generates the skyline textures. `hit()` registers targets, `tap()` checks range and runs actions, and `showPops()` updates markers. |
| House wing | [`rooms/index.ts`](src/rooms/index.ts) defines the six rooms. [`house.ts`](src/house.ts) owns shared geometry, collision (`home.move()`), doors (`home.step()`), lights, and doorway visibility (`home.view()`). |
| Graphics | [`tracing.ts`](src/tracing.ts) owns quality profiles and capture reuse. [`shaders.ts`](src/shaders.ts) holds lighting and bloom shaders. `rtPasses()` and `rtRender()` in [`room.ts`](src/room.ts) run the passes. |
| HDR | [`bridge.ts`](src/bridge.ts) exposes `KittyBridge` and presents the WebGL scene on `#hdr` when supported. [`hdrui.ts`](src/hdrui.ts) applies HDR to selected DOM overlays, including the Hub screen (`#escr`). |
| Home Hub | [`home-hub.css`](src/home-hub.css) and [`home-hub.webp`](src/assets/home-hub.webp) style the dashboard. `hubPose()` frames the 3D Hub and `hubStep()` projects `#escr`. Update `SCecho` with the interactive dashboard so the idle screen matches. |
| Phone | [`phone.ts`](src/phone.ts) and [`phone.css`](src/phone.css) handle the lock screen, instructions and projected display. [`phoneos.ts`](src/phoneos.ts) and [`phoneos.css`](src/phoneos.css) own passcode, Home Screen, apps and app switcher. |
| TV | [`tvos.ts`](src/tvos.ts), [`tvos.css`](src/tvos.css), and [`tvos/apps/`](src/tvos/apps) handle the dock, player and apps. Register a TV app by adding a `TVApp` factory to the `A` array. |
| Laptop | [`windows.ts`](src/windows.ts), [`windows.css`](src/windows.css), and [`desktop/`](desktop) own the laptop OS and bundled files. `main.ts` loads the module on the first `room:computer` event and replays that event. |
| Sound, cake and props | [`audio.ts`](src/audio.ts) handles spatial sound and discrete PCM where available. [`cake.ts`](src/cake.ts) owns the wish, mic/tap candle blow-out and confetti. [`icons.ts`](src/icons.ts) has interaction markers and [`bmw-m3.ts`](src/bmw-m3.ts) has the traffic car mesh. |

## Rooms and coordinates

Each room is 8 × 8 × 3.2 m. IDs count from the furnished bedroom toward the stairs. Coordinates below are floor centers in world `(x, z)`.

| Bay | Left | Right |
| --- | --- | --- |
| 1 | `L1` (0, 0), furnished bedroom | `R1` (0, 10.6) |
| 2 | `L2` (12.45, 0) | `R2` (12.45, 10.6) |
| 3 | `L3` (20.65, 0) | `R3` (20.65, 10.6) |

Give a room a `build(contents)` callback in [`src/rooms/index.ts`](src/rooms/index.ts). Place objects relative to the floor center, with `y` up. `Room.rooms.current()` returns the camera zone and `Room.rooms.inspect("R2")` returns bounds, lighting, door state, visibility and authored objects.

L1 furniture is built in [`src/room.ts`](src/room.ts). The desk group `dk` is at `(-1, 0, 3.6)`, the TV wall `tg` at `(-3.72, 0, 0.5)`, and the nightstand `bd` at `(1.95, 0, 3.4)`. The balcony spans `x = 4.2–8.2` and `z = -4.2–0.5`. Its table center is `(BX, BZ) = (6.1, -1.9)`. The two city streets appear on High and Ultra.

## Runtime details

- **Rendering.** The wing batches geometry by section and pools two point lights. Bedroom captures exclude the wing and pause outside the bedroom and balcony. The hanging fixture uses damped, substepped motion. Shadow maps update in rotation, probes run on separate frames, and stationary reflections reuse recent captures. Ultra adds bedroom crown moulding and fixture details, enables the existing material bump maps and hardware tracing uses higher-resolution reflection probes and faster refresh intervals. The powered TV uses the projected interface and skips the dedicated TV-glass reflection pass. While a YouTube watch player is open on mobile, the room draws at up to 30 FPS and skips phone lighting readbacks. The video and device UI render independently.
- **Home Hub.** `openEcho()` and `closeEcho()` control the overlay. `NAV` selects `home`, `lights`, `dev`, `scn`, `gfx`, or `av`. `setGfx()` applies graphics changes and `avSet()` saves Audio & Video settings.
- **Phone.** `PhoneIntro.place()` maps the DOM onto the 3D `PHN` model. Double-tap maximizes the same model by setting `PHN.mx`. The side control locks or puts it down. The Room app calls `PhoneIntro.close()`. The Dynamic Island and Music app use `TVC` for TV playback. The instructions notification clears the unread marker through `ntf:read`. The YouTube app uses Piped and Invidious for search. The search bar stays open with the query when results load, and Back restores the Home feed and scroll position. The watch screen controls its embedded player through the iframe API. Tap the video once to animate the playback control into view, then tap again to play or pause. Leaving the watch view unloads the player.
- **TV.** Use the 1120 × 630 projected iframe directly from L1. `tvStep()` synchronizes the camera projection and spatial volume. The wallpaper targets 60 FPS on mobile and 120 FPS on desktop, and pauses when hidden or covered by an app. Native search forms share `bindSearch()`. TV input is enabled only while the screen is visible and the mouse is free.
- **Laptop.** Tap while seated to boot, then double-tap to maximize in-page. `LAP.q()` returns the projected corners and `LAPF` updates the overlay. Keep CSS filters off the projected `#win.scr` to avoid oversized raster surfaces. `WINFULL` pauses room rendering while maximized.
- **iOS room haptics.** [`haptics.ts`](src/haptics.ts) forwards accepted room-object taps to a native switch when Haptic Feedback is enabled. Safari requires a trusted tap, so movement-loop footsteps cannot trigger this feedback.
- **Furniture and cake.** `DRW.step()` animates drawers. `cupSip()` runs the tea animation. `inspectPaper()` brings letters to the camera. Both the tea cup and letters use `#keep`. Tap the cake to start the wish, then blow into the mic or tap again.

## State and saves

| Key or API | Purpose |
| --- | --- |
| `birthday-save1` | Versioned save with onboarding choices and optional room state `{ L, x, z, yaw }`. `saveRoom()` writes roughly every 2.5 seconds while walking and on page lifecycle events. |
| `L.interiorDoors`, `L.interiorLights` | Existing door order is L1, L2, L3, R1, R2, R3. Lights use L2, L3, R1, R2, R3, with L1 stored in `L.room`. Preserve these slots. |
| `birthday-gfx5`, `birthday-av2` | Graphics and Audio & Video preferences. |
| `birthday-hdr-try`, `birthday-hdr-off` | Recover from a failed Path Tracing startup by disabling it on the next load. |
| `KittyBridge` | Shares display mode (0 SDR, 1 HDR10, 2 Dolby Vision) and audio preferences through `sessionStorage["kitty-bridge"]`. |
| `startWakeUp(state)`, `prepAudio()` | Scene and audio entry points called by onboarding or resume. |
| `Room`, `setBirthdayNote(text)` | Console inspection and device state, plus the birthday-note texture updater. |

## Next splits

The main maintenance bottleneck is `room.ts`, where rendering, scene state, input and the Home Hub share a large closure. `phoneos.ts` and `tvos.ts` also benefit from targeted extraction.

| Priority | Boundary |
| --- | --- |
| 1 | Extract Home Hub markup and settings actions from `room.ts`. Pass the room state and setters explicitly. |
| 2 | Move Phone OS YouTube feed and playback into an app module. Keep gestures, app windows and the switcher in `phoneos.ts`. |
| 3 | Split TV wallpaper and dock from the player and media apps. Preserve the iframe-facing controller used by the room and phone. |
| 4 | Isolate capture orchestration after the settings boundary is stable. Keep WebGL state restoration and HDR fallbacks together. |

Use [`buildCake(ctx)`](src/cake.ts) as a reference for passing scene dependencies into a module. Validate one boundary at a time before moving more of the frame loop.
