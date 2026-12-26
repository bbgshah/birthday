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

// Bound a runaway queue without capping frame rate: completion notices can arrive ~100 ms late during video playback.
// Never block input or wait synchronously for GPU progress.
export function createRenderBacklog(queue?: Pick<GPUQueue, "onSubmittedWorkDone">, maxPending = 8) {
  const frames = new Map<number, number>();
  let serial = 0;
  let failed = false;
  const fail = () => {
    frames.clear();
    failed = true;
  };
  return {
    // A rejected fence is not a working renderer without throttling. Keep it
    // closed until the controller replaces the failed device.
    get ready() { return !failed && (!queue || frames.size < maxPending); },
    get failed() { return failed; },
    get pending() { return frames.size; },
    retire() { fail(); },
    oldestAge(now: number) {
      const started = frames.values().next().value;
      return started === undefined ? 0 : Math.max(0, now - started);
    },
    submitted(now: number) {
      if (!queue || failed) return;
      const frame = ++serial;
      frames.set(frame, now);
      try {
        void queue.onSubmittedWorkDone().then(() => {
          // A fence covers all earlier submissions, even if callbacks arrive together.
          for (const pending of frames.keys()) {
            if (pending > frame) break;
            frames.delete(pending);
          }
        }, fail);
      } catch {
        fail();
      }
    },
  };
}

export function createFrameMeter() {
  let last: number | undefined;
  let frames = 0, duration = 0, worst = 0, queueAge = 0;
  let simulation = 0, submission = 0, phaseFrames = 0;
  let stats = { fps: 0, worstMs: 0, queueMs: 0, simulationMs: 0, submissionMs: 0 };
  function clearPhases() { simulation = submission = phaseFrames = 0; }
  return {
    get stats() { return stats; },
    observeQueue(age: number) { queueAge = Math.max(queueAge, age); },
    // CPU timings are wall-clock costs of simulation/preparation and command
    // submission. Queue completion age is reported separately, not as GPU time.
    observePhases(simulationMs: number, submissionMs: number) {
      if (![simulationMs, submissionMs].every(x => Number.isFinite(x) && x >= 0)) return;
      simulation += simulationMs;
      submission += submissionMs;
      phaseFrames++;
    },
    reset() {
      last = undefined;
      frames = duration = worst = queueAge = 0;
      clearPhases();
    },
    record(now: number) {
      const elapsed = last === undefined ? 0 : now - last;
      last = now;
      if (elapsed <= 0) return;
      frames++;
      duration += elapsed;
      worst = Math.max(worst, elapsed);
      if (duration >= 750) {
        stats = { fps: Math.round(frames * 1000 / duration), worstMs: Math.round(worst), queueMs: Math.round(queueAge),
          simulationMs: Math.round(simulation * 10 / Math.max(1, phaseFrames)) / 10,
          submissionMs: Math.round(submission * 10 / Math.max(1, phaseFrames)) / 10 };
        frames = duration = worst = queueAge = 0;
        clearPhases();
      }
      return elapsed;
    },
  };
}

// Lost or stalled GPU completions must not permanently gate room rendering.
// Count only consecutive visible, blocked time, never time in a background tab.
export function createDrawWatchdog() {
  let since: number | undefined;
  return (now: number, blocked: boolean) => {
    if (!blocked) {
      since = undefined;
      return false;
    }
    since ??= now;
    return now - since >= 2500;
  };
}

// Device UI lives outside the canvas. One broken overlay must not stop the
// scene, trigger GPU replacement or flood the console on every frame.
export function protectOverlay(name: string, update: (now: number) => void) {
  let retryAt = 0;
  return (now: number) => {
    if (now < retryAt) return;
    try {
      update(now);
    } catch (error) {
      retryAt = now + 250;
      console.warn(name + " overlay update failed", error);
    }
  };
}

// iPad Safari can request the desktop site and report itself as a Mac.
export function isAppleTouchDevice({ userAgent, maxTouchPoints }: Pick<Navigator, "userAgent" | "maxTouchPoints">) {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function appleRenderScale(width: number, height: number, requested: number) {
  return Math.min(requested, Math.sqrt(950_000 / Math.max(1, width * height)));
}
