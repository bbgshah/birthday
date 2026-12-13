# Birthday Mansion

[Play](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

First-person glass mansion with four bedrooms, a fenced estate and an underground cinema.

## Play

- **Move** with WASD or arrows. Click to capture the mouse and press Esc to release it. On touch, drag to turn or walk.
- **Interact** by aiming and clicking or tapping the object. Use **Stand up** to leave a seat.
- **Explore** the kitchen and billiards on the west side, bathroom and table tennis on the east, and four bedrooms and the front balcony upstairs.
- **Bedroom devices** share playback and preferences across rooms. Each room has a wall-mounted TV, phone, bedside Home Hub and three-monitor PC. Sit at the PC and use PIN **0201**. Window arrows move apps to the left landscape or right portrait display.
- **Cinema** is below the rear grounds. Follow the lit veranda path to the glass lift. Aim at the curved screen for **Cinema controls**, then start the demo clip or select a local video. H.264 MP4 works across the most browsers.
- **Studio** is in the right control room. Tap the left monitor for equipment controls, speaker peaks, activity history and **Studio demo**. The right monitor mirrors Audi Screen 1 and opens cinema controls. The wall rack starts prewired. Power it on and allow six seconds for the amplifier. YouTube search and links use a separate visible player while the console is open. Use the media server for metered audio.

## Graphics

Three.js WebGPU with WebGL 2 fallback. Home Hub offers **Off**, **Live** and **High** reflections. High adds bloom on WebGPU. Off disables environment reflections. Desktop probes update at rest, and mobile uses prefiltered reflections in Live and High. Mobile uses a smaller render buffer, and dynamic resolution adjusts it as frame times change. The FPS overlay shows the longest frame gap and, on mobile WebGPU, how long pending frames stayed queued. Pipelines warm up at startup. Visible fixtures light the interiors, and the outdoor sky and lighting follow the device clock.

## Develop

Requires Node 22. GitHub Pages builds and deploys `main`. [Deployment workflow](.github/workflows/deploy.yml)

~~~sh
npm ci
npm run dev
npm run build -- --base=./
~~~

- [House and navigation](src/house.ts) · [Room modules](src/rooms/mansion/rooms/) · [Room bounds](src/rooms/mansion/layout.ts)
- [Devices and player controls](src/rooms/runtime.ts) · [Cinema and studio](src/rooms/auditorium/) · [Glass lift](src/rooms/mansion/elevator.ts)
- [Renderer](src/rooms/renderer.ts) · [Fixture lighting](src/rooms/mansion/lighting.ts) · [Reflections](src/rooms/mansion/reflections.ts)
- Debug with `Room.rooms.current()`, `Room.rooms.ids` and `Room.rooms.inspect("L2")`. Old layout saves respawn in the foyer. Device preferences and studio settings persist locally.
