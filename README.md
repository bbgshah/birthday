# Birthday Mansion

[Live game](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

First-person glass mansion with four bedrooms, a basement cinema and a fenced estate.

## Play

| Action | Controls |
| --- | --- |
| Walk and look | **WASD** or arrows to walk. Click to capture the mouse. **Esc** frees it. On touch, drag horizontally to turn and vertically to walk. |
| Interact | Aim and click or tap doors, seats, drawers, curtains and devices. Use **Stand up** to leave a seat. |
| Explore | Start in the foyer. The kitchen and billiards are on the west side. The bathroom and table tennis are on the east. Either glass stair leads to the bedrooms and front balcony. |
| Bedroom devices | Each bedroom has a wall-mounted TV, phone, bedside Home Hub and desk PC. Playback and preferences are shared. Home Hub controls lights, scenes, graphics and sound. |
| Desktop PC | Sit and tap the centre monitor. PIN **0201**. The arrow in each window title bar moves it between the centre, left landscape and right portrait screens. Double-tap the centre to maximize or restore. |
| Cinema | Exit through the rear veranda, follow the lit path and take the glass lift. Aim at the curved screen for **Cinema controls**. Play the test clip or a local video. H.264 MP4 has the broadest compatibility. |
| Studio | Enter the right control room. Tap two compatible ports to patch them. Tap an occupied port to unplug it. Power sources, processors and amplifiers in order. |

## Develop

~~~sh
npm ci
npm run dev
npm run build -- --base=./
git diff --check
~~~

Node 22, Vite 8, TypeScript 7 and Three.js 0.187. [GitHub Pages](.github/workflows/deploy.yml) builds **main** with a relative base path.

| Area | Entry points |
| --- | --- |
| World and navigation | [house.ts](src/house.ts) connects the floors and owns transitions and fixed fixtures. [layout.ts](src/rooms/mansion/layout.ts) defines room bounds and stair heights. Ground is **0 m**, gallery **4.2 m**, cinema floor **−14 m**. X is east, Y is up, +Z is toward the front. |
| Individual rooms | [mansion/rooms/](src/rooms/mansion/rooms/) holds one module per bedroom and ground-floor side room. [furnishings.ts](src/rooms/mansion/furnishings.ts) supplies shared furniture. Register footprints with **kit.block()** and actions with **interact**. |
| Glass and grounds | [architecture.ts](src/rooms/mansion/architecture.ts) builds the façade and partitions. [stairs.ts](src/rooms/mansion/stairs.ts) and [rotunda.ts](src/rooms/mansion/rotunda.ts) build stairs and rails. [grounds.ts](src/rooms/mansion/grounds.ts) builds the estate. [daylight.ts](src/rooms/mansion/daylight.ts) follows the device clock. |
| Devices | [runtime.ts](src/rooms/runtime.ts) owns player controls, the frame loop and device wiring. [device-rooms.ts](src/rooms/mansion/device-rooms.ts) places the shared device models. [workstation.ts](src/rooms/mansion/workstation.ts) builds the displays. Interfaces live in phone.ts, phoneos.ts, tvos/ and windows.ts. |
| Cinema | [basement.ts](src/rooms/mansion/basement.ts) sets the basement coordinates and transforms the cinema into mansion coordinates. [auditorium/](src/rooms/auditorium/) owns playback, seating and studio equipment. [elevator.ts](src/rooms/mansion/elevator.ts) owns the lift and its interlocked landings. |
| Rendering | [renderer.ts](src/rooms/renderer.ts) uses Three.js WebGPURenderer and TSL bloom. WebGL 2 fallback uses the same materials. [lighting.ts](src/rooms/mansion/lighting.ts) keeps fixture light separate from [reflection probes](src/rooms/mansion/reflections.ts). Pipelines warm at startup. Desktop reflection probes capture after movement stops. Mobile uses prefiltered reflections. |

## Saves and debugging

- **birthday-save1** keeps position, floor, heading and device controls. Saves from the old layout start in the foyer.
- **birthday-gfx5**, **birthday-av2** and **birthday-studio1** keep graphics, audio and studio settings. Old reflection toggles migrate to Off, Live or High.
- **Room.rooms.current()** reports the active zone. **Room.rooms.ids** lists the bedrooms. **Room.rooms.inspect("L2")** shows its bounds and door.
- After layout edits, check both foyer stairs, all bedroom doors, all three monitors, the glass lift in both directions, both control rooms and curved playback.
