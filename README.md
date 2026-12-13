# Birthday Mansion

[Play](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

First-person glass mansion with four bedrooms, a fenced estate and an underground cinema.

## Play

- **Move** with WASD or arrows. Click to capture the mouse and press Esc to release it. On touch, drag to turn or walk.
- **Interact** by aiming and clicking or tapping the object. Use **Stand up** to leave a seat.
- **Explore** the kitchen and billiards on the west side, bathroom and table tennis on the east, and four bedrooms and the front balcony upstairs.
- **Bedroom devices** share playback and preferences across rooms. Each room has a wall-mounted TV, phone, bedside Home Hub and three-monitor PC. Sit at the PC and use PIN **0201**. Window arrows move apps to the left landscape or right portrait display.
- **Garden** has layered planting around the front fountain, at the east garden door and along the veranda path, a rippling reflecting basin, and path lights that come on at dusk. Plant detail reduces with distance.
- **Cinema** is underground. Take the glass lift in the east-side nook off the rear salon. Walk in and tap **CINEMA** on the far side of the cabin. Continue straight through when the doors open. Use **REAR SALON** the same way to return. Tap the curved screen or either studio monitor and choose **Open media** for local images, video, and audio including MP3 and FLAC. File decoding depends on the browser.
- **Studio** is in the right control room. The left monitor shows audio equipment and meters. Use the right monitor’s **Preview** to cue media at the desk, then **Transmit** to send it through the rack to the curved screen and 7.1 speakers. A powered screen displays **NO SIGNAL** while waiting for a feed. Use the equipment menus to change routing and settings. Local audio goes through the rack, so allow the power sequence to finish and check the selected inputs and patch cables. **Back** or Escape closes either monitor.

## Play with friends

- Choose **Play with friends** on the welcome screen, or open **Watch party** in Home Hub. Enter the party PIN and pick a name. Up to six people can join. The first person in hosts. **Leave** disconnects, and **Continue** uses the PIN and name saved on this device.
- See each other’s named walking avatars. Join and leave notices appear briefly at the top left. House controls, doors, the lift, studio settings and patch cables, and supported TV, phone and PC controls sync.
- Bedroom TV YouTube shares playback state. For cinema video, each person opens the same local file to sync play, pause and seeking. Local files and FLAC playback stay on each device.

## Graphics

Use **Home Hub → Graphics** to change graphics settings in the mansion. Three.js WebGPU uses WebGL 2 as a fallback. Home Hub offers **Off**, **Live** and **High** reflections. High adds bloom on WebGPU. Off disables environment reflections. Desktop probes update at rest, and mobile uses prefiltered reflections in Live and High. Mobile uses a smaller render buffer, and dynamic resolution adjusts it as frame times change. The FPS overlay shows the longest frame gap and, on mobile WebGPU, how long pending frames stayed queued. Pipelines warm up at startup. Fixed interior fixtures use directional lighting probes baked at startup. Bedroom dimming and studio switches control separate baked layers. The outdoor sky and sun follow the device clock, while the elevator and bedroom device lights use live lighting.

## Develop

Requires Node 22. GitHub Pages builds and deploys `main`. [Deployment workflow](.github/workflows/deploy.yml)

~~~sh
npm ci
npm run dev
npm run build -- --base=./
~~~

- [House and navigation](src/house.ts) · [Room modules](src/rooms/mansion/rooms/) · [Room bounds](src/rooms/mansion/layout.ts)
- [Devices and player controls](src/rooms/runtime.ts) · [Cinema and studio](src/rooms/auditorium/) · [Glass lift](src/rooms/mansion/elevator.ts)
- [Studio controls](src/rooms/auditorium/studio/console/) · [Rack devices](src/rooms/auditorium/studio/devices/) · [Party sync](src/net.ts)
- [Renderer](src/rooms/renderer.ts) · [Fixture lighting](src/rooms/mansion/lighting.ts) · [Reflections](src/rooms/mansion/reflections.ts)
- Debug with `Room.rooms.current()`, `Room.rooms.ids` and `Room.rooms.inspect("L2")`. Old layout saves respawn in the foyer. Device preferences and studio settings persist locally.
