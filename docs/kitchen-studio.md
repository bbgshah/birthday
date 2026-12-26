# Native Kitchen · Plating Studio

This is a functional interaction slice of roadmap rank 66, not a separate chef's
kitchen extension. The existing built kitchen, cabinet/appliance meshes,
calibrated countertop UVs, wall geometry and collision are unchanged.

Tap the existing cooktop, oven control panel or fridge handle. These three
shared switches operate fictional **palette**, **presentation** and **pantry
display** modes, respectively. The Prep Board opens a private symbolic plating
challenge. The displayed pictorial card gives three symbols; choose the same
sequence, check the pattern and present the virtual plate. No real recipes,
temperatures, heating instructions, timing instructions or appliance control
are involved.

The switches are ordinary bounded native shared boolean states. Phone Home in
the kitchen exposes the same three displays and accurately separates wanted-on
from no room supply. The independent kitchen breaker suppresses all displays
and private puzzle actions without erasing the wanted switches or the current
local plate. Remote peers can change only these fixed display flags; the
card, symbols, attempts and completed score remain local, in memory, with no
network/storage or personal-data sharing.

All modes start off. Runtime indicator meshes are created lazily only when
a display is enabled, powered and the local player is in the kitchen. No live
light, new collision, required texture/asset or default geometry change is
introduced. Offline reflection/probe capture assembles only the original
kitchen because no appliance is active and the runtime step does not run.
The physical fridge/oven doors are not falsely represented as opening.

Verification:

```sh
node --experimental-strip-types --test tests/kitchen-activity.test.mjs tests/phone-home-model.test.mjs
node scripts/check-kitchen.mjs
node scripts/check-kitchen.mjs --mobile
```

Set `BIRTHDAY_CHROME` to the local Chromium executable if required. The
browser fixture constructs the native kitchen, checks raycasts, collision
unchanged, all default states, Home/shared control, independent breaker,
private plate sequence, and runtime indicator geometry.
