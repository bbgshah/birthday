# Birthday Mansion

[Play](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

First-person glass mansion with four bedrooms, a fenced estate and an underground cinema.

## Play

- **Move** with WASD or arrows. Click to capture the mouse and press Esc to release it. On touch, drag to turn or walk.
- **Interact** by aiming and clicking or tapping the object. Use **Stand up** to leave a seat.
- **Explore** the kitchen and billiards on the west side, bathroom and table tennis on the east, and four bedrooms and the front balcony upstairs.
- **Bedroom devices** share playback and preferences across rooms. Each room has a wall-mounted TV, phone, bedside Home Hub and three-monitor PC. Sit at the PC and use PIN **0201**. Window arrows move apps to the left landscape or right portrait display.
- **Garden** has layered planting along the veranda and arrival paths, a rippling reflecting basin, and path lights that come on at dusk. Plant detail reduces with distance.
- **Cinema** is underground. Take the glass lift in the east-side nook off the rear salon. The lower doors open on the opposite side into the cinema foyer. Aim at the curved screen for **Cinema controls**, then start the demo clip or select a local video. H.264 MP4 works across the most browsers.
- **Studio** is in the right control room. Tap either monitor to zoom in and use **Back** or Escape to return. The left monitor shows live levels, peak readings, channel history and equipment controls. The right monitor mirrors Audi Screen 1 and runs the cinema controls, studio demo, media server and YouTube search. Use **Open audio** on the right monitor to start a local music file through the rack immediately. Start a YouTube track on the right monitor and press **Back** to see Now Playing on the curved screen. The YouTube player stays visible in the corner until you stop it or leave the auditorium. In desktop Chrome or Edge, choose **Meter tab audio**, select the Birthday tab and enable **Share tab audio** to feed its live mix through the rack. The original player handles audible playback while the rack meters the shared signal. Allow six seconds for the power sequence and amplifier startup.

## Graphics

Three.js WebGPU with WebGL 2 fallback. Home Hub offers **Off**, **Live** and **High** reflections. High adds bloom on WebGPU. Off disables environment reflections. Desktop probes update at rest, and mobile uses prefiltered reflections in Live and High. Mobile uses a smaller render buffer, and dynamic resolution adjusts it as frame times change. The FPS overlay shows the longest frame gap and, on mobile WebGPU, how long pending frames stayed queued. Pipelines warm up at startup. Fixed interior fixtures use directional lighting probes baked at startup. Bedroom dimming and studio switches control separate baked layers. The outdoor sky and sun follow the device clock, while the elevator and bedroom device lights use live lighting.

## Develop

Requires Node 22. GitHub Pages builds and deploys `main`. [Deployment workflow](.github/workflows/deploy.yml)

~~~sh
npm ci
npm run dev
npm run build -- --base=./
~~~

- [House and navigation](src/house.ts) · [Room modules](src/rooms/mansion/rooms/) · [Room bounds](src/rooms/mansion/layout.ts)
- [Devices and player controls](src/rooms/runtime.ts) · [Cinema and studio](src/rooms/auditorium/) · [Glass lift](src/rooms/mansion/elevator.ts)
- Studio internals · [Monitor controls and playback](src/rooms/auditorium/studio/console/) · [Rack device definitions](src/rooms/auditorium/studio/devices/)
- [Renderer](src/rooms/renderer.ts) · [Fixture lighting](src/rooms/mansion/lighting.ts) · [Reflections](src/rooms/mansion/reflections.ts)
- Debug with `Room.rooms.current()`, `Room.rooms.ids` and `Room.rooms.inspect("L2")`. Old layout saves respawn in the foyer. Device preferences and studio settings persist locally.
