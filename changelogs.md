# Changelog

## 2026-12-10

- Removed the Ultra ceiling trim and bump maps that produced dark bands by the string lights and stripes across wood, fabric, and floors.

- Extracted skyline texture generation from the room and removed an unused TV mount parameter.

- Stopped the hidden stopwatch animation and prevented stale camera requests from leaving extra streams active.

- Aligned the hardware-check loading dots. Ultra adds bedroom moulding and fixture details, enables material and floor bump maps, and increases hardware tracing reflection quality and refresh rates. Stabilized the hanging fixture motion with damped physics substeps.

- Reduced mobile GPU work during phone and TV YouTube playback. The room caps its draw rate and skips lighting readbacks while the video stays on its own compositor.

- Phone YouTube keeps the search bar and query visible on the results screen. The header and results animate between Home and Search, and Back restores the previous Home feed and scroll position.

- Documented desktop controls and fixed TV wheel and trackpad navigation. The TV releases keyboard focus on Escape at home and no longer grabs focus as it enters view.
- Skipped redundant TV projection and laptop transform updates, paused the TV hint animation when hidden, and removed old TV focus references.
- Phone YouTube’s progress bar tracks playback, and the first tap fades and scales the play or pause control into view. Closing the watch view unloads the player.

- Removed Android vibration and wired iOS room-object taps to native switch haptics.

- The maximized phone is now the same 3D phone as the held one, gliding face-on to the centre of the view, instead of a separate flat frame. Removed the old frame, zoom and flat code.
- Improved phone YouTube feed scrolling and inline playback.

- Animated every YouTube flow on the phone: the search bar slides in and out, results load behind shimmer placeholders and rise in one by one, chips glide into view, the watch page slides up over the dimmed feed with a thumbnail that fades into the player, and like or save taps pop.
- Closing an app now flows like opening it: swipe velocity carries into the shrink, the Home Screen fades in from where the swipe left it, and the app content stays visible until it is almost an icon.
- Removed stray `desktop/git.txt` and `desktop/test.txt` notes.
- Removed unused phone OS leftovers (an unused helper and easing constant).

- Phone bezels are now a uniform thin black ring inside a smoother metal rim, and the side buttons sit flush instead of bumping the edge.

- The held phone now sits closer to the camera.

- Fixed the YouTube and Shorts players being squeezed and scaled by the sandboxed-app iframe rule; it now only targets direct app iframes.

- Rebuilt the phone's YouTube app to match the iOS app: header with notification badge, Home/Subs/Music/Live/Podcasts/More chips, full-width cards with views and age, and a watch page with the video at the very top, channel actions row and top comment. Removed the unused legacy YouTube styles.

- Replaced the Back to room button with a Room app on the Home Screen, removed the Search bar and its panel, and re-spaced the icons to iOS sizes.

- The idle Home Hub screen now repaints only when needed, such as when the minute changes.

- Removed the Home Hub maximized view.

- The bow intro now plays in full on every visit, even on fast loads.

### House and performance

- Reduced Ray and Path Tracing GPU work with cached and staggered shadow and reflection passes, smaller auxiliary targets, fewer blur and lighting samples, and a four-sample anti-aliasing cap.

- Added a passage door beside the desk, a lit hallway, five empty rooms matching the furnished bedroom, and a left-turning stairwell down to a landing. Door and light states are saved.
- Assigned stable room IDs `L1`–`L3` and `R1`–`R3`, with the furnished bedroom at `L1`. Added room-local build callbacks and the `Room.rooms` console inspector. Existing saves keep their door and light slots.
- Cull rooms through closed or off-screen doorways, batch static geometry by section, and share two point lights across the extension. Bedroom reflection and shadow passes pause outside the bedroom and balcony. Ray Tracing environment probes keep their selected resolution and update at most eight times per second.
- Skip off-screen cake and balloon updates. Removed the four physics balls, their collision code and sounds.

### Controls and interactions

- Added desktop pointer lock and mouse look. WASD and arrow keys move the player. Click interacts at the center of the view.
- Removed the desktop access gate from startup.
- Added the balcony cake wish. Tap the cake to begin, then blow into the mic or tap again to extinguish the candles and trigger confetti.

### TV and Home Hub

- The Home Hub interface is used directly on the 3D screen: the camera zooms in (rotating to landscape in portrait), and tapping outside the screen closes it.
- Fixed missing Home Hub toggles and fitted settings text to the screen.
- The TV is interactive on its projected screen in L1. Native search forms are used by Music, YouTube, Radio and Weather.
- Expanded the TV dock to six columns and 20 apps, with rows generated from the app list. Swipe up to expand the dock. Added the Music Now Playing view and moved 14 standalone apps into `src/tvos/apps/`.
- Raised the TV wallpaper target to 60 FPS on mobile and 120 FPS on desktop, with its animation loop paused while hidden or covered by an app. Cached clock formatters and updated the clock labels only when the minute changes.
- Updated the Home Hub with a silver frame, fabric speaker base, mountain wallpaper and dashboard for weather, scenes and room controls. Increased the bedside display canvas to 1536 × 960 and made its material bypass scene tone mapping.

### Phone

- Added the phone passcode, Home Screen, app search and app switcher. Added a YouTube app and refined app transitions, passcode keys, screen clipping and notification layout.
- Moved phone styles into `src/phone.css`.

## 2026-12-09

- Fixed depth clipping on the balcony letters while inspecting them from a seat.
- Moved Graphics & Sound after the display selection and bow transition, before the wake-up sequence.
- Kept laptop maximize/minimize in-page and removed the browser fullscreen and orientation-lock requests. The landscape overlay rotates in a portrait viewport.
- Removed obsolete graphics migration code and preference wrappers.

## 2026-12-08

- Added discrete multichannel PCM routing where the audio device exposes 5.1 or 7.1 channels. Positioned drawer and laptop sounds in the room and added lamp, device, notification, tea and seating cues.
- Muted the continuous wind, street and room-tone beds. Kept traffic pass-bys, horns and sirens.
- Made explicit render scales control the internal pixel ratio. Dynamic Resolution can reduce reflection costs and switch hardware Ray Tracing to software at higher adaptation levels.
- Reduced synchronous GPU reads for the Stand up button and paused 3D rendering while the maximized laptop covers the scene. Fixed a shader recompilation stall when closing the curtains.
- Put the laptop OS on the 3D screen with a boot sequence, PIN, desktop and files loaded from `desktop/`. Added double-tap maximize and adapted the seated camera to the viewport.
- Put the phone UI on the held 3D phone, added the notification and instructions flow, and introduced the Dynamic Island TV controls. Added the bed Sit / Lay chooser and unread indicator. The wake-up intro leaves the phone on the bed.
- Added sliding drawers and cabinet doors, a refillable tea cup with an animated sip and Keep action, and a round tablecloth. Aligned the balcony railing with the house.
- Replaced the tiered cake with a single round bow cake. Tuned cake and table reflections and added varied traffic-car paint.
- Added the birthday page title, bow favicon and home-screen icon.

## Earlier

- Removed the console prop beside the TV and the cake-slicing interaction.
- Removed object-click text where the popup was the entire interaction.
