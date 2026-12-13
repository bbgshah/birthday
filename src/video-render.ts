// The browser composites the video independently of the room's WebGL canvas.
export function isMobileScreen({ userAgent, maxTouchPoints }: Navigator) {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

let phoneVideo: HTMLIFrameElement | null = null;

export function setPhoneVideo(frame: HTMLIFrameElement | null) {
  phoneVideo = frame;
}

export function hasPhoneVideo() {
  return !!phoneVideo?.isConnected;
}

export function createRoomDrawGate() {
  let lastLimit = 0;
  let nextDraw = -Infinity;

  return (now: number, limit: number) => {
    if (limit !== lastLimit) {
      lastLimit = limit;
      nextDraw = -Infinity;
    }
    if (limit && now + 1 < nextDraw) return false;
    if (limit) {
      const interval = 1000 / limit;
      const late = now - nextDraw;
      // Keep a steady deadline on fast displays. After a hitch, start a fresh interval.
      nextDraw = late < interval / 2 ? nextDraw + interval : now + interval;
    }
    return true;
  };
}

// Leave one slot for the CPU to prepare the next frame while the GPU is busy.
// Never block input or wait synchronously for GPU progress.
export function createRenderBacklog(queue?: Pick<GPUQueue, "onSubmittedWorkDone">) {
  const frames = new Map<number, number>();
  let serial = 0;
  let enabled = Boolean(queue);
  return {
    get ready() { return !enabled || frames.size < 2; },
    get pending() { return frames.size; },
    oldestAge(now: number) {
      const started = frames.values().next().value;
      return started === undefined ? 0 : Math.max(0, now - started);
    },
    submitted(now: number) {
      if (!queue || !enabled) return;
      const frame = ++serial;
      frames.set(frame, now);
      void queue.onSubmittedWorkDone().then(() => {
        // A fence covers all earlier submissions, even if callbacks arrive together.
        for (const pending of frames.keys()) {
          if (pending > frame) break;
          frames.delete(pending);
        }
      }, () => {
        frames.clear();
        enabled = false;
      });
    },
  };
}

export function createFrameMeter() {
  let last: number | undefined;
  let frames = 0, duration = 0, worst = 0, queueAge = 0;
  let stats = { fps: 0, worstMs: 0, queueMs: 0 };
  return {
    get stats() { return stats; },
    observeQueue(age: number) { queueAge = Math.max(queueAge, age); },
    reset() {
      last = undefined;
      frames = duration = worst = queueAge = 0;
    },
    record(now: number) {
      const elapsed = last === undefined ? 0 : now - last;
      last = now;
      if (elapsed <= 0) return;
      frames++;
      duration += elapsed;
      worst = Math.max(worst, elapsed);
      if (duration >= 750) {
        stats = { fps: Math.round(frames * 1000 / duration), worstMs: Math.round(worst), queueMs: Math.round(queueAge) };
        frames = duration = worst = queueAge = 0;
      }
      return elapsed;
    },
  };
}
