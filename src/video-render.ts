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
  const interval = 1000 / 30;
  let nextDraw = -Infinity;

  return (now: number, limited: boolean) => {
    if (!limited) {
      nextDraw = -Infinity;
      return true;
    }
    // Preserve the deadline across frames to avoid falling to 24 Hz on 120 Hz panels.
    const due = now + .25 - nextDraw;
    if (due < 0) return false;
    nextDraw = due < interval ? nextDraw + interval : now + interval;
    return true;
  };
}
