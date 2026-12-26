# Private screening pavilion

An independent, ground-floor west-front screening room between the conservatory and west half-court. The existing B auditorium and Speaker Gallery are not cut or rearranged, and there is no new basement access shaft. The building occupies the previously unused rectangle x −2.68…2.88, z 14.85…19.10 (world metres), with a flush 0.45 m connector from its south entrance to the established west court path. The surrounding mansion, trees, other annexes and court approach retain their original footprints.

Enter from the existing west half-court path and tap **Private screening entrance**. The opaque timber/acoustic sliding door uses the native synchronized motion and player-crossing hold. Three premium leather seats use the normal sit/stand interaction and collision-tested rear access. The local 3.52 m, 16:9 screen faces a matte acoustic wall; woven absorption, walnut diffusion, stitched upholstery and subdued bronze detailing retain the mansion's material family.

Tap a seat, then the screen or the rear console's **OPEN / PLAY / CLEAR** controls. Choose a local video or image. Local files stay on this device and are not transmitted to the B auditorium, party or network. Playback is isolated from the main studio/audio graph, and a user gesture starts local video. Turning off **Screening lights** (physical entry switch or Phone Home) keeps the local screen playing; the master supply or leaving the room pauses video and releases its GPU canvas texture. Video format support depends on the browser. Mobile frames use a bounded 640×360 texture at up to 15 updates/s; desktop uses 1280×720 at up to 24 updates/s. The player checks image size and video metadata before displaying high-resolution input, and preserves aspect ratio with black bars. There is no extra live lighting, video reflection target, or music content bundled with this room.

The warm fixed practicals are baked through the shared directional volume with an independent `screening` breaker. The opaque room suppresses daylight and sky fill; its local baked reflection capture is at (−.92, 1.62, 16.975) with an enclosed room proxy. Generate the new `screening` compact/HD rows and combined atlas, plus the updated fixed-light volume and bake receipt during the coordinated final bake. Do not ship a provisional capture from another room.

## Verification

- `node --experimental-strip-types --test tests/screening-pavilion.test.mjs`: footprint clearance, flush existing path, all three seat approaches/collision, power and reflection routing, local file and mobile upload limits.
- `BIRTHDAY_SCREENING_CHART=/tmp/private-screening.png node scripts/check-screening-pavilion.mjs`: actual browser scene, native door/seat interactions, generated local test image (no third-party media), aspect/texture limits, lights/master separation, main auditorium media sentinel and leave cleanup. Use `--mobile` for compact path.

The local video path still needs actual-browser codec/device verification; this check exercises the local still image and texture lifecycle. Real screenshots should be reviewed after the final light and reflection bake.
