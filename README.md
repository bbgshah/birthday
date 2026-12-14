# Birthday Mansion

[Play](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

First-person glass mansion with four upstairs bedrooms, the original L1 bedroom and birthday balcony, a roof terrace, a fenced estate and an underground cinema.

## Play

- **Move** with WASD or arrows. Click to capture the mouse and press Esc to release it. On touch, drag to turn or walk.
- **Interact** by aiming and clicking or tapping the object. Use **Stand up** to leave a seat.
- **Explore** the kitchen and billiards on the west side, bathroom and table tennis on the east, and four bedrooms and the front balcony upstairs.
- **Bedroom devices** share controls and preferences across rooms. Each room has a wall-mounted TV, phone, bedside Home Hub and three-monitor PC. Sit at the PC and use PIN **0201**. Window arrows move apps to the left landscape or right portrait display.
- **Garden** has layered planting around the front fountain, at the east garden door and along the veranda path, a rippling reflecting basin, and path lights that come on at dusk. Plant detail reduces with distance.
- **Lift** stops at **R** for the roof terrace, **1** for the upper gallery, **G** for the ground floor and **B** for the auditorium. The lift opens onto the rear section of the upper gallery. Use the landing button to call it.
- **Original L1** is behind the rear doors of the lift at **G**. Aim at or tap the rear **L1 PIN** keypad inside the cabin. If needed, choose **Go to G** in the popup. Enter **0201**, open the door at the rear landing and step inside. The side passage leads to a birthday balcony with two seats, a pink cake and candles you can tap to blow out. Fixed pink curtains replace the bedroom glazing and enclose the balcony on all sides and overhead. Use the landing button to bring the lift back.
- **House power** is in the left auditorium control room. Tap the wall panel to switch the main supply or individual circuits for each suite, ground-floor room, gallery, exterior, cinema, control room and lift. The panel remains usable during an outage. The lift finishes a trip already in progress before disabling new calls.
- **Studio** is in the right control room. The left monitor shows audio equipment and meters. Use the right monitor’s **Preview** to cue media at the desk, then **Transmit** to send it through the rack to the curved screen and 7.1 speakers. A powered screen displays **NO SIGNAL** while waiting for a feed. Use the equipment menus to change routing and settings. Local audio goes through the rack, so allow the power sequence to finish and check the selected inputs and patch cables. **Back** or Escape closes either monitor.

## Studio listening and metering

For wider stereo playback choose **AudioControl Maestro X7 → Mode → Upmix**, then **Transmit**. The hall uses eight virtual sources with head-relative binaural panning. Headphones make directional cues easier to hear. Use **Direct** for discrete multichannel files. Preview keeps a separate stereo cue. The equipment is an in-game interpretation of real models, with simplified controls and routing. The sound uses Web Audio processing without a Dolby decoder.

The fourth cabinet on the right shows the 3D positions of the speaker feeds, a relative coverage estimate at seated ear height, and eight peak/RMS meters. The map estimates attenuation from the speaker signals and positions. It does not measure sound pressure or simulate wall reflections. It goes dark in Preview. The player below shows the filename and time. Tap Play/Pause or tap a point on the progress bar to seek. Tap Open with no media selected to choose a file.

The top-left lamps follow the stereo HDMI input from the media server. The second panel uses the same peak thresholds for all eight speaker terminals. The upper row shows FL, FR, C and LFE. The lower row shows SL, SR, BL and BR. Teal indicates a signal, blue indicates a stronger level and red warns of a peak above −1 dBFS. The third panel scrolls six seconds of RMS levels for each channel. New samples appear at the right, with warmer colours for louder signals. These indicators leave the audio routing unchanged.

The VU modules have warm gold backlighting. The Fosi amplifier has two circular dials. Use the Lamp switch to dim the scales independently of audio playback.

### Troubleshooting studio playback

| What you see | What to check |
| --- | --- |
| The input lamps light up but the coverage map stays dark | Switch from **Preview** to **Transmit**. The input panel follows the source even when the hall is silent. |
| A stereo track has silent surround channels | Select **Upmix** on the Maestro X7. **Direct** preserves the channels in the file. |
| One speaker stays silent | Check that channel’s amplifier mute and the patch to its speaker terminal. |
| The map refreshes more slowly than the meters | Visible meters target 30 updates per second. The coverage map refreshes less often to reduce rendering work on phones. |

## Play with friends

- Enter a username and the party PIN on your first visit, then choose your audio and display formats. Your @username shows above your avatar and is remembered with your choices. Returning visits show the animated bow tie while the mansion loads, then open directly at your saved location. The first player hosts and can play immediately. Up to five friends can join for six players total. Open **Watch party** in Home Hub to see your name and connection status.
- See each other’s named walking avatars. Join and leave notices appear briefly at the top left. House controls, doors, the lift, studio settings and patch cables, and supported TV, phone and PC controls sync.
- Bedroom TV YouTube shares playback state. For cinema video, each person opens the same local file to sync play, pause and seeking. Local files and FLAC playback stay on each device.

## Graphics

Recessed round fixtures use textured lenses and baffles, visible light cones and directional baked illumination. Silver soffits and lift metal use prefiltered captures of the mansion, with separate captures for the auditorium. Use **Home Hub → Graphics** to change graphics settings in the mansion. Three.js WebGPU uses WebGL 2 as a fallback. Home Hub offers **Off**, **Baked**, **Live** and **High** reflections. Medium uses Baked reflections. Live and High capture reflections in the mansion and cinema while stationary on desktop and use prefiltered maps on mobile. High adds bloom when available. The scene uses 4× MSAA on mobile and desktop. On phones, choose **Ultra → Auto** for the highest automatic scale, up to 3× CSS dimensions within a 2.2 megapixel budget. Manual percentages are relative to CSS pixels. Dynamic resolution can drop Ultra to 77% of its starting dimensions and High to 67%. Turn it off for a fixed scale. Lower the preset if the phone runs warm or misses its frame target. The FPS overlay shows the longest frame gap and, on mobile WebGPU, how long pending frames stayed queued. The mansion and cinema pipelines warm up at startup. L1 loads on first entry and detaches from rendering and interaction as soon as you leave. Warm interior panels and fixed fixtures use precomputed, compressed directional lighting probes. Bedroom dimming and studio switches control separate layers of the bake. The outdoor sky and sun follow the device clock, while the elevator, bedroom devices and L1 use live lighting. The roof walkway and seating areas have separate pools of warm light. The roof and studio use their own baked reflection captures. The studio monitors and curved screen use a low-strength, angle-dependent reflection that follows the reflection setting.

## Development roadmap

Requires Node 22.6 or newer. GitHub Pages builds and deploys `main`. [Deployment workflow](.github/workflows/deploy.yml)

~~~sh
npm ci
npm test
npm run dev
npm run build -- --base=./
~~~

- [House and navigation](src/house.ts) · [Room modules](src/rooms/mansion/rooms/) · [Room bounds](src/rooms/mansion/layout.ts)
- After moving fixed fixtures or major reflective surfaces, regenerate the checked-in directional probes and reflection atlas with `node scripts/bake-lighting.mjs`. Set `BIRTHDAY_CHROME` to a Chromium or Chrome executable if it is outside PATH.
- [Legacy L1 room and balcony](src/rooms/mansion/legacy-room/) · [Lift keypad, rear landing and entry lifecycle](src/rooms/mansion/archive.ts) · [Roof terrace](src/rooms/mansion/roof.ts)
- Keep L1 collision bounds in its layout module so movement and saved positions work before any room assets load. Keep L1 meshes, textures, local lights and interactions inside the entry-loaded module.
- [Devices and player controls](src/rooms/runtime.ts) · [Cinema and studio](src/rooms/auditorium/) · [Silver lift](src/rooms/mansion/elevator.ts)
- [Studio controls](src/rooms/auditorium/studio/console/) · [Rack devices](src/rooms/auditorium/studio/devices/) · [Party sync](src/net.ts)
- [House power circuits](src/rooms/mansion/power.ts) · [Electrical panel](src/rooms/auditorium/power-panel.ts) · [Round fixtures and beams](src/rooms/mansion/downlights.ts)
- [Renderer](src/rooms/renderer.ts) · [Resolution controller](src/rooms/resolution.ts) · [Fixture lighting](src/rooms/mansion/light-probes.ts) · [Reflections](src/rooms/mansion/reflections.ts)
- Debug with `Room.rooms.current()`, `Room.rooms.ids` and `Room.rooms.inspect("L2")`. Old layout saves respawn in the foyer. Device preferences and studio settings persist locally.
