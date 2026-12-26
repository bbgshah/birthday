// One replacement transaction at a time. The world and device overlays belong
// to the caller, not the renderer; a failed candidate must never become live.
export type RecoveryReason = "device-lost" | "queue-failed" | "queue-stalled" | "draw-failed" | "memory-pressure";
type Hooks<T> = {
  now: () => number;
  signal: AbortSignal;
  visible: () => boolean;
  isNative: () => boolean;
  retire: () => void | Promise<void>;
  open: (forceWebGL: boolean) => Promise<T>;
  install: (candidate: T) => void;
  discard: (candidate: T) => void | Promise<void>;
  starting: () => void;
  failed: () => void;
};
function guardedCleanup(cleanup: () => void | Promise<void>) {
  // A cleanup failure never makes the new device unusable or generates an
  // unhandled rejection. Release calls themselves must be idempotent.
  return Promise.resolve().then(cleanup).catch(() => {});
}
export function createRendererRecovery<T>(hooks: Hooks<T>, timeoutMs = 15000) {
  let flight: Promise<void> | undefined;
  let retryAfter = 0, lastNativeTry = -Infinity;
  let attempts = 0, restored = 0, opening = 0;
  let lastLatencyMs = 0, lastReason: RecoveryReason | null = null;
  const active = () => !hooks.signal.aborted;
  function openWithDeadline(forceWebGL: boolean): Promise<T> {
    return new Promise((resolve, reject) => {
      let pending = true;
      function cancel(error: Error) {
        if (!pending) return;
        pending = false;
        finish();
        reject(error);
      }
      const canceled = () => cancel(new Error("Recovery canceled"));
      const timer = setTimeout(() => cancel(new Error("Renderer initialization timed out")), timeoutMs);
      function finish() {
        clearTimeout(timer);
        hooks.signal.removeEventListener("abort", canceled);
      }
      hooks.signal.addEventListener("abort", canceled, { once: true });
      if (!active()) { canceled(); return; }
      // The browser cannot cancel requestAdapter()/requestDevice(). Any
      // renderer that completes after a deadline is disposed, not installed.
      opening++;
      Promise.resolve().then(() => hooks.open(forceWebGL)).then(candidate => {
        if (!pending) { void guardedCleanup(() => hooks.discard(candidate)); return; }
        pending = false;
        finish();
        resolve(candidate);
      }, error => {
        if (!pending) return;
        pending = false;
        finish();
        reject(error);
      }).finally(() => { opening--; });
    });
  }
  return {
    get stats() { return { attempts, restored, lastLatencyMs, lastReason, recovering: !!flight }; },
    request(reason: RecoveryReason) {
      const now = hooks.now();
      // A browser that never settles a request must not accumulate an
      // unbounded number of adapter/context allocations.
      if (flight || opening >= 2 || !active() || !hooks.visible() || now < retryAfter) return;
      // Try native once per minute. Persistent validation/device faults get
      // an explicit WebGL2 compatibility path rather than a rapid retry loop.
      const native = hooks.isNative() && now - lastNativeTry >= 60000;
      if (native) lastNativeTry = now;
      attempts++;
      retryAfter = now + 4000;
      lastReason = reason;
      flight = Promise.resolve().then(async () => {
        hooks.starting();
        // Retire old attachments BEFORE allocating a replacement context.
        await guardedCleanup(hooks.retire);
        if (!active()) return;
        const candidate = await openWithDeadline(!native);
        let accepted = false;
        try {
          if (!active()) return;
          hooks.install(candidate);
          accepted = true;
          restored++;
          lastLatencyMs = Math.max(0, Math.round(hooks.now() - now));
        } finally {
          if (!accepted) await guardedCleanup(() => hooks.discard(candidate));
        }
      }).catch(() => {
        if (active()) {
          retryAfter = hooks.now() + 15000;
          try { hooks.failed(); } catch { /* diagnostics cannot block recovery */ }
        }
      }).finally(() => { flight = undefined; });
      return flight;
    },
  };
}
