# North botanical greenhouse

A freestanding 9.6 × 7.5 m greenhouse on the previously vacant north lawn
(near the observatory route, x = 4.2–13.8 m and z = −31.2…−23.7 m).
The angled spur enters between two existing observatory bollards. It leaves
the old house, garden paths, perimeter trees, and other annexes intact.

## Explore

- Follow the observatory walkway west from the rear garden, then the north
  spur into the signed greenhouse. Open the native hinged glass door.
- Four raised specimen beds contain **Monstera deliciosa**, Boston fern,
  Phalaenopsis orchids and Echeveria. Their informational plaques face the
  central aisle. Sit on either native seat of the rear observation bench.
- The wall controller and Phone Home share the **Greenhouse room supply**,
  **Greenhouse irrigation** and **Greenhouse roof ventilation** states.
  Irrigation controls the reservoir manifold's visible droplets; ventilation
  moves two real hinged roof panes. Loss of the room breaker pauses irrigation
  and closes the vents, preserving requested state until power returns.

## Rendering and build

Glass walls and roof use the mansion's physical glazing and rain response.
Plant leaves under the canopy are sheltered from outdoor wetness.
Botanical geometry uses smaller mobile leaf segment/frond/petal budgets;
irrigation is one lazy bounded instanced effect, with no real-time grow lights.
Four visible finite-length apertures feed the usual fixed directional bake.
The greenhouse's compact/HD reflection rows use a local camera and box proxy.

After changing fixed fixtures or geometry, regenerate the mansion lighting /
reflection bake (the usual node scripts/bake-lighting.mjs pipeline). Run
node scripts/check-greenhouse.mjs and node scripts/check-greenhouse.mjs
--mobile after that bake to exercise real geometry, collision, controls,
local captures and independent lighting. The BIRTHDAY_GREENHOUSE_CHART
environment variable can save a reference screenshot of the room.
