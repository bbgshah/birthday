# Birthday Mansion

[Play](https://bbgshah.github.io/birthday/) · [Changelog](CHANGELOG.md)

First-person glass mansion with a garden, five bedrooms including the original L1, and an underground cinema. Up to six players.

## Start and explore

- **First visit** · Enter your username and the party PIN, then pick audio and display formats. Use Back to revise audio without losing the display selection. Reduced motion skips the introduction. Returning visits reuse those choices and restore your saved location.
- **Controls** · WASD or arrows to move. Click to look and press Esc to release the mouse. On touch, drag to move or look and tap to interact. Use **Stand up** to leave a seat. Dining chairs stand you up into the outer aisle.
- **House** · Kitchen and billiards to the west, bathroom, dining and table tennis to the east. Four suites and a front balcony upstairs. Each suite has a TV, Home Hub and three-monitor PC. Black racing chairs face the desks. Double-tap a monitor to resize it. Powered-off screens are black. Use **0201** at the PC and the window arrows to move apps between screens.
- **Curtains** · Tap the silver pleated side or back curtains in any upstairs suite to open or close that pair. The original L1 birthday balcony has two operable curtains as well. Curtain positions sync in a watch party.
- **Outdoors** · Garden paths, fountains and a reflecting basin at ground level.
- **Lift** · **1** upper gallery, **G** ground floor, **B** auditorium. Tap the arrow beside the twin steel doors to call the lift. The rectangular buttons glow red around the edges when called.
- **Original L1** · At **G**, tap the cabin’s rear **L1 PIN** keypad and enter **0201**, then open the door at the rear landing. The room has an enclosed pink balcony with a cake, tappable candles and two seats. Approach the rear lift doors to call the cabin and reopen them. **Return to lift** also works.

## Cinema and studio

[Speaker gallery](#speaker-gallery) · [Movement and object audio](#movement-and-object-audio) · [Signal flow](docs/auditorium-audio.md) · [Deployment credentials](#deployment-credentials)


| Task | What to do |
| --- | --- |
| Open media | Tap the curved screen at **B**, or sign into either upper studio monitor with **0201** and open **Media & Drive**. The desktop also has rack and individual equipment apps. Minimize to the taskbar, maximize, restore or close a window without interrupting transmission. Use **Open media** for a local image, video or audio file, or **Drive movies** on the right monitor. File playback depends on browser codec support. Bedroom TVs also play YouTube. |
| Start the rack | Take the lift to **B**, climb to the seating deck, and take either side stair to the rear mezzanine. The studio and electrical room share the centre corridor, with walkways in front of and behind both rooms. Check **Main supply** and **Studio supply** in the electrical room. Press **Rack sequencer** in the studio and allow the startup sequence to finish. |
| Piano | At **B**, turn right after leaving the lift. Walk through the automatic gallery door to the glass dome beneath the curved stairs. The right opening leads back to the aisle. Tap the grand or its bench. Play chords with multiple fingers, slide between notes, or use **A W S E D F T G Y H U J K O L P ;** in ascending order. Octave buttons cover A0–C8. Tap **Sustain** or hold Space. **Leave** or Esc returns to the gallery. The synthesized piano plays locally, independently of Transmit. |
| Cue or play to the hall | **Preview** on the right monitor cues stereo at the desk. Local media opened from the curved screen selects **Transmit** automatically. In the studio, **Transmit** starts or resumes the selected media and sends it to the hall. Stereo MP3 and MP4 expand across the 42 outputs with **Object upmix** enabled on the A/V matrix. Switch it off to hear the original channel mapping. If your browser asks for a playback gesture after rack startup, tap **Play**. **Screen + audio** must be on. The left monitor shows equipment, meters and patch settings. **Close** or Esc closes either monitor. The desktop adapts to portrait and landscape. |
| Play discrete stems | On the left console, select **Open WAV stems**, load a 48 kHz interleaved 42–44 channel PCM WAV, then press **Play stems**. The transport selects the matrix's **42 PCM stems** input and enables Transmit. |
| Read the rack displays | Stereo HDMI input, peak indicators for all 42 speaker lines, six seconds of RMS history, and sample-clock status on the opposite wall. |
| Adjust hall volume | Open **Hall Volume** above the disc transport or on the left monitor. **Master** adjusts hall level and defaults to +2 dB. The speaker groups have individual trims and group mutes. At −60 dB a speaker is muted. Studio Preview has its own level. |
| Read the fourth rack | Speaker positions, estimated coverage at seated ear height and 42 peak/RMS meters. Coverage is active in Transmit. Below it are the active programme name, play/pause and tap-to-seek controls for movie or discrete WAV playback. |
| Check missing audio | Check the rack startup, selected input, amplifier mute and speaker patch. Highlights on the input panel can appear while the hall is silent in Preview. **NO SIGNAL** means the powered screen is waiting for a feed. |

The auditorium uses **22.4.16** (EarLevel.LFE.Height) for 42 discrete signals before the browser's positional listening mix.

| Layer | Channels | Architectural location |
| --- | --- | --- |
| X · EarLevel | 22 | At seated ear height. The **Screen** zone is L, LC, C, RC, R. The **Surround** zone is five grilles on each side and seven across the rear. |
| Y · LFE | 4 | Four separate, authored bass tracks feeding recessed baffles at the front and rear corners. |
| Z · Height | 16 | Eight grilles in the vertical timber-and-brass cove directly below the ceiling, four per side at roughly 30–45° from the reference seat, plus eight flush ceiling grilles in two rows of four at roughly 50–65°. |

The main rack carries the A/V matrix, patching, power amplifiers and 42 speaker terminations. The opposite-wall rack houses the PCM transport, 42-channel stagebox, clock diagnostics and virtual A/B power distribution. Three 14-channel PCM trunks link the source, matrix and stagebox. The stagebox breaks the banks out into individually patchable amplifier and speaker lines. HDMI picture follows the existing selector, scaler and display chain. The desk keeps its stereo preview and analogue VU meters. The field display and rack canvases use distance-scaled textures and capped refresh rates.

Every stem uses the same 48 kHz sample clock and frame origin. The discrete WAV matrix adds no per-channel delay, decorrelation or bass redirection. The stereo media mix anchors common material at the screen and uses the stereo difference to lift ambience and background detail into the sides, rear and upper layers. Fast attacks duck those effects feeds. Four sub feeds split deep front bass and the upper-bass support at the rear. The headphone listening mix renders elevation through eight binaural sectors. The render worklet writes directly into browser-provided buffers, sanitizes invalid samples, and contributes silence for unavailable frames. The PCM worker reads ahead and reports late or incomplete blocks. They leave a gap on the shared timeline. The matrix and listener output reserve headroom and use zero-lookahead, sample-peak soft limiting. Brownouts and browser/device scheduling still determine real-world playback availability and latency.

For movies, picture and soundtrack share the browser media element's playback clock. The discrete WAV transport runs on the AudioContext timeline and has its own play, pause and seek controls. [Stem order, routing and diagnostics](docs/auditorium-audio.md)

**Pocket phone** · Swipe up with two fingers on the game view, or press **P** while walking or seated. Swipe up to unlock with **0201**. Open **Instructions** for the guide. Tap objects directly, including those without icons. **Home** controls the current room’s lights, appliances and curtains. Swipe up from the bottom to return to the launcher. Use the phone close control or **P** to put it away. Players see each other raise the handset. Only its owner can use it. The party receives a small, read-only image of the in-game display up to twice a second. Visible text can be seen by others. Passcode feedback, input fields, camera feeds and embedded video are omitted. Browsers that block image export show a simplified view.

**Screen curtains** · Tap the curved screen and choose **Close curtains** or **Open curtains** in cinema controls. Both pleated panels gather along the curved rail. The curtain position is shared and independent of playback.

**Party state** includes doors, lift destinations, curtains, lights, breakers, drawers, the basin tap, candles, rack settings and patch cables. New arrivals receive current settings. Piano keys, billiards strikes and table tennis serves are live events. Cameras, local files, browser permissions and personal menus stay local.

**Drive movies** lists audio and video from the shared folder. The host selects a title and presses **Transmit**. Each player fetches the file directly from Google Drive while playback controls sync. Preload shows the percentage of the next **10 seconds** buffered continuously on your device, capped at the remaining runtime. Party shows the lowest percentage and the ready count. Transmit, resume, a seek during playback or a new arrival waits for everyone. If anyone has under roughly a second buffered or stops reporting, playback pauses to refill. Tap **Enable playback** when prompted. A browser that cannot load the file can hold the party until it reconnects or leaves. Audio-only files show the track and progress on the curved screen. [Drive setup](docs/drive-cinema.md)

### Speaker gallery

From the mansion lift at **B**, take the right-hand automatic door into the piano bay. Continue to the signed service doors opposite. Follow the stairs to the side and rear walkways, then the longer flight to the ceiling deck. Return through the same doors. Saves retain your last location outside the service space.

### Movement and object audio

Sign in at either studio PC, power the rack and select **Movement**. Choose **Flyover**, **Orbit** or **Rain** at a low listening level with Media routed to Transmit. Plan and elevation use the live worklet coordinates. The meters show object-renderer peaks before rack gain, not the separate WAV path. The processor's **Object upmix** switch selects a derived 7.1 bed with moving bands or original stereo. Discrete input routing is unchanged.

Phone **Instructions** includes reduced motion, reduced flashes and **Copy bug report**. Diagnostics stay on the clipboard until you share them. Flash reduction lowers contrast and slows the display updates. It cannot make arbitrary videos safe.

## Power

The **House power** panel in the upper auditorium electrical room controls the mains and every room circuit. The physical bank beside it uses the same state as the panel and the studio wall switches.

| Physical switch | Controls |
| --- | --- |
| **Main supply** | All house circuits. Both panels remain usable during an outage. A moving lift completes its trip before new calls are blocked. |
| **Hall lights** | Auditorium room and aisle lighting, including the ceiling chandelier, wall coves and stair LED strips. |
| **Screen + audio** | Curved-screen feed and hall audio. Studio preview can continue. |
| **Panel room** | Electrical control room lighting. |
| **Studio supply** | Rack power and the two studio lighting branches. Restoring supply leaves the rack sequencer off until restarted. |
| **Studio room** | Studio room lighting, also controlled by the wall rocker. |
| **Rack wash** | Console and rack lighting, also controlled by the wall rocker. |
| **Foyer cove** | Recessed light around the entrance ceiling. The chandelier stays on the **Foyer, stairs and rear salon** circuit. |

**Green** means powered, **amber** means switched on without upstream supply, and **gray** means switched off.

## Friends and graphics

- **Watch party** in Home Hub shows your name and connection status. The first player hosts. Named avatars, house power, doors, lift, rack settings and cables, and supported device controls sync.
- Bedroom TV YouTube shares playback state. For local cinema playback, everyone opens the same file. Position and transport sync. Local files stay on each device.
- **Interiors** · Both lift approaches are open. The ground-floor lift keeps its ceiling lighting. Upstairs uses the original ceiling and slim glass joints. The cinema picture runs to the edge of the curved surface. Table tennis and billiards use fixed simulation steps for consistent bounces and collisions.
- **Lighting** · Baked directional probes light the rooms, stairs and cinema. L1 precomputes a separate light volume at startup, so entering the room does not add live lights. Hidden house and cinema groups skip world transform traversal until they reappear. With the hall lights off, the screen picture lights the hall: its average colour tints the room and lifts reflections on glossy surfaces and the timber walls, ceiling and decks, and a very dim floor keeps textures visible. It uses the baked `screen` layer once rebaked, and a live analytic glow until then (`src/rooms/mansion/screen-light.ts`). The entrance has a recessed tray and a crystal-style candle chandelier with a glass-like chain. A suspended concentric chandelier hangs at the centre of the auditorium ceiling. Auditorium stairs and decks use frameless glass guards, half height along the deck edge facing the screen. Both curved stair borders match the upstairs wall panels. Room and studio breakers still control their lighting.
- **Graphics** · WebGPU with WebGL 2 fallback. The graphics menu controls quality, dynamic resolution and reflections. Mobile and desktop use baked captures for the ground floor, upper floor, cinema and control room. Shared house finishes switch maps by eye height. Former Live settings use Baked. High also enables bloom and depth-based contact shading. All presets use a time-of-day sky with drifting clouds, a directional sun and stars. Dynamic resolution tolerates a single long frame and responds to sustained load.
- **iPhone and iPad** · Use WebGL 2 and SDR with a 950,000-pixel drawing limit, up to 4× texture filtering, no multisampling and no bloom or depth post-processing. Reflection maps remain baked. Mobile loads visible geometry first.
- **HDR** · Choose SDR, HDR10 or Dolby Vision during setup. HDR10 and Dolby Vision are preview presets. The game uses browser HDR when WebGPU, the display and the canvas support extended range. Other setups use SDR.

### Deployment credentials

VITE_DRIVE_API_KEY is browser-visible. Restrict the Drive API key by HTTP referrer to the deployed site and enable only Drive access. Rotate previously bundled relay credentials. Configure the GitHub Actions variable TURN_ENDPOINT with an HTTPS endpoint returning a JSON array of short-lived RTCIceServer records with single TURN URLs, usernames and credentials. Keep provider secrets on the issuing server. Without a relay, multiplayer uses direct ICE and may fail on restrictive networks.

## Development

Node 22.6 or newer. GitHub Pages deploys `main`. [Workflow](.github/workflows/deploy.yml)

```sh
npm ci
npm test
npm run dev
npm run build -- --base=./
```

- **Rebake lighting and reflections** with `node scripts/bake-lighting.mjs` after moving fixed fixtures or changing reflective surfaces. The script replaces both generated assets in `src/assets`. It bakes a `screen` light layer from the fixtures in front of the curved screen; rebake after moving the screen or changing the hall shell. Commit them together. Set `BIRTHDAY_CHROME` if Chromium is outside PATH.
- **Code map** · [Navigation](src/house.ts) · [Mansion rooms](src/rooms/mansion/) · [Legacy L1](src/rooms/mansion/legacy-room/) · [Cinema and studio](src/rooms/auditorium/) · [Screen light](src/rooms/mansion/screen-light.ts) · [Power](src/rooms/mansion/power.ts) · [Panel](src/rooms/auditorium/power-panel.ts) · [Renderer](src/rooms/renderer.ts) · [Party sync](src/net.ts)
- **Shared TV and phone apps** · The launcher registry lives in [shared-apps.ts](src/tvos/shared-apps.ts). Each app downloads on first open.
- **Debug** · `Room.rooms.current()`, `Room.rooms.ids`, `Room.rooms.inspect("L2")`. Keep L1 collision bounds available before its interior loads.
