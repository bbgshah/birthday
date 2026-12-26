// At most one startup view compilation per renderer. Never block the room
// indefinitely if a browser's async pipeline compilation stalls.
export type WarmupResult = "ready" | "failed" | "deferred" | "canceled";
export function createShaderWarmup(timeoutMs = 2800) {
  const pending = new WeakMap<object, Promise<WarmupResult>>();
  return (owner: object, compile: () => Promise<unknown>, signal: AbortSignal) => {
    const existing = pending.get(owner);
    if (existing) return existing;
    if (signal.aborted) return Promise.resolve<WarmupResult>("canceled");
    let finish: (value: WarmupResult) => void;
    let timer: ReturnType<typeof setTimeout>;
    const abort = () => finish("canceled");
    const result = new Promise<WarmupResult>(resolve => {
      let resolved = false;
      finish = value => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        resolve(value);
      };
      timer = setTimeout(() => finish("deferred"), timeoutMs);
      signal.addEventListener("abort", abort, { once: true });
    });
    pending.set(owner, result);
    // Consume late rejections after timeout/cancel. Keep the bounded promise
    // in the WeakMap so repeated Start calls cannot queue extra compilations.
    void Promise.resolve().then(() => signal.aborted ? undefined : compile()).then(() => finish("ready"), () => finish("failed"));
    return result;
  };
}
