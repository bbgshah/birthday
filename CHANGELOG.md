# Changelog

## 2026-12-20 · Gallery access and steel decks

- Stopped the service door collision at the end of the wall. Added steel tread plate, silver stair edges and channel lips.

## 2026-12-20 · Gallery supply, rendering and idle work

- Connected three cable tiers to the feeder, detailed the TX-01 disconnect and cabinet controls, and regenerated both gallery lighting tiers and the plant capture.
- Added brushed silver highlights and reflection switching for loaded galleries.
- Prioritized WebGPU recovery, bounded queued frames and removed the session fallback lock.
- Reduced idle cinema, weather and screen processing. Corrected guest preview readiness and moved the detailed studio guide to docs.

## 2026-12-20 · Gallery cable clearances

- Replaced intersecting branches with concentric tray bends, recessed wall plates and individual cable glands. Removed stairwell drops and the obsolete floor obstruction. Added covered rear rack terminations and bend spacing tests. Reduced floor and cabinet reflections and separated silver tray, rod and guard highlights in the offline bake.

## 2026-12-20 · Screen access and distribution

- Connected both lower aisles to the screen deck and added eight rear racks, a three-core transformer with direct main breaker, cooling risers, overhead baskets, return looms and bus bars.
- Replaced electrical dialogs with in-world breakers, selectors, phase lamps and metering. Instanced controls and shared meter textures stop periodic updates outside the visible gallery.
- Rebuilt the two lighting tiers and added an offline six-face plant reflection. Added route tests for both openings and the rack row.

## 2026-12-20 · Shared Server transport

- Enabled guest selection and transport commands. Cache complete titles up to 64 MiB per device, cancel superseded downloads and ignore expired progress reports during playback.

## 2026-12-20 · Gallery plant floor

- Moved the main board out of the left mezzanine room. Added 22 branch cabinets, four patch racks and four pump skids with independent isolation valves.
- Added marked service aisles, cable ladders, swept feeders, floor sleeves and water headers. Restricted equipment interactions to the gallery and fixed the opposite aisle exit trigger.
- Rebuilt both gallery lighting tiers, mansion probes and the reflection atlas. Shared displays use texture atlases and update on state changes.

## 2026-12-20 · Smoother party playback

- Avoided repeated decoder seeks on small timing differences. A sustained offset of at least two seconds triggers a correction with a cooldown.
- Debounced short buffer dips and grouped scrub events into one readiness check. Kept the last video frame visible while seeking and reset frame tracking on source changes.
- Routed field monitor seeks through the same guest restrictions as phone controls.

## 2026-12-20 · Server playback

- Renamed the shared media library and studio app to Server. Google Drive remains the source.
- Added a bounded muted retry for stalled guest preloads and restored manual recovery for partial buffers. The party still waits for ten contiguous seconds or the remainder of the track.

## 2026-12-20 · Party chat and shared equipment

- Added party text chat with five-second tap-to-reply banners, C and two-finger swipe down.
- Shared AV desktop sessions and cabinet meters and lamp tests, including on join.
- Added seated poses, bent knees and gestures for interactions, drinks and controls.

## 2026-12-20 · AV monitor state and phone performance

- Replaced the old right-hand playback surface with a cached desktop view. Each monitor retains its own screen on exit. PINs are excluded.
- Stopped idle desktop redraws, parked media progress updates and off-camera drive uploads. Limited mobile rack updates and capped room drawing at 30 fps while focused on a PC. Hall playback remains independent.

## 2026-12-20 · Electrical plant and interior finishes

- Added twelve interactive cabinets in the B electrical room with linked breakers, phase lamps and simulated meters. Geometry is batched at construction and the shared display atlas updates on changes.
- Simplified phone Home to monochrome tiles and added reduced-motion-aware app restoration on unlock.
- Added crystal swags and candle collars at G and faceted pendants with suspension hardware in the auditorium. Recessed G stair edges and fitted continuous shoes beside the auditorium stair glass.
- Retoned the hall and gallery in deeper rosewood with blush accents, removed the floating screen stair sign and updated directions. Rebuilt the mansion probes, both gallery tiers and static reflections.

## 2026-12-20 · Lift clearance, second gallery stair and screen reflections

Moved all seven rear carriages and their service wiring behind the lift shaft while retaining their acoustic coordinates. Widened the guarded rear aisle to 2.6 m and added a lit right-side flight with signed landings to the overhead deck. Recompiled both gallery lighting tiers. Replaced braided leads with smoother, thicker jackets and removed redundant cable UV generation. The powered-off curved screen uses the baked cinema reflection. Displayed media and standby graphics share its geometry and use an unreflective material.

## 2026-12-20 · Screen backing

Added tension shading to the matte-black cloth, curved support rails, bolted joints, upper braces and mounting plates behind the drive units. Rebuilt both gallery lighting tiers.

## 2026-12-20 · Gallery stair and lighting supports

Separated the stair nosings, treads and risers, widened pendant cables and softened the braid pattern. Replaced individual mounting plates with continuous steel supports and moved the curved-deck lamp brackets out of the switchback flights. Recompiled the compact and full gallery lighting.

## 2026-12-20 · Gallery guards and baked reflections

Rerouted both links around the hall walls, closed the former openings, guarded the bottom return and finished the rails in rose-tinted stainless steel. The screen back has a uniform matte black skin. Baked 128-pixel cube faces for both mansion floors, the auditorium and the studio, with distinct gloss levels for floors, hardware, glass and upholstery.

## 2026-12-20 · Zaina’s Blossom House (cute-update only)

Added original floral artwork, separate kitten and petal phone backgrounds, five portrait slots and rose finishes for the suites, games, garden, cabin, cinema, studio racks and gallery. Updated the baked light colours and replaced outdoor direct lighting with a precomputed garden field. Kept L1 finishes separate. Recompiled all seven probe layers and rebuilt all 24 faces of the four reflection maps in headless Chromium.

## 2026-12-20 · Continuous gallery circuit and aligned playback

Joined both ends of the curved deck with graded links, guarded the roof and lift bypass, corrected the overhead trolley orientation and rebaked both gallery tiers. Metal uses the baked cinema map. Retained the existing house probes and reflection atlas. Closed the landing header and continued the foyer carpet into the piano entrance. Enabled iOS WebGPU edge smoothing and up to 8× texture filtering. Removed the delayed room return, moving low-pass filters, rear phase rotation and unused notification artwork.

## 2026-12-20 · Black screen rigging, curved patch cables and refreshed gallery lighting

Added tension drums, drive boxes and service loops to the rear skin. Reused round gallery sweeps for rack and breaker cables and increased carriage lead detail. Compiled both gallery lighting levels with the probe compiler under Node. Mansion probe bytes were unchanged. The existing reflection atlas is retained pending a Chromium capture.

## 2026-12-20 · Restore the original bow and selection screens and resume pocket apps

Reconnected the welcome sequence and preference cards from 6cddbaf after sign-in, retaining current device checks, Back, saved formats and startup recovery. The handset now follows a wrist arc both ways. Double-tapping outside stows it and locking suspends the open app instead of destroying its view.

## 2026-12-20 · Glazed entrances, single OLED desks and L1 candles

Closed gaps at ground-floor partitions, aligned sliding leaves, anchored handles and added operable glass doors to open bays. Replaced the bedroom monitor banks and window-transfer controls with one 16:9 desktop. Added sculpted racing chairs, rotated the cake inscription and made the candle glow relightable.

## 2026-12-20 · Studio sessions, picture framing and hall clarity

Leave either desktop without shutting it down. Separate shortcut styles prevent phone icons stacking on the desktop. Removed double-tap resizing and linked shutdown and startup to Studio supply. Added shared picture sizing and ratio controls and lifted vocal presence and treble while easing low-mid warmth.

## 2026-12-20 · Studio monitors use the bedroom desktop

- Replaced the studio monitors' separate desktop with the bedroom PC desktop: same boot, lock, PIN and welcome animations, wallpaper, icons, Start menu, taskbar and draggable windows. The Video console, Audio console, Movement, Media & Drive, WAV stems, Rack controls and every equipment app are launched from it unchanged.
- Tapping a monitor zooms the camera onto the 3D screen as before. Double-tap the background for full screen (rotated to landscape on portrait phones) and double-tap again to return.
- Moved the wallpaper generator and shared constants into `windows-common.ts` so both desktops use one copy. Scoped `windows.css` so either root can use it.
## 2026-12-19 · Stereo upmix tuning

- Slightly widened the upper stereo image and lifted treble using the existing shelf filters. Preserved the four sub feeds, direct stereo, discrete WAV playback and rack calibration.

## 2026-12-19 · Hall calibration and cabinet sizing

- Raised hall output by 6 dB across all 42 channels. Kept the master and individual trim defaults at 0 dB, preserved saved settings and retained the separate studio Preview path.
- Enlarged moving and screen cabinets and fixed speaker faces by 6%. Adjusted suspension plates, glands and rear connections. Regenerated lighting and reflection captures.
- Reused cabinet geometry and finishes across the gallery and backstage. Removed repeated trolley searches, unnecessary instance updates during cable sway and repeated mute-group scans.
- Replaced per-frame listener strings with numeric comparisons. Only automate moving rail coordinates and filter changes.

## 2026-12-19 · Phone cinema remote and cable slack

- Removed the curved-screen tap target and playback dialog. The Home app now shares the studio transport throughout B, including the speaker gallery, backstage decks and the lift while parked at B.
- Added a phone layout with an animated Preview / Transmit selector, media timeline, elapsed time, Drive library and party readiness. Local files opened on the phone default to Transmit.
- Moved the curtain action to Appliances and kept the existing synchronized curtain state. Updated Instructions and party playback prompts.
- Gave the 33 moving leads varying slack and shaped separate hanging loops at the five screen and four bass connections. Rebuilt the lighting bake for both detail levels.

## 2026-12-19 · Behind the curved screen

- Extended the far end of the overhead gallery with a narrow switchback staircase, metal service decks, safety rails, tread markings and signs. The route reaches the upper and lower wiring runs and all five screen cabinets.
- Followed the existing screen arc with a ribbed acoustic backing, matte-black cabinets, brackets, connector plates and labelled terminations. Retained the 42-channel routing.
- Replaced loose gallery runs with clipped wall channels, a studio riser, junction boxes, thicker flexible leads and branches to the four bass baffles.
- Expanded the bake bounds, removed temporary array allocations from gallery occlusion tests and regenerated lighting for both detail levels. The reflection atlas was unchanged.
- Added a round-trip collision test and updated phone Instructions and the README.
- Decisions — Four reversing flights fit the wall end with 1.16 m treads, about 179 mm rise and 280 mm going. The screen service deck follows the existing speaker angles.

## 2026-12-19 · Stereo upmix and speaker gallery clarity

- Replaced sample-by-sample centre subtraction, narrow difference feeds and delayed rear copies with smoothed steering, broadband surround objects and phase-shaped rear feeds. Added gentle low-mid and treble emphasis. Preserved direct stereo, authored WAV routing and the 0.89 FS output ceiling.
- Changed moving cabinets to matte black. Smoothed compact driver outlines and raised the resolution of mobile gallery labels.
- Applied texture filtering on lazy load, split static batches for view culling and hid seating and studio groups while visiting. Excluded the first 1.2 seconds of gallery upload from automatic resolution reductions. Sustained load still triggers scaling.
- Checked the renderer with synthetic signals on both voice budgets and verified the existing gallery bake and filtering in Chromium. Physical device image quality and listening results remain unverified.

## 2026-12-19 · Mansion lighting and reflections

- Regenerated the seven directional lighting layers and the four-room reflection atlas with the current house and auditorium geometry.
- Shipped the first gallery lighting block for both detail levels. Each of the 33 rails has 65 samples for moving equipment. The gallery no longer needs the original fixed-shading fallback with these assets.
- Extended the published asset test to check both gallery sections, rail brightness and the exact file length.
- Verified that both detail levels selected the file-backed lighting and that the cinema screen layer loaded in Chromium. Documented the rebuild and verification steps in the [README](README.md#lighting-and-reflection-bake).

## Speaker gallery, phone rotation and desktop input

- Added cabinet hardware, acoustic wall detailing, labelled drives, suspension wires and rail stops. Corrected cabinet orientation and deck cutout collision.
- Moved gallery occlusion and fixture calculations into the mansion bake. Older files retain a fallback until rebaked.
- Allow the service door to reopen from inside and wait for the gallery floor before crossing.
- Decisions — Store both gallery detail levels in the existing lighting file so one bake covers phones and desktops.

- Removed full-house shader compilation from startup. Desktop WebGPU prepares the initial camera view and WebGL compiles on demand.
- Fit the setup screens to short displays, keep the sign-in field visible above mobile keyboards and match the canvas to the visible viewport.
- Split viewport and input helpers out of the room runtime. Cancel stale gestures on resize, ignore movement shortcuts while typing and fall back to dragging if pointer lock fails.
- Keep PC title bars reachable across resizes, close the frontmost window on Esc and ignore cancelled or secondary TV swipes. Added safe-area spacing for studio and bedroom PC controls.

## Rack and onboarding cleanup

- Replaced the fixed rack coverage map with live speaker coordinates. Coverage weights are created on demand and reused for movements under 10 cm.
- Made the simulated two-finger swipe independent of test-runner timing.
- Removed duplicate hint styles and DOM relocation, and corrected the README’s speaker layout, routing, volume and startup notes.

## Red bow startup fix

- Restored automatic chunking so setup runs before the game and handset interfaces. Production builds now check the static imports of the splash page.

## Motorized speaker gallery and object playback

- Replaced the static media send matrix with a sample-clocked renderer, a 7.1 bed, six moving stereo bands and a bounded object pool. Retained the independent WAV banks, A/B supplies, clock, amplifiers, limiter and speaker patch.
- Added 33 carriage assemblies, vent slots, cable trays, a service stair and catwalks. Added the MC-33 drive panel and Movement app with live speaker peaks, trails and three local demonstrations.
- Added comfort settings and clipboard diagnostics, deployment tests, deferred assets, OS module splits and session cleanup. Removed static TURN credentials, obsolete media tests and the unused desktop image.

### Decisions

The lower piano bay connects to the service stairs, preserving saved room slots. Short PCM clips share the analyzer voice pool. The rack uses the existing patch lines and local drive telemetry. Gallery instances bake on first entry with the compiler's falloff kernel. Device budgets remain unmeasured.


## Pocket controls, studio desktops and gallery access

- Replaced notification onboarding with a single guide, Instructions and room-aware Home controls.
- Added racing chairs, black standby displays, mobile PC sizing and PIN-protected studio desktops with window controls.
- Updated the silver bedroom curtains, bronze cinema drape and rectangular lift buttons. Added an automatic gallery entrance and glass piano dome with separate lower-floor collision.
- Prepared L1 during keypad access, retained the landing during rear-door travel and precomputed room lighting. Reduced hidden scene traversal, idle TV updates and solo networking work.

## Lift doors and controls

- Replaced four telescoping leaves at each opening with two centre-opening steel panels. Removed the raised door insets and cabin wall strips.
- Aligned call and floor selectors with their touch targets. Added illuminated rings for requests, arrival and loss of power, plus matching indicators for rear access.

## Multiplayer, pocket phones and Drive playback

- Replace bedside phones with a gesture or P shortcut. Animate the existing 3D handset in first person and on party avatars. Replace remote phone input replay with read-only display previews.
- Add shared, reversible velvet curtains along the curved auditorium screen with controls inside the cinema panel.

- Merge shared controls by field, synchronize additional doors, drawers, tap and candles, and relay piano and game interactions. Automatic auditorium doors respond to nearby players.
- Coordinate host playback with ten seconds of contiguous media per player, local and party percentages, readiness counts, seek and join checks, stale report expiry, autoplay prompts and group rebuffering.
- Exclude password, hidden and file inputs from shared screen events.

## iOS startup and rack playback

- Avoid compiling the entire estate during mobile startup. Release graphics contexts on page exit, bound loading waits and allow successive context recoveries.
- Use a lower-memory WebGL 2 path on iPhone and iPad. Reuse one field display texture, reduce faceplate sizes and stagger animated rack uploads during playback. Keep media timing and the audio graph unchanged.

## Device screen stability

- Schedule the next room frame before updating devices. Isolate overlay errors, align phone, hub and TV projections with rendered frames and keep the room running during maximized phone video.
- Recover a persistently stalled mobile GPU queue using WebGL 2. Ignore background time and stop TV occlusion rays after the first visible blocker.

## Baked floor reflections

- Bake separate six-face reflections for the ground floor and upper gallery alongside the cinema and studio. Remove live cube renders and migrate Live preferences to Baked.
- Rebuild static illumination and skip room-specific probe reads outside their volumes. Keep the moving lift, original bedroom controls, changing sun and screen response dynamic.

## First-floor ceiling and glazing

- Remove added upper-floor downlights, gallery strips and their baked light. Restore the slim glass joints and remove added steel surrounds. Keep the original glass barriers, chandelier, ground-floor fixtures and cinema.

## Opening screens and startup

- Replace the fixed hardware and welcome delays with one short animated introduction. Animate PIN entry, format cards, progress and the loading handoff. Respect reduced motion and keep selections when going back.
- Load room and Home Hub styles with the game. Start independent room, party and phone imports together after preferences load. Pause the display preview offscreen and release its GPU device before starting the game.
- Remove the unused external font, superseded setup screens and animation rules, unused bake allocations and an unused import. Enable unused local and parameter checks in type-checked modules.

## Sky, contact shadows and movement

- Align the sun with the house lighting, blend clouds and stars with local time, and add depth-based contact shading to High reflections. Restart incomplete desktop reflection captures after movement.
- Ground beds and nightstands on recessed bases, extend soft floor shadows to the kitchen and games tables, and regenerate the lighting and reflection assets.
- Ease touch steering out of its dead zone, normalize diagonal walking speed, ignore secondary touches during a drag and release movement on focus loss.
- Retain render scale across isolated loading stalls while reducing it for repeated slow frames or GPU backlog.

## House finishes and night lighting

- Remove the curved cinema surround while keeping the projection surface and controls. Clear both sofas, the coffee table and their collisions from the lift approach. Remove both decorative posts at each landing.
- Light the bridge and upper corridors with ceiling slots, downlights and reflected fill. Add suite and dining lights, update the probe gather and rebake directional lighting and reflection captures.
- Detail the lift, glass partitions, bedroom textiles, dining settings, kitchen fittings, bath fixtures and planting. Refine marble, wood, plaster and metal surfaces.
- Step billiards collisions and table tennis flight at 240 Hz with rolling resistance, energy loss and gravity. Check motion across frame rates and sample the upstairs night lighting in tests.

## Door and lift motion

- Ease hinged doors, sliders, curtains and drawers into and out of motion. Brake on reversal and briefly hold automatic control-room doors open after departure.
- Synchronize rigid telescoping cabin and landing panels, keep the landing visible throughout opening and closing, and ease the lift through departure, travel and arrival. Keep the crossing lock until docking.

## Curved cinema frame

- Wrap the full projection surface in a matte black bevel with rounded corners, brass edging and a recessed light that follows the auditorium lighting circuit. Keep the picture and its controls at their existing size.

## Open piano gallery and auditorium finishes

- Remove the piano gallery glass, doorway, frames and collision barriers. Retain the southern service enclosure and upper safety glazing.
- Replace the painted keyboard with 88 moving keys, a polyphonic Web Audio instrument, touch chords, keyboard shortcuts, sustain and octave selection. Add piano strings, hinges, a score, a bordered rug and contact shading.
- Add walnut acoustic fins, perimeter coffers, pendant housings, balcony trim, stair stringers and nosings, capped rails, upholstered bolsters, carpet weave and finer timber grain. Batch static details and instance the moving keys.

## Studio playback re-entry

- Keep the control-room monitor on its 3D screen until it is opened, and reuse the rendered hall picture for the default monitor patch.
- Stagger preview, meter and field-screen updates on entry. Keep the last good hall frame when a generated video source fails temporarily.
- Keep seated taps steady after turning around. Ignore finger jitter and constrain intentional swipes relative to the chair direction.

## Auditorium chairs

- Restore the six reclining seats and their sit hook. The side tables, popcorn, cups and wood strip stay removed.

## Ceiling tops

- Split the 16 heights into eight in the wall cove (four per side) and eight flush ceiling speakers in two rows of four. Layout stays 22.4.16 at 42 channels; heights and tops have separate mix feeds, groups and WAV lanes (27–42).

## Auditorium separation and cleanup

- Separate the media-surround image: the centre-subtracted feeds are stronger, the shared room bed is cut, neighbouring side speakers lean on different bands, and LC and RC carry panned material. Speakers now fall off faster with distance and the hall reverb send is lower.
- Remove the six auditorium seats, side tables, popcorn and cups, their collision and sit hook, and the unused materials and textures. The reference listening position is now `LISTENER`.

## Auditorium 22.4.16

- Add centre-subtracted left and right feeds to the side, rear and height speakers so panned instruments, effects and non-centre voices stay on their side. Widen the front side surround and raise the hall offset from +3 to +6 dB.
- Replace the 32.4.16.12 layout with 22.4.16: 22 ear-level, 4 LFE and 16 height speakers on three 14-channel PCM trunks. Remove the ceiling tops and five surround speakers per wall, with the old routing, groups and labels.
- Respace the side surrounds (five per wall) and heights (30–45°) around the reference seat. Widen the media-surround sends so the remaining speakers carry the removed side and overhead content, and render heights in eight binaural sectors.
- WAV stems now use 42 lanes plus the optional dry and reverb buses. Rack patch version 8 rebuilds saved speaker cabling.

## Auditorium spatial and bass tuning

- Keep common stereo material anchored at the screen and shape the left/right difference into distinct side, rear, height and ceiling bands. Duck the ambience feeds on sharp attacks without added delay taps.
- Tune the four sub feeds for deep front bass and distributed upper-bass support from the rear. Render overhead cues in eight binaural sectors while retaining all 64 patch feeds.
- Raise the default Hall Volume Master by 2 dB. Move older saved 0 dB values to the new default once and retain other saved levels.

## Auditorium surround transmission

- Make Transmit start paused media and wait for the amplifier startup sequence when needed.
- Add a switchable 64-speaker surround mix for transmitted stereo MP3 and MP4. Keep the authored WAV stems, dry transient bus and original HDMI channel mapping available independently.

## Auditorium media playback

- Send MP3 and MP4 opened from the hall screen to the hall by default. Keep studio Preview available and wait for the rack before starting playback.
- Route standard media through the existing speaker patch independently of the stem DSP. Restore usable gain for native media and keep the soft peak ceiling.

## 32.4.16.12 discrete auditorium

- Replace the stereo-upmix design with 64 independent hall channels. The migration was scoped from the legacy 24.4.18 design. The previous checked-in implementation was 20.4.12 with 36 channels.
- Replace the old speaker anchors and meshes with the 32-channel ear-level ring, including the five Screen channels, four recessed LFE baffles, a timber-and-brass upper cove with 16 height grilles, and 12 flush ceiling grilles.
- Rewire the auditorium through four PCM banks, the 64-channel A/V matrix, a new opposite-wall stagebox rack, and 64 individually patchable amplifier and speaker lines. Add clock and link diagnostics and A/B power controls. Keep the HDMI video route and stereo desk cue. Rebuild the numbered hall patch for older saves while carrying over compatible controls and other saved cables.
- Add a streamed 48 kHz WAV transport with fixed sample-frame offsets, worker-based I/O and unpacking, prebuffered playback, and silent gaps for late or missing frames. Decode movie picture and sound from the same media element.
- Remove per-speaker delay, crossover bleed, stereo fan-out and decorrelation. Route DryTransientBus exclusively to C, and apply a high-pass filter and dry-triggered ducking to the independent ReverbSendBus.
- Reserve gain headroom and apply sample-peak soft limiting to the discrete outputs, including LFE, and the final listener mix. Guard malformed or short PCM blocks, invalid gain/channel indices and non-finite DSP values. Move analysis and telemetry away from the render worklet and cap their update rates.
- Remove the old FFT upmixer, calibration-distance modes, speaker prefabs and legacy fold tables. Update the output, rack and transport displays for 64 channels and add geometry, routing, impulse, malformed WAV and peak-stress diagnostics.
- Connect the field transport to the selected discrete programme. Reuse speaker/amp meter taps, skip redundant gain updates and stop calibration noise when it is idle. Exercise 32 seconds of peak and bounds stress.

## Auditorium glass guards, chandelier and wiring

- Replace the opal vase pendant with the suspended concentric chandelier at the centre of the ceiling, keeping the same warm light colour and baked lighting layer. Rebake the lighting and reflections.
- Rebuild every auditorium rail as a frameless glass guard, with the deck's screen-facing guards at half height. Remove the posts, handrail, base bar and clamps.
- Put the stair LED strips on the hall lights breaker so every auditorium light follows the electrical room panel.
- Let the dark timber walls, ceiling, backdrop, stair solids and decks pick up the screen reflection again. After the refinish they were rougher than the reflection cut-off, so only the glass, silver and leather reflected the picture.
- Remove the unused ring, fabric and two-sided silver materials and stop exporting internals that nothing else imports.

## Auditorium mezzanine and dark timber finish

- Lengthen the auditorium by five metres. Build a continuous rear mezzanine with a solid floor, timber-clad supports, access walkways and enclosed side stairs.
- Refinish the hall in dark chocolate timber with broad wall panels, bronze trim and warm concealed lighting. Add an opal vase pendant and rebake the lighting and reflections.

## On-demand TV and phone apps

- Share one launcher registry between the TV and phone. Download each shared app when opened and cancel initialization if its window closes during loading.
- Separate scene batching from player controls and skip already managed room and device trees during the global batching pass.

## Auditorium control level and 20.4.12 sound

- Move the studio and electrical room to the auditorium’s upper level. Extend the platforms and connect both rooms to the side stairs and rear walkway.
- Remove the rooftop terrace, lift stop, breaker, fixtures and reflection capture. Rebuild the baked lighting and reflection atlas.
- Replace the old speakers with 36 exposed cabinets. Add a real-time stereo upmixer, individually patchable speaker feeds, gain trims, meters and test tones.
- Remove unused terrace furniture and collision code. Skip bass crossover transforms while the input history is silent.
- Preserve existing speaker patches and calibration by translating their channel assignments. Wire the new speaker lines when a saved rack first loads.

## Studio monitor on phones

- Keep the zoomed right monitor rotated to landscape on portrait phones, using the Home Hub roll, so its sides are no longer cut off.
- Label the monitor's exit button **Close**.

## Foyer ceiling cove

- Give the recessed tray a softer warm-white glow and a separate baked lighting layer.
- Add a **Foyer cove** breaker to the physical switch bank and House power panel in the auditorium electrical room.

## Bedroom curtains and foyer chandelier

- Add independently operated silver-trimmed curtains to the side and back of each upstairs suite and two sides of the original L1 balcony. Share their positions in a watch party.
- Replace the entrance vase pendant with an eight-arm crystal-style chandelier, candle bulbs, hanging drops and clear suspension links. Remove the vase model and rebake the lighting and reflections.

## Lighting, HDR and cleanup

- Replace the baked directional probes and four reflection captures. Bake soft bounce into the entrance beneath the gallery and soften occluded shadows.
- Apply a display transfer curve for SDR and HDR, preserve highlight headroom on supported HDR canvases, and confine bloom to brighter highlights.
- Use a single HDR option in setup and retain saved display preferences. Remove the separate UI GPU overlay, display bridge, old HDR badges and per-frame scans of baked fixtures.

## Stair border colour

- Match both curved stair borders to the first-floor suite wall panels with an opaque version of their frosted finish.

## Entrance lighting and walkway silver

- Share the reflective silver finish on the 48 mm stair guards and the underside of the first-floor walkways. Retain bounced light on the silver in darker areas.
- Lift the shadows below the stairs and load the baked reflection atlas before the first render.

## Thinner silver staircase sheets

- Slim the continuous stair guards from 84 mm to 48 mm. Warm the vertical surfaces slightly to match the silver soffit under reflected light.

## Continuous silver stair balustrades

- Shape the guards as smooth polished silver sheets that follow the two curved stair flights. Add rounded edges and refresh the baked reflections.

## Polished silver staircase rails

- Replace the glass guards on both curved flights with polished silver handrails and steel balusters using the existing gallery finish.
- Refresh the baked reflection captures.

## Drive audio playback

- Include downloadable audio in the shared Drive library and route it through the studio like Drive video.
- Show a curved now-playing card with track name and progress for audio-only sources.

## Direct Drive cinema

- Fix the Drive library to the shared movie folder. Browsers fetch the selected file directly from Google Drive using a website-restricted API key.
- Keep studio preview, transmit, metering, curved-screen output and party sync. Remove the separate OAuth streaming service.

## Auditorium distribution panel and documentation

- Rewire the electrical room with a physical main disconnect, a visible main bus and a separate studio lighting feed. The six branch switches share state with the house panel and studio controls.
- Distinguish powered, switched off and no upstream supply in the cabinet and on-screen panel. Keep the studio sequencer indicator in sync with the rack.
- Rewrite the README as a compact guide to the lift, L1, media, studio routing, power, multiplayer, graphics and build.

## Entrance vase light and dining chair exits

- Move the stand-up point for each dining chair into the outer aisle, clear of the table and nearby chairs.
- Keep the recessed tray in the entrance only and suspend a ribbed opal vase light above the floor medallion.
- Remove the other trays and bake the revised fixture and reflection setup. Retain the auditorium and studio lighting circuits with simpler room fills.

## First-visit setup and party connections

- Add saved usernames, first-visit audio and display setup, and the animated loading bow tie. Show names over remote avatars.
- Bundle PeerJS and configure TURN relay fallback for peer connections.

## Recessed ceiling coves and cinema breakers

- Replace the round ceiling fixtures, old optical effects and wall sconces with stepped plaster trays and recessed light strips.
- Give hall lighting, screen and hall audio, studio supply, studio lighting and electrical-room lights dedicated breakers. Keep the two studio lighting rockers in sync with the panel.
- Rebake directional lighting and the four reflection captures.

## Roof, interior lighting and display optics

- Light the roof walkways and seating with shielded bronze bollards, recessed path markers and bench accents. Add limestone surface relief.
- Fill dark routes through the mansion and cinema. Keep the studio rack wall free of overhead fixtures and light its faces from the opposite cove.
- Bake updated directional lighting and separate mansion, cinema, roof and studio reflections. Give studio displays a subtle angle-dependent reflection, keep the curved screen matte, and soften fixture bloom.

## Ceiling-height racks and L1 return

- Extend the studio racks to the false ceiling with vented panels and remove the lights above the rack wall.
- Call the lift and open its rear doors when approaching from the original L1 room.

## Round downlights, reflective finishes and electrical controls

- Install round recessed fixtures with molded lenses, metallic bezels and soft visible beams throughout the mansion, roof and auditorium. Rebake directional illumination with occlusion and indirect fill, and capture separate mansion and auditorium reflections.
- Fit reflective silver soffits under the upper floor. Glaze the lift shaft with the mansion's clear glass and finish the cabin and doors in polished reflective steel.
- Remove the L1 shell from the garden view. The legacy bedroom and balcony remain accessible through the rear lift landing.
- Add a titled circuit panel to the auditorium's left control room. Switch the main supply or separate rooms, grounds, cinema equipment and lift. An active lift trip finishes before the breaker blocks new calls.

## L1 birthday balcony and on-demand rendering

- Restore L1’s walk-through balcony with a pink birthday cake, blow-out candles and two usable chairs. Replace the bedroom windows with fixed pink curtains and cover the balcony’s sides and ceiling in matching fabric.
- Load the legacy interior and its rug after crossing the L1 doorway. Detach the room, lights and interactions on exit, cancel unfinished rug fetches and stop local TV and tea-cup activity. Reuse the loaded scene on re-entry.
- Remove the floating **L1 access** text button. The physical rear keypad handles PIN entry and offers **Go to G** at other stops.
- Batch the balcony props, remove the old skyline, startup L1 warm-up and live reflection capture, and rebake the mansion probes without L1 fixtures.

## Upper gallery, stairs and glazing

- Join both stairs directly to the upper floor, open the rotunda void and retain the rear lift walkway. Use glass balustrades along the gallery and warm strips on the stairs.
- Refit door handles in satin silver and add the billiards glass door. Restore glass reflections and improve visibility through glazing.
- Keep wall tops below the floor slabs to prevent flickering at the seams.

## L1 lift keypad

- Add a touch target over the rear 3D keypad. The popup offers **Go to G** at other stops and shows the PIN field when the lift arrives.

## Mansion glazing and warm panel lighting

- Tint full-height windows and glazed doors, add an angle-dependent finish and distinguish bedroom privacy glass from the clearer facade. Keep slim dark seals and channels.
- Add warm ceiling panels and light the underside of the gallery bridge, lift surrounds, bedroom edges and ground-floor rooms. Refine the stone grain and bronze details.
- Bake the current fixtures to a compressed light volume. Preserve bedroom and studio controls and remove the startup baker and replaced fixtures. Medium uses prefiltered reflections without a live capture pass.

## Roof lift and original L1 bedroom

- Clear the central gallery of hanging fixtures and connect the upper landing with a marble walkway. Add a roof stop and an outdoor terrace with concrete parapets, timber benches, steel framing and planters.
- Replace the room window grids with full-height glass panels and narrow seams. Use low-profile fittings on glass doors and remove room curtains and their tracks.
- Open the original L1 bedroom from the ground-floor lift keypad and a physical entrance door. Bring its wood floor, window seat, bean bags, rug, bookshelf and night skyline into the mansion renderer, shared device runtime and baked fixture lighting.
- Remove the standalone historical build, its deployment step and page transition code. Keep the L1 interior hidden outside the room and landing while the door is closed.

## Automatic friends-only startup

- Ask for the party PIN on the first visit and remember that device for automatic entry. Keep existing party names and mansion saves.
- Animate the bow tie during startup and open directly into the mansion. Connect to the shared room in the background so the first player can start immediately. The party still supports six players total.

## Control room signal history and golden meters

- Keep the stereo input panel and arrange the eight output lamps in two rows using the same signal thresholds. Replace the bass spectrum with six seconds of scrolling channel history.
- Fit warm golden scales, including round dials on the Fosi amplifier. Remove the near-field speaker signal rings and their dedicated analysers.
- Animate eight needles in one draw call, reuse the field panel artwork and stagger its updates with the rack faces. Use a smaller field texture across the room and restore detail nearby.

## Control room rack performance

- Batch the matte black cabinets, slim down the EQ caps and cable geometry, and fit slotted mounting screws to every unit.
- Replace the waveform and amber phase displays with stereo input and eight-channel output lamps. Keep the subwoofer spectrum and use cool backlighting for the analogue meters.
- Refresh the lamp textures only when their state changes. Reduce animated device texture sizes at a distance and restore full detail up close. Preserve the 30 Hz meter target and original tap coordinates.

## Spatial mix and control room

[Implementation b9eb607](https://github.com/bbgshah/birthday/commit/b9eb607)

- Tune the hall for more punch around 76 Hz and clearer detail around 2.8 kHz. Stagger the side channels by using 8 and 11 ms delays and the rear channels by using 17 and 21 ms delays in Upmix.
- Show the filename and elapsed time on the fourth rack. Tap the transport to pause or resume playback and tap the timeline to seek.
- Mix stereo difference signals into the side and rear channels in Upmix. Keep Preview on its own stereo bus. Direct mode keeps discrete channel routing.
- Fit a fourth rack with live speaker positions, estimated deck coverage, peak/RMS bars and transport controls. Add waveform, stereo phase and subwoofer displays above the processing racks.
- Restyle equipment with model-inspired faces, physical EQ faders, cabinet hardware, cable looms and walnut diffusers. Preserve saved device IDs and patch order.
- Target 30 Hz for visible meters and playback displays, with slower updates for the heatmap and large control panels. Skip off-camera panel uploads during normal monitoring.

## Mobile edge quality and rendering cleanup

- Enable 4× MSAA on phones, including the scene rendered for bloom. Filter additional mipmapped surface textures at oblique angles.
- Use density-aware Auto for mobile Ultra, including the previous 150% Ultra preset. Honor later manual scale choices. Recalculate the buffer on rotation and limit dynamic resolution drops.
- Allocate bloom on demand and release it when leaving High reflections. Share geometry merging and remove obsolete graphics controls and unused allocations.
- Add regression tests for density, rotation, scaling, recovery and saved settings.

## Garden views and lift controls

- Move the ride controls to the far end of the cabin for each trip. Label the panels and keep the existing through-car doors and multiplayer lift state.
- Move the front planting out of the hedge and around the fountain. Add flowering shrubs, frame the east garden walk with trees and align the dusk light pools with the existing path lamps.

## Mansion cinema

- Redress the auditorium with veined stone, walnut, brass, upholstered acoustic panels and cognac recliners. Keep the curved display, seating positions and studio routing intact.
- Bake the chandelier, sconces, foyer and balcony lighting into the fixed probe layer. Block basement lighting above the ceiling and batch static architecture by material.

## Auditorium level and LFE

- Raise the transmitted hall mix by 3 dB.
- Restore the original LFE crossover and stereo-upmix bass, with the LFE set about 1 dB below its earlier level.

## Auditorium sound tuning

- Mute the console cue when transmitting and listen through the auditorium speakers.
- Reduce bass buildup from upmixed channels. Bring vocals and instruments forward with a lighter room decay and clearer midrange.

## Auditorium MP3 support

- List MP3 in the media picker and handle files supplied with generic or legacy MIME types.

## Watch-party controls and avatars

- Put party settings on the welcome screen and in Home Hub. Show brief top-left join and leave notifications in place of the gameplay banner.
- Attach named avatars after the game scene is ready and interpolate remote movement between network updates.

## Auditorium preview and transmission

- Keep local media in Preview until Transmit sends the rack output to the curved display and cinema speakers. Open local pictures, video and audio through the same picker.
- Restore missing amplifier and speaker patches in older saves. Add stereo surround upmix, subwoofer filtering and a short hall reverb.
- Show a dim grey NO SIGNAL slate when the powered screen has no programme.
- Guard powered rack restores until the audio graph exists and attach multiplayer state after the room is ready.

## Cleanup and idle work

- Stop party polling and sync listeners when leaving. Skip shared-state snapshots when alone and release avatar graphics on disconnect.
- Skip writes for unchanged room saves and reuse colors for auditorium meter history.
- Remove the unused console peak helper and simplify bedroom TV sync after the studio YouTube player was removed.

## Auditorium media and equipment controls

- Use one local audio and video picker from the curved screen, either console monitor or the media server. Play FLAC through the audio rack.
- Remove the auditorium YouTube player, tab meter and playback demos. Keep the rack’s calibration tools and bedroom TV YouTube.
- Give each device its own controls and status. Preview both HDMI matrix outputs, the scaler, the pattern generator and the patched monitor input.

## Watch parties

- Add a PIN-gated shared room for up to six players, named avatars, join and leave controls, and remembered PIN and name on Continue.
- Sync house controls, doors, lift, studio settings and patches, and supported TV, phone and desktop interactions.
- Sync bedroom TV YouTube playback and local cinema video controls. Each viewer opens their own copy of a cinema file.
- Remove the Graphics & Sound onboarding page. In-game graphics settings remain in Home Hub.

## Garden and interior finish

- Add instanced ornamental grass, ferns, and flowers with lower-detail distant beds. Add dusk bollards and a reflecting basin with animated ripple normals.
- Add contact shadows under furniture and stairs, varied roughness for four interior finishes, and warmer chandelier highlights.

## Indoor cinema access

- Move the lift into the rear salon and reverse its auditorium exit. Preserve older auditorium saves in their original room coordinates.
- Restore the silver staircase railings with a static reflection map.

## Baked interior lighting

- Bake fixed mansion, auditorium, and studio fixtures into directional lighting probes on load. Keep independent brightness controls for bedroom fixtures and both studio lighting circuits.
- Keep the device-clock sun and movable fixtures live.

## Studio audio playback

- Add desktop tab audio metering with browser permission. Feed the shared mix through the rack and mute its duplicate speaker output while sharing.

- Start local music files from the right monitor and route their audio through the rack and meters. Hide the preview while a local audio file is loaded.
- Request playback when a selected YouTube track is ready.

## Studio playback and noise control

- Clear saved calibration signals on startup and silence them when playback begins. Mute garden ambience underground.
- Route YouTube Now Playing through the cinema display processor onto the curved panel. Keep the player visible when leaving the desk and stop playback when leaving the auditorium.

## Studio desk and bedroom layout

- Zoom into the left monitor for levels and equipment or the right for cinema, media and YouTube. Remove the cable count from monitoring.
- Route cables into covered channels, tilt the mixer and aim both near-fields toward the center.
- Pair the walnut nightstands, face each Home Hub toward the room and move each phone onto the duvet.

## Auditorium studio

- Add a dual-monitor desk, live channel history, peak meters and controls for every device. Mirror cinema playback and route movie sound through the powered rack.
- Mount the cabinets on the side wall. Patch the cinema and monitor paths, including a Fosi Audio monitor amp and cue and height VU meters. Retain saved connections and later unplugs.
- Add YouTube music search and direct links with external player audio.

## Mobile WebGPU backlog

- Keep up to two mobile frames in flight. While both slots are busy, continue updating input and movement.
- Lower dynamic resolution earlier when GPU work backs up. Expose GPU backlog in the frame diagnostics.

## Frame hitch reduction

- Keep small geometry batches together and split only heavy geometry for culling.
- Remove redundant subdivisions from flat spans of rounded props.
- Reduce TV occlusion work during idle camera motion and exit ray checks once visibility is decided.

## Mobile render throughput

- Remove the per-frame GPU wait that reduced mobile frame rates even with dynamic resolution enabled.

## Frame pacing and movement

- Limit queued mobile WebGPU frames so rendering uses up-to-date movement and camera input.
- Run input and movement independently of the render cap. Split walking into collision steps through frame stalls.
- Use frame gaps to adapt resolution and show the longest recent gap next to FPS.

## Mobile frame-rate improvements

- Disable prefiltered environment maps in Reflections Off.
- Lower mobile render resolution and skip MSAA. Adjust render resolution sooner when frames slow down.
- Split mansion and garden geometry into local batches so the renderer can skip offscreen sections.

## Docs and code cleanup

- Rewrote the README around the current mansion, cinema studio and WebGPU graphics settings.
- Removed a hidden wake canvas, dead geometry and lighting helpers, and audio branches for the retired cinema approach.
- Made module-only helpers private.

## Room entry and fixture lighting

- Warm scene pipelines at startup and keep light IDs stable across room transitions.
- Keep reflections from recapturing at bedroom doors. Use desktop idle captures and prefiltered mobile reflections.
- Light the mansion and auditorium from visible chandeliers, downlights, lamps and strips. Remove the uniform interior fill.

## WebGPU renderer

- Migrated the mansion and cinema to Three.js WebGPURenderer, with its WebGL 2 fallback.
- Ported night lighting to TSL, reflections to native cube targets, and bloom to the node pipeline.
- Removed the previous GLSL tracing, bloom, shadow and HDR presentation code.
- Replaced legacy tracing toggles with Off, Live and High reflections. Existing presets and saves still load.

## Auditorium controls and studio

- Added a wall master-power switch, working round ceiling lights and wall light switches in the control rooms.
- Added the CP-Atmos processor with simulated cinema channel routing and yellow power indicators.
- Removed floating interaction markers. Doors, switches and ports are used directly.

## Mansion visibility repair

- Fixed a reflection shader compile error that made the mansion floors and wall finishes disappear.
- Restored visible interior finishes and garden paths at night. Reflection probes affect highlights while fixed lighting keeps surfaces readable.
- Tuned the gallery, lift and control-room lights for the renderer’s light levels. Mansion bloom no longer dims the base image.

## Glass lift and polished interiors

- Added a rear glass lift with interlocked landings and a lit veranda path to the cinema.
- Aligned both gallery ends, moved guest doors onto the side halls, and matched the auditorium steel on glass railings.
- Added circular control-room downlights, inlaid trim, ceiling details and path bollards.
- Added budgeted, room-local reflections with sharper, stronger materials in Path Tracing.

## Glass mansion and basement cinema

- Removed L1, its passage and unused assets. Start in the foyer with four independently defined bedrooms.
- Wall-mounted the bedroom TVs and placed Home Hubs on bedside tables. Replaced laptops with a centre display, a landscape extension and a portrait extension.
- Moved the curved-screen cinema below the rear grounds and connected it to the veranda by stairs. Kept the control rooms and local playback.
- Added curtain-wall glazing, frosted partitions, laminated stair treads and a balanced ground-floor plan with kitchen, bathroom, billiards and table tennis.
- Removed L1-specific rendering and door code. Cinema tracing uses world-space lighting. Older position saves return to the foyer.

## Bedroom devices and performance

- Added the L1 TV, phone, laptop and Home Hub interfaces to all five bedrooms with shared playback and preferences.
- Removed the garage, cars, tunnel and decorative cinema façade. Kept the auditorium and studio.
- Reduced garden geometry, mobile bloom MSAA and shadow refresh work. Removed GPU readbacks from the seated control tint and refreshed TV occlusion data when moving rooms.
- Added HDR presenter cleanup on device loss and rendering errors.

## L1 window and floor

- Widened the L1 north window from 2.4 m to 4.8 m. Trim and wall panels adjust to the opening.
- Fixed the L1 floor not drawing (grass showing through) since the three 0.187 upgrade: the floor shader used the removed `vUv`; it now uses `vMapUv`.
- Removed the clearcoat from the L1 floor material.

## Glass, lighting and daylight

- Removed striped metal bump maps and softened tracing highlights on polished steel, chrome and brass.
- Corrected texture mapping on rounded edges, softened wood grain, and removed overlapping doorway trim that could flicker.
- Fixed room lights in place and stopped changing ambient light and bloom at room boundaries.
- Removed automatic HDR highlight boosting and dimming from the 3D scene when crossing between rooms.
- Added sliding glass doors at the entrance and veranda, enlarged the mansion windows, and replaced the L1 shelf with glazing.
- Matched the exterior to the reference’s warm plaster and resurfaced the cinema ceiling in walnut.
- Added a device-time daylight cycle and separated reflection capture and shadow refresh to reduce traversal hitches.

## Balcony

- Added full-height sliding glass doors above the entrance, a walkable balcony with glass and steel rails, and a guard at the upper gallery’s rear edge.

## Foyer refinement

- Rebuilt both foyer stair flights and the upper gallery with dedicated landings, curved walnut stringers and curved glass railings.
- Added estate-specific tone mapping and reduced HDR highlight boost, daylight intensity and material reflections.

## Mansion

- Replaced the old bedroom wing with a two-storey mansion, four upper guest suites and a west cinema pavilion.
- Restyled L1 with upholstered wall panels, walnut finishes and cove lights. Kept its devices and removed the birthday balcony, windows, cake, notes and city scene.
- Added curved walnut stairs, gallery railings, furnished salons, curtains, a fenced garden, driveway and reflecting pool.
- Connected doors, seats, stair levels and collision to the floor plan. Continue remembers the player’s floor.
- Retained the curved local video player, studio controls and cinema garage.

## 2026-12-12

- AUD-N control room: working audio/video studio with interactable racks, console, VU, RTA, DAC, EQ, 7.1 processor and amplifier, patchable ports and cables, per-channel metering, and a video chain that feeds the cinema screen.

- Audi Screen 1: added a curved playback test with a bundled clip, local movie selection, play/pause and seeking.

- Removed the auditorium screen OS and playback controls. The curved cinema panel remains in place.

- Audi Screen 1 tries Invidious and Piped for YouTube playback. Local video files use the same curved screen.

- Audi Screen 1: renamed the auditorium TV and added on-panel YouTube search results. Search and pasted links use the same curved playback.
- Auditorium TV: one full-width curved interface with YouTube link playback, play and pause, seek, and fit or fill controls. Removed the flat app overlay, other apps, and birthday lettering.

- Auditorium: wooden treads on the foyer, side and fan stairs. Six chairs sit on a shared polished steel platform.
- Clear reflective glass replaces the milky glazing on the doors, control-room windows and rails. Glass rails now flank the deck stairs.
- Rail panes use single two-sided surfaces. Removed unused auditorium geometry and materials and fixed the Home Hub wallpaper path.
- Auditorium: removed the balloons and the gift boxes they were tied to, plus their physics driver (`Sim`), `balloons.ts`, the gift model and materials, and two unused leftovers (`zMid`, unused imports).
- L1: the furnished bedroom module moved from `src/room.ts` to `src/rooms/l1.ts` unchanged (imports repointed); `main.ts` loads it from there and `room.ts` is gone.
- Auditorium cleanup: removed the flowers and planters, the ceiling trusses with their moving heads and swinging lamps, the popcorn machine, drinks fridge and posters in the foyer, and everything inside both control rooms (now empty shells). Deleted `foyer.ts`, `booth.ts`, `control-north.ts`, `control-south.ts`, `rig.ts` (speakers kept in `speakers.ts`), the unused furniture and materials, the LED and pendulum sims, and three unused procedural textures.
- Auditorium seats were still built at tier height, 3 m above the deck: now on the deck, with the sit prompt checked against deck height.
- Auditorium glass and steel now match the bedroom balcony: frosted glass (same colour and opacity) on doors, window and fences, brushed steel (`0xd0d1d4`), and a new `fence.ts` (round posts and handrail, base bar, clamped glass panels, sloped on the side stairs) replaces the plain glass rails.
- Fixed streaks and flicker on the seats and panels: the seat base shared a plane with the deck, and the leather and fabric bump maps were stretched on bevelled geometry and shimmered on the long wall panels. Both bump maps removed.
- Garage: the door under the screen now leads through a tunnel to a 22 × 19 × 4.5 m parking hall with ten cars in two rows, bay lines and light strips. Built from a few merged meshes, hidden unless seen, with its own lights.
- Auditorium: deck stairs are now a fan around the screen's focal point. The screen floats 3.6 m up; the stairs land on a platform before a curved wall (11.2 m arc) with an auto curved glass door. Behind it is empty. Hall 2 m longer and 12 m high; plinth removed; deck edge closed with a low silver bar (0.5 m); seated view tilted up.
- Cleanup: removed unused plinth and stage materials; stair, deck-edge and wall collision is only tested near the screen; coarser curve tessellation.
- Auditorium seats: moved from the tier to the deck, 1.6 m behind its front edge (about 12 m from the screen), with room to walk past.
- Auditorium deck: curved glass border removed. The front edge is straight and open, with a full-width flight of 16 steps down to the ground, so nothing hides the bottom of the screen.
- Auditorium seated view: on portrait screens it widens (up to 100° vertical) so the screen is not cropped at the sides; resets on standing.
- Auditorium tier: now only the terrace landing, still reached by the side stairs; its rail has a handrail again.
- Fixed the FPS drop when looking at the room TV: the overlay occlusion check ray-tested every solid mesh in the scene, including the huge merged ones. It now tests only small props within 8 m of the screen and pauses while the camera is still.
- Auditorium deck: shorter (glass edge now about 7.8 m from the screen, was about 12 m) so the screen is no longer cropped from it.
- Auditorium tier: raised from 4 m to 6.4 m so the seats see the whole screen over the deck edge, with a slightly lowered seated view. The short side stairs are now long 12-step flights (`STAIR_X` to `TIER_X`) with stepped glass rails, the gap under the tier is closed, and the tier's front rail has no handrail across the view.
- Roof glass door: 8 m wide (was 4.2 m); the terrace widened to match.
- TV overlay: the DOM overlay no longer draws over other assets. `tvos.ts` raycasts nine points on the screen (about 11 Hz) and hides the overlay while solid scenery is in front of it; glass does not occlude. `room.ts` passes the scene via the new `TVOptions.scene`.
- Auditorium: 22 m long (was 25 m) and the front seats moved closer to the front of the tier, so the screen is about 18 m from the seats (was about 22 m). The deck stays short, the side stairs climb 5 m.
- README rewritten shorter with all points kept.
- Auditorium: 25 m long (was 32 m), with the ceiling rings and grills trimmed to fit.
- Fixed flicker on both sides of the auditorium glass door (the vestibule walls shared a face with the auditorium wall) and on the door frames of the glass door and the two control rooms (frame posts shared faces with the wall ends).
- Performance: the curved UI only redraws and re-uploads its texture when something changes (about 4 FPS idle, 24 FPS animated) at 0.6× resolution, which was the main cost of standing in the auditorium.
- Auditorium screen: much stronger curve (radius 12 m, 86° wrap, 18 × 8 m) around a focal point where the seats now sit. A curved walnut slat backdrop, a curved plinth with a lit lip, lit panel edges and concentric light rings on the ceiling follow the same arc, so the curve is obvious from the seats. The rectangular stage and straight coffered beams are gone.
- Auditorium ceiling: round perforated speaker grills (static-batched, one shared material) between the light rings.
- Auditorium screen UI: a native curved interface (`curvedos.ts`) drawn on a canvas and mapped onto the panel, so it wraps the whole screen. YouTube and Music stay in the flat TV OS behind the **TV Apps** tile (press **C** after Esc to return), shown as a 16:9 window in front of the curve.
- Performance: the curved UI texture has no mipmaps, is drawn at 0.8× resolution and redraws at 15–30 FPS only while you are in front of the screen. Hidden geometry behind the backdrop (wall panels, ceiling beams) is no longer built, and the TV OS iframe no longer resizes between screens.

## 2026-12-11

- Hall: 2.6 m wide (was 2.2 m). The R rooms moved 0.4 m north (centres now z = 11), and the hall lights are re-centred.
- Auditorium: new cinema room at the west end of the hall, 32 m long and 10 m high, spanning the bedroom, hall and opposite bedroom. It has a stage, acoustic wall panels, a coffered ceiling with light strips, sconces, step lights, aisle carpet, an exit sign and six seats you can sit on and stand from. Lives in `rooms/auditorium/`; add assets in `contents.ts`.
- Auditorium screen: a big curved ultrawide panel (17.5 × 8 m) running the same TV OS as the main bedroom. One OS instance is retargeted between the two screens (`tv.setScreen`), so there is no second iframe. The OS can only be drawn flat, so it appears as a flat 13.6 × 7 m inset in front of the curve. Look at the screen to switch the TV on or off.
- Two spacious control rooms flank the entrance foyer (`AUD-N`, `AUD-S`), each with a doorway, a tinted window onto the hall, and an empty contents hook (`control-north.ts`, `control-south.ts`).
- Performance: outside rendering (sky, ground, moon, stars, city and its traffic) is now skipped whenever you are in the auditorium or another room that cannot see a bedroom window or the balcony door. Before, it only checked what the camera was pointing at, so it kept drawing and simulating them through walls. The auditorium also pauses the bedroom laptop screen redraw and the hanging-light physics.
- Performance: the TV overlay projection no longer allocates arrays on every camera move, the hall-light lookup and portal check no longer allocate per frame, and the auditorium is static-batched, uses unlit glow materials, adds no lights, and is hidden unless visible.
- Silver-framed double sliding glass door (push rails and pull handles) at the west end of the hall. It opens as you approach and only lets you through once open.
- Auditorium has its own visibility, dim warm lighting, collision and zone (`"auditorium"`) in `house.ts`. `house.sit` hook added so rooms can offer seats.
- Rooms: each of L2, L3, R1, R2 and R3 now has its own file with an empty `build(contents)`, so props for different rooms stay separate.
- Phone YouTube: the centre play/pause is smaller and translucent, with no black halo.
- Fixed the deploy build: a `close` parameter in `tvos.ts` shadowed the `close()` function.
- YouTube player: the gear now matches the minimise button’s height, uses a real settings icon, and the minimise button hides with the other controls. Removed the unused HDR target filter and an unused export.
- Idle Home Hub is now a canvas clock texture redrawn once a minute: no DOM, blur or per-frame projection while idle. Closing the Hub flies the time back onto the clock face with the dashboard fading to black.
- TV: input needs you within 3.4 m, and the wallpaper drops to 15 FPS from farther away.
- Ultra no longer turns Ray Tracing on by itself, and Ray Tracing is off by default. On phones, ray and path tracing use 256 probes, 25% smaller TV captures, 1.6× slower refresh and fewer bloom levels.
- Phone: black backing behind the screen removes the faint see-through at the sides, and the held phone keeps its bottom in view on wide desktop windows.
- Phone YouTube: one play/pause control (it now covers YouTube’s own paused button), double-tap left or right to seek 10 s with an animated skip pill, and a gear panel for quality, speed, loop and audio only. Controls hide after 3 s and stay while paused. Replaced the old tap handler.
- Cut HDR video heat on the phone: videos start at 720p, the multiply HDR layer is removed while a video is open, room rendering stops while the phone is maximized on a video, backdrop blur is off, and the feed behind the player is hidden instead of brightness-filtered.
- Fixed the Home Hub's wallpaper panel showing around the edge of the black idle clock: the 3D screen goes black while the idle clock is up.
- Added HDR to the phone screen using the same layer as the laptop and TV. It exists only while the phone is raised and visible, has an opaque black backdrop, and turns off backdrop blur on the phone while HDR is active to avoid Safari GPU crashes.
- Phone model: removed the unused old-design materials, shared the lens materials and merged all parts into one mesh per material (16 draw calls instead of about 100). Background timers (weather, hub clock, paper HDR, autosave, phone and laptop clocks, now-playing) now skip work while the tab is hidden.
- Replaced the 3D phone with an iPhone 17 Pro style model: aluminium unibody, full-width camera plateau with three lenses, flash, LiDAR and mic, frosted glass back panel with Apple logo, Action button, volume pair, side button, Camera Control, USB-C and speaker holes, antenna bands. Screen size and position are unchanged, so the phone UI still lines up.
- Idle Home Hub is now just a white time on black. Tapping it glides the time into the interface header while the dashboard fades in. The idle hub no longer builds or repaints the dashboard.
- Fixed white dots and the white band on the HDR TV: the TV box now has an opaque black backdrop, clips its HDR layer and is contained. HDR layer sync skips hidden tabs and SDR.
- Idle Home Hub shows the live dashboard, slightly softened; removed the old canvas copy.
- Added HDR to the TV screen, layered from the main page to target a Safari crash.
- Fixed door and outdoor stutter: constant light count and a scene warm-up before play. Skipped lighting work for lights that add nothing to a pixel.
- Fixed the misplaced "Checking hardware" dots.

## 2026-12-10

### Graphics and performance

- Aligned the hardware-check dots and damped the hanging fixture with physics substeps. Ultra gained sharper, faster hardware reflection captures. Its added moulding, fixture details, and material and floor bump maps were later removed after causing bands and stripes.
- Reduced Ray and Path Tracing costs with cached, staggered shadows and reflections, smaller targets, fewer blur and lighting samples, and a four-sample AA cap. Environment probes keep their selected size and target up to eight updates per second.
- Batched the extension by section, culled rooms behind closed or off-screen doors, and pooled two point lights. Bedroom shadow and reflection captures pause outside L1 and the balcony.
- While a YouTube watch player is open on mobile, capped room draws at 30 FPS and skipped lighting readbacks. Video composition runs independently.
- Skipped off-screen cake and balloon updates. Removed four physics balls, their collisions, and sounds.
- Extracted skyline textures, reused the sky generator, and removed two unused room materials and texture settings unsupported by the installed Three.js version.

### House and controls

- Added the desk-side passage door, lit hallway, five matching empty rooms, and left-turning stairs to a landing. Door and light states persist.
- Assigned `L1`–`L3` and `R1`–`R3`, with the furnished bedroom at L1. Added room-local builders and the `Room.rooms` inspector. Existing saves retain door and light slots.
- Removed the desktop access gate. Added mouse look with pointer lock, WASD and arrow movement, and click-to-interact at the centre.
- Added the balcony cake wish. Tap to start, then blow into the mic or tap to extinguish the candles and trigger confetti.
- Removed Android vibration and added iOS native switch haptics for room-object taps.
- Let the bow intro finish on fast loads.

### TV, Home Hub, and laptop

- Enabled input on the projected L1 TV. Added native search forms for Music, YouTube, Radio, and Weather. Fixed wheel and trackpad navigation. The TV leaves focus alone when entering view, and Escape releases it at Home.
- Expanded the TV dock to six columns and 20 apps, generating rows from the app list. Swipe up to expand it. Added Music Now Playing and moved 14 apps to `src/tvos/apps/`.
- Raised TV wallpaper targets to 60 FPS on mobile and 120 FPS on desktop. Paused it while hidden or covered by an app. Cached clock formatters and changed labels only when the minute changes.
- Skipped redundant TV and laptop transforms, paused the hidden TV hint, and removed stale TV focus references and a mount parameter.
- Projected the Home Hub interface onto its 3D screen with camera zoom, landscape rotation on portrait displays, and outside-tap dismissal. Fixed missing toggles and settings text fit. Removed the separate maximized view.
- Added the Hub’s silver frame, fabric base, mountain wallpaper, and weather, scenes, and room dashboard. Raised the idle display canvas to 1536 × 960, bypassed tone mapping on its material, and repainted it only as needed.
- Fixed maximized laptop dragging to use the actual rotation and scale. Removed stray `desktop/git.txt` and `desktop/test.txt` notes.

### Phone

- Added the passcode, Home Screen, app search, app switcher, and YouTube app. Refined transitions, passcode keys, clipping, and notifications. Replaced Back to room with a Room app, removed Home Screen search and its panel, and adjusted icon spacing. Moved phone styles to `src/phone.css`.
- Brought the held phone closer to the camera and refined the metal rim, black bezel, and flush buttons. Maximizing now glides the same 3D phone face-on to the centre. Removed the old flat frame and zoom code, duplicate maximize state, and unused screen reference.
- App closing now carries swipe velocity into the shrink. Home fades in from the swipe position, and app content stays visible almost to icon size. Removed an unused phone OS helper and easing constant.
- Rebuilt YouTube with a notification badge, Home/Subs/Music/Live/Podcasts/More chips, full-width cards with views and age, and a watch view with top video, channel actions, and top comment. Removed legacy styles.
- Improved YouTube feed scrolling and inline playback. Added a sliding search bar, loading shimmer, staggered results, animated chips, a slide-up watch view over the dimmed feed, thumbnail-to-player fade, and like/save feedback.
- Kept the search bar and query on results. Home/Search transitions animate, and Back restores the previous feed and scroll position.
- Synced the progress bar. First tap animates in the playback control, second toggles play/pause. Removed the phone YouTube Dynamic Island preview. Leaving the watch view unloads the player.
- Restricted sandbox iframe sizing to direct app iframes, restoring YouTube and Shorts player sizing.
- Stopped the hidden stopwatch animation and cleaned up stale camera streams.

## 2026-12-09

- Fixed balcony letter depth clipping when inspecting from a seat.
- Moved Graphics & Sound after display selection and the bow, before wake-up.
- Kept laptop maximize and restore in-page. Removed browser fullscreen and orientation lock. The landscape overlay rotates in portrait.
- Removed obsolete graphics migration code and preference wrappers.

## 2026-12-08

- Added discrete PCM on 5.1/7.1 devices, spatial drawer and laptop sounds, and lamp, device, notification, tea, and seating cues.
- Muted continuous wind, street, and room tone. Kept traffic pass-bys, horns, and sirens.
- Made explicit render scales set internal pixel ratio. Dynamic Resolution can cut reflection costs and switch hardware tracing to software at higher adaptation levels.
- Reduced GPU readbacks for Stand up, paused room rendering behind the maximized laptop, and fixed a curtain shader-recompile stall.
- Put the laptop OS on the 3D screen with boot, PIN, desktop, and files from `desktop/`. Added double-tap maximize and viewport-aware seated framing.
- Put the phone UI on the held 3D phone. Added notifications, instructions, Dynamic Island TV controls, an unread marker, and the bed Sit/Lay chooser. The wake-up intro leaves the phone on the bed.
- Added sliding drawers and cabinet doors, refillable tea with animated sip and Keep action, and a round tablecloth. Aligned the balcony railing with the house.
- Replaced the tiered cake with a round bow cake. Tuned cake and table reflections and varied traffic paint.
- Added the birthday title, bow favicon, and Home Screen icon.

## Earlier

- Removed the TV-side console prop, cake slicing, and click text where the popup was the whole interaction.
