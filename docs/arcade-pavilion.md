# South Estate Arcade

Native room at x22.2–35.8 / z46.5–58.5 with south entrance centred on x29 and a flush connector to the campus cross-promenade (north edge z59.0). No existing mansion room is replaced.

Three original cabinet challenges share the same native first-person/touch interactions:

- **Pulse Line:** start a five-stage round; press any numbered button as the moving marker crosses the green centre. Later stages move faster.
- **Pattern Vault:** watch the numbered and colour-coded pads, then repeat the progressively longer five-stage sequence. Mistakes or expiry end the round.
- **Signal Rush:** wait for the lit numbered pad, press the matching physical button; time and accuracy determine five-stage score.

Press START when idle or after the round ends. Walking away or losing branch power clears the active challenge. Best score is retained for the local session. These are deliberately local timing challenges, not authoritative cross-network leaderboards.

The enclosure uses existing rain-reactive glazing, grounded contact shadows, six offline fixed-light emitters, native collision and hinged-door controls, four spectator seating positions, independent arcade breaker and Phone Home controls. Local room reflection capture is mandatory for polished cabinet trim and glass: rebuild the compact atlas plus arcade HD/compact maps and fixed estate light fields after campus/compiler extent expansion. No additional streaming texture assets; each cabinet screen uses a local 384×240 mobile or 768×480 desktop canvas, no mipmaps, uploads only on changes, and moving marker capped 20/30Hz.

Validation:
`node --test tests/arcade.test.mjs` tests full rounds, response/sequence/timing/timeout handling, session best, invalid controls, layout and capture registration.
`node scripts/check-arcade.mjs` uses Chromium and the isolated Vite dev server to verify actual cabinet hitboxes, screen updates and black-out, breaker isolation, native entrance collision and seats. Set `BIRTHDAY_CHROME` to a local Chromium executable, optionally `BIRTHDAY_CHROME_NO_SANDBOX=1` when required by the execution environment; `--mobile` exercises mobile texture limits.
