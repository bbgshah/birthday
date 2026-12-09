/// <reference types="vite/client" />
import { Camera, Matrix4, Mesh, Vector4 } from "three";
import type { PlaneGeometry } from "three";
import styles from "./tvos.css?inline";

const screenWidth = 1120;
const screenHeight = 630;

type MediaItem = {
  id: string;
  title: string;
  by: string;
  d?: number;
  s?: boolean;
  art?: string;
};
type RadioStation = {
  name: string;
  url_resolved: string;
  country?: string;
  tags?: string;
};
type City = {
  latitude: number;
  longitude: number;
  name: string;
  country?: string;
};
type Forecast = {
  current: {
    temperature_2m: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
};
type Article = {
  title: string;
  extract: string;
  originalimage?: { source: string };
  content_urls: { desktop: { page: string } };
};
type NasaImage = {
  media_type: string;
  url: string;
  title: string;
  explanation: string;
};
type NewsItem = {
  id: number;
  title: string;
  url?: string;
  score: number;
  by: string;
  descendants?: number;
};

function webUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error("Unsupported URL");
  return url.href;
}

type TVApp = {
  n: string;
  bg: string;
  ic: string;
  run(body: HTMLElement): void | (() => void);
  key?(direction: number): void;
};
type YouTubePlayer = {
  loadVideoById(id: string): void;
  getPlayerState(): number;
  pauseVideo(): void;
  playVideo(): void;
  setVolume(volume: number): void;
};
type YouTubeAPI = {
  Player: new (
    mount: HTMLElement,
    options: {
      width: number;
      height: number;
      playerVars: { playsinline: number; controls: number; origin: string };
      events: {
        onReady(event: { target: YouTubePlayer }): void;
        onStateChange(event: { data: number }): void;
        onError(): void;
      };
    },
  ) => YouTubePlayer;
};
type TVWindow = Window &
  typeof globalThis & { YT?: YouTubeAPI; onYouTubeIframeAPIReady?: () => void };
type TVOptions = { exit(): void; powerOn(): void };

const markup = `<canvas id="wp"></canvas><div id="shade"></div>
<div id="home">
 <button id="hint" type="button"><svg viewBox="0 0 34 14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l14-8 14 8"/></svg>Swipe up for fullscreen</button>
 <div id="clk"></div>
 <div id="dock"><div id="pan"></div></div>
</div>
<div id="big"><div id="bt"></div><div id="bd"></div><div id="bnp"></div></div><button id="bh" type="button">Swipe down to go back</button>
<div id="app"></div>
<button id="x" aria-label="Close app"><svg viewBox="0 0 20 20" fill="none"><path d="M3 3l14 14M17 3L3 17"/></svg></button>
<div class="music-player" aria-hidden="true"><div id="ytp"></div></div>`;

function mountTV(frame: HTMLIFrameElement, options: TVOptions) {
  const doc = frame.contentDocument!;
  const win = frame.contentWindow as TVWindow;
  const $ = (selector: string) => doc.querySelector<HTMLElement>(selector);
  const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
    doc.querySelector<T>(selector)!;
  const getFrom = <T extends HTMLElement = HTMLElement>(
    root: HTMLElement,
    selector: string,
  ) => root.querySelector<T>(selector)!;
  const esc = (value: unknown) =>
    String(value ?? "").replace(
      /[&<>"]/g,
      (char) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!,
    );
  const on = (
    root: HTMLElement,
    selector: string,
    action: (target: HTMLElement) => void,
  ) => {
    root.addEventListener("click", (event) => {
      const target = (event.target as Element).closest<HTMLElement>(selector);
      if (target) action(target);
    });
  };
  function bindSearch(root: HTMLElement, search: (query: string) => void) {
    const form = getFrom<HTMLFormElement>(root, "form.bar");
    const input = getFrom<HTMLInputElement>(form, "input");
    form.onsubmit = (event) => {
      event.preventDefault();
      search(input.value.trim());
    };
  }
  let powered = false;
  let visible = false;
  let interactive = false;
  /* ---------- wallpaper ---------- */
  const PAL = [
    ["Aurora", "#05121f", "#25f4a8", "#7b5cff", "#00b4ff"],
    ["Dusk", "#1a0b2e", "#ff7a45", "#ffcf6e", "#6a3df0"],
    ["Ocean", "#021b2c", "#0ab0cf", "#3ee6b8", "#2b4fd8"],
    ["Ember", "#14060a", "#ff3d5a", "#ff9a3d", "#7a1fa2"],
  ];
  const rgb = (h: string) =>
    [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  let wpi = 0;
  try {
    const stored = Number(localStorage.getItem("tvwp"));
    if (Number.isInteger(stored) && PAL[stored]) wpi = stored;
  } catch {}
  let tc = PAL[wpi].slice(1).map(rgb),
    cc = tc.map((c) => c.slice());
  const setWp = (n: number) => {
    wpi = n;
    try {
      localStorage.tvwp = n;
    } catch (e) {}
    tc = PAL[n].slice(1).map(rgb);
  };
  const cv = get<HTMLCanvasElement>("#wp");
  const cx = cv.getContext("2d")!;
  let W = 0,
    H = 0;
  const rs = () => {
    W = cv.width = Math.ceil(win.innerWidth / 5);
    H = cv.height = Math.ceil(win.innerHeight / 5);
  };
  rs();
  win.addEventListener("resize", rs);
  (function paintWallpaper(t: number) {
    if (visible) {
      cc.forEach((c, i) =>
        c.forEach((v, j) => (c[j] += (tc[i][j] - v) * 0.04)),
      );
      cx.globalCompositeOperation = "source-over";
      cx.fillStyle = `rgb(${cc[0].map(Math.round)})`;
      cx.fillRect(0, 0, W, H);
      cx.globalCompositeOperation = "lighter";
      for (let k = 0; k < 5; k++) {
        const c = cc[1 + (k % 3)].map(Math.round),
          x = W * (0.5 + 0.42 * Math.sin(t * 0.00021 * (k + 1) + k * 2)),
          y = H * (0.5 + 0.42 * Math.cos(t * 0.00017 * (k + 2) + k)),
          r = Math.max(W, H) * (0.42 + 0.1 * Math.sin(t * 0.0004 + k)),
          g = cx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${c},.55)`);
        g.addColorStop(1, `rgba(${c},0)`);
        cx.fillStyle = g;
        cx.fillRect(0, 0, W, H);
      }
    }
    win.requestAnimationFrame(paintWallpaper);
  })(0);
  /* ---------- data helpers ---------- */
  const piped = [
    "https://pipedapi.kavin.rocks",
    "https://pipedapi.adminforge.de",
    "https://api.piped.private.coffee",
  ];
  const invidious = ["https://inv.nadeko.net", "https://yewtu.be"];

  async function jget<T>(url: string): Promise<T> {
    const response = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  async function S(query: string, mode?: "m"): Promise<MediaItem[]> {
    const q = encodeURIComponent(query);
    type PipedItem = {
      url?: string;
      title: string;
      uploaderName: string;
      duration: number;
      isShort?: boolean;
    };
    type InvidiousItem = {
      videoId?: string;
      title: string;
      author: string;
      lengthSeconds: number;
    };
    const results = [
      ...piped.map(async (base) => {
        const result = await jget<{ items?: PipedItem[] }>(
          `${base}/search?filter=${mode === "m" ? "music_songs" : "videos"}&q=${q}`,
        );
        return (result.items ?? []).flatMap((item) => {
          const id = ytId(item.url ?? "");
          return id
            ? [
                {
                  id,
                  title: item.title,
                  by: item.uploaderName,
                  d: item.duration,
                  s: item.isShort,
                },
              ]
            : [];
        });
      }),
      ...invidious.map(async (base) => {
        const result = await jget<InvidiousItem[]>(
          `${base}/api/v1/search?type=video&q=${q}`,
        );
        return result.flatMap((item) => {
          const id = ytId(item.videoId ?? "");
          return id
            ? [
                {
                  id,
                  title: item.title,
                  by: item.author,
                  d: item.lengthSeconds,
                },
              ]
            : [];
        });
      }),
    ];
    return Promise.any(
      results.map(async (result) => {
        const items = await result;
        if (!items.length) throw new Error("No results");
        return items;
      }),
    ).catch(() => []);
  }
  const ytId = (v: string) => {
    v = (v || "").trim();
    if (/^[\w-]{11}$/.test(v)) return v;
    const m = v.match(
      /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/|\/v\/)([\w-]{11})/,
    );
    return m ? m[1] : null;
  };
  const art = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const IC = {
    prev: '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zM20 6v12L9.5 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM4 6v12l10.5-6z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 5v14l12-7z"/></svg>',
    pause:
      '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    up: '<svg viewBox="0 0 24 24" style="rotate:90deg"><path d="M7 5v14l12-7z"/></svg>',
    dn: '<svg viewBox="0 0 24 24" style="rotate:-90deg"><path d="M7 5v14l12-7z"/></svg>',
  };
  const item = (x: MediaItem, i: number) =>
    `<div class="li" data-i="${i}"><img alt="" loading="lazy" src="${art(x.id)}"><div><div>${esc(x.title)}</div><small>${esc(x.by)}</small></div></div>`;
  const card = (x: MediaItem, i: number) =>
    `<div class="card" data-i="${i}"><img alt="" loading="lazy" src="${art(x.id)}"><p>${esc(x.title)}<small>${esc(x.by)}</small></p></div>`;
  /* ---------- music engine (YouTube IFrame, ported from room.ts) ---------- */
  let player: YouTubePlayer | undefined;
  let playerReady = false;
  let playerLoad: Promise<YouTubeAPI> | undefined;
  let requestedSong: string | undefined;
  let volume = 1;

  function youtubeAPI() {
    if (win.YT?.Player) return Promise.resolve(win.YT);
    return (playerLoad ??= new Promise<YouTubeAPI>((resolve, reject) => {
      const script = doc.createElement("script");
      const timeout = win.setTimeout(() => fail(), 12000);
      function fail() {
        win.clearTimeout(timeout);
        script.remove();
        playerLoad = undefined;
        reject(new Error("YouTube player unavailable"));
      }
      win.onYouTubeIframeAPIReady = () => {
        if (!win.YT?.Player) return fail();
        win.clearTimeout(timeout);
        resolve(win.YT);
      };
      script.src = "https://www.youtube.com/iframe_api";
      script.onerror = fail;
      doc.head.append(script);
    }));
  }

  async function load(id: string) {
    requestedSong = id;
    if (playerReady && player) {
      player.loadVideoById(id);
      return;
    }
    if (player) return;
    try {
      const api = await youtubeAPI();
      if (player) return;
      player = new api.Player(get("#ytp"), {
        width: 200,
        height: 200,
        playerVars: {
          playsinline: 1,
          controls: 0,
          origin: window.location.origin,
        },
        events: {
          onReady({ target }) {
            playerReady = true;
            target.setVolume(volume * 100);
            if (powered && requestedSong) target.loadVideoById(requestedSong);
          },
          onStateChange({ data }) {
            if (data === 0 && powered) mNext();
            mUI();
          },
          onError() {
            const status = $("#mb");
            if (status)
              status.textContent = "YouTube could not play this track.";
          },
        },
      });
    } catch {
      const status = $("#mb");
      if (status) status.textContent = "YouTube player unavailable. Try again.";
    }
  }

  const M: { q: MediaItem[]; i: number; res: MediaItem[] } = {
    q: [],
    i: -1,
    res: [],
  };
  const playing = () => playerReady && player?.getPlayerState() === 1;
  function toggleMusic() {
    if (!powered || !playerReady || !player) return;
    if (playing()) player.pauseVideo();
    else {
      rad.pause();
      player.playVideo();
    }
  }
  function mPlay(i: number, list?: MediaItem[]) {
    if (list) M.q = list;
    const item = M.q[i];
    if (!powered || !item) return;
    rad.pause();
    M.i = i;
    void load(item.id);
    mUI();
  }
  function mNext(direction = 1) {
    if (M.q.length) mPlay((M.i + direction + M.q.length) % M.q.length);
  }
  function mUI() {
    const item = M.q[M.i];
    if ($(".mus") && item) {
      app
        .querySelectorAll<HTMLElement>(".li")
        .forEach((el) =>
          el.classList.toggle("on", Number(el.dataset.i) === M.i),
        );
    }
    nvUI();
    if (rad.paused)
      get("#bnp").textContent = item ? `♪ ${item.title} — ${item.by}` : "";
  }

  /* ---------- Now Playing (Apple Music tvOS style) ---------- */
  let nvTimer = 0;
  let nvTick = 0;
  let nvId = "";
  const SV = (p: string) =>
    `<svg class="ic" viewBox="0 0 24 24">${p}</svg>`;
  const NI = {
    back: SV('<path d="M15 5l-7 7 7 7" fill="none"/>'),
    prev: SV('<path d="M6.5 6v12" fill="none"/><path d="M18 7.5v9a.8.8 0 0 1-1.2.7l-7-4.5a.8.8 0 0 1 0-1.4l7-4.5a.8.8 0 0 1 1.2.7z"/>'),
    next: SV('<path d="M17.5 6v12" fill="none"/><path d="M6 7.5v9a.8.8 0 0 0 1.2.7l7-4.5a.8.8 0 0 0 0-1.4l-7-4.5A.8.8 0 0 0 6 7.5z"/>'),
    play: SV('<path d="M8 5.8v12.4a.8.8 0 0 0 1.2.7l10-6.2a.8.8 0 0 0 0-1.4l-10-6.2A.8.8 0 0 0 8 5.8z"/>'),
    pause: SV('<rect x="6.5" y="5" width="3.8" height="14" rx="1.6"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.6"/>'),
    vol: SV('<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" fill="none"/>'),
  };
  const fmt = (s: number) =>
    `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const hsl = (r: number, g: number, b: number) => {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    const d = mx - mn;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let h = 0;
    if (d) h = mx == r ? ((g - b) / d) % 6 : mx == g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s, l];
  };
  function nvPalette(id: string) {
    const nv = $("#nv");
    if (!nv) return;
    const paint = (c: number[][]) => {
      const col = ([h, s]: number[], l: number, a = 1) =>
        `hsl(${h} ${Math.round(Math.min(90, 30 + s * 65))}% ${l}% / ${a})`;
      nv.style.setProperty("--ac", `hsl(${c[0][0]} 70% 78%)`);
      get("#nvbg").style.background =
        `linear-gradient(135deg,transparent 38%,rgba(255,255,255,.07) 50%,transparent 62%),` +
        `radial-gradient(85% 90% at 0% 0%,${col(c[0], 26)},transparent 62%),` +
        `radial-gradient(85% 90% at 100% 0%,${col(c[1], 20)},transparent 62%),` +
        `radial-gradient(90% 95% at 0% 100%,${col(c[2], 24)},transparent 62%),` +
        `radial-gradient(90% 95% at 100% 100%,${col(c[3], 18)},transparent 62%),#0a0707`;
    };
    let n = 0;
    for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 360;
    paint([[n, 0.8], [(n + 40) % 360, 0.7], [(n + 90) % 360, 0.7], [(n + 20) % 360, 0.6]]);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const cv = doc.createElement("canvas");
        cv.width = cv.height = 8;
        const x = cv.getContext("2d")!;
        x.drawImage(img, 0, 0, 8, 8);
        const px = x.getImageData(0, 0, 8, 8).data;
        const avg = (x0: number, x1: number, y0: number, y1: number) => {
          let r = 0, g = 0, b = 0, k = 0;
          for (let y = y0; y < y1; y++)
            for (let xx = x0; xx < x1; xx++) {
              const o = (y * 8 + xx) * 4;
              r += px[o]; g += px[o + 1]; b += px[o + 2]; k++;
            }
          return hsl(r / k, g / k, b / k);
        };
        paint([avg(0, 4, 0, 4), avg(4, 8, 0, 4), avg(0, 4, 4, 8), avg(4, 8, 4, 8)]);
      } catch { /* keep fallback */ }
    };
    img.src = art(id).replace("mqdefault", "hqdefault");
  }
  function nvShow() {
    const nv = $("#nv");
    if (!nv) return;
    nv.classList.add("ui");
    win.clearTimeout(nvTimer);
    nvTimer = win.setTimeout(() => nv.classList.remove("ui", "vo"), 4000);
  }
  function nvClose() {
    win.clearTimeout(nvTimer);
    win.clearInterval(nvTick);
    $("#nv")?.remove();
    nvId = "";
  }
  function nvVol(v: number) {
    volume = Math.max(0, Math.min(1, v));
    if (playerReady && player) player.setVolume(volume * 100);
    get("#nvvf").style.height = `${volume * 100}%`;
  }
  function nvOpen() {
    if (!M.q[M.i]) return;
    if (!$("#nv")) {
      const d = doc.createElement("div");
      d.id = "nv";
      d.className = "nv";
      d.innerHTML = `<div class="nvbg" id="nvbg"></div><div class="nvm"><div class="nvart"><div class="nvcov"><img id="nva" alt=""></div></div><div class="nvl"><h1 id="nvh"></h1><h2 id="nvh2"></h2></div></div><div class="nvc"><div class="nvbar"><div class="nvp" id="nvp"><i id="nvpf"></i><u id="nvpt"></u><span class="t0" id="nvc0">0:00</span></div><span class="t1" id="nvc1">-0:00</span></div><div class="nvrow"><button class="nvb nvback" data-n="x" aria-label="Back">${NI.back}<span>Back</span></button><div class="nvbt"><div class="nvvs" id="nvvs"><i id="nvvf"></i></div><button class="nvb" data-n="vol" aria-label="Volume">${NI.vol}</button><button class="nvb" data-n="prev" aria-label="Previous">${NI.prev}</button><button class="nvb nvbig" data-n="pp" id="nvpp" aria-label="Play or pause">${NI.play}</button><button class="nvb" data-n="next" aria-label="Next">${NI.next}</button></div></div></div>`;
      doc.body.appendChild(d);
      d.addEventListener("pointerdown", nvShow);
      d.addEventListener("click", (e) => {
        const t = (e.target as HTMLElement).closest<HTMLElement>("[data-n]");
        if (!t) return;
        const k = t.dataset.n;
        if (k == "x") nvClose();
        else if (k == "next") mNext();
        else if (k == "prev") mNext(-1);
        else if (k == "vol") d.classList.toggle("vo");
        else toggleMusic();
      });
      nvVol(volume);
      const vs = get("#nvvs");
      const setV = (e: PointerEvent) => {
        const r = vs.getBoundingClientRect();
        nvVol(1 - (e.clientY - r.top) / r.height);
      };
      vs.addEventListener("pointerdown", (e) => {
        vs.setPointerCapture(e.pointerId);
        setV(e);
      });
      vs.addEventListener("pointermove", (e) => {
        if (vs.hasPointerCapture(e.pointerId)) setV(e);
      });
      get("#nvp").addEventListener("click", (e) => {
        if (!playerReady || !player) return;
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const dur = (player as any).getDuration?.() || 0;
        (player as any).seekTo((dur * (e.clientX - r.left)) / r.width, true);
      });
      nvTick = win.setInterval(() => {
        if (!$("#nv") || !$(".mus")) return nvClose();
        if (!playerReady || !player) return;
        const cur = (player as any).getCurrentTime?.() || 0;
        const dur = (player as any).getDuration?.() || 0;
        if (!dur) return;
        const pct = `${(cur / dur) * 100}%`;
        get("#nvpf").style.width = pct;
        get("#nvpt").style.left = pct;
        get("#nvc0").style.left = pct;
        get("#nvc0").textContent = fmt(cur);
        get("#nvc1").textContent = `-${fmt(Math.max(0, dur - cur))}`;
      }, 500);
    }
    nvUI(true);
    nvShow();
  }
  function nvUI(force = false) {
    const item = M.q[M.i];
    if (!$("#nv") || !item) return;
    if (force || nvId !== item.id) {
      nvId = item.id;
      get<HTMLImageElement>("#nva").src = art(item.id).replace("mqdefault", "hqdefault");
      get("#nvh").textContent = item.title;
      get("#nvh2").textContent = item.by;
      nvPalette(item.id);
    }
    get("#nvpp").innerHTML = playing() ? NI.pause : NI.play;
    get("#nv").classList.toggle("pl", playing());
  }
  /* ---------- apps ---------- */
  const rad = doc.createElement("audio");
  const WX: Record<number, string> = {
    0: "☀️",
    1: "🌤️",
    2: "⛅",
    3: "☁️",
    45: "🌫️",
    48: "🌫️",
    51: "🌦️",
    53: "🌦️",
    55: "🌦️",
    61: "🌧️",
    63: "🌧️",
    65: "🌧️",
    71: "🌨️",
    73: "❄️",
    75: "❄️",
    80: "🌧️",
    81: "🌧️",
    82: "⛈️",
    95: "⛈️",
    96: "⛈️",
    99: "⛈️",
  };
  const A: TVApp[] = [
    {
      n: "Music",
      bg: "linear-gradient(135deg,#ff6b81,#ff2d6f)",
      ic: '<svg viewBox="0 0 24 24"><path d="M19 3v12.5a3.5 3.5 0 1 1-2-3.16V6.3L10 7.7v10.8a3.5 3.5 0 1 1-2-3.16V5z"/></svg>',
      run(b) {
        b.innerHTML = `<form class="bar" role="search"><input class="q" type="search" name="q" inputmode="search" enterkeyhint="search" aria-label="Search songs, artists" placeholder="Search songs, artists"><button class="bt" type="submit">Search</button></form><div class="mus"><div class="list"></div></div>`;
        const L = getFrom(b, ".list");
        let musicQuery = 0;
        const go = async (v: string) => {
          const query = ++musicQuery;
          L.innerHTML = '<p class="msg">Searching…</p>';
          const id = ytId(v);
          const result = id ? [{ id, title: "Song", by: "" }] : await S(v, "m");
          if (!L.isConnected || query !== musicQuery) return;
          M.res = result;
          L.innerHTML = M.res.length
            ? M.res.map(item).join("")
            : '<p class="msg">No results. Try another title.</p>';
          mUI();
        };
        bindSearch(b, (query) => { if (query) void go(query); });
        on(L, ".li", (t) => {
          mPlay(Number(t.dataset.i), M.res);
          nvOpen();
        });
        M.res.length
          ? ((L.innerHTML = M.res.map(item).join("")), mUI())
          : go("top hits");
      },
    },
    {
      n: "YouTube",
      bg: "#fff",
      ic: '<svg viewBox="0 0 24 24" style="width:30%"><rect x="1" y="5" width="22" height="14" rx="4" fill="#f00"/><path d="M10 9v6l5-3z" fill="#fff"/></svg>',
      run(b) {
        b.innerHTML = `<form class="bar" role="search"><input class="q" type="search" name="q" inputmode="search" enterkeyhint="search" aria-label="Search YouTube or paste a link" placeholder="Search YouTube or paste a link"><button class="bt" type="submit">Search</button></form><div class="grid"></div>`;
        const G = getFrom(b, ".grid");
        let R: MediaItem[] = [];
        const watch = (id: string) => {
          b.querySelector(".pl")?.remove();
          player?.pauseVideo();
          rad.pause();
          const d = doc.createElement("div");
          d.className = "pl";
          d.innerHTML = `<button class="bt" data-back>‹ Back</button><iframe allowfullscreen allow="autoplay;encrypted-media;picture-in-picture;fullscreen" src="https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1"></iframe>`;
          on(d, "[data-back]", () => d.remove());
          b.appendChild(d);
        };
        let videoQuery = 0;
        const go = async (v: string) => {
          const query = ++videoQuery;
          const id = ytId(v);
          if (id) return watch(id);
          G.innerHTML = '<p class="msg">Searching…</p>';
          const result = await S(v);
          if (!G.isConnected || query !== videoQuery) return;
          R = result;
          G.innerHTML = R.length
            ? R.map(card).join("")
            : '<p class="msg">No results.</p>';
        };
        bindSearch(b, (query) => { if (query) void go(query); });
        on(G, ".card", (t) => {
          const result = R[Number(t.dataset.i)];
          if (result) watch(result.id);
        });
        go("trending today");
      },
    },
    {
      n: "Shorts",
      bg: "linear-gradient(135deg,#ff4e50,#c4002b)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" style="fill:none"><rect x="6" y="2" width="12" height="20" rx="4"/><path d="M10.5 9v6l4.5-3z" fill="#fff"/></svg>',
      run(b) {
        const T = [
          "Trending",
          "Funny",
          "Music",
          "Gaming",
          "Cats",
          "Science",
          "Sports",
          "Cooking",
        ];
        b.innerHTML = `<div class="chips">${T.map((t, i) => `<button class="bt${i ? "" : " on"}" data-t="${t}">${t}</button>`).join("")}</div><div class="feed" id="feed"></div><div class="nav"><button class="bt" aria-label="Previous short" data-s="-1">${IC.up}</button><button class="bt" aria-label="Next short" data-s="1">${IC.dn}</button></div>`;
        const F = getFrom(b, "#feed");
        let io: IntersectionObserver | undefined;
        let paused = false;
        let request = 0;
        const cmd = (fr: HTMLIFrameElement | null, f: string) =>
          fr?.contentWindow?.postMessage(
            JSON.stringify({ event: "command", func: f, args: [] }),
            "https://www.youtube.com",
          );
        const act = (s: HTMLElement) => {
          F.querySelectorAll("iframe").forEach((i) => i.remove());
          paused = false;
          const f = getFrom(s, ".fr"),
            id = s.dataset.id;
          f.insertAdjacentHTML(
            "afterbegin",
            `<iframe allow="autoplay;encrypted-media" src="https://www.youtube.com/embed/${id}?autoplay=1&controls=0&loop=1&playlist=${id}&playsinline=1&rel=0&modestbranding=1&enablejsapi=1"></iframe>`,
          );
        };
        const go = async (t: string) => {
          const current = ++request;
          io?.disconnect();
          F.innerHTML = '<p class="msg">Loading shorts…</p>';
          let r = await S((t == "Trending" ? "" : t + " ") + "#shorts");
          if (request !== current || !F.isConnected) return;
          const sh = r.filter(
            (x) => x.s || (x.d !== undefined && x.d > 0 && x.d <= 61),
          );
          r = sh;
          if (!r.length) {
            F.innerHTML =
              '<p class="msg">Couldn’t load shorts right now. Try another topic.</p>';
            return;
          }
          F.innerHTML = r
            .map(
              (x) =>
                `<section class="sh" data-id="${x.id}"><div class="fr" style="background-image:url(${art(x.id)})"><div class="sw"></div><div class="cap">${esc(x.title)}<br><small style="opacity:.7">${esc(x.by)}</small></div></div></section>`,
            )
            .join("");
          io && io.disconnect();
          io = new win.IntersectionObserver(
            (es) =>
              es.forEach(
                (e) => e.isIntersecting && act(e.target as HTMLElement),
              ),
            { root: F, threshold: 0.7 },
          );
          F.querySelectorAll(".sh").forEach((s) => io?.observe(s));
        };
        on(b, "[data-t]", (t) => {
          b.querySelectorAll("[data-t]").forEach((x) =>
            x.classList.toggle("on", x == t),
          );
          go(t.dataset.t ?? "Trending");
        });
        on(b, "[data-s]", (t) =>
          F.scrollBy({
            top: Number(t.dataset.s) * F.clientHeight,
            behavior: "smooth",
          }),
        );
        on(F, ".sw", (t) => {
          const fr = t.parentElement?.querySelector("iframe") ?? null;
          paused = !paused;
          cmd(fr, paused ? "pauseVideo" : "playVideo");
        });
        A[2].key = (d) =>
          F.scrollBy({ top: d * F.clientHeight, behavior: "smooth" });
        go("Trending");
        return () => {
          request++;
          io?.disconnect();
          delete A[2].key;
        };
      },
    },
    {
      n: "Radio",
      bg: "linear-gradient(135deg,#7f5af0,#3b2bb5)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" style="fill:none"><circle cx="12" cy="12" r="2.2" fill="#fff"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/></svg>',
      run(b) {
        b.innerHTML = `<form class="bar" role="search"><input class="q" type="search" name="q" inputmode="search" enterkeyhint="search" aria-label="Search stations (jazz, lofi, news…)" placeholder="Search stations (jazz, lofi, news…)"><button class="bt" type="submit">Search</button><button class="bt" type="button" data-stop>Stop</button></form><div class="grid"></div>`;
        const G = getFrom(b, ".grid");
        let R: RadioStation[] = [];
        const go = async (v: string) => {
          G.innerHTML = '<p class="msg">Tuning…</p>';
          try {
            R = (
              await jget<RadioStation[]>(
                "https://de1.api.radio-browser.info/json/stations/search?limit=36&hidebroken=true&order=clickcount&reverse=true&name=" +
                  encodeURIComponent(v),
              )
            ).filter((s) => s.url_resolved);
          } catch (e) {
            R = [];
          }
          G.innerHTML = R.length
            ? R.map(
                (s, i) =>
                  `<div class="card" data-i="${i}" style="padding:16px"><p style="padding:0">${esc(s.name)}<small>${esc(s.country || "")} ${esc((s.tags || "").split(",").slice(0, 2).join(" · "))}</small></p></div>`,
              ).join("")
            : '<p class="msg">No stations found.</p>';
        };
        bindSearch(b, go);
        on(b, "[data-stop]", () => {
          rad.pause();
          get("#bnp").textContent = "";
        });
        on(G, ".card", (t) => {
          const station = R[Number(t.dataset.i)];
          if (!station) return;
          player?.pauseVideo();
          rad.src = webUrl(station.url_resolved);
          rad
            .play()
            .then(() => {
              get("#bnp").textContent = "📻 " + station.name;
            })
            .catch(() => {
              G.insertAdjacentHTML(
                "afterbegin",
                '<p class="msg">This station could not be played.</p>',
              );
            });
        });
        go("lofi");
      },
    },
    {
      n: "Netflix",
      bg: "#fff",
      ic: '<b style="color:#e50914;letter-spacing:.02em">NETFLIX</b>',
      run(b) {
        b.innerHTML = `<div class="big"><b style="color:#e50914;font-size:clamp(40px,8vw,100px)">NETFLIX</b><p style="opacity:.7;max-width:420px">Netflix can’t be embedded inside another page, so it opens in its own tab.</p><a class="bt" style="background:#e50914;font-size:18px;padding:14px 30px" href="https://www.netflix.com" target="_blank" rel="noopener noreferrer">Open Netflix</a></div>`;
      },
    },
    {
      n: "Weather",
      bg: "linear-gradient(135deg,#4facfe,#2a62d6)",
      ic: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="4.5" fill="#ffd54a"/><path d="M7 19h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 12a3.5 3.5 0 0 0 1 7z"/></svg>',
      run(b) {
        b.innerHTML = `<form class="bar" role="search"><input class="q" type="search" name="q" inputmode="search" enterkeyhint="search" aria-label="Search a city" placeholder="Search a city"><button class="bt" type="submit">Go</button></form><div id="wx"></div>`;
        const o = getFrom(b, "#wx");
        const show = async (la: number, lo: number, name: string) => {
          o.innerHTML = '<p class="msg">Loading…</p>';
          try {
            const j = await jget<Forecast>(
                `https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`,
              ),
              c = j.current,
              d = j.daily;
            o.innerHTML = `<div class="big" style="margin-top:2vh"><div class="e">${WX[c.weather_code] || "🌡️"}</div><h1 style="font-size:clamp(50px,9vw,120px);font-weight:600">${Math.round(c.temperature_2m)}°</h1><div style="opacity:.75;font-size:22px">${esc(name)} · wind ${Math.round(c.wind_speed_10m)} km/h</div></div><div class="dl">${d.time.map((t, i) => `<div>${new Date(t + "T12:00").toLocaleDateString([], { weekday: "short" })}<span>${WX[d.weather_code[i]] || "🌡️"}</span>${Math.round(d.temperature_2m_max[i])}° <small style="opacity:.55">${Math.round(d.temperature_2m_min[i])}°</small></div>`).join("")}</div>`;
          } catch (e) {
            o.innerHTML = '<p class="msg">Weather unavailable.</p>';
          }
        };
        const find = async (query: string) => {
          if (!query) return;
          try {
            const r = (
              await jget<{ results?: City[] }>(
                "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
                  encodeURIComponent(query),
              )
            ).results?.[0];
            if (!r) throw new Error();
            show(r.latitude, r.longitude, r.name + ", " + (r.country || ""));
          } catch (e) {
            o.innerHTML = '<p class="msg">City not found.</p>';
          }
        };
        bindSearch(b, find);
        show(40.728, -73.716, "Bellerose, NY");
      },
    },
    {
      n: "Wikipedia",
      bg: "linear-gradient(135deg,#f5f5f5,#cfd3da)",
      ic: '<b style="color:#111;font-family:Georgia,serif;font-size:calc(var(--w)*.28)">W</b>',
      run(b) {
        b.innerHTML = `<div class="bar"><button class="bt">Another article →</button></div><div class="art" id="wk"></div>`;
        const o = getFrom(b, "#wk");
        const go = async () => {
          o.innerHTML = '<p class="msg">Fetching…</p>';
          try {
            const j = await jget<Article>(
              "https://en.wikipedia.org/api/rest_v1/page/random/summary",
            );
            o.innerHTML = `${j.originalimage ? `<img src="${esc(webUrl(j.originalimage.source))}">` : ""}<h2>${esc(j.title)}</h2><p>${esc(j.extract)}</p><p><a style="color:#9cf" target="_blank" rel="noopener noreferrer" href="${esc(webUrl(j.content_urls.desktop.page))}">Read on Wikipedia</a></p>`;
          } catch (e) {
            o.innerHTML = '<p class="msg">Unavailable.</p>';
          }
        };
        getFrom(b, ".bt").onclick = go;
        go();
      },
    },
    {
      n: "Space",
      bg: "linear-gradient(135deg,#1b1f4b,#0b0b1e)",
      ic: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.5" fill="#8fa8ff"/><ellipse cx="12" cy="12" rx="10.5" ry="3.2" fill="none" stroke="#fff" stroke-width="1.5" transform="rotate(-20 12 12)"/></svg>',
      run(b) {
        b.innerHTML =
          '<div class="art" id="sp"><p class="msg">Loading NASA picture of the day…</p></div>';
        jget<NasaImage>("https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY")
          .then((j) => {
            getFrom(b, "#sp").innerHTML =
              `${j.media_type == "video" ? `<iframe allowfullscreen referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" src="${esc(webUrl(j.url))}"></iframe>` : `<img src="${esc(webUrl(j.url))}">`}<h2>${esc(j.title)}</h2><p>${esc(j.explanation)}</p>`;
          })
          .catch(
            () =>
              (getFrom(b, "#sp").innerHTML =
                '<p class="msg">NASA is busy (demo key rate limit). Try again later.</p>'),
          );
      },
    },
    {
      n: "News",
      bg: "linear-gradient(135deg,#ff8a3d,#e8570f)",
      ic: '<b style="font-size:calc(var(--w)*.3)">Y</b>',
      run(b) {
        b.innerHTML = '<div id="nw"><p class="msg">Loading…</p></div>';
        const o = getFrom(b, "#nw");
        jget<number[]>("https://hacker-news.firebaseio.com/v0/topstories.json")
          .then((ids) =>
            Promise.all(
              ids
                .slice(0, 24)
                .map((i) =>
                  jget<NewsItem | null>(
                    `https://hacker-news.firebaseio.com/v0/item/${i}.json`,
                  ),
                ),
            ),
          )
          .then((a) => {
            o.innerHTML = a
              .flatMap((x) => (x?.title ? [x] : []))
              .map(
                (x) =>
                  `<a class="li" style="color:#fff;text-decoration:none" target="_blank" rel="noopener noreferrer" href="${esc(webUrl(x.url || "https://news.ycombinator.com/item?id=" + x.id))}"><div style="font-size:26px;width:50px;text-align:center;opacity:.7">${x.score}</div><div>${esc(x.title)}<small>${esc(x.by)} · ${x.descendants || 0} comments</small></div></a>`,
              )
              .join("");
          })
          .catch(() => (o.innerHTML = '<p class="msg">Unavailable.</p>'));
      },
    },
    {
      n: "Calculator",
      bg: "linear-gradient(135deg,#ff9f0a,#c76a00)",
      ic: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="3" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M8 7h8M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
      run(b) {
        const keys = ["C", "±", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "="];
        b.innerHTML = `<div class="calc"><div class="cd" id="cd">0</div><div class="ck">${keys.map((k) => `<button class="bt${"÷×−+=".includes(k) ? " op" : ""}${k == "0" ? " z" : ""}" data-k="${k}">${k}</button>`).join("")}</div></div>`;
        let cur = "0";
        let acc: number | null = null;
        let op = "";
        let fresh = true;
        const calc = (a: number, o: string, v: number) =>
          o == "+" ? a + v : o == "−" ? a - v : o == "×" ? a * v : o == "÷" ? (v ? a / v : NaN) : v;
        on(b, "[data-k]", (t) => {
          const k = t.dataset.k || "";
          if (k.length == 1 && k >= "0" && k <= "9") {
            cur = fresh || cur == "0" ? k : cur + k;
            fresh = false;
          } else if (k == ".") {
            if (fresh) {
              cur = "0.";
              fresh = false;
            } else if (!cur.includes(".")) cur += ".";
          } else if (k == "C") {
            cur = "0";
            acc = null;
            op = "";
            fresh = true;
          } else if (k == "±") cur = String(-Number(cur));
          else if (k == "%") cur = String(Number(cur) / 100);
          else {
            if (acc !== null && op && !fresh)
              cur = String(+calc(acc, op, Number(cur)).toPrecision(12));
            acc = Number(cur);
            op = k == "=" ? "" : k;
            fresh = true;
          }
          getFrom(b, "#cd").textContent =
            cur.length > 12 ? Number(cur).toPrecision(9) : cur;
        });
      },
    },
    {
      n: "Timer",
      bg: "linear-gradient(135deg,#30d158,#0a8f3c)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 13V9M9.5 3h5"/></svg>',
      run(b) {
        b.innerHTML = '<div class="tm"><div class="td" id="td">00:00.0</div><div class="tr"><button class="bt" data-t="go" id="tgo">Start</button><button class="bt" data-t="rs">Reset</button><button class="bt" data-t="sw">Stopwatch</button></div><h3>Countdown</h3><div class="tr"><button class="bt" data-m="1">1 min</button><button class="bt" data-m="5">5 min</button><button class="bt" data-m="10">10 min</button><button class="bt" data-m="30">30 min</button></div></div>';
        let mode: "sw" | "cd" = "sw";
        let running = false;
        let acc = 0;
        let t0 = 0;
        let total = 0;
        const val = () => acc + (running ? Date.now() - t0 : 0);
        const f = (ms: number) => {
          const s = Math.max(0, ms) / 1000;
          return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((s * 10) % 10)}`;
        };
        const paint = () => {
          if (mode == "cd" && running && val() >= total) {
            running = false;
            acc = total;
          }
          getFrom(b, "#td").textContent = f(mode == "sw" ? val() : total - val());
          getFrom(b, "#tgo").textContent = running ? "Pause" : acc ? "Resume" : "Start";
        };
        const go = () => {
          if (running) {
            acc += Date.now() - t0;
            running = false;
          } else {
            if (mode == "cd" && acc >= total) acc = 0;
            t0 = Date.now();
            running = true;
          }
          paint();
        };
        on(b, "[data-t]", (t) => {
          const k = t.dataset.t;
          if (k == "go") return go();
          running = false;
          acc = 0;
          if (k == "sw") mode = "sw";
          paint();
        });
        on(b, "[data-m]", (t) => {
          mode = "cd";
          total = Number(t.dataset.m) * 60000;
          running = false;
          acc = 0;
          go();
        });
        const id = win.setInterval(paint, 100);
        paint();
        return () => win.clearInterval(id);
      },
    },
    {
      n: "Tic-Tac-Toe",
      bg: "linear-gradient(135deg,#bf5af2,#6e2bb5)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>',
      run(b) {
        const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
        let bd: string[] = Array(9).fill("");
        let turn = "X";
        b.innerHTML = `<div class="tt"><h2 id="ttm">X's turn</h2><div class="ttg">${bd.map((_, i) => `<button class="ttc" data-ci="${i}"></button>`).join("")}</div><button class="bt" data-new>New game</button></div>`;
        const win3 = () => L.find(([x, y, z]) => bd[x] && bd[x] == bd[y] && bd[x] == bd[z]);
        const draw = () => {
          const w = win3();
          getFrom(b, "#ttm").textContent = w ? `${bd[w[0]]} wins!` : bd.every(Boolean) ? "Draw" : `${turn}'s turn`;
          b.querySelectorAll<HTMLElement>(".ttc").forEach((el, i) => {
            el.textContent = bd[i];
            el.classList.toggle("w", !!w && w.includes(i));
          });
        };
        on(b, "[data-ci]", (t) => {
          const i = Number(t.dataset.ci);
          if (bd[i] || win3()) return;
          bd[i] = turn;
          turn = turn == "X" ? "O" : "X";
          draw();
        });
        on(b, "[data-new]", () => {
          bd = Array(9).fill("");
          turn = "X";
          draw();
        });
      },
    },
    {
      n: "Memory",
      bg: "linear-gradient(135deg,#ff453a,#b3261e)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8"><rect x="3" y="4" width="8" height="10" rx="2"/><rect x="13" y="10" width="8" height="10" rx="2" fill="#fff" fill-opacity=".3"/></svg>',
      run(b) {
        const em = ["🎂", "🎈", "🎁", "🎉", "🍰", "💖", "🌟", "🎀"];
        const shuffle = () => [...em, ...em].sort(() => Math.random() - 0.5);
        let deck = shuffle();
        let open: number[] = [];
        const done = new Set<number>();
        let lock = false;
        let moves = 0;
        let tid = 0;
        b.innerHTML = `<div class="mm"><h2 id="mmm">Moves: 0</h2><div class="mmg">${deck.map((_, i) => `<button class="mmc" data-mi="${i}"></button>`).join("")}</div><button class="bt" data-mnew>New game</button></div>`;
        const paint = () =>
          b.querySelectorAll<HTMLElement>(".mmc").forEach((el, i) => {
            const show = open.includes(i) || done.has(i);
            el.textContent = show ? deck[i] : "";
            el.classList.toggle("up", show);
          });
        const status = (s: string) => (getFrom(b, "#mmm").textContent = s);
        on(b, "[data-mi]", (t) => {
          const i = Number(t.dataset.mi);
          if (lock || open.includes(i) || done.has(i)) return;
          open.push(i);
          paint();
          if (open.length < 2) return;
          moves++;
          status(`Moves: ${moves}`);
          const [x, y] = open;
          if (deck[x] == deck[y]) {
            done.add(x);
            done.add(y);
            open = [];
            paint();
            if (done.size == deck.length) status(`You won in ${moves} moves! 🎉`);
          } else {
            lock = true;
            tid = win.setTimeout(() => {
              open = [];
              lock = false;
              paint();
            }, 800);
          }
        });
        on(b, "[data-mnew]", () => {
          win.clearTimeout(tid);
          deck = shuffle();
          open = [];
          done.clear();
          lock = false;
          moves = 0;
          status("Moves: 0");
          paint();
        });
        return () => win.clearTimeout(tid);
      },
    },
    {
      n: "Maps",
      bg: "linear-gradient(135deg,#34c759,#0a84ff)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
      run(b) {
        b.innerHTML = '<form class="bar" role="search"><input class="q" type="search" name="q" aria-label="Search a place" placeholder="Search a place"><button class="bt" type="submit">Search</button></form><div class="art" id="mp"></div>';
        const view = (w: number, s: number, e: number, n: number, lat: number, lon: number) => {
          getFrom(b, "#mp").innerHTML = `<iframe style="max-height:62vh" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" src="https://www.openstreetmap.org/export/embed.html?bbox=${w},${s},${e},${n}&layer=mapnik&marker=${lat},${lon}"></iframe>`;
        };
        view(-73.75, 40.71, -73.68, 40.75, 40.728, -73.716);
        let id = 0;
        bindSearch(b, async (query) => {
          if (!query) return;
          const my = ++id;
          type Hit = { lat: string; lon: string; boundingbox: string[] };
          try {
            const [hit] = await jget<Hit[]>(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`);
            if (my != id || !b.isConnected) return;
            if (!hit) return void (getFrom(b, "#mp").innerHTML = '<p class="msg">Place not found.</p>');
            const [s, n, w, e] = hit.boundingbox.map(Number);
            view(w, s, e, n, Number(hit.lat), Number(hit.lon));
          } catch {
            if (my == id && b.isConnected) getFrom(b, "#mp").innerHTML = '<p class="msg">Maps unavailable. Try again.</p>';
          }
        });
      },
    },
    {
      n: "Twitch",
      bg: "linear-gradient(135deg,#9146ff,#5a1fd1)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><path d="M5 3h15v11l-4 4h-4l-3 3v-3H5z"/><path d="M12 8v4M16 8v4" stroke-linecap="round"/></svg>',
      run(b) {
        b.innerHTML = '<form class="bar" role="search"><input class="q" type="search" name="q" aria-label="Twitch channel" placeholder="Twitch channel name"><button class="bt" type="submit">Watch</button></form><div class="chips"><button class="bt" data-ch="monstercat">monstercat</button><button class="bt" data-ch="chillhopmusic">chillhopmusic</button><button class="bt" data-ch="gamesdonequick">gamesdonequick</button></div><div class="art" id="tw"></div>';
        let host = "bbgshah.github.io";
        try {
          host = win.parent.location.hostname || win.location.hostname || host;
        } catch {
          host = win.location.hostname || host;
        }
        const watch = (ch: string) => {
          const name = ch.replace(/[^\w]/g, "");
          if (!name) return;
          getFrom(b, "#tw").innerHTML = `<iframe style="max-height:58vh" allowfullscreen allow="autoplay;fullscreen" src="https://player.twitch.tv/?channel=${name}&parent=${encodeURIComponent(host)}&muted=false"></iframe>`;
        };
        bindSearch(b, watch);
        on(b, "[data-ch]", (t) => watch(t.dataset.ch || ""));
        return () => {
          getFrom(b, "#tw").innerHTML = "";
        };
      },
    },
    {
      n: "Markets",
      bg: "linear-gradient(135deg,#ffd60a,#ff9f0a)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/></svg>',
      run(b) {
        b.innerHTML = '<h2 style="margin-bottom:16px">Markets</h2><div id="fin"><p class="msg">Loading…</p></div>';
        type Px = Record<string, { usd: number; usd_24h_change: number }>;
        const names: Record<string, string> = { bitcoin: "Bitcoin", ethereum: "Ethereum", solana: "Solana", dogecoin: "Dogecoin" };
        Promise.allSettled([
          jget<Px>("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,dogecoin&vs_currencies=usd&include_24hr_change=true"),
          jget<{ rates: Record<string, number> }>("https://open.er-api.com/v6/latest/USD"),
        ]).then(([cr, fx]) => {
          if (!b.isConnected) return;
          let html = "";
          if (cr.status == "fulfilled")
            html += Object.entries(cr.value).map(([k, v]) => `<div class="fr"><span>${esc(names[k] ?? k)}</span><span>$${v.usd.toLocaleString()} <small class="${v.usd_24h_change >= 0 ? "fup" : "fdn"}">${v.usd_24h_change >= 0 ? "▲" : "▼"} ${Math.abs(v.usd_24h_change).toFixed(2)}%</small></span></div>`).join("");
          if (fx.status == "fulfilled")
            html += '<h3 style="margin:18px 0 10px;opacity:.7">1 USD =</h3>' + ["EUR", "GBP", "JPY", "INR", "CAD", "AUD"].map((k) => `<div class="fr"><span>${k}</span><span>${(fx.value.rates[k] ?? 0).toFixed(k == "JPY" ? 2 : 3)}</span></div>`).join("");
          getFrom(b, "#fin").innerHTML = html || '<p class="msg">Market data unavailable. Try again later.</p>';
        });
      },
    },
    {
      n: "Pets",
      bg: "linear-gradient(135deg,#ff7eb3,#ff5e62)",
      ic: '<svg viewBox="0 0 24 24" fill="#fff"><circle cx="7" cy="9" r="2"/><circle cx="12" cy="6.5" r="2"/><circle cx="17" cy="9" r="2"/><path d="M12 11c-3 0-5.5 3.2-5.5 5.4 0 1.7 1.4 2.3 2.8 2.3 1 0 1.6-.4 2.7-.4s1.7.4 2.7.4c1.4 0 2.8-.6 2.8-2.3C17.5 14.2 15 11 12 11z"/></svg>',
      run(b) {
        b.innerHTML = '<div class="chips"><button class="bt" data-p="dog">🐶 Dog</button><button class="bt" data-p="cat">🐱 Cat</button><button class="bt" data-p="next">Another</button></div><div class="art" id="pt"><p class="msg">Loading…</p></div>';
        let kind: "dog" | "cat" = "dog";
        let id = 0;
        const load = async () => {
          const my = ++id;
          getFrom(b, "#pt").innerHTML = '<p class="msg">Loading…</p>';
          try {
            const url = kind == "dog"
              ? (await jget<{ message: string }>("https://dog.ceo/api/breeds/image/random")).message
              : (await jget<{ url: string }[]>("https://api.thecatapi.com/v1/images/search"))[0].url;
            if (my == id && b.isConnected) getFrom(b, "#pt").innerHTML = `<img style="max-height:58vh" alt="" src="${esc(webUrl(url))}">`;
          } catch {
            if (my == id && b.isConnected) getFrom(b, "#pt").innerHTML = '<p class="msg">Could not load a picture. Try again.</p>';
          }
        };
        on(b, "[data-p]", (t) => {
          const k = t.dataset.p;
          if (k == "dog" || k == "cat") kind = k;
          void load();
        });
        void load();
      },
    },
    {
      n: "Jokes",
      bg: "linear-gradient(135deg,#64d2ff,#0a84ff)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2M9 9.5h.01M15 9.5h.01"/></svg>',
      run(b) {
        b.innerHTML = '<div class="big" id="jk"><p class="msg">Loading…</p></div>';
        type Joke = { setup: string; punchline: string };
        let id = 0;
        const next = async () => {
          const my = ++id;
          try {
            const j = await jget<Joke>("https://official-joke-api.appspot.com/random_joke");
            if (my != id || !b.isConnected) return;
            getFrom(b, "#jk").innerHTML = `<h2 style="font-size:clamp(22px,3.6vw,44px);max-width:780px">${esc(j.setup)}</h2><p id="jp" style="font-size:clamp(20px,3vw,38px);opacity:0;transition:opacity .5s">${esc(j.punchline)}</p><div class="tr"><button class="bt" data-j="show">Reveal</button><button class="bt" data-j="next">Next joke</button></div>`;
          } catch {
            if (my == id && b.isConnected) getFrom(b, "#jk").innerHTML = '<p class="msg">No jokes right now. Try again.</p>';
          }
        };
        on(b, "[data-j]", (t) => {
          if (t.dataset.j == "next") void next();
          else $("#jp")?.style.setProperty("opacity", "1");
        });
        void next();
      },
    },
    {
      n: "Photos",
      bg: "linear-gradient(135deg,#5ac8fa,#af52de)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/></svg>',
      run(b) {
        b.innerHTML = '<div class="art"><img id="ph" alt="" style="max-height:58vh"></div><div class="tr"><button class="bt" data-s="-1">‹ Prev</button><button class="bt" data-s="1">Next ›</button></div>';
        let n = Math.floor(Math.random() * 1000);
        const show = () => {
          getFrom<HTMLImageElement>(b, "#ph").src = `https://picsum.photos/seed/tv${n}/1280/720`;
        };
        const step = (d: number) => {
          n += d;
          show();
        };
        on(b, "[data-s]", (t) => {
          step(Number(t.dataset.s));
          win.clearInterval(id);
          id = win.setInterval(() => step(1), 7000);
        });
        let id = win.setInterval(() => step(1), 7000);
        show();
        return () => win.clearInterval(id);
      },
    },
    {
      n: "Settings",
      bg: "linear-gradient(135deg,#8e9aaf,#4a5568)",
      ic: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-dasharray="3.2 2.6"/></svg>',
      run(b) {
        b.innerHTML = `<h2 style="margin-bottom:20px">Wallpaper</h2><div class="sw2">${PAL.map((p, i) => `<div data-w="${i}" class="${i == wpi ? "on" : ""}" style="background:linear-gradient(135deg,${p[1]},${p[2]},${p[3]},${p[4]})">${p[0]}</div>`).join("")}</div>`;
        on(b, "[data-w]", (t) => {
          setWp(Number(t.dataset.w));
          b.querySelectorAll("[data-w]").forEach((x) =>
            x.classList.toggle("on", x == t),
          );
        });
      },
    },
  ];
  /* ---------- home ---------- */
  const home = get("#home");
  const pan = get("#pan");
  const app = get("#app");
  const COLS = 5;
  let fr = 0,
    fc = 0,
    full = false,
    swiped = false;
  let cur: number | null = null;
  let closing = false;
  let cleanupApp: (() => void) | undefined;
  const rows = Array.from({ length: Math.ceil(A.length / COLS) }, (_, r) => {
    const d = doc.createElement("div");
    d.className = "row";
    pan.appendChild(d);
    return d;
  });
  const tiles = A.map((a, i) => {
    const t = doc.createElement("button");
    t.type = "button";
    t.className = "t";
    t.style.cssText = `background:${a.bg};--i:${i}`;
    t.innerHTML = a.ic + `<span class="n">${a.n}</span>`;
    rows[(i / COLS) | 0].appendChild(t);
    t.onfocus = () => {
      if (cur === null && !full) foc((i / COLS) | 0, i % COLS);
    };
    t.onpointerenter = (e) =>
      e.pointerType == "mouse" && cur == null && foc((i / COLS) | 0, i % COLS);
    t.onpointermove = (e) => {
      if (e.pointerType != "mouse" || cur != null) return;
      const r = t.getBoundingClientRect(),
        x = (e.clientX - r.left) / r.width,
        y = (e.clientY - r.top) / r.height;
      t.style.setProperty("--ry", (x - 0.5) * 14 + "deg");
      t.style.setProperty("--rx", (0.5 - y) * 14 + "deg");
      t.style.setProperty("--mx", x * 100 + "%");
      t.style.setProperty("--my", y * 100 + "%");
    };
    t.onpointerleave = () => {
      t.style.setProperty("--rx", "0deg");
      t.style.setProperty("--ry", "0deg");
    };
    t.onclick = () => !swiped && open(i);
    return t;
  });
  function foc(r: number, c: number) {
    fr = r;
    fc = c;
    tiles.forEach((t, i) => t.classList.toggle("f", i == r * COLS + c));
    rows.forEach((x, i) => x.classList.toggle("d", i != r));
    rows.forEach((x, i) => x.classList.toggle("h", Math.abs(i - r) > 1));
    doc.body.classList.toggle("lo", r > 0);
    const step = rows[1].offsetTop - rows[0].offsetTop,
      t = tiles[r * COLS + c],
      mid = win.innerWidth / 2 - (t.offsetLeft + t.offsetWidth / 2),
      end = tiles[r * COLS + COLS - 1],
      pad = win.innerWidth * 0.04,
      hi = pad - tiles[r * COLS].offsetLeft,
      lo = win.innerWidth - pad - (end.offsetLeft + end.offsetWidth),
      tx = lo < hi ? Math.max(lo, Math.min(hi, mid)) : 0;
    pan.style.transform = `translate(${tx}px,${-r * step}px)`;
  }
  function setFull(v: boolean) {
    if (cur != null) return;
    full = v;
    doc.body.classList.toggle("full", v);
    home.inert = v;
    if (interactive)
      (v ? get("#bh") : tiles[fr * COLS + fc]).focus({ preventScroll: true });
  }
  function open(i: number) {
    if (cur != null) return;
    foc((i / COLS) | 0, i % COLS);
    cur = i;
    const t = tiles[i],
      r = t.getBoundingClientRect(),
      a = A[i];
    app.style.cssText = `display:block;background:${a.bg};left:0;top:0;width:100vw;height:100vh`;
    app.className = "";
    app.innerHTML = `<div class="ic">${a.ic}</div><div class="body"></div>`;
    doc.body.classList.add("app");
    home.inert = true;
    cleanupApp = a.run(get("#app .body")) || undefined;
    app.animate(
      [
        {
          left: r.left + "px",
          top: r.top + "px",
          width: r.width + "px",
          height: r.height + "px",
          borderRadius: win.getComputedStyle(t).borderRadius,
        },
        {
          left: 0,
          top: 0,
          width: "100vw",
          height: "100vh",
          borderRadius: "0px",
        },
      ],
      { duration: 640, easing: "cubic-bezier(.2,.85,.2,1)" },
    );
    win.requestAnimationFrame(() => {
      if (!closing && cur === i) app.classList.add("on");
    });
  }
  function close() {
    if (cur == null || closing) return;
    closing = true;
    cleanupApp?.();
    cleanupApp = undefined;
    app.querySelectorAll("iframe").forEach((frame) => frame.remove());
    const i = cur,
      t = tiles[i];
    app.classList.remove("on");
    doc.body.classList.remove("app");
    const go = () => {
      const r = t.getBoundingClientRect(),
        an = app.animate(
          [
            {
              left: 0,
              top: 0,
              width: "100vw",
              height: "100vh",
              borderRadius: "0px",
            },
            {
              left: r.left + "px",
              top: r.top + "px",
              width: r.width + "px",
              height: r.height + "px",
              borderRadius: win.getComputedStyle(t).borderRadius,
            },
          ],
          {
            duration: 520,
            easing: "cubic-bezier(.5,0,.2,1)",
            fill: "forwards",
          },
        );
      an.onfinish = () => {
        app.style.display = "none";
        app.innerHTML = "";
        an.cancel();
        cur = null;
        closing = false;
        home.inert = false;
        if (interactive) t.focus({ preventScroll: true });
      };
    };
    setTimeout(go, 230);
  }
  get("#x").onclick = close;
  const vert = (direction: number) => {
    if (cur !== null) return;
    if (direction < 0 && !full) {
      if (fr > 0) foc(fr - 1, fc);
      else setFull(true);
    } else if (direction > 0) {
      if (full) setFull(false);
      else if (fr < rows.length - 1) foc(fr + 1, fc);
    }
  };
  const horiz = (d: number) => {
    if (cur != null || full) return;
    foc(fr, Math.max(0, Math.min(COLS - 1, fc + d)));
  };
  win.addEventListener("keydown", (e) => {
    const k = e.key,
      ae = doc.activeElement;
    if (k == "Escape" || (k == "Backspace" && ae?.tagName != "INPUT")) {
      e.preventDefault();
      if (cur != null) close();
      else if (full) setFull(false);
      else if (k === "Escape") options.exit();
      return;
    }
    if (cur != null) {
      if (
        ae?.tagName != "INPUT" &&
        (k == "ArrowUp" || k == "ArrowDown") &&
        A[cur].key
      ) {
        e.preventDefault();
        A[cur].key?.(k == "ArrowUp" ? -1 : 1);
      }
      return;
    }
    if (k == "ArrowUp") {
      e.preventDefault();
      vert(-1);
    } else if (k == "ArrowDown") {
      e.preventDefault();
      vert(1);
    } else if (k == "ArrowLeft") horiz(-1);
    else if (k == "ArrowRight") horiz(1);
    else if (k == "Enter" && !full) {
      e.preventDefault();
      open(fr * COLS + fc);
    }
  });
  let px: number | null = null,
    py = 0,
    wl = 0;
  win.addEventListener("pointerdown", (e) => {
    px = e.clientX;
    py = e.clientY;
    swiped = false;
  });
  win.addEventListener("pointerup", (e) => {
    if (cur != null || px == null) return;
    const dx = e.clientX - px,
      dy = e.clientY - py;
    px = null;
    if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) {
      swiped = true;
      vert(dy < 0 ? 1 : -1);
    } else if (Math.abs(dx) > 60 && e.pointerType != "mouse") {
      swiped = true;
      horiz(dx < 0 ? 1 : -1);
    }
    setTimeout(() => (swiped = false), 250);
  });
  win.addEventListener(
    "wheel",
    (e) => {
      if (cur != null || Date.now() - wl < 700 || Math.abs(e.deltaY) < 20)
        return;
      wl = Date.now();
      vert(e.deltaY);
    },
    { passive: true },
  );
  get("#hint").onclick = () => setFull(true);
  get("#bh").onclick = () => setFull(false);
  get("#big").style.pointerEvents = "none";
  win.addEventListener("resize", () => foc(fr, fc));
  function tick() {
    const d = new Date();
    get("#clk").textContent = get("#bt").textContent = d.toLocaleTimeString(
      [],
      { hour: "numeric", minute: "2-digit" },
    );
    get("#bd").textContent = d.toLocaleDateString([], {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  }
  tick();
  win.setInterval(tick, 1000);
  foc(0, 0);

  return {
    setState(power: boolean, shown: boolean, enabled: boolean) {
      if (powered && !power) {
        player?.pauseVideo();
        rad.pause();
        requestedSong = undefined;
        if (cur !== null) close();
      }
      visible = shown;
      powered = power;
      if (
        interactive &&
        !enabled &&
        cur !== null &&
        (A[cur].n === "YouTube" || A[cur].n === "Shorts")
      )
        close();
      if (interactive !== enabled) {
        interactive = enabled;
        if (enabled) {
          doc.body.tabIndex = -1;
          doc.body.focus({ preventScroll: true });
        } else (doc.activeElement as HTMLElement | null)?.blur();
      }
    },
    setVolume(value: number) {
      if (volume === value) return;
      volume = value;
      rad.volume = value;
      if (playerReady) player?.setVolume(value * 100);
    },
    info() {
      const track = M.q[M.i];
      return track
        ? {
            pl: powered && playing(),
            title: track.title,
            by: track.by,
            art: art(track.id),
          }
        : null;
    },
    pp: toggleMusic,
    next: mNext,
    prev: () => mNext(-1),
    search: (query: string) => S(query, "m"),
    play(item: MediaItem) {
      if (ytId(item.id) !== item.id) return;
      mPlay(0, [item]);
    },
  };
}

/** Attach the HTML compositor to the four corners of the room's TV plane. */
export function createTVOS(
  layer: HTMLElement,
  screen: Mesh<PlaneGeometry>,
  options: TVOptions,
) {
  const frame = document.createElement("iframe");
  frame.title = "Living-room TV";
  frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  frame.width = String(screenWidth);
  frame.height = String(screenHeight);
  frame.tabIndex = -1;
  frame.inert = true;

  let ui: ReturnType<typeof mountTV> | undefined;
  let powered = false;
  let visible = false;
  let interactive = false;
  let gain = 1;
  frame.addEventListener(
    "load",
    () => {
      ui = mountTV(frame, options);
      ui.setState(powered, visible, interactive);
      ui.setVolume(gain);
    },
    { once: true },
  );
  frame.srcdoc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Living-room TV</title><style>${styles}</style></head><body>${markup}</body></html>`;
  layer.append(frame);

  const clip = new Matrix4();
  const origin = new Vector4();
  const right = new Vector4();
  const bottom = new Vector4();
  const { width, height } = screen.geometry.parameters;

  function project(camera: Camera) {
    // The CSS matrix uses clip-space w as its perspective divisor, just like WebGL.
    screen.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    clip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(screen.matrixWorld);
    origin.set(-width / 2, height / 2, 0, 1).applyMatrix4(clip);
    right.set(width / screenWidth, 0, 0, 0).applyMatrix4(clip);
    bottom.set(0, -height / screenHeight, 0, 0).applyMatrix4(clip);
    const minW =
      origin.w +
      Math.min(0, right.w * screenWidth) +
      Math.min(0, bottom.w * screenHeight);
    if (minW <= 0.1) return false;
    const corners = [
      [0, 0],
      [screenWidth, 0],
      [0, screenHeight],
      [screenWidth, screenHeight],
    ];
    const x = corners.map(
      ([u, v]) =>
        (origin.x + u * right.x + v * bottom.x) /
        (origin.w + u * right.w + v * bottom.w),
    );
    const y = corners.map(
      ([u, v]) =>
        (origin.y + u * right.y + v * bottom.y) /
        (origin.w + u * right.w + v * bottom.w),
    );
    if (
      Math.min(...x) >= 1 ||
      Math.max(...x) <= -1 ||
      Math.min(...y) >= 1 ||
      Math.max(...y) <= -1
    )
      return false;
    const halfWidth = layer.clientWidth / 2;
    const halfHeight = layer.clientHeight / 2;
    const column = (point: Vector4) => [
      ((point.x + point.w) * halfWidth) / origin.w,
      ((point.w - point.y) * halfHeight) / origin.w,
      0,
      point.w / origin.w,
    ];
    frame.style.transform = `matrix3d(${[...column(right), ...column(bottom), 0, 0, 1, 0, ...column(origin)].join(",")})`;
    return true;
  }

  return {
    update(camera: Camera, power: boolean, inFront: boolean) {
      powered = power;
      visible = power && inFront && project(camera);
      const nextInteractive = power && inFront;
      if (interactive !== nextInteractive) {
        interactive = nextInteractive;
        frame.inert = !interactive;
        frame.tabIndex = interactive ? 0 : -1;
        frame.classList.toggle("interactive", interactive);
      }
      frame.style.visibility = visible ? "visible" : "hidden";
      ui?.setState(powered, visible, interactive);
    },
    setVolume(value: number) {
      gain = value;
      ui?.setVolume(value);
    },
    info: () => ui?.info() ?? null,
    pp: () => ui?.pp(),
    next: () => ui?.next(),
    prev: () => ui?.prev(),
    search: (query: string) => ui?.search(query) ?? Promise.resolve([]),
    play(item: MediaItem) {
      if (!ui) return;
      if (!powered) {
        options.powerOn();
        powered = true;
        ui.setState(true, visible, interactive);
      }
      ui.play(item);
    },
  };
}
