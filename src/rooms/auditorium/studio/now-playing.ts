import type { MediaItem } from "../../../tvos/types";
import type { VDesc } from "./types";

interface Player {
  playVideo(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getVideoData?(): { title?: string; author?: string };
  destroy(): void;
}
type API = { Player: new (frame: HTMLIFrameElement, options: {
  events: { onReady(): void; onError(): void; onAutoplayBlocked(): void };
}) => Player };

let loading: Promise<API> | undefined;
function youtube() {
  const host = window as Window & { YT?: API; onYouTubeIframeAPIReady?: () => void };
  if (host.YT?.Player) return Promise.resolve(host.YT);
  return loading ??= new Promise<API>((resolve, reject) => {
    const previous = host.onYouTubeIframeAPIReady;
    host.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (host.YT?.Player) resolve(host.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => { loading = undefined; script.remove(); reject(new Error("Player API unavailable")); };
    document.head.append(script);
  });
}

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

// This is the media server's 18:8 picture. The cinema maps it onto its cylindrical panel.
export function nowPlaying(frame: HTMLIFrameElement, track: MediaItem) {
  const canvas = document.createElement("canvas");
  canvas.width = 1152;
  canvas.height = 512;
  const c = canvas.getContext("2d")!;
  const art = new Image();
  art.crossOrigin = "anonymous";
  art.src = "https://i.ytimg.com/vi/" + track.id + "/hqdefault.jpg";
  let player: Player | undefined;
  let ready = false, disposed = false, status = "Connecting";
  youtube().then(api => {
    if (disposed) return;
    player = new api.Player(frame, { events: {
      onReady() {
        ready = true;
        status = "Ready";
        const state = player?.getPlayerState();
        if (state === -1 || state === 5) player?.playVideo();
      },
      onError() { ready = false; status = "Playback unavailable"; },
      onAutoplayBlocked() { status = "Press play on the player"; },
    } });
  }).catch(() => { status = "YouTube"; });

  const wash = c.createLinearGradient(0, 0, 1152, 512);
  wash.addColorStop(0, "#32223f");
  wash.addColorStop(.55, "#161727");
  wash.addColorStop(1, "#073336");
  const text = (value: string, x: number, y: number, size: number, color: string, weight = 500) => {
    c.fillStyle = color;
    c.font = weight + " " + size + "px system-ui";
    c.fillText(value, x, y);
  };
  let last = -Infinity;
  function render() {
    const now = performance.now();
    if (now - last < 200) return;
    last = now;
    const source = ready ? player : undefined;
    const meta = source?.getVideoData?.();
    const time = source?.getCurrentTime() || 0;
    const duration = source?.getDuration() || track.d || 0;
    const states: Record<number, string> = { 0: "Ended", 1: "Now playing", 2: "Paused", 3: "Buffering", 5: "Ready" };
    const state = states[source?.getPlayerState() ?? -1] ?? status;
    const title = meta?.title || track.title;
    c.fillStyle = wash;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.beginPath();
    c.roundRect(70, 80, 352, 352, 24);
    c.clip();
    if (art.complete && art.naturalWidth) {
      const side = Math.min(art.naturalWidth, art.naturalHeight);
      c.drawImage(art, (art.naturalWidth - side) / 2, (art.naturalHeight - side) / 2, side, side, 70, 80, 352, 352);
    } else {
      for (let r = 174; r > 50; r -= 6) {
        c.strokeStyle = "#986da9";
        c.beginPath();
        c.arc(246, 256, r, 0, Math.PI * 2);
        c.stroke();
      }
      text("♪", 225, 274, 57, "#ffb78f");
    }
    c.restore();
    text("YouTube", 478, 112, 24, "#ffffff", 700);
    text(state.toUpperCase(), 615, 112, 18, "#83ead0", 700);
    c.font = "700 42px system-ui";
    let rest = Array.from(title);
    for (let row = 0; row < 3 && rest.length; row++) {
      let count = rest.length;
      while (count > 1 && c.measureText(rest.slice(0, count).join("")).width > 580) count--;
      if (count < rest.length && row < 2) {
        const space = rest.slice(0, count).lastIndexOf(" ");
        if (space > 0) count = space;
      }
      let line = rest.splice(0, count).join("");
      if (row === 2 && rest.length) line = Array.from(line).slice(0, -2).join("") + "…";
      text(line, 478, 190 + row * 49, 42, "#fff", 700);
      if (rest[0] === " ") rest.shift();
    }
    c.fillStyle = "#bfd2da";
    c.font = "500 24px system-ui";
    c.fillText(meta?.author || track.by, 478, 335, 580);
    c.fillStyle = "#42505f";
    c.fillRect(478, 386, 596, 7);
    if (duration) {
      c.fillStyle = "#83ead0";
      c.fillRect(478, 386, 596 * Math.min(1, time / duration), 7);
    }
    text(clock(time), 478, 428, 19, "#cee4ec");
    text(duration ? clock(duration) : "—", 1000, 428, 19, "#cee4ec");
  }
  const signal: VDesc = { el: canvas, render, w: 1152, h: 512, name: track.title, res: "YouTube",
    br: 1, ct: 1, sat: 1, fit: 0, osd: [] };
  return { signal, dispose() { disposed = true; player?.destroy(); } };
}
