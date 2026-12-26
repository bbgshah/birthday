// Keep camera/input layout immediate but coalesce expensive drawing-buffer
// allocations. A moving software keyboard can deliver a resize every frame.
export function createViewportTransaction(settleMs = 90, maxWaitMs = 250) {
  let pending: { width: number; height: number; dpr: number; since: number; changedAt: number } | undefined;
  let applied = { width: 0, height: 0, dpr: 0 };
  return {
    report(width: number, height: number, dpr: number, now: number) {
      if (![width,height,dpr].every(Number.isFinite) || width <= 0 || height <= 0 || dpr <= 0) return;
      if (pending?.width === width && pending.height === height && pending.dpr === dpr) return;
      if (applied.width === width && applied.height === height && applied.dpr === dpr) { pending = undefined; return; }
      pending = { width, height, dpr, since: pending?.since ?? now, changedAt: now };
    },
    get pending() { return !!pending; },
    take(now: number, force = false) {
      if (!pending || (!force && now - pending.changedAt < settleMs && now - pending.since < maxWaitMs)) return;
      const next = { width: pending.width, height: pending.height, dpr: pending.dpr };
      pending = undefined;
      applied = next;
      return next;
    },
    reset() {
      pending = undefined;
      applied = { width: 0, height: 0, dpr: 0 };
    },
  };
}
