# Native rack workflow regression

Run `node scripts/check-rack-workflow.mjs`, and again with `--mobile`.
This local Chromium fixture mounts the real rack Engine, routing panel,
equipment controls, Cinema transport and PCM transport. Chromium runs
muted, using only the AVP's native procedurally generated calibration
noise; no media file, account, network relay, or actual hardware output
is needed. The fixture doesn't construct the whole world or sign in to
the native desktop. It uses the same control handlers and Web Audio
graph as the studio monitor.

The progression covers cold no-supply, master startup, visible amp
protection delay, real AudioWorklet lock, selection of an unpatched
HDMI input and return to the unloaded default, measured fixed C
calibration, default inspection-only patch guard, actual patch
disconnect, cross-patch to L, measured absence of C tone on L, selected
L tone, local context suspend/resume without modifying requested
shared state, original 125-cable restoration and master shutdown.
Calibration sources stop, upstream supply status drops, and no live
meter is asserted on shutdown.

A prior fixed-channel cross-patch reported generic “AV processor
calibration tone” even when the source selected another renderer lane.
The routing summary now identifies the selected channel and explicitly
states when the traced lane is not selected. The master row shows the
requested switch state instead of always-on; readiness and measurements
are labeled local (shared requests/patch remain separate). Readiness
does not imply a physical speaker is working.

Paired offline old/new native console initialization was also checked
in desktop and Android-UA Chromium: identical startup snapshot bytes
at 1280×716 and 640×358 respectively, identical initial feed/meter
pixels, one upload, hidden routing panel, no AudioContext. No geometry,
material, fixture or baked output was changed.

The tests do not simulate an actual connected party, real speakers,
hardware listening, remote media, browser device changes, or physical
mobile performance. The existing controlled separate three-peer
harness is the appropriate transport-level test.
