import { playheadAt,PlaybackEchoGuard } from "./playback-clock.ts";
// Keeps bedroom TV YouTube playback in sync during a watch party.
type Source = { get(): string; set(id: string): boolean | void; frame(): HTMLIFrameElement | null };
type Play = { id: string; paused: boolean; t: number; at: number };
export type YtMsg = { k: "yid"; key: string; id: string } | { k: "yt"; key: string; s: Play };

const key = "tv";
const source = () => (window as Window & { SyncTV?: Source }).SyncTV;
let id: string | undefined, wanted: string | undefined, remote: Play | undefined;
let local: { frame: HTMLIFrameElement; last?: Play } | undefined;
const post = (f: HTMLIFrameElement, data: object) => f.contentWindow?.postMessage(JSON.stringify(data), "https://www.youtube.com");
const target = (s: Play) => playheadAt(s,performance.now());
const echo=new PlaybackEchoGuard();

function apply() {
  if (!local?.last || !remote || remote.id !== id) return;
  const now=performance.now(),t=playheadAt(remote,now);
  const expected={id:remote.id,paused:remote.paused,t,at:now};
  echo.begin(expected,now);
  post(local.frame, { event: "command", func: "seekTo", args: [t, true] });
  post(local.frame, { event: "command", func: remote.paused ? "pauseVideo" : "playVideo", args: [] });
  local.last = expected;
}

export function receive(message: YtMsg) {
  if (message.key !== key) return;
  if(message.k==="yid" && message.id!=="" && !/^[\w-]{11}$/.test(message.id))return;
  if(message.k==="yt" && (!message.s || typeof message.s.paused!=="boolean" || !Number.isFinite(message.s.t) || message.s.t<0 || !/^[\w-]{11}$/.test(message.s.id)))return;
  if (message.k === "yid") {
    wanted = message.id;
    remote = undefined;
    echo.clear();
  } else {
    remote = { ...message.s, at: performance.now() };
    apply();
  }
}

export function snapshot(): YtMsg[] {
  const current = source()?.get();
  if (!current) return [];
  const s = echo.active(performance.now()) ? remote : local?.last ?? remote;
  const list: YtMsg[] = [{ k: "yid", key, id: current }];
  if (s?.id === current) list.push({ k: "yt", key, s: { ...s, t: target(s), at:performance.now() } });
  return list;
}

export function startYouTubeSync(send: (m: YtMsg) => void) {
  function onMessage(event: MessageEvent) {
    if (event.origin !== "https://www.youtube.com" || !local || local.frame.contentWindow !== event.source || !id) return;
    let info: { playerState?: number; currentTime?: number } | undefined;
    try { info = JSON.parse(event.data).info; } catch { return; }
    const prev = local.last;
    const state = info?.playerState ?? (prev ? (prev.paused ? 2 : 1) : undefined);
    if (typeof info?.currentTime !== "number" || !Number.isFinite(info.currentTime) || info.currentTime<0 || (state !== 1 && state !== 2)) return;
    const now = { id, paused: state === 2, t: info.currentTime, at: performance.now() };
    local.last = now;
    if (!prev) { apply(); return; }
    if(echo.observe(now,now.at))return;
    const jumped = Math.abs(now.t - prev.t) > 3 && Math.abs(now.t - target(prev)) > 3;
    if (now.paused !== prev.paused || jumped) {
      remote = now;
      send({ k: "yt", key, s: now });
    }
  }

  function sync() {
    const src = source();
    if (!src) return;
    if (wanted !== undefined) {
      if (src.set(wanted) === false) return;
      id = wanted;
      wanted = undefined;
    }
    const current = src.get();
    if (id !== current) {
      if (id !== undefined) send({ k: "yid", key, id: current });
      remote = undefined;
      local = undefined;
      echo.clear();
      id = current;
    }
    const frame = src.frame();
    if (!frame) { local = undefined; echo.clear();return; }
    if (local?.frame !== frame) {local = { frame };echo.clear();}
    post(frame, { event: "listening" });
  }

  window.addEventListener("message", onMessage);
  sync();
  const timer = window.setInterval(sync, 500);
  return () => {
    clearInterval(timer);
    window.removeEventListener("message", onMessage);
    id = wanted = local = remote = undefined;
    echo.clear();
  };
}
