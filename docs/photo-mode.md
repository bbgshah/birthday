# Photo mode

Photo mode is optional and does not add anything to the normal gameplay HUD.
Press **F8** on a keyboard, or use **Open photo mode** at the end of the
phone's House Map. Close it with Escape or Exit.

- Drag the scene to look. Use WASD and Q/E, or the on-screen directional
  buttons, to compose the shot inside the same room and floor. The viewpoint
  stays within 3.2 metres of the player horizontally and uses the room's existing
  walkable boundary checks. It is not a teleport or a full physics simulator.
- Select your current lens or 24, 35, 50 or 70 mm equivalent framing. Adjust
  exposure between -2 and +2 EV. This works with the existing renderer and
  quality setting; depth-of-field and additional reflection passes are not added.
- The player, seat, real camera pose, party pose, listener and saved location
  remain unchanged. The presentation pose is applied to the existing render,
  then restored even if a draw throws.
- Save viewpoint adds the selected composition and lens to House Map → My mansion. It is a local route reference, not a teleport.
- Press the shutter to capture the current canvas at its actual render-buffer
  resolution. PNG export excludes the DOM HUD and device overlays. Every frame capture is copied once to a detached SDR sRGB canvas before
  the GPU presentation buffer is reused, including HDR/P3 output. No external service
  receives an image. In-scene objects are still part of the rendered scene.
- The local album stores up to 12 images, 24 MiB total, at most 8 MiB per PNG.
  It never automatically removes your photos. Download or delete them yourself.
  If browser storage is unavailable, the album is session-only. An image that
  cannot fit is still offered as a download. Clearing browser site data also
  clears the album.

## Verification

Run the focused unit tests using
`node --experimental-strip-types --test tests/photo-mode.test.mjs`.
With the game running on a loopback development server, use
`python scripts/check-photo-mode.py --help` for the actual browser capture,
player-pose preservation and local persistence check. Use a separate test
browser profile; the harness does not access personal photos or external URLs. The faster
`node scripts/check-house-map.mjs` fixture uses a genuine WebGL capture and
IndexedDB to test photo composition, bookmark, gallery PNG and House Map
controls independently of full mansion startup.

## Local exploration

House Map also contains **My mansion**, a local list of favorite rooms, saved
photographic references and favorite native seats. Route guidance stays tied
to the existing map and door access points. Viewpoint references do not
teleport, reserve seats, control shared equipment, or alter audio. An optional
AV walkthrough guides through existing spaces without changing their controls.
