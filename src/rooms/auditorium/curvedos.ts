import * as THREE from "three";

// Match the panel's 18:8 aspect ratio so canvas UI and video share its UV mapping.
const WIDTH = 1440, HEIGHT = 640;
const PROVIDERS = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://api.piped.private.coffee",
];

const INVIDIOUS = ["https://inv.nadeko.net", "https://yewtu.be"];

export function youtubeId(input: string) {
  const value = input.trim();
  const valid = (id: string | null) => id && /^[\w-]{11}$/.test(id) ? id : null;
  if (valid(value)) return value;
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.hostname === "youtu.be") return valid(url.pathname.split("/")[1]);
    if (!["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) return null;
    const [, route, id] = url.pathname.split("/");
    return route === "watch" ? valid(url.searchParams.get("v")) :
      ["shorts", "live", "embed"].includes(route) ? valid(id) : null;
  } catch {
    return null;
  }
}

type Stream = { url: string; videoOnly?: boolean; mimeType?: string; height?: number };
type InvidiousStream = { url: string; type: string; qualityLabel?: string };
type SearchResult = { id: string; title: string; author: string };

async function searchYouTube(query: string, signal: AbortSignal) {
  const q = encodeURIComponent(query);
  const sources = [
    ...PROVIDERS.map(base => ({ url: `${base}/search?filter=videos&q=${q}`, piped: true })),
    ...INVIDIOUS.map(base => ({
      url: `${base}/api/v1/search?type=video&q=${q}`, piped: false,
    })),
  ];
  return Promise.any(sources.map(async ({ url, piped }) => {
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) });
    if (!response.ok) throw new Error("Search provider unavailable");
    const data = await response.json();
    const items: { url?: string; videoId?: string; title?: string; uploaderName?: string; author?: string }[] =
      piped ? data.items ?? [] : data;
    const results = new Map<string, SearchResult>();
    for (const item of items) {
      const id = youtubeId(piped ? item.url?.replace(/^\/watch/, "https://www.youtube.com/watch") ?? "" : item.videoId ?? "");
      if (id && item.title && !results.has(id)) {
        results.set(id, { id, title: item.title, author: item.uploaderName ?? item.author ?? "" });
      }
    }
    if (!results.size) throw new Error("No results");
    return [...results.values()].slice(0, 5);
  }));
}

type Button = { x: number; y: number; width: number; action: () => void };

export function createCurvedOS(panel: THREE.Mesh, off: THREE.Material, { toggle }: { toggle?: () => void }) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.repeat.x = -1;
  texture.offset.x = 1;
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, toneMapped: false });

  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.playsInline = true;
  video.preload = "auto";

  const ray = new THREE.Raycaster();
  const aim = new THREE.Vector2();
  const buttons: Button[] = [];
  let camera: THREE.Camera;
  let active = false, locked = false, dirty = true, fill = true;
  let ready = false, resume = false, lastDraw = -Infinity;
  let status = "", title = "";
  let request: AbortController | undefined;
  let results: SearchResult[] = [];
  let localURL: string | undefined;

  function stop() {
    request?.abort();
    request = undefined;
    ready = resume = false;
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (localURL) { URL.revokeObjectURL(localURL); localURL = undefined; }
    dirty = true;
  }

  function play() {
    void video.play().catch(() => { dirty = true; });
  }

  function loadMedia(url: string, signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(fail, 9000);
      function cleanup() {
        clearTimeout(timeout);
        signal.removeEventListener("abort", fail);
        video.removeEventListener("loadeddata", loaded);
        video.removeEventListener("canplay", loaded);
        video.removeEventListener("error", fail);
      }
      function loaded() { cleanup(); resolve(); }
      function fail() { cleanup(); reject(new Error("Video could not load")); }
      if (signal.aborted) { fail(); return; }
      signal.addEventListener("abort", fail, { once: true });
      video.addEventListener("loadeddata", loaded, { once: true });
      video.addEventListener("canplay", loaded, { once: true });
      video.addEventListener("error", fail, { once: true });
      video.src = url;
      video.load();
    });
  }

  async function load(id: string) {
    stop();
    results = [];
    const controller = new AbortController();
    request = controller;
    status = "Loading YouTube video…";
    dirty = true;
    const sources = [
      ...PROVIDERS.map(base => ({ base, piped: true })),
      ...INVIDIOUS.map(base => ({ base, piped: false })),
    ];
    const attempts = sources.map(async ({ base, piped }) => {
      const path = piped ? `/streams/${id}` : `/api/v1/videos/${id}?local=true`;
      const response = await fetch(base + path, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(7000)]),
      });
      if (!response.ok) throw new Error("Stream unavailable");
      const data = await response.json() as {
        title?: string; videoStreams?: Stream[]; formatStreams?: InvidiousStream[];
        hls?: string; hlsUrl?: string;
      };
      const candidates: Stream[] = piped
        ? (data.videoStreams ?? []).filter(stream => stream.videoOnly !== true)
        : (data.formatStreams ?? []).map(stream => ({
            url: stream.url, mimeType: stream.type, height: parseInt(stream.qualityLabel ?? "", 10) || undefined,
          }));
      const hls = piped ? data.hls : data.hlsUrl;
      if (hls) candidates.push({ url: hls, mimeType: "application/vnd.apple.mpegurl" });
      const streams = candidates.flatMap(stream => {
        if (!stream.url || !stream.mimeType ||
          !(video.canPlayType(stream.mimeType) || video.canPlayType(stream.mimeType.split(";")[0]))) return [];
        try {
          const url = new URL(stream.url, base);
          return url.protocol === "https:" ? [{ ...stream, url: url.href }] : [];
        } catch {
          return [];
        }
      }).sort((a, b) => Math.abs(720 - (a.height ?? 720)) - Math.abs(720 - (b.height ?? 720)));
      if (!streams.length) throw new Error("No compatible stream");
      return { title: data.title, streams };
    });

    // Start with the first usable metadata response, then try the other providers if its media fails.
    const jobs = attempts.map((attempt, index) =>
      attempt.then(result => ({ index, result }), () => ({ index, result: null })));
    const pending = new Set(jobs);
    while (pending.size && !controller.signal.aborted) {
      const { index, result } = await Promise.race(pending);
      pending.delete(jobs[index]);
      if (!result || controller.signal.aborted) continue;
      for (const stream of result.streams.slice(0, 2)) {
        try {
          await loadMedia(stream.url, controller.signal);
          if (controller.signal.aborted) return;
          title = result.title ?? "YouTube";
          status = "";
          ready = dirty = true;
          if (active) play();
          return;
        } catch {
          if (controller.signal.aborted) return;
        }
      }
    }
    if (controller.signal.aborted) return;
    stop();
    status = "YouTube providers could not supply playable media. You can open a video file.";
  }

  function chooseFile() {
    document.exitPointerLock?.();
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "video/*";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      stop();
      results = [];
      const controller = new AbortController();
      request = controller;
      localURL = URL.createObjectURL(file);
      status = "Loading video file…";
      try {
        await loadMedia(localURL, controller.signal);
        if (controller.signal.aborted) return;
        title = file.name;
        status = "";
        ready = dirty = true;
        if (active) play();
      } catch {
        if (controller.signal.aborted) return;
        stop();
        status = "This file could not play. Try an MP4 video.";
      }
    }, { once: true });
    input.click();
  }

  async function chooseSearch() {
    document.exitPointerLock?.();
    const query = window.prompt("Search YouTube")?.trim();
    if (!query) return;
    stop();
    results = [];
    status = "Searching YouTube…";
    const controller = new AbortController();
    request = controller;
    try {
      const matches = await searchYouTube(query, controller.signal);
      if (controller.signal.aborted) return;
      results = matches;
      status = "YouTube results";
    } catch {
      if (controller.signal.aborted) return;
      status = "No results available. Try another search or paste a video link.";
    }
    controller.abort();
    request = undefined;
    dirty = true;
  }

  function chooseVideo() {
    document.exitPointerLock?.();
    const input = window.prompt("Paste a YouTube video link or ID");
    if (input === null) return;
    const id = youtubeId(input);
    if (id) void load(id);
    else {
      status = "Enter a YouTube video link or an 11-character video ID.";
      dirty = true;
    }
  }

  function label(text: string, x: number, y: number, size: number, color = "#fff", maxWidth = WIDTH - x - 48) {
    context.font = `600 ${size}px system-ui, sans-serif`;
    context.fillStyle = color;
    context.fillText(text, x, y, maxWidth);
  }

  function button(text: string, x: number, y: number, width: number, action: () => void) {
    context.fillStyle = "#242e42";
    context.fillRect(x, y, width, 54);
    label(text, x + 16, y + 35, 22, "#fff", width - 32);
    buttons.push({ x, y, width, action });
  }

  function draw() {
    buttons.length = 0;
    context.fillStyle = "#080d17";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    if (ready && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      const scale = (fill ? Math.max : Math.min)(WIDTH / video.videoWidth, HEIGHT / video.videoHeight);
      const w = video.videoWidth * scale, h = video.videoHeight * scale;
      context.drawImage(video, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
      context.fillStyle = "rgba(0,0,0,.72)";
      context.fillRect(0, HEIGHT - 124, WIDTH, 124);
      label(status || title, 36, HEIGHT - 91, 22);
      button(video.paused ? "Play" : "Pause", 36, HEIGHT - 70, 104, () => video.paused ? play() : video.pause());
      button("−10 s", 154, HEIGHT - 70, 99, () => { video.currentTime = Math.max(0, video.currentTime - 10); });
      button("+10 s", 267, HEIGHT - 70, 99, () => {
        if (Number.isFinite(video.duration)) video.currentTime = Math.min(video.duration, video.currentTime + 10);
      });
      button(fill ? "Fit video" : "Fill screen", 380, HEIGHT - 70, 138, () => { fill = !fill; });
      button("Search YouTube", 532, HEIGHT - 70, 195, chooseSearch);
      button("Open YouTube link", 741, HEIGHT - 70, 234, chooseVideo);
    } else {
      const gradient = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
      gradient.addColorStop(0, "#101c30");
      gradient.addColorStop(1, "#080d17");
      context.fillStyle = gradient;
      context.fillRect(0, 0, WIDTH, HEIGHT);
      label("Audi Screen 1", 96, results.length ? 102 : 218, results.length ? 58 : 96);
      if (results.length) {
        label(status, 96, 158, 25, "#d3deef");
        results.forEach(({ id, title, author }, index) => {
          const y = 181 + 70 * index;
          button(title, 96, y, 870, () => void load(id));
          label(author, 990, y + 35, 19, "#d3deef");
        });
      } else {
        label(status || "Play a YouTube video on the cinema screen.", 96, 276, 34, "#d3deef");
      }
      const actionsY = results.length ? 550 : 306;
      button("Search YouTube", (WIDTH - 195) / 2, actionsY, 195, chooseSearch);
      button("Open YouTube link", (WIDTH - 195) / 2 + 211, actionsY, 234, chooseVideo);
      button("Open video file", (WIDTH - 195) / 2 - 196, actionsY, 180, chooseFile);
    }
    button("Power off", WIDTH - 158, ready ? HEIGHT - 70 : 44, 138, () => toggle?.());
    texture.needsUpdate = true;
  }

  function buttonAt(event: PointerEvent) {
    const bounds = document.querySelector("#gl")?.getBoundingClientRect();
    if (!bounds?.width || !bounds.height) return;
    aim.set(locked ? 0 : 2 * (event.clientX - bounds.left) / bounds.width - 1,
      locked ? 0 : 1 - 2 * (event.clientY - bounds.top) / bounds.height);
    ray.setFromCamera(aim, camera);
    const uv = ray.intersectObject(panel)[0]?.uv;
    if (!uv) return;
    const x = (1 - uv.x) * WIDTH, y = (1 - uv.y) * HEIGHT;
    return buttons.find(b => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + 54);
  }

  let down: { id: number; x: number; y: number } | undefined;
  addEventListener("pointerdown", event => {
    if (!active || event.button !== 0 || !(event.target instanceof Element) ||
      !event.target.closest("#stage") || !buttonAt(event)) return;
    down = { id: event.pointerId, x: event.clientX, y: event.clientY };
    // A TV control takes priority over room movement and pointer capture.
    event.stopPropagation();
  }, true);
  addEventListener("pointerup", event => {
    if (!down || down.id !== event.pointerId) return;
    const start = down;
    down = undefined;
    event.stopPropagation();
    if (!active || (!locked && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10)) return;
    const button = buttonAt(event);
    if (button) { button.action(); dirty = true; }
  }, true);
  addEventListener("pointercancel", () => { down = undefined; });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !video.paused) {
      resume = true;
      video.pause();
      active = false;
    }
  });
  for (const event of ["play", "pause", "ended", "seeked"]) {
    video.addEventListener(event, () => { dirty = true; });
  }
  video.addEventListener("error", () => {
    if (!ready) return;
    stop();
    status = "Playback stopped. Open the link again or try another video.";
  });

  return {
    on: false,
    setVolume(volume: number) { video.volume = Math.max(0, Math.min(1, volume)); },
    update(nextCamera: THREE.Camera, power: boolean, inFront: boolean, lock: boolean, now: number) {
      camera = nextCamera;
      locked = lock;
      const wasActive = active;
      active = power && inFront && !document.hidden;
      if (!power) {
        if (this.on) { stop(); status = ""; results = []; panel.material = off; }
        this.on = false;
        return;
      }
      this.on = true;
      panel.material = material;
      if (wasActive && !active) {
        resume = !video.paused;
        video.pause();
      }
      if (!active) return;
      if (!wasActive && resume) { resume = false; play(); }
      if (!dirty && (!ready || video.paused || now - lastDraw < 1000 / 30)) return;
      lastDraw = now;
      dirty = false;
      draw();
    },
  };
}
