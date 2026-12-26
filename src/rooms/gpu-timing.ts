// Optional hardware timestamp sampling. Query readback never gates drawing,
// runs at most once per interval and never carries over to a new renderer.
type TimingHooks = {
  available: () => boolean;
  tracking: (enabled: boolean) => void;
  resolve: () => Promise<number | undefined>;
};
export function createGpuTiming(hooks: TimingHooks, interval = 1500) {
  let pending = false, disabled = false, retired = false, next = -Infinity;
  let gpuFrameMs: number | null = null;
  return {
    get gpuFrameMs() { return gpuFrameMs; },
    draw(now: number, enabled: boolean, draw: () => void) {
      if (!enabled || retired || disabled || pending || now < next || !hooks.available()) { draw(); return; }
      next = now + interval;
      try { hooks.tracking(true); }
      catch { disabled = true; draw(); return; }
      try {
        draw();
        pending = true;
        // The backend's resolve call checks tracking before issuing query
        // readback. Stop collecting timestamps on ordinary subsequent frames.
        try {
          void hooks.resolve().then(duration => {
            if (!retired && typeof duration === "number" && Number.isFinite(duration) && duration >= 0) {
              gpuFrameMs = Math.round(duration * 10) / 10;
            }
          }, () => { disabled = true; }).finally(() => { pending = false; });
        } catch { pending = false; disabled = true; }
      } finally {
        try { hooks.tracking(false); } catch { disabled = true; }
      }
    },
    retire() {
      retired = true;
      gpuFrameMs = null;
      try { hooks.tracking(false); } catch { /* backend already retired */ }
    },
  };
}
