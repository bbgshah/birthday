# Birthday Mansion

[Play](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

First-person glass mansion with a garden, roof terrace, five bedrooms including the original L1, and an underground cinema. Up to six players.

## Start and explore

- **First visit** · Enter your username and the party PIN, then pick audio and display formats. Returning visits reuse those choices and restore your saved location.
- **Controls** · WASD or arrows to move. Click to look and press Esc to release the mouse. On touch, drag to move or look and tap to interact. Use **Stand up** to leave a seat. Dining chairs stand you up into the outer aisle.
- **House** · Kitchen and billiards to the west, bathroom, dining and table tennis to the east. Four suites and a front balcony upstairs. Each suite has a TV, phone, Home Hub and three-monitor PC. Use **0201** at the PC and the window arrows to move apps between screens.
- **Outdoors** · Garden paths, fountains and a reflecting basin at ground level. The roof has a planted terrace, benches and a lit shelter.
- **Lift** · **R** roof, **1** upper gallery, **G** ground floor, **B** auditorium. Use the call button beside the landing doors.
- **Original L1** · At **G**, tap the cabin’s rear **L1 PIN** keypad and enter **0201**, then open the door at the rear landing. The room has an enclosed pink balcony with a cake, tappable candles and two seats. Approach the rear lift doors to call the cabin and reopen them. **Return to lift** also works.

## Cinema and studio

| Task | What to do |
| --- | --- |
| Open media | At **B**, tap the curved screen or either studio monitor. Choose **Open media** for a local image, video or audio file. MP3 and FLAC support depends on the browser. Bedroom TV handles YouTube playback. |
| Start the rack | Check **Main supply** and **Studio supply** in the left control room. Press **Rack sequencer** in the right control room and allow the startup sequence to finish. |
| Cue or play to the hall | **Preview** on the right monitor cues stereo at the desk. **Transmit** sends the feed to the curved screen and eight positional channels. **Screen + audio** must be on. The left monitor shows equipment, meters and patch settings. **Back** or Esc closes either monitor. |
| Choose the mix | On the **Maestro X7**, choose **Mode → Upmix** for stereo expansion or **Direct** for discrete channels. Headphones make the Web Audio binaural positioning easier to hear. |
| Read the top panels | Stereo HDMI input, then **FL / FR / C / LFE** above **SL / SR / BL / BR**, then six seconds of RMS history. Teal means signal, blue means stronger signal, and red marks peaks above −1 dBFS. |
| Read the fourth rack | Speaker positions, estimated coverage at seated ear height, and eight peak/RMS meters. Coverage uses speaker signals and distance and is active in Transmit. Below it are track name, play/pause and tap-to-seek. |
| Check missing audio | Check the rack startup, selected input, amplifier mute and speaker patch. Highlights on the input panel can appear while the hall is silent in Preview. **NO SIGNAL** means the powered screen is waiting for a feed. |

The racks reach the ceiling. Golden analogue VU meters include two circular Fosi dials. **Lamp** dims their scales. Visible meters target 30 Hz, with slower coverage updates and smaller textures at a distance.

**Drive movies** on the right studio monitor loads the shared movie folder. The host selects a title and presses **Transmit**. Each player loads the movie directly from Google Drive while playback controls sync. [Drive setup](docs/drive-cinema.md)

## Power

The **House power** panel in the left auditorium control room controls the mains and every room circuit. The physical bank beside it uses the same state as the panel and the studio wall switches.

| Physical switch | Controls |
| --- | --- |
| **Main supply** | All house circuits. Both panels remain usable during an outage. A moving lift completes its trip before new calls are blocked. |
| **Hall lights** | Auditorium room and aisle lighting. |
| **Screen + audio** | Curved-screen feed and hall audio. Studio preview can continue. |
| **Panel room** | Electrical control room lighting. |
| **Studio supply** | Rack power and the two studio lighting branches. Restoring supply leaves the rack sequencer off until restarted. |
| **Studio room** | Studio room lighting, also controlled by the wall rocker. |
| **Rack wash** | Console and rack lighting, also controlled by the wall rocker. |

**Green** means powered, **amber** means switched on without upstream supply, and **gray** means switched off.

## Friends and graphics

- **Watch party** in Home Hub shows your name and connection status. The first player hosts. Named avatars, house power, doors, lift, rack settings and cables, and supported device controls sync.
- Bedroom TV YouTube shares playback state. For cinema sync, everyone opens the same local file. Playback position and transport sync. Local media files stay on each device.
- WebGPU with WebGL 2 fallback. The entrance hall has the recessed tray and an opal vase pendant over the floor circle. Directional lighting and four room reflection captures are baked. The graphics menu controls quality, dynamic resolution and reflections. High reflections enable bloom. On mobile, reflections use the baked captures.

## Development

Node 22.6 or newer. GitHub Pages deploys `main`. [Workflow](.github/workflows/deploy.yml)

```sh
npm ci
npm test
npm run dev
npm run build -- --base=./
```

- **Rebake lighting and reflections** with `node scripts/bake-lighting.mjs` after moving fixed fixtures or changing reflective surfaces. Set `BIRTHDAY_CHROME` if Chromium is outside PATH.
- **Code map** · [Navigation](src/house.ts) · [Mansion rooms](src/rooms/mansion/) · [Legacy L1](src/rooms/mansion/legacy-room/) · [Cinema and studio](src/rooms/auditorium/) · [Power](src/rooms/mansion/power.ts) · [Panel](src/rooms/auditorium/power-panel.ts) · [Renderer](src/rooms/renderer.ts) · [Party sync](src/net.ts)
- **Debug** · `Room.rooms.current()`, `Room.rooms.ids`, `Room.rooms.inspect("L2")`. Keep L1 collision bounds available before its interior loads.
