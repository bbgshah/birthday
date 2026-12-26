# Reliable room-frame render diagnostics

Three r187's common Renderer.Info resets `drawCalls`, `triangles`
and `frameCalls` from its own internal RAF. An asynchronous diagnostics
poll between that reset and the game's next throttled frame can read
zero, even after a successful draw. Its cumulative render.calls used
to be reported as drawSerial; it counted multiple render invocations,
including post-processing, rather than successful room frames.

Each live renderer now owns one small immutable diagnostic snapshot.
The runtime records the difference in counters immediately around
the synchronous room draw, including all actually submitted scene,
shadow and post/output work. Existing Three reset and autoReset behavior
is untouched, including timestamp UID sequencing. Unrelated preceding
compiles/draws are not counted. No fence, extra readback, scene traversal,
GPU pass or query allocation is added.

- `drawSerial`: successful room-draw submissions since this renderer
  opened. Starts again at zero after recovery; no increment for idle,
  dropped or failed draws. This is not a GPU-fence completion claim.
- `drawCalls`, `triangles`: validated delta of the renderer's draw and
  primitive statistics for the last successful submitted room frame,
  retained through idle/RAF resets; null if unavailable. A valid
  line-only submission may genuinely have zero triangles.
- `renderInvocations`: total Three render-call count delta, including
  post-processing and shadow rendering when they invoke the renderer.
  This is not a GPU pass count. The same renderer counters cannot split
  main-scene from shadow/post work without intrusive instrumentation.
- `drawMode`: actual displayed pipeline mode (off, contact, ssao-fxaa)
  after any fallback. Null before the first successful frame.
- Recovery/loss invalidates old snapshots; the new renderer measures anew.

The world-regression report schema is now 2, so comparison against legacy
reports with false zero draw counters cannot claim a performance
regression. Its summary explicitly reports `drawMetricsSamples` (the
number of polls with a valid positive room draw-call measurement),
`drawCallsMedian`, `trianglesMedian` and `renderInvocationsMedian`.
Missing data stays null, not zero. FPS/device verdicts are unchanged.

Small standalone real WebGL2 renderer check:
`node scripts/check-draw-metrics.mjs`. This is an actual GPU command
submission fixture using a tiny synthetic scene, not a full-world or
physical handset performance benchmark.

Actual isolated SwiftShader/WebGL2 fixture evidence: one unrelated warmup
draw measured 3 draw calls; the next actual direct room frame captured
3 calls/25 triangles/2 render invocations, despite the raw total being
6. After two RAFs raw calls reset to zero while the last submitted
snapshot remained intact. Contact post-effects then captured 15 draw
calls/37 triangles/14 render invocations; after two idle RAFs its snapshot
also stayed intact. Thus real post work appears in totals, preceding work
does not, and zero idle counters are never substituted for submitted data.
