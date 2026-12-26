# Inline TSL hall dimmer return diagnostic

The auditorium's fast scene-dimmer branch used a concise arrow callback
for a TSL `If` statement. Since `supply.assign(...)` returns an
AssignNode, Three r187 interpreted that callback as an implicit shader
return. It emitted an inline-Fn return warning for each compiled shader
using this graph. Its generator preserves the actual assignment and
comments out the invalid return, so the warning was not evidence of a
broken hall dimmer or a driver crash.

A block-bodied callback preserves the assignment and supplies no return
value, fixing the authored cause rather than silencing logger output.
No room state, power level, shader lighting computation, geometry,
material, baked transport or assets change.

Offline code generation of the actual imported `bakedSupply` graph
using Three's GLSL and WGSL builders confirmed one warning and one
commented-out return per backend on the previous source, and zero
on the corrected source. After stripping whitespace and comments, both
generated shader bodies are identical, including the guarded hall
dimmer assignment. SHA-256:
- GLSL: `600764812a7c70861aa2af7972347b798cfe6fd0f31bd1004b9ae001b54d6f53`
- WGSL: `5e27a817e4e6f20241d6bfac5df7e4137e00e23607ca76e2b96c6aaca419f13e`

The focused regression builds the actual production graph on both
backends and checks the warning, conditional geometry guards and
same-uniform assignment. This is real code generation, not GPU driver
execution or a full-world retest.
