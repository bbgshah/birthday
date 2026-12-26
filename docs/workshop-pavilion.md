# South maker workshop

Native pavilion in the south leisure campus workshop plot, x22.2–35.8 / z62.5–74.5. The north door and short paved connector derive from the authoritative campus plot entrance, meeting the central promenade at z62. The original estate and other annexes remain unchanged.

The room has two seated workstations, passively detailed powder-coated cabinets and drawers, cable reels, hand-tool pegboard, worktop trays, PCB exhibit and two interactive virtual demonstrations:
- **Motion model:** tap Run/Pause and Speed. A miniature decorative pair of visual gears counterrotates at bounded preset display speeds.
- **Boolean logic:** toggle A or B, and change gate between AND, OR and XOR. The three indicator lamps and screen display the exact Boolean output.

The exhibits are fictional browser animations, not physical machinery control, CAD engineering plans, or practical electronics instructions. Their basic control state uses native multiplayer snapshots; invalid states are rejected, and branch power stops animation/indicators/displays without overwriting the shared controls.

Independent workshop power and Phone Home control, glazed rain-reactive architecture, native collision and seating, six fixed bake fixtures, local contact shadows, and enclosed room reflection capture. Barely active texture uploads: two 384×128 mobile or 768×256 desktop live display canvases without mipmaps, only refreshed on state/power change. Static geometry is batched and small hardware uses mobile-friendly segment counts. Rebuild fixed light probe fields and the compact/HD local reflection capture with the expanded campus.

Verification:
`node --test tests/workshop.test.mjs` tests all truth table inputs, state validation, gear visual timing, power pauses, and campus placement/capture.
`node scripts/check-workshop.mjs` tests native raycast interactions, shared snapshots, powered-off displays, seats and doorway collision in an isolated Chromium session. Set `BIRTHDAY_CHROME` to the local executable, optionally `BIRTHDAY_CHROME_NO_SANDBOX=1`, and use `--mobile` for mobile geometry/texture settings.
