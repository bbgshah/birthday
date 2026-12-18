# 32.4.16.12 auditorium signal flow

Use the left studio console to load a locally authored WAV. Export one interleaved RIFF WAV at 48,000 Hz using 16-bit or 24-bit integer PCM, or 32-bit floating-point PCM. Use the exact lane order below. Leave unused lanes silent and line up each stem's first sample at the same project start. Author each LFE lane as a bass-only signal.

| WAV lanes (one-based) | Signal |
| --- | --- |
| 1–5 | L, LC, C, RC, R |
| 6–15 | LSS1–LSS10 |
| 16–25 | RSS1–RSS10 |
| 26–32 | REAR1–REAR7, left to right |
| 33–36 | SUB_FL, SUB_FR, SUB_RL, SUB_RR |
| 37–44 | HL1–HL8 |
| 45–52 | HR1–HR8 |
| 53–64 | TOP1–TOP12, four across each row from the screen toward the rear |
| 65, optional | DryTransientBus. Send dry snares, hats and other centre-anchored transients here. Maintain a single dry copy per event. |
| 66, optional | ReverbSendBus. Feed the authored wet bed here. The matrix high-passes it at approximately 180 Hz and ducks it from the dry bus. Its return feeds HL1. |

**Speaker path** · PCM transport → four 16-channel links → Spatial DSP 64 → Stagebox 64 → individual amp inputs → individual speaker lines. PCM links and speaker lines can be repatched from the rack backs. Output meters read the discrete speaker lines before listener spatialization and hall volume. The left console has grouped gain and mute controls. A/B power controls on the opposite-wall rack can isolate either supply. Both feeds must be off to mute the stagebox.

**Movie path** · The player feeds HDMI PCM and the picture from one media element. With **Media surround** enabled, Transmit keeps the original L/R and derives centre, surround and filtered height and bass feeds across the 64 speaker positions. Disable Media surround for the original mapping (stereo to L/R). The screen retains the full L/R and a filtered centre anchor. Most surround and overhead content comes from the stereo difference, with separate spectral bands by position and a quiet common room feed. An envelope follower ducks these feeds on fast attacks. Stereo inputs remain mixed recordings. The decoder estimates ambience from stereo cues, and the dedicated DryTransientBus still goes exclusively to C. The front sub pair covers approximately 23–57 Hz, while the rear pair supports approximately 43–94 Hz with broader positional coverage. Speaker feeds remain individually patchable. The listener mix groups height and ceiling feeds into eight binaural sectors for elevation cues over headphones. Compatible 7.1 sources map the other six channels to C, SUB_FL, LSS4, RSS4, REAR2 and REAR6. The PCM WAV transport is independent of web video playback. There is no external word-clock or audio-over-IP connection. The displayed clock is the game's 48 kHz AudioContext. The 64 speaker signals are audible through the game's positional mix on the browser's available listening device.

**Timing and peaks** · The WAV worker reads and deinterleaves blocks before playback. All lanes in a block are scheduled at the same absolute context time, with their relative sample positions intact. The worklet reads the browser's planes in place, fills missing samples with silence and uses a memoryless soft knee with a nominal ceiling of 0.89 FS (about −1 dBFS). This is a sample-peak ceiling. The audio driver, video presentation cadence, and browser scheduling contribute device latency.

**Diagnostics** · Run `npm test`. Tests verify speaker counts and elevations, bit-for-bit identity below the soft knee across 64 inputs, dry impulses at C with remaining outputs beneath −40 dB relative to the hit, reverb send behavior, and malformed buffers under repeated peak load. In the game, check **Clock & Telemetry**, select **Cycle** on the matrix and verify each speaker line on the field monitor. Select **Off** after the check.
