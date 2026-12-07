# Change Log

## 2026-12-08

* **Audio tab removed:** the Home Hub Settings "Audio" page, the 8-channel output visualizer (`audPage()`, `meterTick()`, `#mtB0..7`) and the supporting analyser/meter code (`AU.meter()`, `AU.layout()`, per-channel analyser taps) were deleted.
* **Graphics settings:** "Ray and Path Tracing Mode" renamed to "Ray / Path Tracing Mode"; all descriptions under the mode selector removed; the Path Tracing description now reads "Path Tracing simulates how light and reflections bounces off the room in real time. Path tracing is heavy, Recommend only for PC's with:" followed by dotted NVIDIA GeForce RTX 40 Series / AMD RADEON RX 7000 Series lines, in a smaller font.
* **HDR Lighting and Reflections option removed** from Settings. The legacy `hdrx` key is forced to `0` on load.
* **Cake:** "Zaina" text is now bolder with a high-contrast outline, glows (stronger emissive + halo) and sparkles (3 pre-rendered emissive sparkle maps cycled in `cakeStepFn`), brighter on HDR displays.
* **Balcony chairs:** pink seat cushions removed.

## Earlier

* **Popup text removed:** all object-click toasts were deleted (Window, Photo frame, Bookshelf, Note, Laptop, Speaker, Balcony lights, "Drag to look around", "Move closer...", cake messages). Click targets that only existed to show text (Window, Photo frame, Bookshelf, Note) were removed along with their proximity markers. Speaker, balcony light, and laptop behavior is unchanged apart from the missing text.
* **PS5 removed:** the console beside the TV wall (geometry, `"PS5"` raycast box and marker icon, `room:console` event, `Room.onConsole` hook) is gone. The `solids` collision box on the TV wall is unchanged.
* **Cake simplified:** mic blow detection, cut/knife/slice/eat logic, and cut-face textures were removed. Tapping the cake now blows out all candles.
