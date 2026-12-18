# Auditorium 20.4.12 upmixer

The TypeScript DSP runs on the Web Audio rendering thread. It delivers 36 discrete mono feeds to the game’s patchable rack and positional speakers. The Web Audio listener renders those positions to the player’s headphones or speakers.

```mermaid
flowchart TD
    I["Stereo programme L and R"] --> B["Linear-phase bass split"]
    B --> S["Front bass and diffuse rear bass"]
    B --> A["Per-side attack and residual"]
    A --> D["Dry fronts L and R"]
    A --> M["Residual Mid and Side"]
    M --> C["Correlated centre anchor"]
    M --> W["Spectral and temporal ambience"]
    C --> F["Compute stereo fold residual"]
    W --> F
    F --> P["Wide fronts Lc and Rc"]
    S --> O["36 mono outputs"]
    D --> O
    C --> O
    W --> O
    P --> O
    O --> H["Trims, amplifier patch and positional render"]
```

| Outputs | Inputs and processing |
| --- | --- |
| L, R | High-band attacks from the corresponding input, tracked with fast and slow envelopes. |
| C | Residual Mid weighted by smoothed positive stereo coherence and band-passed from 300 Hz to 4 kHz. |
| Lc, Rc | Residual left and right after centre extraction and subtraction of each ambience feed’s weighted contribution to the stereo fold. |
| LSS1–5, RSS1–5 | Signed Side with independent filters per feed. The five assignments are 250–400 Hz early reflections, 400 Hz–1.8 kHz texture, 1.8–5 kHz presence, 20–45 ms diffuse tail at 250 Hz–5 kHz, and 5–12 kHz air. |
| LRS1, RRS1 | Opposite Side polarities with separate 60–100 ms diffusion patterns. |
| LRS2, RRS2 | Diffuse 120–400 Hz room body from the respective left and right residuals. |
| RC | Mono residual after centre extraction, filtered to 250 Hz–2 kHz with taps at 103–146 ms. |
| SUB_FL, SUB_FR | Corresponding low bands with compensation for the rear sub contribution to the fold. |
| SUB_RL, SUB_RR | Diffused signed low-band Side through 40–100 Hz filters. At the default crossover, the bass split also rolls off this feed around 80 Hz. |
| TL1–6, TR1–6 | Independently diffused left and right residuals. Each row uses the successive bands 250–600 Hz, 600 Hz–1.2 kHz, 1.2–2.4 kHz, 2.4–4.8 kHz, 4.8–8 kHz and 8–16 kHz. |

The bass crossover targets the digital fourth-order Linkwitz–Riley magnitude using a symmetric finite impulse response. This yields linear phase and a finite transition around the default 80 Hz. The high band is the aligned input minus that low band. The DSP retains two 18-channel Web Audio buses internally and breaks them out to 36 rack outputs. It preallocates its FFT buffers, histories and filter state. Processing has a fixed 2,048-sample latency, about 42.7 ms at 48 kHz. Browser output buffering and speaker distance compensation can add latency.

**Crossover** sets the bass transition. **Ambient threshold** changes what the attack envelopes classify as diffuse, and **Decorrelation** adjusts the contribution of the independently diffused paths. **Channel trims** act on individual outputs. **Speaker distances** add calibration delay after the DSP. The left monitor has the complete controls and 36-channel patch. Studio Preview keeps a stereo cue.

### Stereo verification

At unity trims, fold the outputs using the coefficients in [channels.ts](../src/rooms/auditorium/studio/channels.ts). Blend C and the front/sub for each side at unity, that side’s surround and height feeds and RC at 0.25, and that side’s rear sub at 0.5. Use zero weight for the opposite side. The wide fronts and front subs compensate for the folded ambience so the output matches the delayed input sample for sample within float rounding. This preserves the reference spectrum, peaks and loudness without comb filtering. The regression test checks the sample error, channel activity and uniqueness on a stereo fixture, centre rejection with an anti-phase input, height onset and bass rejection at 1 kHz.

Stereo alone provides an estimate of dry and reverberant components. Band boundaries have finite slopes, and the wide-front correction can include energy inside the centre band. Late feeds aim for decorrelation with the programme, and strict statistical independence is input-dependent. Silence can mute several channels and dual-mono bass can yield equivalent left and right feeds. The phase and level guarantee applies to the specified digital fold before trims, delays, saturation and spatial rendering. The perceived level at each seat depends on the playback geometry.
