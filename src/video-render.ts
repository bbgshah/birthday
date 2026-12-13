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

  return (now: number, limit: number, ready = true) => {
    if (limit !== lastLimit) {
      lastLimit = limit;
      nextDraw = -Infinity;
    }
    if (!ready || (limit && now + 1 < nextDraw)) return false;
    if (limit) {
      const interval = 1000 / limit;
      const late = now - nextDraw;
      // Keep a steady deadline on fast displays. After a hitch, start a fresh interval.
      nextDraw = late < interval / 2 ? nextDraw + interval : now + interval;
    }
    return true;
  };
}

// WebGPU can accept work faster than the GPU presents it. Limit outstanding mobile
// work and render the latest camera state as soon as the previous frame finishes.
export function createFrameQueue(queue?: Pick<GPUQueue, "onSubmittedWorkDone">) {
  let pending = false;
  return {
    get ready() { return !pending; },
    submitted() {
      if (!queue || pending) return;
      pending = true;
      const release = () => { pending = false; };
      void queue.onSubmittedWorkDone().then(release, release);
    },
  };
}

export function createFrameMeter() {
  let last: number | undefined;
  let frames = 0, duration = 0, worst = 0;
  let stats = { fps: 0, worstMs: 0 };
  return {
    get stats() { return stats; },
    reset() {
      last = undefined;
      frames = duration = worst = 0;
    },
    record(now: number) {
      const elapsed = last === undefined ? 0 : now - last;
      last = now;
      if (elapsed <= 0) return;
      frames++;
      duration += elapsed;
      worst = Math.max(worst, elapsed);
      if (duration >= 750) {
        stats = { fps: Math.round(frames * 1000 / duration), worstMs: Math.round(worst) };
        frames = duration = worst = 0;
      }
      return elapsed;
    },
  };
}
