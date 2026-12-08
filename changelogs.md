# Change Log

## 2026-12-08

* **Wake-up intro changed:** after the eyes open the player now sits up on the bed and looks at the nightstand (`sitUp()` in `room.ts`) instead of getting out of bed. A "Pick up phone" prompt appears; picking it up raises a phone that wakes like an iPhone (`src/phone.ts`, `window.PhoneIntro`): iOS-style lock screen (T-Mobile, random 1-4 signal bars, date/time, widgets, flashlight/camera buttons), an "instructions / tap to view." notification that opens a blank app with an iOS open animation (Back button or home bar closes it), and a top-left message; the first tap on the phone screen fits it to the whole browser screen. Tapping the lock-screen home bar puts the phone down and continues into `getUp()`.
* **Cake upper bow replaced:** the pink loops + knot on the cake are now the loading-screen bow image (`IMG.bow`, exposed as `window.BOW_IMG`) turned into a 3D puffy relief with its original colors. The draped tails and pearls stay; candles moved to the front corners of the cake top so they stay visible.
* **Traffic car colors randomized:** each of the 38 traffic cars now gets a random paint from a 12-color palette (`CAR_PAINTS` in `src/bmw-m3.ts`) instead of all being teal. Paint is baked into vertex colors, so there is one cached geometry per color (not per car), still a single mesh and material per car.
* **Cake replaced:** the two-tier Hello Kitty cake (wedges, "Happy Birthday" / "Zaina" text, topper, glow) is now a single round white cake with a pink fondant bow (two loops, knot, two draped pleated tails, sugar pearls) on a white pedestal cake stand. The 5 candles and tap-to-blow interaction are kept (candles sit on top behind the bow).
* **Exposure stepped down on the cake and table:** cake, bow, pearls and stand use low `eiL` (0.6-0.9) instead of the default 1.6; table cloth `eiL` 2.3 -> 1.2, `mOn` .92 -> .65, `mOff` .55 -> .45; cake sparkle halos dimmed (max opacity .75 -> .5). The old emissive "Zaina" glow is gone.
* **Audio tab removed:** the Home Hub Settings "Audio" page, the 8-channel output visualizer (`audPage()`, `meterTick()`, `#mtB0..7`) and the supporting analyser/meter code (`AU.meter()`, `AU.layout()`, per-channel analyser taps) were deleted.
* **Graphics settings:** "Ray and Path Tracing Mode" renamed to "Ray / Path Tracing Mode"; all descriptions under the mode selector removed; the Path Tracing description now reads "Path Tracing simulates how light and reflections bounces off the room in real time. Path tracing is heavy, Recommend only for PC's with:" followed by dotted NVIDIA GeForce RTX 40 Series / AMD RADEON RX 7000 Series lines, in a smaller font.
* **HDR Lighting and Reflections option removed** from Settings. The legacy `hdrx` key is forced to `0` on load.
* **Cake:** "Zaina" text is now bolder with a high-contrast outline, glows (stronger emissive + halo) and sparkles (3 pre-rendered emissive sparkle maps cycled in `cakeStepFn`), brighter on HDR displays.
* **Balcony chairs:** pink seat cushions removed.

## Earlier

* **Popup text removed:** all object-click toasts were deleted (Window, Photo frame, Bookshelf, Note, Laptop, Speaker, Balcony lights, "Drag to look around", "Move closer...", cake messages). Click targets that only existed to show text (Window, Photo frame, Bookshelf, Note) were removed along with their proximity markers. Speaker, balcony light, and laptop behavior is unchanged apart from the missing text.
* **PS5 removed:** the console beside the TV wall (geometry, `"PS5"` raycast box and marker icon, `room:console` event, `Room.onConsole` hook) is gone. The `solids` collision box on the TV wall is unchanged.
* **Cake simplified:** mic blow detection, cut/knife/slice/eat logic, and cut-face textures were removed. Tapping the cake now blows out all candles.
