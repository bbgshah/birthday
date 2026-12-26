# Native cinema lighting scenes

The phone's Home app at B and both native studio PCs now offer coordinated **Entry**, **Pre-show**, **Film**, **Intermission**, **Exit** and **Studio work** lighting scenes. The AV desktop opens a dedicated **Lighting scenes** app showing active scene, current and target light energy, and physical supply status. The controls adjust lighting only: they do not play/pause media, trigger a projector, alter the sound system, move the lift, switch pumps, or turn on master/studio power.

| Scene | Hall fixed | Chandelier | Studio ceiling | Console wash | Fade |
| --- | ---: | ---: | ---: | ---: | ---: |
| Entry | 92% | 76% | 76% | 90% | 1.4 s |
| Pre-show | 38% | 22% | 48% | 76% | 3.6 s |
| Film | 7% | 0% | 12% | 52% | 4.6 s |
| Intermission | 60% | 34% | 62% | 86% | 2.5 s |
| Exit | 100% | 100% | 88% | 100% | 2.4 s |
| Studio work | 21% | 6% | 100% | 100% | 1.4 s |

Percentages are linear fixture and baked-volume energy, **not** a post-process brightness multiplier. Film retains the independently baked studio task wash and the existing amber aisle-marker lenses; chandelier energy is zero, and the screen's independent picture light still works. Visual fixture colors and local reflection gains track the actual dimmed light. The hall's physical lighting breaker still controls all its fixtures, including the aisle markers and chandelier. An off breaker stays off. Manually switching a lighting branch overrides that branch to full available output instantly and marks the scene Custom, leaving other branches' dimmers intact. Master and studio upstream supply always retain priority.

The existing house-power snapshot carries an atomic named preset request and an authoritative normalized fade phase. Guests can request a scene or a physical switch state, not author a phase. The shared scene advances smoothly from current light output, and a later join receives the actual in-progress phase. Reduced motion presents the final local values immediately without altering the shared transition. The render tick updates existing uniforms and fixture lenses without creating lights, textures, material variants or frame allocations. Separate scene status listeners refresh Home at selection/completion; physical power/device listeners are not called by scene fades or preset selection. With every physical breaker on, the optimized regional shader evaluates only the hall box and its independent lift/studio/electrical exceptions for hall dimming, rather than enabling the full estate branch loop.

The existing directional volumes contain independent hall pendant and studio light layers. No fixture position, energy distribution or generated asset is changed by this feature, so no lighting rebake is required specifically for scenes. The final consolidated bake may still be required for other architecture changes.

## Verification

- `node --experimental-strip-types --test tests/lighting-scenes.test.mjs tests/reflection-exposure.test.mjs`: phase continuity, reduced-motion target, manual override isolation, late join and stale phase, atomic guest request and reflection energy.
- `node scripts/check-lighting-scenes.mjs` (also `--mobile`): actual WebGL baked probe fade, hall/studio isolation from estate, physical studio lens response, unchanged breaker state, bounded notification count, native AV scene selection and actual shared house-power channel phase.
- `node scripts/check-probe-power.mjs`: existing independent breaker controls and screen color regression. Scenes do not replace those tests.
