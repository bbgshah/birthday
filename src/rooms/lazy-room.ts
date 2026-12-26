// Cache persistent interaction/state models while loading geometry off-scene.
// Leaving a room during import may warm the cache, but never attach content.
export type RoomLoadStatus = "idle" | "loading" | "ready" | "retry";
type RoomLoaderOptions<T> = {
  now: () => number;
  load: () => Promise<T>;
  attach: (room: T) => void;
  detach: (room: T) => void;
  status: (status: RoomLoadStatus) => void;
};
export function createLazyRoom<T>(options: RoomLoaderOptions<T>) {
  let occupied = false, attached = false;
  let content: T | undefined, loading = false, pending:Promise<void>|undefined;
  let failures = 0, retryAt = 0, status: RoomLoadStatus = "idle";
  function report(next: RoomLoadStatus) {
    if (next === status) return;
    status = next;
    try { options.status(next); } catch { /* status sign is nonessential */ }
  }
  function failed() {
    failures++;
    retryAt = options.now() + Math.min(30000, 3000 * 2 ** Math.min(4, failures - 1));
    report("retry");
  }
  function attach() {
    if (!occupied || attached || !content || options.now() < retryAt) return;
    try {
      options.attach(content);
      attached = true;
      failures = 0;
      report("ready");
    } catch {
      // If attaching partially succeeded, turn the staged room back off.
      try { options.detach(content); } catch { /* attachment failure */ }
      failed();
    }
  }
  function warm() {
    if (loading) return pending;
    if (options.now() < retryAt) return;
    if (content) { attach(); return; }
    loading = true;
    report("loading");
    pending=Promise.resolve().then(options.load).then(room => {
      content = room;
      failures = 0;
      retryAt = 0;
      report("ready");
      attach();
    }, failed).finally(() => { loading = false; pending=undefined; });
    return pending;
  }
  return {
    warm,
    get content() { return content; },
    get occupied() { return occupied; },
    get attached() { return attached; },
    setOccupied(next: boolean) {
      occupied = next;
      if (!occupied) {
        if (attached && content) {
          try { options.detach(content); } finally { attached = false; }
        }
        attached = false;
        return;
      }
      warm();
    },
  };
}
