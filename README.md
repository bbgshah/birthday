# Zaina’s Birthday

[Play the game](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

Explore a first-person birthday room with a furnished bedroom, balcony, interactive devices, and six-room wing.

## Controls

| Context | Desktop |
| --- | --- |
| Walk | **W / ↑** forward, **S / ↓** back, **A / ←** left, **D / →** right. |
| Look and interact | Click the room to capture the mouse, move it to look, and left-click nearby objects at the centre. **Esc** frees the cursor. **Stand up** leaves a chair or bed. |
| Use the TV | Power on via **Home Hub**. Face the L1 screen, free the cursor with **Esc**, and click the TV. Click an app or use **arrows + Enter**. |
| Scroll the TV | Hover and use the **wheel** or **two-finger scroll**. Scroll down through the rows to expand the dock, or up from the top row for the clock. **Browse all apps** opens the dock directly. In apps, use the wheel or **↑ / ↓**. In Shorts, arrows switch clips. |
| Back out of the TV | **×**, **Esc**, or **Backspace** closes the app, clock, or dock. **Esc** at TV Home releases focus. Click the room to recapture the mouse. |
| Phone | Click to pick up, double-click to maximize or restore. Click, drag, or scroll with the wheel or trackpad. Use the side control to lock or put it down. |
| Laptop | Sit at the desk and click to power on. Double-click to maximize or restore. Use mouse and keyboard in the OS. Maximized **Esc** closes Start, the top window, or the laptop, in that order. |
| Home Hub | Click to open and use the on-screen controls. **×** or **Esc** closes it. |

On touch, drag sideways to turn or vertically to walk, and tap nearby objects. Swipe within apps to scroll. On TV Home, swipe up to expand the dock or down to collapse it. The door beside the desk leads to the hallway. In the auditorium, doors open automatically as you approach; climb the foyer stairs to the deck, take the side stairs at either end up to the tier, and sit from there. The wide glass door at the back of the tier leads to the roof terrace.

## Develop and deploy

```sh
npm ci
npm run dev
npm run build -- --base=./
git diff --check
```

The [Pages workflow](.github/workflows/deploy.yml) builds `dist/` from `main` on Node 20. Stack is Vite, TypeScript, and Three.js 0.128.0. Verification is manual. Try changed interactions in a browser and verify display changes on HDR hardware. For `room.ts` (`@ts-nocheck`), run `node --check` on a temporary `.mjs` copy.

## Where to edit

| Area | Files and entry points |
| --- | --- |
| Startup and settings | [`main.ts`](src/main.ts) loads `prefs → setup → bridge → room → phone → phoneos → hdrui`, then fires `app:ready`. [`setup.ts`](src/setup.ts) handles bow, formats, and resume. [`prefs.ts`](src/prefs.ts) builds Graphics & Sound onboarding. |
| L1 and interactions | [`room.ts`](src/room.ts) owns camera, bedroom, balcony, and frame loop. [`city-textures.ts`](src/city-textures.ts) generates skyline textures. `hit()` registers targets, `tap()` checks range and acts, and `showPops()` updates markers. |
| House wing | [`rooms/index.ts`](src/rooms/index.ts) is the registry for all six rooms (bays, bounds, doors, light slots). Each room has its own file with an empty `build(contents)` to fill: [`l2.ts`](src/rooms/l2.ts), [`l3.ts`](src/rooms/l3.ts), [`r1.ts`](src/rooms/r1.ts), [`r2.ts`](src/rooms/r2.ts), [`r3.ts`](src/rooms/r3.ts). L1 lives in `room.ts`. [`house.ts`](src/house.ts) owns shared geometry and lights, plus `home.move()` (collision), `home.step()` (doors), and `home.view()` (doorway visibility). |
| Auditorium | [`rooms/auditorium/`](src/rooms/auditorium/) is the cinema room at the west end of the hall. `layout.ts` holds all sizes, floor heights (`floorAt`) and collision, `index.ts` the shell and doors, `door.ts` the shared auto sliding door, `levels.ts` the stairs, levitated deck, tier, glass rails and roof terrace, `decor.ts` the curved slat backdrop, plinth, acoustic panels, ceiling rings and speaker grills, `screen.ts` the screen, `seats.ts` the six seats, `control.ts` the two control rooms. Add assets in [`contents.ts`](src/rooms/auditorium/contents.ts), [`control-north.ts`](src/rooms/auditorium/control-north.ts) and [`control-south.ts`](src/rooms/auditorium/control-south.ts). `house.ts` only wires visibility, lighting, collision and the doors. [`curvedos.ts`](src/rooms/auditorium/curvedos.ts) is the native curved canvas UI wrapped on the panel (home, Wishes, Clock, Scenes, Equalizer); **TV Apps** falls back to the flat TV OS. |
| Graphics | [`tracing.ts`](src/tracing.ts) sets profiles and capture reuse. [`shaders.ts`](src/shaders.ts) holds lighting and bloom. [`room.ts`](src/room.ts) runs `rtPasses()` and `rtRender()`. |
| HDR | [`bridge.ts`](src/bridge.ts) exposes `KittyBridge` and presents WebGL on `#hdr` where supported. [`hdrui.ts`](src/hdrui.ts) applies HDR to DOM screens and overlays. |
| Home Hub | [`home-hub.css`](src/home-hub.css) and [`home-hub.webp`](src/assets/home-hub.webp) style the dashboard. `hubPose()` frames it and `hubStep()` projects `#escr`, both when open and while idle in L1. Outside L1 the panel shows only the wallpaper. |
| Phone | [`phone.ts`](src/phone.ts) and [`phone.css`](src/phone.css) handle the lock screen, instructions and projected display. [`phoneos.ts`](src/phoneos.ts) and [`phoneos.css`](src/phoneos.css) own passcode, Home Screen, apps and app switcher. |
| TV | [`tvos.ts`](src/tvos.ts), [`tvos.css`](src/tvos.css), and [`tvos/apps/`](src/tvos/apps) handle the dock, player and apps. Register a TV app by adding a `TVApp` factory to the `A` array. |
| Laptop | [`windows.ts`](src/windows.ts), [`windows.css`](src/windows.css), and [`desktop/`](desktop) provide the laptop OS and files. `main.ts` loads it on the first `room:computer` event, then replays the event. |
| Sound, cake and props | [`audio.ts`](src/audio.ts) provides spatial sound and discrete PCM where available. [`cake.ts`](src/cake.ts) handles wishes, mic/tap candle blow-out, and confetti. [`icons.ts`](src/icons.ts) defines markers and [`bmw-m3.ts`](src/bmw-m3.ts) defines the traffic mesh. |

## Rooms and coordinates

Rooms measure 8 × 8 × 3.2 m, numbered from the furnished bedroom toward the stairs. Coordinates are world floor centres `(x, z)`.

| Bay | Left | Right |
| --- | --- | --- |
| 1 | `L1` (0, 0), furnished bedroom | `R1` (0, 11) |
| 2 | `L2` (12.45, 0) | `R2` (12.45, 11) |
| 3 | `L3` (20.65, 0) | `R3` (20.65, 11) |

Add assets in that room's own file (`src/rooms/r2.ts`, say) inside `build<ID>(contents)` and place objects relative to the floor centre (`y` up). Use `Room.rooms.current()` for the camera zone, or `Room.rooms.inspect("R2")` for bounds, lighting, door state, visibility, and authored objects.

The hall is 2.6 m wide (`HALL_NEAR`/`HALL_FAR` in `rooms/index.ts`). The auditorium (zone `"auditorium"`) spans `x = -29.3 – -4.3`, `z = -4 – 15`, 10 m high, through the glass door at the west end of the hall. Two 6 × 6.3 m control rooms (`AUD-N`, `AUD-S`) flank the entrance foyer, each behind a silver sliding door with a tinted window onto the hall.

Levels, from the entrance: three steps inside the door a 17-step flight climbs between the control rooms to a levitated deck at the height of their roofs (3.4 m). The deck is short (its glass border, on the screen's arc, ends about 7.8 m from the screen) so the screen is never cropped from it. Along both side walls (north and south) a long 12-step flight (`STAIR_X` to `TIER_X`, 6 m) climbs back east to the seating tier (6.4 m) over the foyer, with the six seats and, in the east wall, a wide (8 m) glass door onto a roof terrace. The tier is high enough that the seats look over the deck edge at the whole screen; the tier's front glass rail has no handrail so nothing crosses the view. `floorAt(x, z)` keeps the player's level between frames, so the tier above the flight resolves correctly; collision blocks carry a level window (`lo`, `hi`), and `houseZone` counts the terrace as the auditorium only while the player is on the tier.

The auditorium screen is a big curved 18 × 8 m ultrawide panel (radius 12 m, 86° wrap) around a focal point `CENTER` where the seats sit. A curved slat backdrop, a curved plinth with a lit lip, lit panel edges and concentric ceiling rings all follow the same arc, so the curve reads from the seats. It shows a native curved UI, `curvedos.ts`, drawn on a canvas and mapped straight onto the cylinder. `tvStep` in `room.ts` calls `screen.userData.os.update()` only while you stand in front of the screen; aiming (crosshair, mouse or touch) is a raycast onto the panel. The TV OS iframe is a DOM overlay and can only be projected flat, so the **TV Apps** tile (`os.flat`) retargets it with `tv.setScreen()` onto an invisible 16:9 plane (`aud.screen`) in front of the curve. Press **C** (after Esc) to return to the curved UI. The curved texture has no mipmaps, is drawn at 0.6× resolution and redraws only when something changes (about 4 FPS idle, 24 FPS animated), and nothing runs outside the auditorium. The round speaker grills share one textured material and are static-batched with the rest of the wing.

Performance notes for this wing: auditorium geometry is static and shares a few materials (the house batches it); the deck is one extruded mesh and the stairs, rails and tier are plain boxes; the doors (`door.ts`) are the only moving meshes, a few per leaf, and only update while opening or closing; glow is unlit basic materials rather than lights, the room is hidden whenever you cannot see into it, and it adds no lights beyond the existing pool of two.

L1 anchors in [`src/room.ts`](src/room.ts) are the desk `dk` at `(-1, 0, 3.6)`, TV wall `tg` at `(-3.72, 0, 0.5)`, and nightstand `bd` at `(1.95, 0, 3.4)`. Balcony bounds are `x = 4.2–8.2`, `z = -4.2–0.5`, with table centre `(BX, BZ) = (6.1, -1.9)`. Both city streets appear on High and Ultra.

## Runtime details

- **Rendering.** The wing batches by section and shares two point lights, which stay in the scene so the light count is constant. `warmUp()` pre-draws the scene. Bedroom captures exclude the wing and pause beyond L1 and the balcony. The hanging fixture uses damped substeps. Shadow maps rotate updates, probes run on separate frames, and stationary reflections reuse captures. Ultra hardware tracing raises probe resolution and refresh rate. Powered TV uses its projected UI and skips TV-glass reflections. While a YouTube watch player is open on mobile, room rendering caps at 30 FPS and skips phone lighting readbacks. While the phone is maximized on a video (`PHVID`), room rendering stops, backdrop blur is off and the phone HDR layer is removed. Video and device UI render independently.
- **Home Hub.** `openEcho()` and `closeEcho()` control the overlay. `NAV` selects `home`, `lights`, `dev`, `scn`, `gfx`, or `av`. `setGfx()` applies graphics changes and `avSet()` saves Audio & Video settings.
- **Idle Hub.** `hubGate()` swaps the panel to a canvas clock texture (black with the white time, redrawn once a minute by `hubSync()`); no DOM is built or projected until `openEcho()`. `hubFly()` glides the time into the header, and `closeEcho()` flies it back with `hubBack()`.
- **Phone.** `PhoneIntro.place()` projects the DOM onto `PHN`. Double-tap sets `PHN.mx`. The side control locks or puts it down, and Room calls `PhoneIntro.close()`. Dynamic Island and Music control TV playback via `TVC`. The instructions notification clears the unread marker via `ntf:read`. YouTube searches Piped and Invidious, retains the query in results, and restores the Home feed and scroll via Back. The watch view uses the iframe API. Tap shows or hides the controls, double-tap a half seeks 10 s, and the gear sets quality (720p default), speed, loop and audio only. Exiting unloads the player.
- **TV.** L1 uses a 1120 × 630 projected iframe. `tvStep()` syncs projection and spatial volume. Wallpaper targets 60 FPS mobile and 120 FPS desktop within 3.4 m of the TV, 15 FPS beyond, pausing while hidden or covered by an app. Native forms share `bindSearch()`. Input requires a visible screen, free mouse and being within 3.4 m. The overlay is DOM and cannot be depth-tested, so `tvos.ts` raycasts (about 11 Hz, nine points, against solid opaque meshes of the scene passed as `scene`) and hides the overlay while scenery is in front of the screen; glass and other transparent meshes do not occlude.
- **Laptop.** Tap seated to boot and double-tap to maximize in-page. `LAP.q()` gives corners and `LAPF` updates the overlay. Avoid CSS filters on projected `#win.scr` to limit raster size. `WINFULL` pauses room rendering.
- **iOS room haptics.** [`haptics.ts`](src/haptics.ts) forwards accepted object taps to a native switch when Haptic Feedback is on. Safari requires a trusted tap, ruling out movement-loop footsteps.
- **Furniture and cake.** `DRW.step()` animates drawers, `cupSip()` plays the tea animation, and `inspectPaper()` brings letters to the camera. Cup and letters share `#keep`. Tap the cake to start the wish, then blow into the mic or tap again.

## State and saves

| Key or API | Purpose |
| --- | --- |
| `birthday-save1` | Versioned onboarding save with optional room state `{ L, x, z, yaw }`. `saveRoom()` writes about every 2.5 s while walking and on page lifecycle events. |
| `L.interiorDoors`, `L.interiorLights` | Existing door order is L1, L2, L3, R1, R2, R3. Lights use L2, L3, R1, R2, R3, with L1 stored in `L.room`. Preserve these slots. |
| `birthday-gfx5`, `birthday-av2` | Graphics and Audio & Video preferences. |
| `birthday-hdr-try`, `birthday-hdr-off` | Recover from a failed Path Tracing startup by disabling it on the next load. |
| `KittyBridge` | Shares display mode (0 SDR, 1 HDR10, 2 Dolby Vision) and audio preferences through `sessionStorage["kitty-bridge"]`. |
| `startWakeUp(state)`, `prepAudio()` | Scene and audio entry points called by onboarding or resume. |
| `Room`, `setBirthdayNote(text)` | Console inspection and device state, plus the birthday-note texture updater. |

## Next splits

`room.ts` shares a closure across rendering, state, input, and Home Hub. `phoneos.ts` and `tvos.ts` also have extraction targets.

| Priority | Boundary |
| --- | --- |
| 1 | Extract Home Hub markup and settings actions from `room.ts`. Pass the room state and setters explicitly. |
| 2 | Move Phone OS YouTube feed and playback into an app module. Keep gestures, app windows and the switcher in `phoneos.ts`. |
| 3 | Split TV wallpaper and dock from the player and media apps. Preserve the iframe-facing controller used by the room and phone. |
| 4 | Isolate capture orchestration after the settings boundary is stable. Keep WebGL state restoration and HDR fallbacks together. |

Use [`buildCake(ctx)`](src/cake.ts) for dependency passing. Validate each boundary before extracting more of the frame loop.
