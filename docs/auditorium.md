# Cinema and studio

[Speaker gallery](#speaker-gallery) · [Movement and object audio](#movement-and-object-audio) · [Signal flow](auditorium-audio.md) · [Deployment credentials](../README.md#deployment-credentials)


| Task | What to do |
| --- | --- |
| Open media | At **B**, open **Phone → Home → Auditorium**, or sign into either upper studio monitor with **0201** and open **Server**. The desktop also has rack and individual equipment apps. Minimize to the taskbar, maximize, restore or close a window without interrupting transmission. Use **Open media** for a local image, video or audio file, or **Server** on the phone or right monitor. File playback depends on browser codec support. Bedroom TVs also play YouTube. |
| Start the rack | Take the lift to **B**, climb to the seating deck, and take either side stair to the rear mezzanine. The studio and electrical room share the centre corridor, with walkways in front of and behind both rooms. Check **Main supply** and **Studio supply** in the electrical room. Allow automatic startup to finish, or press **Rack sequencer** if manually stopped. |
| Piano | At **B**, turn right after leaving the lift. Tap the gallery door and walk through to the piano beneath the curved stairs. Tap the grand or its bench. Play chords with multiple fingers, slide between notes, or use **A W S E D F T G Y H U J K O L P ;** in ascending order. Octave buttons cover A0–C8. Tap **Sustain** or hold Space. **Leave** or Esc returns to the gallery. The synthesized piano plays locally, independently of Transmit. |
| Cue or play to the hall | **Preview** on the right monitor cues stereo at the desk. Local media opened from Home selects **Transmit** automatically. In the studio, **Transmit** starts or resumes the selected media and sends it to the hall. Stereo MP3 and MP4 expand across the 42 outputs with **Object upmix** enabled on the A/V matrix. Switch it off to hear the original channel mapping. If your browser asks for a playback gesture after rack startup, tap **Play**. **Screen + audio** must be on. The left monitor shows equipment, meters and patch settings. Esc minimizes the active window. Use **Leave PC** in the Start menu or the ✕ to exit. The desktop adapts to portrait and landscape. |
| Play discrete stems | In the studio WAV app, select **Open WAV stems**, load a 48 kHz interleaved 42–44 channel PCM WAV, then press **Play stems**. The transport selects the matrix's **42 PCM stems** input and enables Transmit. |
| Read the rack displays | Stereo HDMI input, peak indicators for all 42 speaker lines, six seconds of RMS history, and sample-clock status on the opposite wall. |
| Adjust hall volume | Open **Hall Volume** above the disc transport or on the left monitor. The hall output is calibrated 6 dB louder across all 42 channels, including the four subs. **Master** and the speaker trims still default to **0 dB**. Group mutes and saved adjustments still apply. At −60 dB a speaker is muted. **Room** adds a short generated ambience tail to the main speakers and is off at −60 dB; the subs bypass it. Studio Preview has its own level. |
| Read the fourth rack | Live carriage positions, estimated coverage at seated ear height and 42 peak/RMS meters. Coverage is active in Transmit. Below it are the active programme name, play/pause and tap-to-seek controls for movie or discrete WAV playback. |
| Check missing audio | Check the rack startup, selected input, amplifier mute and speaker patch. Highlights on the input panel can appear while the hall is silent in Preview. **NO SIGNAL** means the powered screen is waiting for a feed. |

### AV control-room lighting and finishes

The studio has six shielded ceiling downlights, four individually aimed rack washes, two console task strips and a restrained pair of secondary baked ceiling fills. The **Studio room lighting** and **Studio console and rack wash** breakers independently control each visible diffuser and its directional light contribution. The console has real walnut grain, the rack chassis use compact powder-coated relief, and the dark fabric absorber panels retain their original placement over recessed timber backing. Mobile uses the same baked directional field and smaller shared texture maps, with no added live lights.

### Architectural glazing

The cinema’s warm-tinted balustrades and control-room observation windows share the estate’s thin dielectric sheet optics. Frontal glass remains clear, grazing views reflect more strongly, and desktop/mobile both use the existing baked cinema or studio captures without a refraction render target. The original tint, opacity and roughness remain unchanged in offline reflection captures. Screen and media surfaces retain their own materials.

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

Movies use the media element clock. WAV playback follows the AudioContext clock. Missing PCM blocks leave a silent gap without shifting later blocks. [Channel order, limiter and diagnostics](auditorium-audio.md)

### Phone and shared controls

**Studio monitors** · Each desk screen holds a still of its own last desktop or app when you leave. Select the HDMI monitor inside the video console for live playback. Leaving the PC stops desktop drawing while audio and transmitted media continue.

**Pocket phone** · Swipe up with two fingers on the game view, or press **P** while walking or seated. Swipe up to unlock with **0201**. Open **Instructions** for the guide. Tap objects directly, including those without icons. **Home** controls the current room’s lights, appliances and curtains. Swipe up from the bottom to return to the launcher. Double-tap outside the handset, use the close control or press **P** to pocket it. Unlocking resumes the current app or launcher page during the same session. Players see each other raise the handset. Only its owner can use it. The party receives a small, read-only image of the in-game display up to twice a second. Visible text can be seen by others. Passcode feedback, input fields, camera feeds and embedded video are omitted. Browsers that block image export show a simplified view.

**Home** · White tiles show active switches and charcoal tiles show inactive switches. Unlocking into a running app restores it with a short zoom unless reduced motion is enabled.

**Auditorium remote** · Swipe up with two fingers or press **P** and open **Home**. The Auditorium card works across floor B, including the lift at B, piano bay, seats, studio, speaker gallery and behind the screen. The curved screen is display-only. With **Baked** or **High** reflections, powering the screen off reveals a glossy surface using the saved cinema capture. The picture and NO SIGNAL surfaces have no glass reflection, including when playback is paused. Choose **Open media** for a local file or **Server** for shared playback. Preview cues at the desk. Transmit plays in the hall. The phone and studio share playback, seeking, audio looping and party preload status. Putting away the phone leaves the programme running.

**Screen curtains** · In **Phone → Home → Appliances**, choose **Close curtains** or **Open curtains**. Both pleated panels gather along the curved rail. The curtain position is shared and independent of playback.

**Party state** includes doors, lift destinations, curtains, lights, breakers, drawers, the basin tap, candles, rack settings and patch cables. New arrivals receive current settings. Piano keys, billiards strikes and table tennis serves are live events. Cameras, local files, browser permissions and personal menus stay local.

**Server** · Anyone in the party can choose a title, transmit, pause, resume or seek. The host coordinates the clock. Each device downloads files up to 64 MiB into a local playback URL before decoding. Larger files and failed downloads use browser streaming with a 10-second contiguous target, capped at the remaining duration. Stale readiness reports cannot interrupt an active stream. Use **Enable playback** if the browser requires a tap. Local files stay on your device.

### Architectural lighting

The hall uses calibrated recessed wall-grazing spotlights to reveal the walnut relief beneath the speaker cove, integrated side-stair guides, foyer riser lights and focused piano-bay downlights. Their visible warm brass apertures and directional light positions share the same layout. All 32 accents are baked into the existing light volume, preserving the mobile path and allowing Hall lights to control them together. No extra live lights or shadow passes are required.

### Speaker gallery

Steel tread plate covers the plant floor, upper walkways and screen decks. The rear aisle passes the end of the auditorium wall even when the service door is closed.

At the rear rack wall, follow the ten supply cables up the vertical riser. Each intermediate tray branches through a three-way junction and ends at a sleeved wall plate. At TX-01, pull the ribbed red handle to isolate or restore house power. Use the cabinet meter to change pages and watch the selector index move.

From the mansion lift at **B**, tap the right-hand door into the piano bay. Tap the signed service doors opposite to enter the gallery. Climb to **01 SURROUNDS**. Take the long flight here or follow the rear aisle around the lift to the right-hand flight. Both reach **02 OVERHEAD** and work in either direction. The rear aisle is 2.6 m wide. All seven rear cabinets and their tracks are mounted beyond the lift shaft, inside the guard line. At the first landing, follow either side to the graded link onto **01 SCREEN**. The steel ramps pass outside the side walls. Both ends connect to form a circuit around the lift, with guards around the roof and trolley slots. Return through the same doors. Saves retain your last location outside the service space.

**Behind the screen** · At the top of the long stair, follow the end wall to the screen-side landing. Cross the short metal landing and take the narrow switchback stairs down. **03 UPPER** leads to the upper cable run. At **01 SCREEN**, turn onto the curved service deck to inspect the backs of L, LC, C, RC and R. **00 LOOMS** reaches the bottom wiring run. Retrace the stairs to **04 GALLERY** to leave.

The black screen backing carries paired tension drums, service boxes and wiring to the curved distribution rails. Studio patch leads and breaker feeds use round cross-sections with bends sampled at each corner.

The rack riser feeds open wall channels with smooth, thicker cable jackets, clips and junctions. Cable loops have individual lengths at the screen, bass baffles and moving cabinets. Carriage loops take up slack as the speaker travels. Separate branches reach the four bass baffles and the curved screen installation. These are physical models of the existing 42 lines. They do not change speaker assignments or levels.

Numbered plates identify the 33 matte-black moving cabinets. The cabinets and fixed speaker faces are 6% larger, with unchanged rail travel and acoustic positions. The gallery applies your **Texture Sharpness** setting on first entry and skips hidden seating and studio geometry while you are inside. Follow each smooth lead from the tray to its carriage. The gallery uses timber acoustic panels, brass trim, recessed grilles and suspended diffusers. The checker plate has smoothly raised, alternating stamped ribs and fine directional wear; brushed metal, acoustic cloth, driver twill and cabinet powder coating use seamless authored microtexture tiles. Moving cabinets retain the rail light interpolation, with a distinct baked metal strip highlight and soft fabric fill. Mobile uses smaller shared tiles, with no extra material sampling passes.

The plant skids have cast motor bodies, recessed fan shrouds, working handwheels, flange and coupling hardware, isolation feet, cable glands and physical analogue pressure gauges. The gauge needles share the same modeled head as the digital panel, returning to zero when supply is unavailable. Main and phase pilot lamps and meter faceplates reflect the current control state, with readable shared-atlas legends, engraved controls and inset frames. The visible fan impellers follow the existing pump run/valve state, and the reduced detail tier keeps the same controls and core mechanical silhouette.

The shipped [lighting bake](../README.md#lighting-and-reflection-bake) covers both gallery detail levels. Static surfaces use baked vertex lighting. As each carriage moves, its cabinet, mounts and flexible lead interpolate between 65 lighting samples along the rail. The gallery adds no live lights or shadow rays. **Hall lights** controls the gallery as well as the cinema.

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
