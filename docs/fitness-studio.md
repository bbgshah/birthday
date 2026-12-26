# South fitness studio

The fitness studio occupies the reserved southwestern campus plot `x −18..−4,
z 62.5..74.5`. Take the covered promenade south and turn west at the central
cross-path. Tap the glazed north entrance to open it.

- Two stationary bikes, two treadmills, two native benches, a dual-column
  resistance tower and a dumbbell rack use static, detailed batched geometry.
- Tap a bike saddle or bench to use a native seat; standing returns the player
  into the adjacent clear aisle.
- Each bike and treadmill has a small local virtual rhythm game. Select START,
  then tap the TAP button as the moving marker crosses the highlighted target.
  There are twelve beats and at most one point per beat. The game is optional,
  purely virtual, and not exercise guidance. Starting or stopping the game does
  not change movement controls or any shared game state. Walking away or cutting
  the fitness room supply cancels the current round.
- The independent Fitness breaker and entry switch feed recessed fixture glow,
  baked light and console power; Home exposes the same room supply.
- Shared stone, rubber, metal and fabric finishes, static batched meshes, fewer
  cylinder segments on mobile, and small nearby-only console canvas updates keep
  the added scene bounded. The resistance equipment does not simulate real-world
  weights or physical training.
- The roof, annex lighting, collision and reflection capture are registered with
  existing estate systems; the new capture needs a normal game bake.

Focused tests: `node --experimental-strip-types --test tests/fitness.test.mjs`.
The optional isolated native route/raycast and breaker check is
`node scripts/check-fitness.mjs` (requires a locally available headless Chrome
and Vite).
