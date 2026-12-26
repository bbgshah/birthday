# Bounded sunlight setup and graphics-recovery disable path

Desktop live sunlight previously called `computeBoundingBox()` for
every eligible opaque mesh on both enable and disable, even for receivers
that are never casters. Shared geometry was scanned once per mesh, and
shared materials were marked dirty once per mesh. Turning shadows off
after a renderer failure could therefore do expensive estate matrix and
vertex work precisely when the runtime was trying to recover.

The disable path now simply changes the cast/receive flags and invalidates
each unique material once. It performs no estate-matrix update or geometry
bounds scan. Enable still refreshes the current world matrices, but only
actual caster candidates need bounds. Each unique caster geometry gets
one fresh bounds scan per enable, and each mesh's individual current
world transform is tested against the same original .08 m caster-height
threshold. Re-enabling after geometry changes rescans the geometry; no
persistently cached/stale bound can change the original caster decision.

Measured structural fixture (actual Three meshes, 63 eligible opaque
meshes sharing three geometries and one material):
- Enable: 63 legacy bounds scans → 2 (one per unique casting geometry).
- Disable/recovery: 63 → 0 bounds scans; 1 → 0 estate-matrix updates.
- Dirty material-version increments: 63 → 1 per transition.
- Same cast/receive flags for solid, flattened, rotated, non-casting,
  and excluded transparent geometry. A real geometry changed while
  disabled correctly switches from non-casting to casting on reenable.
- Disabled/unchanged presets retain their existing behavior.

These are actual fixture operation counts, not measured full-estate
startup time, FPS, or native-device results. No live shadow activation,
new render pass, shader, material appearance, lighting map, geometry,
quality setting, or mobile work is introduced. The current scoped moving
caster invalidation and shadow capture policy are unchanged. All existing
baked outputs remain byte-identical.
