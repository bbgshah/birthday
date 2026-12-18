# Birthday Mansion

[Play](https://bbgshah.github.io/birthday/) · [Changelog](changelogs.md)

First-person glass mansion with a garden, roof terrace, five bedrooms including the original L1, and an underground cinema. Up to six players.

## Start and explore

- **First visit** · Enter your username and the party PIN, then pick audio and display formats. Returning visits reuse those choices and restore your saved location.
- **Controls** · WASD or arrows to move. Click to look and press Esc to release the mouse. On touch, drag to move or look and tap to interact. Use **Stand up** to leave a seat. Dining chairs stand you up into the outer aisle.
- **House** · Kitchen and billiards to the west, bathroom, dining and table tennis to the east. Four suites and a front balcony upstairs. Each suite has a TV, phone, Home Hub and three-monitor PC. Use **0201** at the PC and the window arrows to move apps between screens.
- **Curtains** · Tap the side or back curtains in any upstairs suite to open or close that pair. The original L1 birthday balcony has two operable curtains as well. Curtain positions sync in a watch party.
- **Outdoors** · Garden paths, fountains and a reflecting basin at ground level. The roof has a planted terrace, benches and a lit shelter.
- **Lift** · **R** roof, **1** upper gallery, **G** ground floor, **B** auditorium. Use the call button beside the landing doors.
- **Original L1** · At **G**, tap the cabin’s rear **L1 PIN** keypad and enter **0201**, then open the door at the rear landing. The room has an enclosed pink balcony with a cake, tappable candles and two seats. Approach the rear lift doors to call the cabin and reopen them. **Return to lift** also works.

## Cinema and studio

| Task | What to do |
| --- | --- |
| Open media | Tap the curved screen at **B**, or either studio monitor in the roof control rooms (**R**). Use **Open media** for a local image, video or audio file, or **Drive movies** on the right monitor. File playback depends on browser codec support. Bedroom TVs also play YouTube. |
| Start the rack | Both control rooms stand on the roof terrace (**R**), either side of the lift landing. Check **Main supply** and **Studio supply** at the breaker panel in the power room. Press **Rack sequencer** in the studio and allow the startup sequence to finish. |
| Piano | In the cinema, the old control-room spaces beside the foyer are covered in glass. A door in the north one leads to a glass gallery under the deck and stairs that ends at the grand piano. |
| Cue or play to the hall | **Preview** on the right monitor cues stereo at the desk. **Transmit** sends the feed to the curved screen and thirteen positional channels (7.2.4). **Screen + audio** must be on. The left monitor shows equipment, meters and patch settings. **Close** or Esc closes either monitor. On a phone held upright, the zoomed monitor turns sideways to fill the screen, like Home Hub. |
| Choose the mix | On the **Maestro X7**, choose **Mode → Upmix** for stereo expansion or **Direct** for discrete channels. In Upmix the centre carries the instruments and ambience (left minus right, plus centre-panned highs above 5 kHz) with the lead vocal removed and a softened top end. Front left and right and the upmix centre are always high-passed at the crossover. Front bass goes to the sub and centre bass is dropped. All channels stay time-aligned, and only the **Dist** knobs add delay. The system is 7.2.4 (two subwoofer channels): four ceiling speakers (**TFL / TFR / TRL / TRR**) play synthesized overhead ambience in Upmix and discrete height channels in Direct. The AV processor, amplifier, speaker panel, output controller and Dolby processor all carry thirteen channels, and saves from before the heights get the four new amplifier and speaker lines patched. In the hall, room ambience is added per speaker: slight on the front pair, a little air on the centre and heavy on the side and rear surrounds. Headphones make the Web Audio binaural positioning easier to hear. |
| Read the top panels | Stereo HDMI input, then the thirteen output channels (**FL / FR / C / LFE / SL / SR** above **BL / BR / TFL / TFR / TRL / TRR / LFE2**), then six seconds of RMS history. Teal means signal, blue means stronger signal, and red marks peaks above −1 dBFS. |
| Adjust hall volume | Use **Hall Volume** above the disc transport in the first rack, or select **Hall Volume** on the left monitor. **Master** adjusts the hall, and **FL / FR / C / LFE / SL / SR / BL / BR / TFL / TFR / TRL / TRR / LFE2** trim individual speakers. At −60 dB the selected output is muted. Studio Preview keeps its own level. |
| Read the fourth rack | Speaker positions, estimated coverage at seated ear height, and thirteen peak/RMS meters. Coverage uses speaker signals and distance and is active in Transmit. Below it are track name, play/pause and tap-to-seek. |
| Check missing audio | Check the rack startup, selected input, amplifier mute and speaker patch. Highlights on the input panel can appear while the hall is silent in Preview. **NO SIGNAL** means the powered screen is waiting for a feed. |

The racks reach the ceiling. Golden analogue VU meters include two circular Fosi dials. **Lamp** dims their scales. Visible meters target 30 Hz, with slower coverage updates and smaller textures at a distance.

**Drive movies** lists audio and video from the shared folder. The host selects a title and presses **Transmit**. Each player fetches the file directly from Google Drive while playback controls sync. Audio-only files show the track and progress on the curved screen. [Drive setup](docs/drive-cinema.md)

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
| **Foyer cove** | Recessed light around the entrance ceiling. The chandelier stays on the **Foyer, stairs and rear salon** circuit. |

**Green** means powered, **amber** means switched on without upstream supply, and **gray** means switched off.

## Friends and graphics

- **Watch party** in Home Hub shows your name and connection status. The first player hosts. Named avatars, house power, doors, lift, rack settings and cables, and supported device controls sync.
- Bedroom TV YouTube shares playback state. For local cinema playback, everyone opens the same file. Position and transport sync. Local files stay on each device.
- **Lighting** · Baked directional probes light the rooms, stairs, roof and cinema. With the hall lights off, the screen picture lights the hall: its average colour tints the room and lifts reflections on glossy surfaces, and a very dim floor keeps textures visible. It uses the baked `screen` layer once rebaked, and a live analytic glow until then (`src/rooms/mansion/screen-light.ts`). The entrance has a recessed tray and a crystal-style candle chandelier with a glass-like chain. Both curved stair borders match the upstairs wall panels. Room and studio breakers still control their lighting.
- **Graphics** · WebGPU with WebGL 2 fallback. The graphics menu controls quality, dynamic resolution and reflections. Mobile uses four baked reflection captures. On desktop, Live and High can refresh reflections while you stand still. High also enables bloom.
- **HDR** · Choose SDR, HDR10 or Dolby Vision during setup. HDR10 and Dolby Vision are preview presets. The game uses browser HDR when WebGPU, the display and the canvas support extended range. Other setups use SDR.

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
- **Debug** · `Room.rooms.current()`, `Room.rooms.ids`, `Room.rooms.inspect("L2")`. Keep L1 collision bounds available before its interior loads.
