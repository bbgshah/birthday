/// <reference types="vite/client" />
import { Camera, Matrix4, Mesh, Raycaster, Vector3, Vector4 } from "three";
import type { Material, Object3D, PlaneGeometry } from "three";
import styles from "./tvos.css?inline";
import { isMobileScreen } from "./video-render";
import type { Ctx, TVApp, YouTubePlayer, YouTubeAPI, TVWindow, TVOptions, MediaItem, RadioStation } from "./tvos/types";
import { webUrl } from "./tvos/types";
import weatherApp from "./tvos/apps/weather";
import wikipediaApp from "./tvos/apps/wikipedia";
import spaceApp from "./tvos/apps/space";
import newsApp from "./tvos/apps/news";
import calculatorApp from "./tvos/apps/calculator";
import timerApp from "./tvos/apps/timer";
import tictactoeApp from "./tvos/apps/tictactoe";
import memoryApp from "./tvos/apps/memory";
import mapsApp from "./tvos/apps/maps";
import twitchApp from "./tvos/apps/twitch";
import marketsApp from "./tvos/apps/markets";
import petsApp from "./tvos/apps/pets";
import jokesApp from "./tvos/apps/jokes";
import photosApp from "./tvos/apps/photos";

const screenWidth = 1120;
const screenHeight = 630;

const markup = `<canvas id="wp"></canvas><div id="shade"></div>
<div id="home">
 <div id="exw"></div>
 <button id="hint" type="button"><svg viewBox="0 0 34 14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l14-8 14 8"/></svg>Browse all apps</button>
 <div id="clk"></div>
 <div id="dock"><div id="pan"></div></div>
</div>
<div id="big"><div id="bt"></div><div id="bd"></div><div id="bnp"></div></div><button id="bh" type="button">Back to apps</button>
<div id="app"></div>
<button id="x" aria-label="Close app"><svg viewBox="0 0 20 20" fill="none"><path d="M3 3l14 14M17 3L3 17"/></svg></button>
<div class="music-player" aria-hidden="true"><div id="ytp"></div></div>`;

function mountTV(frame: HTMLIFrameElement) {
  const doc = frame.contentDocument!;
  (window as any).SyncTVDoc = doc;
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
  let videoFrame: HTMLIFrameElement | null = null;
  let watchVideo: ((id: string) => void) | undefined;
  const videoId = () => (videoFrame?.isConnected && videoFrame.src.match(/embed\/([\w-]{11})/)?.[1]) || '';
  (window as any).SyncTV = {
    get: videoId,
    frame: () => videoId() ? videoFrame : null,
    // Returns false while the YouTube app is still being brought up.
    set: (id: string) => {
      if (videoId() === id) return;
      if (!id) { videoFrame?.parentElement?.remove(); videoFrame = null; return; }
      const i = A.findIndex(a => a.n === 'YouTube');
      if (cur !== i) { if (cur == null) open(i); else close(); return false; }
      watchVideo?.(id);
    },
  };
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
  const nearInterval = 1000 / (isMobileScreen(win.navigator) ? 60 : 120);
  let frameInterval = nearInterval; // far from the TV the wallpaper only needs a slow drift
  let wallpaperFrame: number | undefined;
  let lastPaint: number | undefined;
  let nextPaint = 0;

  function paintWallpaper(t: number) {
    wallpaperFrame = win.requestAnimationFrame(paintWallpaper);
    // Retain the frame budget across callbacks so timestamp rounding at
    // 60/120 Hz doesn't turn a single late frame into a sustained half rate.
    const due = t + 0.25 - nextPaint;
    if (due < 0) return;
    nextPaint = lastPaint === undefined ? t + frameInterval :
      nextPaint + (Math.floor(due / frameInterval) + 1) * frameInterval;
    const elapsed = lastPaint === undefined ? frameInterval : t - lastPaint;
    lastPaint = t;
    const blend = 1 - Math.pow(0.92, elapsed / (1000 / 30));
    cc.forEach((c, i) =>
      c.forEach((v, j) => (c[j] += (tc[i][j] - v) * blend)),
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

  function syncWallpaper() {
    const active = visible && !doc.hidden &&
      !doc.body.classList.contains("app") && !$("#nv");
    if (active) {
      wallpaperFrame ??= win.requestAnimationFrame(paintWallpaper);
    } else if (wallpaperFrame !== undefined) {
      win.cancelAnimationFrame(wallpaperFrame);
      wallpaperFrame = undefined;
      lastPaint = undefined;
      nextPaint = 0;
    }
  }
  doc.addEventListener("visibilitychange", syncWallpaper);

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
  /* ---------- music engine (YouTube IFrame, ported from l1.ts) ---------- */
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
  function nvClose(instant?: boolean) {
    win.clearTimeout(nvTimer);
    win.clearInterval(nvTick);
    nvId = "";
    const el = $("#nv") as HTMLElement | null;
    if (!el) return;
    const remove = () => {
      el.remove();
      syncWallpaper();
    };
    if (instant === true || (el as any)._out) { if (instant === true) remove(); return; }
    (el as any)._out = 1;
    el.style.pointerEvents = "none";
    const e = "cubic-bezier(.3,0,.2,1)";
    el.querySelector(".nvm")?.animate([{ transform: getComputedStyle(el.querySelector(".nvm")!).transform, opacity: 1 }, { transform: "translate3d(0,3vh,0) scale(.9)", opacity: 0 }], { duration: 260, easing: e, fill: "forwards" });
    el.querySelector(".nvc")?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" });
    const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: "ease-out", fill: "forwards" });
    a.onfinish = remove;
    win.setTimeout(remove, 450);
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
      syncWallpaper();
      d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
      d.querySelector(".nvcov")?.animate([{ opacity: 0, transform: "translate3d(0,5vh,0) scale(.88)" }, { opacity: 1, transform: "none" }], { duration: 560, easing: "cubic-bezier(.2,.9,.25,1)" });
      d.querySelector(".nvl")?.animate([{ opacity: 0, transform: "translate3d(0,3vh,0)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: 60, easing: "cubic-bezier(.2,.9,.25,1)", fill: "backwards" });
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
      const pf = get("#nvpf"), pt = get("#nvpt"), c0 = get("#nvc0"), c1 = get("#nvc1");
      nvTick = win.setInterval(() => {
        if (doc.hidden) return;
        if (!$("#nv") || !$(".mus")) return nvClose(true);
        if (!playerReady || !player) return;
        const cur = (player as any).getCurrentTime?.() || 0;
        const dur = (player as any).getDuration?.() || 0;
        if (!dur) return;
        const pct = `${(cur / dur) * 100}%`;
        pf.style.width = pct;
        pt.style.left = pct;
        c0.style.left = pct;
        c0.textContent = fmt(cur);
        c1.textContent = `-${fmt(Math.max(0, dur - cur))}`;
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
  const ctx: Ctx = { doc, win, $, get, getFrom, esc, on, bindSearch, jget };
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
          d.innerHTML = `<button class="bt" data-back>‹ Back</button><iframe allowfullscreen allow="autoplay;encrypted-media;picture-in-picture;fullscreen" src="https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1&enablejsapi=1"></iframe>`;
          videoFrame = d.querySelector("iframe");
          on(d, "[data-back]", () => {
            videoFrame = null;
            d.remove();
          });
          b.appendChild(d);
        };
        watchVideo = watch;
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
    weatherApp(ctx),
    wikipediaApp(ctx),
    spaceApp(ctx),
    newsApp(ctx),
    calculatorApp(ctx),
    timerApp(ctx),
    tictactoeApp(ctx),
    memoryApp(ctx),
    mapsApp(ctx),
    twitchApp(ctx),
    marketsApp(ctx),
    petsApp(ctx),
    jokesApp(ctx),
    photosApp(ctx),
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
  const COLS = 6;
  let fr = 0,
    fc = 0,
    full = false,
    ex = false,
    swiped = false;
  let cur: number | null = null;
  let closing = false;
  let cleanupApp: (() => void) | undefined;
  const rows = Array.from({ length: Math.ceil(A.length / COLS) }, () => {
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
    t.innerHTML = a.ic + (i < COLS ? "" : `<span class="n">${a.n}</span>`);
    if (i < COLS) t.setAttribute("aria-label", a.n);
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
    if (ex) return;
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
  let exTimer = 0;
  function fitEx() {
    // 1:1 with the tvOS home grid (1676 px wide reference): tile top of row 0 sits at 86 px.
    const S = win.innerWidth / 1676,
      dock = get("#dock"),
      ty = 86 * S - (dock.offsetTop + rows[0].offsetTop + tiles[0].offsetTop);
    pan.style.transform = `translate(0px,${ty}px)`;
  }
  function setEx(v: boolean) {
    if (cur != null || full || ex === v) return;
    ex = v;
    win.clearTimeout(exTimer);
    doc.body.classList.toggle("ex", v);
    if (v) {
      doc.body.classList.add("exc");
      fitEx();
    } else {
      rows.forEach((r) => (r.style.transform = ""));
      foc(fr, fc);
      exTimer = win.setTimeout(() => doc.body.classList.remove("exc"), 800);
    }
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
    syncWallpaper();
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
    videoFrame = null;
    app.querySelectorAll("iframe").forEach((frame) => frame.remove());
    const i = cur,
      t = tiles[i];
    app.classList.remove("on");
    doc.body.classList.remove("app");
    syncWallpaper();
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
  const vert = (direction: number, swipe = false) => {
    if (cur !== null) return;
    if (ex) {
      if (direction < 0) {
        if (swipe || fr == 0) setEx(false);
        else foc(fr - 1, fc);
      } else if (!swipe && fr < rows.length - 1) foc(fr + 1, fc);
      return;
    }
    if (direction < 0 && !full) {
      if (fr > 0) foc(fr - 1, fc);
      else setFull(true);
    } else if (direction > 0) {
      if (full) setFull(false);
      else if (swipe || fr == rows.length - 1) setEx(true);
      else foc(fr + 1, fc);
    }
  };
  const horiz = (d: number) => {
    if (cur != null || full) return;
    foc(fr, Math.max(0, Math.min(COLS - 1, fc + d)));
  };
  win.addEventListener("keydown", (e) => {
    if (!interactive || e.defaultPrevented) return;
    const k = e.key;
    const editing = doc.activeElement?.matches("input, textarea, select, [contenteditable]");
    if (k === "Escape" || (k === "Backspace" && !editing)) {
      e.preventDefault();
      if (cur != null) close();
      else if (full) setFull(false);
      else if (ex) setEx(false);
      else if (k === "Escape") {
        (doc.activeElement as HTMLElement | null)?.blur();
        frame.blur();
      }
      return;
    }
    if (cur != null) {
      if (!editing && (k === "ArrowUp" || k === "ArrowDown")) {
        const direction = k === "ArrowUp" ? -1 : 1;
        const navigate = A[cur].key;
        e.preventDefault();
        if (navigate) navigate(direction);
        else get("#app .body").scrollBy({ top: direction * 48, behavior: "smooth" });
      }
      return;
    }
    if (editing) return;
    if (k == "ArrowUp") {
      e.preventDefault();
      vert(-1);
    } else if (k == "ArrowDown") {
      e.preventDefault();
      vert(1);
    } else if (k === "ArrowLeft" || k === "ArrowRight") {
      e.preventDefault();
      horiz(k === "ArrowLeft" ? -1 : 1);
    } else if (k === "Enter" && !full && !doc.activeElement?.matches("button:not(.t)")) {
      e.preventDefault();
      open(fr * COLS + fc);
    }
  });
  let px: number | null = null,
    py = 0;
  let wheelDelta = 0;
  let lastWheel = -Infinity;
  let lastWheelStep = -Infinity;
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
      vert(dy < 0 ? 1 : -1, true);
    } else if (Math.abs(dx) > 60 && e.pointerType != "mouse") {
      swiped = true;
      horiz(dx < 0 ? 1 : -1);
    }
    setTimeout(() => (swiped = false), 250);
  });
  win.addEventListener(
    "wheel",
    (e) => {
      if (!interactive || cur != null || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? win.innerHeight : 1;
      const dy = e.deltaY * scale;
      if (!dy) return;
      const now = win.performance.now();
      if (now - lastWheel > 180 || Math.sign(wheelDelta) !== Math.sign(dy)) wheelDelta = 0;
      lastWheel = now;
      wheelDelta += dy;
      if (Math.abs(wheelDelta) < 36 || now - lastWheelStep < 330) return;
      lastWheelStep = now;
      vert(Math.sign(wheelDelta));
      wheelDelta = 0;
    },
    { passive: true },
  );
  get("#hint").onclick = () => setEx(true);
  get("#dock").addEventListener("click", (e) => {
    if (ex && !swiped && !(e.target as HTMLElement).closest(".t")) setEx(false);
  });
  get("#bh").onclick = () => setFull(false);
  win.addEventListener("resize", () => (ex ? fitEx() : foc(fr, fc)));
  const tf = new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" });
  const df = new Intl.DateTimeFormat([], { weekday: "long", month: "long", day: "numeric" });
  const clkEl = get("#clk"), btEl = get("#bt"), bdEl = get("#bd");
  let lastT = "";
  function tick() {
    if (doc.hidden) return;
    const d = new Date(), s = tf.format(d);
    if (s === lastT) return;
    lastT = s;
    clkEl.textContent = btEl.textContent = s;
    bdEl.textContent = df.format(d);
  }
  let clockTimer: number | undefined;
  function syncClock() {
    if (visible && !doc.hidden) {
      if (clockTimer === undefined) {
        tick();
        clockTimer = win.setInterval(tick, 5000);
      }
    } else {
      win.clearInterval(clockTimer);
      clockTimer = undefined;
    }
  }
  doc.addEventListener("visibilitychange", syncClock);
  foc(0, 0);

  return {
    setState(power: boolean, shown: boolean, enabled: boolean, near = true) {
      const interval = near ? nearInterval : 1000 / 15;
      if (interval !== frameInterval) { frameInterval = interval; nextPaint = 0; }
      if (powered && !power) {
        player?.pauseVideo();
        rad.pause();
        requestedSong = undefined;
        if (cur !== null) close();
      }
      if (visible !== shown) {
        visible = shown;
        doc.body.classList.toggle("visible", shown);
        syncWallpaper();
        syncClock();
      }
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
        if (!enabled) {
          (doc.activeElement as HTMLElement | null)?.blur();
          frame.blur();
          wheelDelta = 0;
        }
      }
    },
    setVolume(value: number) {
      if (volume === value) return;
      volume = value;
      rad.volume = value;
      if (playerReady) player?.setVolume(value * 100);
    },
    hasVideo: () => visible && !!videoFrame?.isConnected,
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
  let nearTv = true;
  let gain = 1;
  frame.addEventListener(
    "load",
    () => {
      ui = mountTV(frame);
      ui.setState(powered, visible, interactive, nearTv);
      ui.setVolume(gain);
    },
    { once: true },
  );
  frame.srcdoc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Living-room TV</title><style>${styles}</style></head><body>${markup}</body></html>`;
  // The box is what moves on screen, so the HDR layer can sit over the frame from this document.
  const box = document.createElement("div");
  box.className = "tvbox";
  box.style.width = `${screenWidth}px`;
  box.style.height = `${screenHeight}px`;
  box.append(frame);
  layer.append(box);

  const clip = new Matrix4();
  const previousClip = new Matrix4();
  let previousWidth = -1, previousHeight = -1, projected = false;
  const origin = new Vector4();
  const right = new Vector4();
  const bottom = new Vector4();
  let { width, height } = screen.geometry.parameters;
  const cornerU = [0, screenWidth, 0, screenWidth];
  const cornerV = [0, 0, screenHeight, screenHeight];

  // The overlay is DOM, so it always paints over WebGL. Hide it while solid scenery sits between the camera and the
  // screen (rays to nine points on the screen) so it never draws over other assets. Only small props near the screen
  // can block it: the big merged meshes (walls and auditorium) are left out because testing every one of their
  // triangles each check dropped the frame rate whenever the TV was in view. The check also skips while the camera is still.
  const ray = new Raycaster();
  const blockersOrigin = new Vector3(Infinity, Infinity, Infinity);
  const rayTo = new Vector3(), rayFrom = new Vector3(), rayDir = new Vector3(), tmp = new Vector3();
  const lastView = new Matrix4();
  const hits: ReturnType<Raycaster["intersectObjects"]> = [];
  const spots: [number, number][] = [[0, 0], [-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4], [0, -.45], [0, .45], [-.46, 0], [.46, 0]];
  let blockers: Mesh[] = [], blockersAt = -1e9, checkedAt = -1e9, occluded = false;
  const solid = (m: Material | Material[]) => (Array.isArray(m) ? m : [m]).some(x => x.visible && x.colorWrite && x.depthWrite && !(x.transparent && x.opacity < .95));
  const shownInScene = (o: Object3D | null) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  function collectBlockers() {
    blockers = [];
    screen.getWorldPosition(blockersOrigin);
    options.scene!.traverseVisible(o => {
      const m = o as Mesh;
      if (!m.isMesh || m === screen || !m.material || !solid(m.material)) return;
      const g = m.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const r = g.boundingSphere!.radius * m.matrixWorld.getMaxScaleOnAxis();
      if (r > 3) return;
      tmp.copy(g.boundingSphere!.center).applyMatrix4(m.matrixWorld);
      if (tmp.distanceTo(blockersOrigin) - r < 8) blockers.push(m);
    });
  }
  function blocked(camera: Camera, now: number) {
    if (!options.scene) return false;
    // Ignore the tiny breathing motion when deciding how often to cast rays.
    const current = camera.matrixWorld.elements, previous = lastView.elements;
    const translation = Math.hypot(current[12] - previous[12], current[13] - previous[13], current[14] - previous[14]);
    const rotation = Math.hypot(current[8] - previous[8], current[9] - previous[9], current[10] - previous[10]);
    const still = translation < .025 && rotation < .012;
    screen.getWorldPosition(rayTo);
    const relocated = blockersOrigin.distanceToSquared(rayTo) > .01;
    if (!relocated && now - checkedAt < (still ? 600 : 120)) return occluded;
    checkedAt = now;
    lastView.copy(camera.matrixWorld);
    if (relocated || now - blockersAt > 3000) {
      blockersAt = now;
      collectBlockers();
    }
    screen.updateWorldMatrix(true, false);
    camera.getWorldPosition(rayFrom);
    const needed = occluded ? 2 : 3;
    let count = 0;
    for (let i = 0; i < spots.length && count + spots.length - i >= needed; i++) {
      const [u, v] = spots[i];
      rayTo.set(u * width, v * height, 0).applyMatrix4(screen.matrixWorld);
      rayDir.subVectors(rayTo, rayFrom);
      const dist = rayDir.length();
      ray.set(rayFrom, rayDir.divideScalar(dist || 1));
      ray.near = .1;
      ray.far = dist - .12;
      hits.length = 0;
      ray.intersectObjects(blockers, false, hits);
      if (hits.some(hit => shownInScene(hit.object)) && ++count === needed) return (occluded = true);
    }
    return (occluded = false);
  }

  function project(camera: Camera) {
    // The CSS matrix uses clip-space w as its perspective divisor, just like WebGL.
    screen.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    clip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(screen.matrixWorld);
    const layerWidth = layer.clientWidth;
    const layerHeight = layer.clientHeight;
    if (layerWidth === previousWidth && layerHeight === previousHeight && clip.equals(previousClip)) return projected;
    previousWidth = layerWidth;
    previousHeight = layerHeight;
    previousClip.copy(clip);
    projected = false;
    origin.set(-width / 2, height / 2, 0, 1).applyMatrix4(clip);
    right.set(width / screenWidth, 0, 0, 0).applyMatrix4(clip);
    bottom.set(0, -height / screenHeight, 0, 0).applyMatrix4(clip);
    const minW =
      origin.w +
      Math.min(0, right.w * screenWidth) +
      Math.min(0, bottom.w * screenHeight);
    if (minW <= 0.1) return false;
    // Plain loop instead of per-frame arrays: this runs on every camera move while the TV is up.
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < 4; i++) {
      const u = cornerU[i], v = cornerV[i];
      const w = origin.w + u * right.w + v * bottom.w;
      const px = (origin.x + u * right.x + v * bottom.x) / w;
      const py = (origin.y + u * right.y + v * bottom.y) / w;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    if (minX >= 1 || maxX <= -1 || minY >= 1 || maxY <= -1) return false;
    const halfWidth = layerWidth / 2;
    const halfHeight = layerHeight / 2;
    const column = (point: Vector4) =>
      `${((point.x + point.w) * halfWidth) / origin.w},${((point.w - point.y) * halfHeight) / origin.w},0,${point.w / origin.w}`;
    box.style.transform = `matrix3d(${column(right)},${column(bottom)},0,0,1,0,${column(origin)})`;
    projected = true;
    return projected;
  }

  return {
    // One OS, several screens: point it at whichever screen the player is in front of.
    setScreen(next: Mesh<PlaneGeometry>) {
      if (next === screen) return;
      screen = next;
      ({ width, height } = next.geometry.parameters);
      previousWidth = -1;
      projected = false;
    },
    update(camera: Camera, power: boolean, inFront: boolean, cursorFree: boolean, isNear = true) {
      const shown = power && inFront && project(camera) && !blocked(camera, performance.now());
      if (visible !== shown) box.style.visibility = shown ? "visible" : "hidden";
      const nextInteractive = shown && cursorFree && isNear;
      if (powered === power && visible === shown && interactive === nextInteractive && nearTv === isNear) return;
      nearTv = isNear;
      powered = power;
      visible = shown;
      if (interactive !== nextInteractive) {
        interactive = nextInteractive;
        frame.inert = !interactive;
        frame.tabIndex = interactive ? 0 : -1;
        frame.classList.toggle("interactive", interactive);
      }
      ui?.setState(powered, visible, interactive, nearTv);
    },
    setVolume(value: number) {
      gain = value;
      ui?.setVolume(value);
    },
    hasVideo: () => ui?.hasVideo() ?? false,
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
        ui.setState(true, visible, interactive, nearTv);
      }
      ui.play(item);
    },
  };
}
