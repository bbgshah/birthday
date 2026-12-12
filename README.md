# Birthday Mansion

[Live game](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

First-person mansion with five bedrooms, a west auditorium and a fenced estate.

## Play

| Action | Controls |
| --- | --- |
| Walk and look | **WASD** or arrows to walk. Click to capture the mouse and look. **Esc** frees it. On touch, drag horizontally to turn and vertically to walk. |
| Interact | Aim and click or tap nearby doors, seats, drawers, curtains and devices. Use **Stand up** to leave a seat or bed. |
| Find the mansion | Start in L1. Open the passage door beside the desk. Turn east down the west gallery for the foyer, or west for the auditorium. |
| Guest bedrooms | Either walnut stair reaches the landing. The Garden and Silk suites face the rear grounds. The West and East guest suites open off the side galleries. |
| Front balcony | From the upper gallery, open the sliding glass doors above the main entrance. |
| Explore the estate | Use the sliding glass doors at the grand entrance or veranda, or the east garden door. The sky and sunlight follow your device’s local time. |
| Watch a movie | Aim at the curved screen and select **Cinema controls**. Play the test clip or open a local video, then close the controls. The video follows the panel curvature and keeps its aspect ratio. H.264 MP4 is the most compatible format. |

All five bedrooms have a phone, laptop, TV and Home Hub. Media, app sessions and preferences are shared across bedrooms. Sit at the desk to start the laptop (PIN **0201**). Double-tap the phone or laptop to maximize or restore it. Home Hub contains the graphics, sound, lighting and scene controls.

The auditorium has six seats on the elevated deck, two control rooms by the foyer, and side stairs to the roof terrace. The right control room contains the working studio.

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
| World integration | [house.ts](src/house.ts) connects L1, west gallery, auditorium and mansion. Owns zone visibility, fixed light fixtures and movement between areas. |
| Floor plan | [mansion/layout.ts](src/rooms/mansion/layout.ts) defines bounds, stairs, suites and floor heights. Its sibling index.ts assembles the world and checks collisions. Ground floor is 0 m, gallery is 4.2 m. X is east, Y is up, Z is toward the front. |
| Building | [architecture.ts](src/rooms/mansion/architecture.ts) builds walls, windows, roof, portico and doors. [stairs.ts](src/rooms/mansion/stairs.ts) builds treads, handrails and chandeliers. [rotunda.ts](src/rooms/mansion/rotunda.ts) builds the curved gallery and glass railing around the stair landings. |
| Materials and props | [kit.ts](src/rooms/mansion/kit.ts) defines finishes, columns and colliders. [furnishings.ts](src/rooms/mansion/furnishings.ts) registers seating and curtains. [grounds.ts](src/rooms/mansion/grounds.ts) builds the garden and boundary. |
| Main bedroom and devices | [l1.ts](src/rooms/l1.ts) owns player controls and the frame loop. [device-rooms.ts](src/rooms/mansion/device-rooms.ts) anchors the shared device models and interfaces to each bedroom. [bedroom.ts](src/rooms/mansion/bedroom.ts) builds the L1 finishes and the 4.8 m north window. Device interfaces live in phone.ts, phoneos.ts, tvos/ and windows.ts. |
| Cinema and studio | [auditorium/](src/rooms/auditorium/) contains the cinema, tiers and control rooms. movie.ts maps local video and the studio feed to the curved screen. studio/ contains the equipment, patching, spatial sound and video pipeline. |
| Rendering and sound | [tracing.ts](src/tracing.ts) and shaders.ts configure L1 and cinema effects. L1 and the cinema budget shadow and reflection updates separately. The estate batches meshes by material, uses fixed warm light fixtures and PBR finishes, and gets its outdoor palette from [daylight.ts](src/rooms/mansion/daylight.ts). audio.ts supplies spatial sounds and garden ambience. [bridge.ts](src/bridge.ts) presents the 3D frame through WebGPU when available and falls back to the WebGL canvas if it fails. |
| Entry and settings | [main.ts](src/main.ts) loads onboarding and the interactive room. setup.ts handles start and continue. prefs.ts and bridge.ts handle audio, HDR and display settings. |

Use **kit.block()** to register a fixed prop's footprint. Give moving pieces a group and update them from **step()**. Use the **interact** callback for actions. Leave room around swing doors and stairs.

## Saves and debugging

- **birthday-save1** stores position, floor, heading and L1 controls. Continue resumes at the saved level. Legacy positions outside L1 return to the bedroom.
- **birthday-gfx5** and **birthday-av2** store graphics and audio preferences. **birthday-studio1** stores the studio wiring and controls.
- **Room.rooms.current()** reports the active zone. **Room.rooms.ids** lists the bedrooms. **Room.rooms.inspect("L2")** shows its bounds, floor and door location.
- Studio controls are on the faceplates. Tap two compatible rear ports to patch a cable. Tap an occupied port to unplug it. Power the sources, processors and amplifiers in order.
- Smoke test the L1 passage, both stair routes, all five bedrooms, exterior doors, both control rooms and local video after editing the world.
