# 22.4.16 auditorium signal flow

Use the left studio console to load a locally authored WAV. Export one interleaved RIFF WAV at 48,000 Hz using 16-bit or 24-bit integer PCM, or 32-bit floating-point PCM. Use the exact lane order below. Leave unused lanes silent and line up each stem's first sample at the same project start. Author each LFE lane as a bass-only signal.

| WAV lanes (one-based) | Signal |
| --- | --- |
| 1–5 | L, LC, C, RC, R |
| 6–10 | SL1–SL5 |
| 11–15 | SR1–SR5 |
| 16–22 | SBL3, SBL2, SBL1, SBC, SBR1, SBR2, SBR3, left to right |
| 23–26 | LFE_L, LFE_R, LFE_SL, LFE_SR |
| 27–30 | HFL1, HFL2, HRL1, HRL2, front to rear |
| 31–34 | HFR1, HFR2, HRR1, HRR2, front to rear |
| 35–38 | TFL, TMFL, TMRL, TRL, front to rear |
| 39–42 | TFR, TMFR, TMRR, TRR, front to rear |
| 43, optional | DryTransientBus. Send dry snares, hats and other centre-anchored transients here. Maintain a single dry copy per event. |
| 44, optional | ReverbSendBus. Feed the authored wet bed here. The matrix high-passes it at approximately 180 Hz and ducks it from the dry bus. Its return feeds HFL1. |

**Speaker path** · PCM transport → three 14-channel links → Spatial DSP 42 → Stagebox 42 → individual amp inputs → individual speaker lines. PCM links and speaker lines can be repatched from the rack backs. Output meters read the discrete speaker lines before listener spatialization and hall volume. The left console has grouped gain and mute controls. A/B power controls on the opposite-wall rack can isolate either supply. Both feeds must be off to mute the stagebox.

**Movie path** · The player feeds HDMI PCM and the picture from one media element. With **Media surround** enabled, Transmit keeps the original L/R and derives centre, surround and filtered height and bass feeds (the cove heights and ceiling tops each get their own bands) across the 42 speaker positions. Disable Media surround for the original mapping (stereo to L/R). The screen retains the full L/R and a filtered centre anchor. Most surround and overhead content comes from the stereo difference, with separate spectral bands by position and a quiet common room feed. An envelope follower ducks these feeds on fast attacks. Stereo inputs remain mixed recordings. The decoder estimates ambience from stereo cues, and the dedicated DryTransientBus still goes exclusively to C. The front sub pair covers approximately 23–57 Hz, while the rear pair supports approximately 43–94 Hz with broader positional coverage. Speaker feeds remain individually patchable. The listener mix groups the height feeds into eight binaural sectors for elevation cues over headphones. Compatible 7.1 sources map the other six channels to C, LFE_L, SL3, SR3, SBL2 and SBR2. The PCM WAV transport is independent of web video playback. There is no external word-clock or audio-over-IP connection. The displayed clock is the game's 48 kHz AudioContext. The 42 speaker signals are audible through the game's positional mix on the browser's available listening device.

**Timing and peaks** · The WAV worker reads and deinterleaves blocks before playback. All lanes in a block are scheduled at the same absolute context time, with their relative sample positions intact. The worklet reads the browser's planes in place, fills missing samples with silence and uses a memoryless soft knee with a nominal ceiling of 0.89 FS (about −1 dBFS). This is a sample-peak ceiling. The audio driver, video presentation cadence, and browser scheduling contribute device latency.

**Diagnostics** · Run `npm test`. Tests verify speaker counts and elevations, bit-for-bit identity below the soft knee across 42 inputs, dry impulses at C with remaining outputs beneath −40 dB relative to the hit, reverb send behavior, and malformed buffers under repeated peak load. In the game, check **Clock & Telemetry**, select **Cycle** on the matrix and verify each speaker line on the field monitor. Select **Off** after the check.
