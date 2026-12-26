# 22.4.16 auditorium signal flow

For party playback see [Server media](drive-cinema.md). For signal routing see [the studio guide](auditorium.md#audio-routing).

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

**Hall gain** · The common hall gain is now `0.25 × 10^(12/20)`, up 6 dB from the previous `0.25 × 10^(6/20)`. It applies once to the combined hall and sub paths before the final 0.89 FS soft ceiling. The master and 42 speaker trims default to 0 dB. Preview bypasses this gain. Near the limiter, peaks increase by less than 6 dB.

**Speaker path** · PCM transport → three 14-channel links → Object Renderer 42 → Stagebox 42 → individual amp inputs → individual speaker lines. PCM links and speaker lines can be repatched from the rack backs. Output meters read the discrete speaker lines before listener spatialization and hall volume. The left console has grouped gain and mute controls. A/B power controls on the opposite-wall rack can isolate either supply. Both feeds must be off to mute the stagebox.

## Object playback

The HDMI bed order remains L, R, C, LFE_L, SL3, SR3, SBL2, SBR2. Stereo **Transmit** with **Object upmix** uses 35 ms mid/side energy estimates for centre steering. Coherent attacks favor C. Gentle low and high shelving shapes the bed, with a 95 Hz bass feed and 85 Hz high-pass on the ambience. The rear pair uses 0.19 of the same ambience signal as the sides, preserving phase.

Six bands steer three pairs of moving objects by relative energy, phase correlation and envelope. Each object mixes broadband ambience from its own side with a quieter band emphasis. Placement follows the analysis over roughly 90 ms, with 8 ms gain smoothing. The filters run at the context sample rate. The original 42–44 lane WAV path retains DryTransientBus and ReverbSendBus. Disable the upmix for stereo. A failed worklet leaves direct stereo available.

The renderer accepts mono Float32 PCM at the AudioContext sample rate through playObject in studio/motion.ts. Supply x, y, z in hall metres, size from zero to one and optional ascending path points with time in seconds. The six analyzer voices share the pool with authored clips. Free slots precede quietest-voice replacement. Limits are 16 voices and 60 Hz on phones, 48 and 100 Hz on desktop. The sample counter clocks control updates. A shared sequence counter protects telemetry under cross-origin isolation, otherwise a message copies each snapshot.

Five screen channels and four subs stay fixed. Seventeen wall and sixteen overhead motors follow energy-weighted targets with speed and acceleration limits of 1.15 m/s and 2.6 m/s². Directional gains use positive speaker triangles or a nearest edge, power normalization and an 8 ms ramp. Three 14-channel banks enter the existing trims, soft knee (0.89 FS), patch, amplifiers and listener render. Moving feeds use the same equal-power panning as fixed feeds. The listener mix omits the distance-modulated low-pass filters and delayed convolution return. The sub bus retains its own EQ and gain.

Behind the screen, five fixed cabinet backs follow the azimuths of the existing screen channels. The rack riser, wall trays, bass branches and mobile service loops are visual routes. Patch state remains on the studio rack.

The studio Movement app and MC-33 panel use the same telemetry as the cabinets. Gallery geometry loads on approach. The mansion bake appends a GAL2 block with static vertex lighting and rail samples for both detail levels. Moving equipment interpolates between adjacent samples. Missing or incompatible data uses fixed shading. Low detail uses segmented leads and simpler drivers. Higher desktop detail uses flexible spline leads. Budgets are targets and have not been benchmarked.

**Timing and peaks** · The WAV worker reads and deinterleaves blocks before playback. All lanes in a block are scheduled at the same absolute context time, with their relative sample positions intact. The worklet reads the browser's planes in place, fills missing samples with silence and uses a memoryless soft knee with a nominal ceiling of 0.89 FS (about −1 dBFS). This is a sample-peak ceiling. The audio driver, video presentation cadence, and browser scheduling contribute device latency.

**Diagnostics** · Run npm test for gain normalization, single-channel targeting, 7.1 order, voice priority, WAV transport, transient isolation and limiter checks.

### Object voice continuity

The first six continuous stereo-upmix analysis voices stay reserved even when the desktop or mobile object pool is full. Independent PCM streams can only use or steal the remaining object slots. A short 4 ms smooth onset/release and preserved outgoing spatial gain reduce clicks when a voice is replaced or reaches the end of its stream, without changing the channel layout, routing or calibrated hall gain.
