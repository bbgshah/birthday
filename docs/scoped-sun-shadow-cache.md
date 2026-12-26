# Scoped invalidation of cached estate sunlight

The existing 2048² cached directional shadow map remains unchanged. Before
this change, movement in four detached rooms incremented the one global
caster revision even if the shadow camera was focused far across the estate.
This could unnecessarily redraw the complete shadow capture after the
existing 100 ms throttle.

The screening door, greenhouse roof vents, atelier sculpture and observatory
telescope now mark their own authored room. Whole-room swept world envelopes
have 2.5 m padding in all directions. Each envelope is projected onto the
actual directional-light right/up axes, with 2 m additional light-space
guard. Depth is deliberately ignored: a distant object can still cast a
shadow across the map under shallow sunlight. Invalid projection is treated
as relevant; moving mansion curtains, garden LOD, and all unknown events
retain global invalidation. Focus changes, re-entry and civil-clock angle
updates still capture normally. Disabled mobile/Apple protected shadows
do no new work.

Structural verification over nine estate locations, 37 solar angles, and
four envelopes (1,332 comparisons against Three.js orthographic-camera
projection) excluded 344 definitely irrelevant room-caster combinations and
never excluded an overlapping projection. In a fixed noon southern
campus route, 100 consecutive simulated paired greenhouse and observatory
movements produced zero redundant invalidation refreshes after the initial
capture, versus 100 with the old global revision. Global motion and nearby
caster movement still refresh. This is a cache scheduling result, not a
hardware FPS, GPU-time, or native visual quality claim.

No extra passes, shader changes, material changes, caster removal, collision
updates, live shadow activation or baked output changes. All 55 existing
bake outputs remain byte-identical.
