# Birthday Mansion

[Play](https://bbgshah.github.io/birthday/) · [Lighting and reflection bake](#lighting-and-reflection-bake)

First-person glass mansion with a garden, five bedrooms including the original L1, and an underground cinema. Up to six players.

## Start and explore

- **First visit** · Enter your username and the party PIN, then watch the original bow and hardware introduction and pick audio and display formats. Use Back to revise audio without losing the display selection. Reduced motion skips the introduction. Returning visits reuse those choices and restore your saved location.
- **Controls** · WASD or arrows to move. Click to look and press Esc to release the mouse. On touch, drag to move or look and tap to interact. Use **Stand up** to leave a seat. Dining chairs stand you up into the outer aisle.
- **House** · Kitchen and billiards to the west, bathroom, dining and table tennis to the east. Four suites and a front balcony upstairs. Each suite has a TV, Home Hub and single-monitor PC. Black racing chairs face the desks. Double-tap a monitor to resize it. Powered-off screens are black. Use **0201** at the PC and the window arrows to move apps between screens.
- **Curtains** · Tap the silver pleated side or back curtains in any upstairs suite to open or close that pair. The original L1 birthday balcony has two operable curtains as well. Curtain positions sync in a watch party.
- **North Observatory Terrace** · A 10 × 14.5 m open-air garden extension reached via the rear veranda path. Includes a timber pergola, four loungers, a sky-view seat that looks toward the moon when visible, powered synchronized telescope tracking, a local light switch, a separate breaker and a lazy desktop reflection capture.
- **Outdoors** · Garden paths, fountains and a reflecting basin at ground level. Shielded garden bollards now use the same coordinates for their physical fixtures, baked directional light and subtle ground glow; six matching fixtures light the new observatory path, all on the grounds breaker. The original garden fountain now has synchronized, switchable radial water jets and actual moving droplets. Fountain, veranda basin and wellness water use a shared dielectric Fresnel material with periodic gradient-derived ripple normals. Turf uses correlated blade relief, world-scale tone variation and seeded, distance-bounded 3D grass; the circular drive and exterior granite use granular aggregate with matched surface relief. Tree canopies use smoothly displaced geometry, sculpted individual leaf silhouettes, branched twigs and correlated bark relief, with live High/Ultra desktop foliage detail and compact geometry on Low/Medium or mobile. Follow the west garden door and paved connection into the new glazed West Conservatory: six lounge seats, live synchronized entrance and silver privacy shades, baked warm pendants, its own breaker and room-aware Phone Home controls. Beyond the eastern trees, the new 12 × 15 m Wellness Pavilion features a raised hydrotherapy basin with synchronized jets, six seats, a skylight, frosted side glazing, baked pendants and a separate supply breaker.
- **Lift** · **1** upper gallery, **G** ground floor, **B** auditorium. Tap the arrow beside the twin steel doors to call the lift. The rectangular buttons glow red around the edges when called.
- **Ground floor** · Tap glass doors to open the garden, kitchen, games rooms and lounges. The rear sliding pair serves the veranda.
- **Bedrooms** · Each gaming desk has one 27-inch 16:9 OLED-style monitor and a contoured racing chair. On the L1 balcony, tap the birthday candles to blow them out or light them again.
- **Original L1** · At **G**, tap the cabin’s rear **L1 PIN** keypad and enter **0201**, then open the door at the rear landing. The room has an enclosed pink balcony with a cake, tappable candles and two seats. Approach the rear lift doors to call the cabin and reopen them. **Return to lift** also works.

### Phone and desktop views

- On phones, rotate between portrait and landscape. The camera and touch targets resize with the visible game area. The sign-in panel can scroll when the keyboard is open.
- Bedroom PCs open full-screen on touch-first devices. On desktop, double-click the monitor background to enlarge it. Drag windows by the title bar. Esc closes the Start menu or the frontmost window first.
- Tap either studio monitor to focus. **Leave PC** keeps the session running. Double taps keep the same scale. **Shut down** cuts Studio supply. Restore it to boot both PCs and sequence the rack.
- **Picture size** in Phone Home or studio Media offers Fit, Fill, Stretch and Native with aspect overrides (4:3, 16:9, 21:9, 2.39:1). The hall mix lifts vocal presence and air and trims low-mid warmth while retaining the sub feed.
- If the browser blocks mouse capture, click and drag to look around. Releasing the cursor clears held movement keys.

## Cinema, gallery and power

Take the lift to B. Enter the piano bay for gallery access or use the studio consoles for playback. Anyone in a party can operate Server playback. Local files stay on the device that opened them.

- [Tour the cinema and operate the studio](docs/auditorium.md)
- [Trace the gallery wiring](docs/auditorium.md#speaker-gallery) and [operate the power plant](docs/auditorium.md#power)
- [Set up Server media](docs/drive-cinema.md) or [prepare a multichannel WAV](docs/auditorium-audio.md)

## Friends and graphics

- **Party chat** · Press **C**, swipe down with two fingers on the game view or choose **Watch party → Open chat**. Tap a five-second banner to reply. Messages go to all connected players. The last 100 messages stay in memory and are not sent to late joiners.
- **Shared equipment** · Each AV PC shares its unlocked session, active app, equipment selection, matrix preview selection, window size and position. Files, PIN digits and live video pixels stay local. Cabinet meters and lamp tests sync independently. Other players can see you sit, reach, drink and use a console or hub. The held game phone mirrors a small read-only raster; browsers that block SVG export draw visible native controls and text directly, never PIN inputs or embedded media.
- **Watch party** in Home Hub shows your name and connection status. The first player hosts. Physically shaded, articulated named avatars with batched rigid body details, house power, doors, lift, rack settings and cables, and supported device controls sync. Malformed packets are ignored before shared UI or state replay, a failed connection is isolated from healthy peers, and failed guest handshakes retry immediately. Peer packets bound world coordinates and nested shared-state sizes; phone JPEG dimensions are checked before decoding, and a rejected interactive object cannot stall other channels.
- Bedroom TV YouTube shares playback state. For local cinema playback, everyone opens the same file. Position and transport sync. Local files stay on each device.
- **Interiors** · Both lift approaches are open. The ground-floor lift keeps its ceiling lighting. Upstairs uses the original ceiling and slim glass joints. The cinema picture runs to the edge of the curved surface. Table tennis and billiards use fixed simulation steps for consistent bounces and collisions, reset their clocks on every synchronized launch, and stop idle physics work. Hinged and elevator doors skip unchanged transforms.
- **Lighting** · Baked directional probes light the rooms, stairs and cinema. Detached pavilions include fixture occlusion, diffuse bounce, and a bounded spill shared by their room breakers, preventing a powered-off pavilion from leaving its light leaking into the garden. L1 precomputes a separate light volume at startup, so entering the room does not add live lights. Hidden house and cinema groups skip world transform traversal until they reappear. Static batching preserves local rig transforms, authored PBR material properties and render/shadow ordering. With the hall lights off, the screen picture lights the hall: its average colour tints the room and lifts reflections on glossy surfaces and the timber walls, ceiling and decks, and a very dim floor keeps textures visible. The picture drives the baked `screen` layer. An analytic glow is available for older files without that layer. The entrance has a recessed tray and a crystal-style candle chandelier with a glass-like chain. A suspended concentric chandelier hangs at the centre of the auditorium ceiling. Auditorium stairs and decks use frameless glass guards, half height along the deck edge facing the screen. Both curved stair borders match the upstairs wall panels. Room and studio breakers still control their lighting.
- **Graphics** · Welcome display setup distinguishes the display media query from verified extended rgba16float WebGPU canvas output and reports compatibility fallbacks. SDR uses a calibrated AgX-based filmic color curve with a protected cinema shadow toe, midtone color retention and more natural highlight roll-off; supported HDR retains the existing extended-range curve and exposure. The room attempts WebGPU first. A failed startup can retry on a fresh WebGL 2 canvas. After device loss the room tries WebGPU once per minute before falling back on repeated resets. Reloading retries native support. The graphics menu controls quality, dynamic resolution and reflections. Mobile and desktop use baked captures for the ground floor, upper floor, cinema and control room. Shared house finishes switch maps by eye height. Former Live settings use Baked. Desktop High and Ultra enable bloom and contact shading independently of reflection settings. On SDR desktop, Ultra uses half-resolution, normal- and depth-aware ambient occlusion (SSAO), denoising and display-space FXAA in place of multisampling the extra attachments. High, HDR, mobile and fallback paths retain the lighter depth-tap shading, and iOS keeps post-processing disabled. All presets use a time-of-day sky with drifting, sun-shaded clouds, twilight haze, a directional sun and stars. Daylight now wraps outdoor surfaces and fades through the mansion’s glazed facades with depth, independently of room electricity. Reflection quality preserves each finish’s physical roughness rather than uniformly polishing matte surfaces. Clear architectural panes use dielectric materials and a Schlick-shaped grazing response with depth-safe alpha blending, avoiding foggy frontal views; privacy glazing stays frosted. Warm marble and stone use domain-warped mineral veining with correlated linear roughness and micro-relief; the floor atlas contains four distinct slabs at the original tile scale, with half-resolution textures on phones. Walnut and cinema timber share periodic warped growth rings, earlywood pores and ray flecks with matching linear roughness and relief; linen uses alternating interlaced yarns and subtle slubs, with smaller shared maps on mobile. Architectural brushed steel now has periodic directional abrasions with correlated metallic reflectance and roughness, desktop relief and an anisotropic specular lobe under High reflections; smooth polished lift doors preserve their existing satin finish. Desktop Ultra also caches a soft 2048² directional sunlight shadow map for the estate architecture and garden, refreshing it when the sun moves or the estate returns to view. Ultra also transmits directional sunlight through clear window apertures, with shadow receivers on opaque furniture and a throttled cache update when privacy shades move. Mobile uses the existing lower-cost lighting; the renderer drops the extra shadow map during graphics recovery. Dynamic resolution tolerates a single long frame and responds to sustained load. The civil-clock sky separates solar visibility from night fill, adds a mean-cycle waxing/waning moon with procedural lunar regolith, and uses subtly tinted stars; cloud cover attenuates the lunar disc and halo.
- **iPhone and iPad** · Use WebGPU when available (WebGL 2 only as fallback) and SDR with a 950,000-pixel drawing limit, up to 8× texture filtering, 4× edge smoothing on the normal WebGPU path (disabled during WebGL recovery) and no bloom or depth post-processing. Reflection maps remain baked. Mobile loads visible geometry first.
- **HDR** · Choose SDR, HDR10 or Dolby Vision during setup. HDR10 and Dolby Vision are preview presets. The game uses browser HDR when WebGPU, the display and the canvas support extended range. Other setups use SDR.

### Deployment credentials

VITE_DRIVE_API_KEY is browser-visible. Restrict the Drive API key by HTTP referrer to the deployed site and enable only Drive access. Rotate previously bundled relay credentials. Configure the GitHub Actions variable TURN_ENDPOINT with an HTTPS endpoint returning a JSON array of short-lived RTCIceServer records with single TURN URLs, usernames and credentials. Keep provider secrets on the issuing server. Without a relay, multiplayer uses direct ICE and may fail on restrictive networks.

## Development

The repository builds a static browser client. Party coordination runs on peers. Drive and TURN are external dependencies. No application server is deployed by this build.

The room limits queued GPU frames to eight when queue completion is available, and recovers when the GPU completion fence fails. Hidden tabs skip room drawing. Gallery visits retain auditorium audio while skipping the cinema picture feed. Server polling starts on load and stops on clear. Weather refresh is requested from the dashboard.


Use Node 22.13+ on the Node 22 line, or Node 24. GitHub Pages tests and builds `main` before deployment. [Workflow](.github/workflows/deploy.yml)

```sh
npm ci
npm test
npm run dev
npm run build -- --base=./
```

- **Startup** · Vite splits dynamic imports automatically. The production build checks that the red bow entry does not import the game or phone interfaces before setup. The phone shell must load before the phone OS. Desktop WebGPU prepares the starting view. WebGL compiles on demand without waiting for hidden rooms.
- **Code map** · [Navigation](src/house.ts) · [Mansion rooms](src/rooms/mansion/) · [Legacy L1](src/rooms/mansion/legacy-room/) · [Cinema and studio](src/rooms/auditorium/) · [Screen light](src/rooms/mansion/screen-light.ts) · [Power](src/rooms/mansion/power.ts) · [Panel](src/rooms/auditorium/power-panel.ts) · [Renderer](src/rooms/renderer.ts) · [Party sync](src/net.ts)
- **Audio code map** · [Rack engine and patching](src/rooms/auditorium/studio/engine.ts) · [Cable rules](src/rooms/auditorium/studio/patching.ts) · [Hall panning](src/rooms/auditorium/studio/spatial.ts) · [Hall gain](src/rooms/auditorium/studio/hall-gain.ts) · [Room tail](src/rooms/auditorium/studio/hall-room.ts) · [Rack devices](src/rooms/auditorium/studio/devices/) · [Object renderer](src/rooms/auditorium/studio/object-worklet.ts) · [Discrete worklet](src/rooms/auditorium/studio/discrete-worklet.ts) · [Speaker layout](src/rooms/auditorium/hall-speakers.ts) · [Garden and house sounds](src/audio.ts)
- **Shared TV and phone apps** · The launcher registry lives in [shared-apps.ts](src/tvos/shared-apps.ts). Each app downloads on first open.
- **Debug** · `Room.rooms.current()`, `Room.rooms.ids`, `Room.rooms.inspect("L2")`. Keep L1 collision bounds available before its interior loads.

### Lighting and reflection bake

The published game already includes the generated lighting and reflection assets. Run the bake from the repository root after changing fixed lights, the screen, room geometry, gallery meshes or rails, or reflective surfaces. Use the Node version above, install dependencies with `npm ci` and make sure Chromium is available. Set `BIRTHDAY_CHROME` to the executable path if the command `chromium` is unavailable.

```sh
node scripts/bake-lighting.mjs
npm test
npm run build -- --base=./
git diff --check
```

The [bake script](scripts/bake-lighting.mjs) regenerates the light probes, compact reflection atlas, fourteen HD reflection rows and gallery capture. Commit every changed output together. The Pages workflow builds from these files. Run `node scripts/check-probe-power.mjs` with Chromium to exercise actual baked-light rendering and independent grounds, observatory and master supplies, including uniform updates across light pipelines.

- [mansion-lighting.bin](src/assets/mansion-lighting.bin) contains seven directional layers for fixed lighting, bedrooms, studio ceiling and strip lights, the foyer cove, the cinema screen and the hall pendant. The [gallery compiler](scripts/bake-gallery.ts) appends full and compact lighting data in the same file. No separate phone bake is needed.
- [gallery-reflection.png](src/assets/gallery-reflection.png) captures six faces in the lit plant aisle. The gallery loads them on demand when reflections are enabled. Brushed steel uses a fixed strip highlight across the short face and baked vertex shading. Switching reflections off detaches the capture.
- [mansion-reflections.png](src/assets/mansion-reflections.png) contains compact 128 × 128 cube faces for the ground floor, upper floor, cinema, control room, exterior gardens, West Conservatory and East Wellness Pavilion. Desktop High reflections adds separate captures in all four guest suites and the west/east ground-floor wings plus the North Observatory Terrace, and opens the visited probe’s separately baked 256 × 256 row (`mansion-reflections-{room}-hd.png`) on demand; mobile keeps the unchanged seven-row compact atlas, and the gardens, conservatory and wellness pavilion have dedicated daylight captures with doorway hysteresis. All image cubemaps use upright, left-handed static-texture camera conventions, including the gallery capture. Estate reflection images are baked through the linear-to-sRGB material pipeline.

To check gallery loading, enter through the piano bay and inspect the gallery group's `userData.galleryLighting`. A value of `file` means the selected detail level matched the bake. A value of `fallback` means the gallery is using fixed shading. Check that the current binary was deployed with the matching geometry.
