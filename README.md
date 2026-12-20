# Zaina’s Blossom House

This unmerged edition uses rose enamel, deep rosewood, pearl trim, pink velvet, floral frames and a bow-wearing kitten on the phone. The original L1 keeps its own finishes. The phone, PC and rack controls retain the same positions and actions.

**Adding photos** · Place portrait JPEGs in `src/rooms/portraits/` as `L2.jpg`, `L3.jpg`, `L4.jpg`, `L5.jpg` or `piano.jpg` and rebuild. Each photo fills a 4:5 opening with a centred crop. Missing files leave the illustrated cards in place. Photos in a public repository or Pages build will be publicly accessible.

[Play main](https://bbgshah.github.io/birthday/) · [Changelog](CHANGELOG.md) · [Lighting and reflection bake](#lighting-and-reflection-bake)

First-person glass mansion with a garden, five bedrooms including the original L1, and an underground cinema. Up to six players.

## Start and explore

- **First visit** · Enter your username and the party PIN, then watch the original bow and hardware introduction and pick audio and display formats. Use Back to revise audio without losing the display selection. Reduced motion skips the introduction. Returning visits reuse those choices and restore your saved location.
- **Controls** · WASD or arrows to move. Click to look and press Esc to release the mouse. On touch, drag to move or look and tap to interact. Use **Stand up** to leave a seat. Dining chairs stand you up into the outer aisle.
- **House** · Kitchen and billiards to the west, bathroom, dining and table tennis to the east. Four suites and a front balcony upstairs. Each suite has a TV, Home Hub and single-monitor PC. Rose racing chairs face the desks. Double-tap a monitor to resize it. Powered-off screens are black. Use **0201** at the PC and the window arrows to move apps between screens.
- **Curtains** · Tap the blush pleated side or back curtains in any upstairs suite to open or close that pair. The original L1 birthday balcony has two operable curtains as well. Curtain positions sync in a watch party.
- **Outdoors** · Garden paths, fountains and a reflecting basin at ground level.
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

## Cinema and studio

[Speaker gallery](#speaker-gallery) · [Movement and object audio](#movement-and-object-audio) · [Signal flow](docs/auditorium-audio.md) · [Deployment credentials](#deployment-credentials)


| Task | What to do |
| --- | --- |
| Open media | At **B**, open **Phone → Home → Auditorium**, or sign into either upper studio monitor with **0201** and open **Server**. The desktop also has rack and individual equipment apps. Minimize to the taskbar, maximize, restore or close a window without interrupting transmission. Use **Open media** for a local image, video or audio file, or **Server** on the phone or right monitor. File playback depends on browser codec support. Bedroom TVs also play YouTube. |
| Start the rack | Take the lift to **B**, climb to the seating deck, and take either side stair to the rear mezzanine. The studio and electrical room share the centre corridor, with walkways in front of and behind both rooms. Check **Main supply** and **Studio supply** in the electrical room. Allow automatic startup to finish, or press **Rack sequencer** if manually stopped. |
| Piano | At **B**, turn right after leaving the lift. Tap the gallery door and walk through to the piano beneath the curved stairs. Tap the grand or its bench. Play chords with multiple fingers, slide between notes, or use **A W S E D F T G Y H U J K O L P ;** in ascending order. Octave buttons cover A0–C8. Tap **Sustain** or hold Space. **Leave** or Esc returns to the gallery. The synthesized piano plays locally, independently of Transmit. |
| Cue or play to the hall | **Preview** on the right monitor cues stereo at the desk. Local media opened from Home selects **Transmit** automatically. In the studio, **Transmit** starts or resumes the selected media and sends it to the hall. Stereo MP3 and MP4 expand across the 42 outputs with **Object upmix** enabled on the A/V matrix. Switch it off to hear the original channel mapping. If your browser asks for a playback gesture after rack startup, tap **Play**. **Screen + audio** must be on. The left monitor shows equipment, meters and patch settings. Esc minimizes the active window. Use **Leave PC** in the Start menu or the ✕ to exit. The desktop adapts to portrait and landscape. |
| Play discrete stems | In the studio WAV app, select **Open WAV stems**, load a 48 kHz interleaved 42–44 channel PCM WAV, then press **Play stems**. The transport selects the matrix's **42 PCM stems** input and enables Transmit. |
| Read the rack displays | Stereo HDMI input, peak indicators for all 42 speaker lines, six seconds of RMS history, and sample-clock status on the opposite wall. |
| Adjust hall volume | Open **Hall Volume** above the disc transport or on the left monitor. The hall output is calibrated 6 dB louder across all 42 channels, including the four subs. **Master** and the speaker trims still default to **0 dB**. Group mutes and saved adjustments still apply. At −60 dB a speaker is muted. Studio Preview has its own level. |
| Read the fourth rack | Live carriage positions, estimated coverage at seated ear height and 42 peak/RMS meters. Coverage is active in Transmit. Below it are the active programme name, play/pause and tap-to-seek controls for movie or discrete WAV playback. |
| Check missing audio | Check the rack startup, selected input, amplifier mute and speaker patch. Highlights on the input panel can appear while the hall is silent in Preview. **NO SIGNAL** means the powered screen is waiting for a feed. |

### Speaker layout

The **22.4.16** auditorium renders 42 discrete feeds before the browser mixes them for the listener. Nine speakers stay fixed. The other 33 move along rails behind the vents.

| Layer | Fixed | Moving | Placement |
| --- | ---: | ---: | --- |
| Ear level | 5 | 17 | L, LC, C, RC and R at the screen. Five carriages on each side and seven at the rear. |
| Bass | 4 | 0 | Front and rear baffles. A discrete WAV can supply four separate bass tracks. |
| Height and top | 0 | 16 | Eight overhead rails serve the upper wall coves and eight serve the ceiling vents. |

### Audio routing

| Source | What reaches the hall |
| --- | --- |
| Stereo with **Object upmix** | A derived 7.1 bed and six moving broadband objects. Frequency bands guide placement while the feeds retain low mids and treble. Shared attacks favor the centre. All four subs receive the same filtered bass signal before individual trims. |
| Stereo with upmix off | Original L/R. Direct stereo is also the fallback if the object worklet cannot start. |
| Authored WAV | 42 discrete lanes plus optional dry transient and reverb send lanes. The 48 kHz transport preserves alignment without adding channel delays or bass redirection. |

Object upmix adds a little stereo width above the bass range and a gentle treble lift. The four sub feeds branch off before these adjustments. Side and rear feeds keep some sound shared by both stereo channels, so centred instruments remain audible. The rear pair follows the side feeds in phase at lower gain. All moving speakers use full-band equal-power panning without a delayed room return. These feeds are derived from stereo. Use authored WAV stems for isolated recordings.

Three 14-channel PCM trunks feed the stagebox, amplifiers and speaker lines. The opposite-wall rack includes the MC-33 rail display, gallery patch, PCM transport, clock diagnostics and A/B power distribution. The fourth rack estimates coverage from live speaker positions and patched levels. The Movement app shows renderer peaks **before** rack trims.

Movies use the media element clock. WAV playback follows the AudioContext clock. Missing PCM blocks leave a silent gap without shifting later blocks. [Channel order, limiter and diagnostics](docs/auditorium-audio.md)

### Phone and shared controls

**Studio monitors** · Each desk screen holds a still of its own last desktop or app when you leave. Select the HDMI monitor inside the video console for live playback. Leaving the PC stops desktop drawing while audio and transmitted media continue.

**Pocket phone** · Swipe up with two fingers on the game view, or press **P** while walking or seated. Swipe up to unlock with **0201**. Open **Instructions** for the guide. Tap objects directly, including those without icons. **Home** controls the current room’s lights, appliances and curtains. Swipe up from the bottom to return to the launcher. Double-tap outside the handset, use the close control or press **P** to pocket it. Unlocking resumes the current app or launcher page during the same session. Players see each other raise the handset. Only its owner can use it. The party receives a small, read-only image of the in-game display up to twice a second. Visible text can be seen by others. Passcode feedback, input fields, camera feeds and embedded video are omitted. Browsers that block image export show a simplified view.

**Home** · White tiles show active switches and charcoal tiles show inactive switches. Unlocking into a running app restores it with a short zoom unless reduced motion is enabled.

**Auditorium remote** · Swipe up with two fingers or press **P** and open **Home**. The Auditorium card works across floor B, including the lift at B, piano bay, seats, studio, speaker gallery and behind the screen. The curved screen is display-only. With **Baked** or **High** reflections, powering the screen off reveals a glossy surface using the saved cinema capture. The picture and NO SIGNAL surfaces have no glass reflection, including when playback is paused. Choose **Open media** for a local file or **Server** as party host. Preview cues at the desk. Transmit plays in the hall. The phone and studio share playback, seeking, audio looping and party preload status. Putting away the phone leaves the programme running.

**Screen curtains** · In **Phone → Home → Appliances**, choose **Close curtains** or **Open curtains**. Both pleated panels gather along the curved rail. The curtain position is shared and independent of playback.

**Party state** includes doors, lift destinations, curtains, lights, breakers, drawers, the basin tap, candles, rack settings and patch cables. New arrivals receive current settings. Piano keys, billiards strikes and table tennis serves are live events. Cameras, local files, browser permissions and personal menus stay local.

**Server** · Anyone in the party can choose a title, transmit, pause, resume or seek. The host coordinates the clock. Each device downloads files up to 64 MiB into a local playback URL before decoding. Larger files and failed downloads use browser streaming with a 10-second contiguous target, capped at the remaining duration. Stale readiness reports cannot interrupt an active stream. Use **Enable playback** if the browser requires a tap. Local files stay on your device.

### Speaker gallery

From the mansion lift at **B**, tap the right-hand door into the piano bay. Tap the signed service doors opposite to enter the gallery. Climb to **01 SURROUNDS**. Take the long flight here or follow the rear aisle around the lift to the right-hand flight. Both reach **02 OVERHEAD** and work in either direction. The rear aisle is 2.6 m wide. All seven rear cabinets and their tracks are mounted beyond the lift shaft, inside the guard line. At the first landing, follow either side to the graded link onto **01 SCREEN**. The steel ramps pass outside the side walls. Both ends connect to form a circuit around the lift, with guards around the roof and trolley slots. Return through the same doors. Saves retain your last location outside the service space.

**Behind the screen** · At the top of the long stair, follow the end wall to the screen-side landing. Cross the short metal landing and take the narrow switchback stairs down. **03 UPPER** leads to the upper cable run. At **01 SCREEN**, turn onto the curved service deck to inspect the backs of L, LC, C, RC and R. **00 LOOMS** reaches the bottom wiring run. Retrace the stairs to **04 GALLERY** to leave.

The black screen backing carries paired tension drums, service boxes and wiring to the curved distribution rails. Studio patch leads and breaker feeds use round cross-sections with bends sampled at each corner.

The rack riser feeds open wall channels with smooth, thicker cable jackets, clips and junctions. Cable loops have individual lengths at the screen, bass baffles and moving cabinets. Carriage loops take up slack as the speaker travels. Separate branches reach the four bass baffles and the curved screen installation. These are physical models of the existing 42 lines. They do not change speaker assignments or levels.

Numbered plates identify the 33 rose moving cabinets. The cabinets and fixed speaker faces are 6% larger, with unchanged rail travel and acoustic positions. The gallery applies your **Texture Sharpness** setting on first entry and skips hidden seating and studio geometry while you are inside. Follow each smooth lead from the tray to its carriage. The gallery uses timber acoustic panels, brass trim, recessed grilles and suspended diffusers.

The shipped [lighting bake](#lighting-and-reflection-bake) covers both gallery detail levels. Static surfaces use baked vertex lighting. As each carriage moves, its cabinet, mounts and flexible lead interpolate between 65 lighting samples along the rail. The gallery adds no live lights or shadow rays. **Hall lights** controls the gallery as well as the cinema.

### Movement and object audio

Sign in at either studio PC, power the rack and select **Movement**. Choose **Flyover**, **Orbit** or **Rain** at a low listening level with Media routed to Transmit. Plan and elevation use the live worklet coordinates. The renderer supports up to 16 voices on phones and 48 on desktop, including the six upmix objects. Motion targets update at 60 Hz and 100 Hz respectively. Those rates are independent of display FPS.

Phone **Instructions** includes reduced motion, reduced flashes and **Copy bug report**. Diagnostics stay on the clipboard until you share them. Flash reduction lowers contrast and slows the display updates. It cannot make arbitrary videos safe.

## Power

**Electrical plant** · At B enter the piano bay, then the signed speaker gallery. Stay on the bottom floor. Turn right for **House power** and its physical main switch. The old left mezzanine room is empty. Turn left for the first bank, or follow the marked aisle behind the lift to reach the second bank and water plant.

Follow the thick black incoming cables to **TX-01**. Throw the large red handle to disconnect or restore the house, including the lift. The main rocker beside the board operates the same breaker. Line voltage stays visible when the load side is disconnected.

Each of the 22 bays has direct controls. Tap its lever or DIN bank to switch the branch, the dial or screen to cycle voltage/current, phase voltages and power/frequency, and the top plate to toggle lamp test. Patch racks and eight rear racks mirror selected branches. Their lower panels operate the branch and their displays cycle the meter. Readings are simulated from breaker state and load, with the cinema level bar driven by audio telemetry. No pop-up menu is required.

Both bottom aisles reach the curved screen deck. The north end also leads to the rear rack row. The rear cross trays bend into individual wall glands on either side of the rack row. Covered tap boxes join the cabinet feeds below the ladder. Follow the blue bundles through the stacked cable baskets, risers and return channels above the service walkways.

Tap a pump to command it on or off and turn its red handwheel to isolate or reconnect it. An isolated pump or a pump without auxiliary power stops delivering flow. Command and valve settings persist through a supply interruption and sync in multiplayer. The four screens show simulated flow and common header pressure. Cooling is a local simulation and does not trip house circuits.

| Physical switch | Controls |
| --- | --- |
| **Main supply** | All house circuits. Both panels remain usable during an outage. A moving lift completes its trip before new calls are blocked. |
| **Hall lights** | Auditorium room and aisle lighting, including the ceiling chandelier, wall coves and stair LED strips. |
| **Screen + audio** | Curved-screen feed and hall audio. Studio preview can continue. |
| **Panel room** | Pump auxiliaries and empty control room lighting. |
| **Studio supply** | Rack power and the two studio lighting branches. Restoring supply starts the rack and consoles. |
| **Studio room** | Studio room lighting, also controlled by the wall rocker. |
| **Rack wash** | Console and rack lighting, also controlled by the wall rocker. |
| **Foyer cove** | Recessed light around the entrance ceiling. The chandelier stays on the **Foyer, stairs and rear salon** circuit. |

**Green** means powered, **amber** means switched on without upstream supply, and **gray** means switched off.

## Friends and graphics

- **Party chat** · Press **C**, swipe down with two fingers on the game view or choose **Watch party → Open chat**. Tap a five-second banner to reply. Messages go to all connected players. The last 100 messages stay in memory and are not sent to late joiners.
- **Shared equipment** · Each AV PC shares its unlocked session, active app, equipment selection, matrix preview selection, window size and position. Files, PIN digits and live video pixels stay local. Cabinet meters and lamp tests sync independently. Other players can see you sit, reach, drink and use a console or hub.
- **Watch party** in Home Hub shows your name and connection status. The first player hosts. Named avatars, house power, doors, lift, rack settings and cables, and supported device controls sync.
- Bedroom TV YouTube shares playback state. For local cinema playback, everyone opens the same file. Position and transport sync. Local files stay on each device.
- **Interiors** · Both lift approaches are open. The ground-floor lift keeps its ceiling lighting. Upstairs uses the original ceiling and slim glass joints. The cinema picture runs to the edge of the curved surface. Table tennis and billiards use fixed simulation steps for consistent bounces and collisions.
- **Lighting** · Baked directional probes light the rooms, stairs and cinema. L1 precomputes a separate light volume at startup, so entering the room does not add live lights. Hidden house and cinema groups skip world transform traversal until they reappear. With the hall lights off, the screen picture lights the hall: its average colour tints the room and lifts reflections on glossy surfaces and the timber walls, ceiling and decks, and a very dim floor keeps textures visible. The picture drives the baked `screen` layer. An analytic glow is available for older files without that layer. The entrance has a recessed tray and a crystal-style candle chandelier with a glass-like chain. A suspended concentric chandelier hangs at the centre of the auditorium ceiling. Auditorium stairs and decks use frameless glass guards, half height along the deck edge facing the screen. Both curved stair borders match the upstairs wall panels. Room and studio breakers still control their lighting.
- **Graphics** · WebGPU with WebGL 2 fallback. The graphics menu controls quality, dynamic resolution and reflections. Mobile and desktop use baked captures for the ground floor, upper floor, cinema and control room. Shared house finishes switch maps by eye height. Former Live settings use Baked. High also enables bloom and depth-based contact shading. All presets use a time-of-day sky with drifting clouds, a precomputed garden light field and stars. Dynamic resolution tolerates a single long frame and responds to sustained load.
- **iPhone and iPad** · Use WebGPU when available (WebGL 2 only as fallback) and SDR with a 950,000-pixel drawing limit, up to 8× texture filtering, 4× edge smoothing on the normal WebGPU path (disabled during WebGL recovery) and no bloom or depth post-processing. Reflection maps remain baked. Mobile loads visible geometry first.
- **HDR** · Choose SDR, HDR10 or Dolby Vision during setup. HDR10 and Dolby Vision are preview presets. The game uses browser HDR when WebGPU, the display and the canvas support extended range. Other setups use SDR.

### Deployment credentials

VITE_DRIVE_API_KEY is browser-visible. Restrict the Drive API key by HTTP referrer to the deployed site and enable only Drive access. Rotate previously bundled relay credentials. Configure the GitHub Actions variable TURN_ENDPOINT with an HTTPS endpoint returning a JSON array of short-lived RTCIceServer records with single TURN URLs, usernames and credentials. Keep provider secrets on the issuing server. Without a relay, multiplayer uses direct ICE and may fail on restrictive networks.

## Development

Use Node 22.13+ on the Node 22 line, or Node 24. GitHub Pages tests and builds `main` before deployment. [Workflow](.github/workflows/deploy.yml)

```sh
npm ci
npm test
npm run dev
npm run build -- --base=./
```

- **Startup** · Vite splits dynamic imports automatically. The production build checks that the red bow entry does not import the game or phone interfaces before setup. The phone shell must load before the phone OS. Desktop WebGPU prepares the starting view. WebGL compiles on demand without waiting for hidden rooms.
- **Code map** · [Navigation](src/house.ts) · [Mansion rooms](src/rooms/mansion/) · [Legacy L1](src/rooms/mansion/legacy-room/) · [Cinema and studio](src/rooms/auditorium/) · [Screen light](src/rooms/mansion/screen-light.ts) · [Power](src/rooms/mansion/power.ts) · [Panel](src/rooms/auditorium/power-panel.ts) · [Renderer](src/rooms/renderer.ts) · [Party sync](src/net.ts)
- **Shared TV and phone apps** · The launcher registry lives in [shared-apps.ts](src/tvos/shared-apps.ts). Each app downloads on first open.
- **Debug** · `Room.rooms.current()`, `Room.rooms.ids`, `Room.rooms.inspect("L2")`. Keep L1 collision bounds available before its interior loads.

### Lighting and reflection bake

The published game already includes all three assets. Run the bake from the repository root after changing fixed lights, the screen, room geometry, gallery meshes or rails, or reflective surfaces. Use the Node version above, install dependencies with `npm ci` and make sure Chromium is available. Set `BIRTHDAY_CHROME` to the executable path if the command `chromium` is unavailable.

```sh
node scripts/bake-lighting.mjs
npm test
npm run build -- --base=./
git diff --check
```

The [bake script](scripts/bake-lighting.mjs) regenerates three tracked files. Commit them together. The Pages workflow builds from these files.

- [mansion-lighting.bin](src/assets/mansion-lighting.bin) contains seven directional layers for fixed lighting, bedrooms, studio ceiling and strip lights, the foyer cove, the cinema screen and the hall pendant. The [gallery compiler](scripts/bake-gallery.ts) appends full and compact lighting data in the same file. No separate phone bake is needed.
- [gallery-reflection.png](src/assets/gallery-reflection.png) captures six faces in the lit plant aisle. The gallery loads them on demand when reflections are enabled.
- [mansion-reflections.png](src/assets/mansion-reflections.png) contains four rows of six 128 × 128 cube faces for the ground floor, upper floor, cinema and control room.

To check gallery loading, enter through the piano bay and inspect the gallery group's `userData.galleryLighting`. A value of `file` means the selected detail level matched the bake. A value of `fallback` means the gallery is using fixed shading. Check that the current binary was deployed with the matching geometry.
