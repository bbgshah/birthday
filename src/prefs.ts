// @ts-nocheck
// Onboarding extras shown after the Display Format screen:
//   s6 (phones only): detected browser / platform / device
//   s7: Graphics + Audio & Video tabs with per-platform options (iPhone / Android / PC)
const $ = (s) => document.querySelector(s);
const ua = navigator.userAgent;
const iosDev = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const andDev = /Android/.test(ua);
const plat = iosDev ? "ios" : andDev ? "and" : "pc";
const PN = { ios: /iPad/.test(ua) || (navigator.maxTouchPoints > 1 && !/iPhone/.test(ua)) ? "iPad" : "iPhone", and: "Android", pc: "PC" };
// Layout height that includes the area under Safari's toolbars (100lvh); falls back to innerHeight.
let lvp;
window.LVH = () => { try { if (!lvp) { lvp = document.createElement("div"); lvp.style.cssText = "position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none"; document.documentElement.appendChild(lvp); } return Math.max(innerHeight, lvp.offsetHeight || 0); } catch (e) { return innerHeight; } };
const GK = "birthday-gfx5", AK = "birthday-av2";

const GDEF = { q: "ultra", res: "2", an: "16", fps: "0", meter: 0, drs: 0, rt: 1, rtm: "hw", pt: 0, hdrx: 0 };
const ADEF = { vol: "100", sfx: 1, amb: 1, spatial: 1, vq: "auto", hdrb: 0, capt: 0, hap: 1, silent: 0, p3: 0, lowlat: 1, surr: "auto", sr: "48", hrtf: 0 };
let G, A, tab = "g";
const load = (k, d) => { try { return Object.assign({}, d, JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return Object.assign({}, d); } };
A = load(AK, ADEF); A.plat = plat; window.AV = A;
let hl;
window.HAP = () => { try { if (!A.hap || plat === "pc") return; if (navigator.vibrate) { navigator.vibrate(12); return; } if (iosDev) { if (!hl) { hl = document.createElement("label"); hl.style.cssText = "position:fixed;left:-99px;top:0;opacity:0;pointer-events:none"; hl.innerHTML = '<input type="checkbox" switch>'; document.body.appendChild(hl); } hl.click(); } } catch (e) {} };

const BAT = { fps: "60", drs: 1, res: "1.5" }, BATOFF = { fps: "0", drs: 0, res: "2" };
const isBat = () => G.fps === "60" && G.drs && G.res === "1.5";
const gt = (k, title, sub) => ({ t: "tog", title, sub, on: () => !!G[k], set: { [k]: 1 }, unset: { [k]: 0 } });
const GFX = [
  { h: "Graphics" },
  { t: "seg", k: "q", title: "Quality preset", sub: "Detail, lighting and effects", ch: [["low", "Low"], ["med", "Medium"], ["high", "High"], ["ultra", "Ultra"]] },
  { t: "seg", k: "res", title: "Render resolution", ch: [["auto", "Auto"], ["1", "1×"], ["1.5", "1.5×"], ["2", "2×"]] },
  { t: "seg", k: "an", title: "Texture filtering", sub: "Anisotropic", ch: [["2", "2×"], ["4", "4×"], ["8", "8×"], ["16", "16×"]] },
  { t: "seg", k: "fps", title: "Frame rate limit", ch: [["30", "30"], ["60", "60"], ["0", "Max"]] },
  gt("drs", "Dynamic Resolution", "Keeps the frame rate stable"),
  gt("rt", "Ray Tracing", "Realistic reflections and shadows"),
  gt("meter", "FPS counter", "Shows frames per second"),
  { h: "iPhone", p: "ios" },
  { p: "ios", t: "tog", title: "ProMotion 120 Hz", sub: "Smoother motion on Pro iPhones", on: () => G.fps === "120", set: { fps: "120" }, unset: { fps: "60" } },
  { p: "ios", t: "tog", title: "Battery friendly", sub: "60 fps, Dynamic Resolution, 1.5× render", on: isBat, set: BAT, unset: BATOFF },
  { p: "ios", t: "tog", title: "Crisp native resolution", sub: "Renders at 3× on Super Retina screens", on: () => G.res === "3", set: { res: "3" }, unset: { res: "2" } },
  { p: "ios", t: "tog", title: "Run cooler", sub: "Turns off Ray Tracing to reduce heat in Safari", on: () => !G.rt, set: { rt: 0, pt: 0 }, unset: { rt: 1 } },
  { h: "Android", p: "and" },
  { p: "and", t: "tog", title: "Battery saver", sub: "60 fps, Dynamic Resolution, 1.5× render", on: isBat, set: BAT, unset: BATOFF },
  { p: "and", t: "tog", title: "Thermal guard", sub: "Lowers resolution automatically when the phone heats up", on: () => !!G.drs, set: { drs: 1 }, unset: { drs: 0 } },
  { p: "and", t: "tog", title: "Cap at 60 fps", sub: "Steadier on 90 / 120 Hz screens", on: () => G.fps === "60", set: { fps: "60" }, unset: { fps: "0" } },
  { p: "and", t: "tog", title: "Lower texture memory", sub: "4× filtering for phones with less RAM", on: () => G.an === "4", set: { an: "4" }, unset: { an: "16" } },
  { h: "PC", p: "pc" },
  { p: "pc", t: "tog", title: "Path Tracing", sub: "Highest quality lighting. Needs a strong GPU", on: () => !!G.pt, set: { pt: 1, rt: 1 }, unset: { pt: 0 } },
  { p: "pc", t: "tog", title: "Uncapped frame rate", sub: "Runs as fast as your display allows", on: () => G.fps === "0", set: { fps: "0" }, unset: { fps: "60" } },
  { p: "pc", t: "tog", title: "Native 3× resolution", sub: "For 4K and high-DPI monitors", on: () => G.res === "3", set: { res: "3" }, unset: { res: "2" } },
];
const at = (k, title, sub) => ({ t: "tog", k, title, sub, on: () => !!A[k], set: { [k]: 1 }, unset: { [k]: 0 }, store: "a" });
const AVO = [
  { h: "Audio & Video" },
  { t: "seg", k: "vol", store: "a", title: "Room volume", sub: "Master level for room sounds", ch: [["50", "50%"], ["80", "80%"], ["100", "100%"]] },
  { ...at("sfx", "Sound effects", "Room, lamp, drawer and TV sounds") },
  { ...at("amb", "Ambient room sound", "Soft night atmosphere outside") },
  { ...at("spatial", "Spatial audio", "3D positioned sound around the room") },
  { t: "seg", k: "vq", store: "a", title: "TV video quality", sub: "Requested from the player", ch: [["auto", "Auto"], ["720", "720p"], ["1080", "1080p"], ["max", "Max"]] },
  { ...at("hdrb", "HDR highlight boost", "Brighter TV screen on HDR displays") },
  { ...at("capt", "Captions", "Show captions on TV videos when available") },
  { h: "iPhone", p: "ios" },
  { p: "ios", ...at("hap", "Haptic feedback", "Taptic Engine tap when you touch objects") },
  { p: "ios", ...at("silent", "Play over silent switch", "Keep sound on when the ringer is muted") },
  { p: "ios", ...at("p3", "Vivid colors (Display P3)", "Richer colors on iPhone screens") },
  { h: "Android", p: "and" },
  { p: "and", ...at("lowlat", "Low-latency audio", "Faster sound response") },
  { p: "and", ...at("hap", "Vibration feedback", "Short vibration when you touch objects") },
  { p: "and", ...at("p3", "Vivid colors (Display P3)", "Richer colors on wide-gamut screens") },
  { h: "PC", p: "pc" },
  { p: "pc", t: "seg", k: "surr", store: "a", title: "Speaker layout", sub: "Auto follows your Dolby choice", ch: [["auto", "Auto"], ["stereo", "Stereo"], ["5.1", "5.1"], ["7.1", "7.1"]] },
  { p: "pc", t: "seg", k: "sr", store: "a", title: "Sample rate", ch: [["44", "44.1 kHz"], ["48", "48 kHz"], ["96", "96 kHz"]] },
  { p: "pc", ...at("hrtf", "Headphone virtualization", "Surround-style 3D sound on headphones") },
];

function row(o, i) {
  if (o.h) return o.h && (!o.p || o.p === plat) ? '<div class="obh">' + (o.p === "ios" ? PN.ios : o.h) + (o.p ? " options" : "") + "</div>" : "";
  if (o.p && o.p !== plat) return "";
  const S = o.store === "a" ? A : G;
  if (o.t === "seg") return '<div class="obr v"><span><b>' + o.title + "</b>" + (o.sub ? "<small>" + o.sub + "</small>" : "") + '</span><div class="obs">' + o.ch.map((c) => '<button data-i="' + i + '" data-v="' + c[0] + '"' + (String(S[o.k]) === c[0] ? ' class="on"' : "") + ">" + c[1] + "</button>").join("") + "</div></div>";
  return '<button class="obr" data-i="' + i + '"><span><b>' + o.title + "</b>" + (o.sub ? "<small>" + o.sub + "</small>" : "") + '</span><i class="obsw' + (o.on() ? " on" : "") + '"></i></button>';
}
const DEFS = () => (tab === "g" ? GFX : AVO);
function render() {
  const d = DEFS();
  $("#obb").innerHTML = d.map(row).join("");
  document.querySelectorAll("#obt button").forEach((b) => b.classList.toggle("on", b.dataset.t === tab));
}
function persist() {
  if (!G.rt) G.pt = 0;
  try { localStorage.setItem(GK, JSON.stringify(G)); localStorage.setItem(AK, JSON.stringify(A)); } catch (e) {}
  window.AV = A;
}
function build() {
  if ($("#s7")) return;
  const app = $("#app");
  const s7 = document.createElement("section");
  s7.className = "scr"; s7.id = "s7";
  s7.innerHTML = '<h1>Graphics &amp; Sound</h1><div class="dev">Detected device: ' + PN[plat] + '</div><div class="sub">These settings are tuned for ' + ({ ios: "iOS", and: "Android", pc: "PC" })[plat] + ' platform, you can always change these settings in Home Hub.</div>' +
    '<div class="obw"><div class="obt" id="obt"><button data-t="g">Graphics</button><button data-t="a">Audio &amp; Video</button></div><div class="obb" id="obb"></div></div>';
  app.appendChild(s7);
  $("#obt").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { tab = b.dataset.t; render(); } });
  $("#obb").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const o = DEFS()[+b.dataset.i]; if (!o) return;
    if (o.t === "seg") { const S = o.store === "a" ? A : G; S[o.k] = b.dataset.v; if (o.k === "q" || o.k === "res") S[o.k] = b.dataset.v; }
    else { const S = o.store === "a" ? A : G; Object.assign(S, o.on() ? o.unset : o.set); }
    persist(); render();
  });
}

// Real work behind the "Checking hardware" screen: warms the GPU, preloads images and fonts.
const wsleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lim = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), wsleep(ms)]);
function preImg(src) { return new Promise((res) => { const i = new Image(); i.onload = i.onerror = () => res(); i.src = src; i.decode ? i.decode().then(res, res) : 0; }); }
async function warm(min) {
  const t0 = performance.now();
  const jobs = [
    ["Warming up the graphics engine", async () => {
      try { const c = document.createElement("canvas"), g = c.getContext("webgl2") || c.getContext("webgl"); if (g) { const sh = g.createShader(g.VERTEX_SHADER); g.shaderSource(sh, "void main(){gl_Position=vec4(0.);}"); g.compileShader(sh); g.getParameter(g.MAX_TEXTURE_SIZE); const e = g.getExtension("WEBGL_lose_context"); e && e.loseContext(); } } catch (e) {}
      try { navigator.gpu && (await navigator.gpu.requestAdapter()); } catch (e) {}
    }],
    ["Loading fonts", () => Promise.all(["500 20px Fredoka", "600 20px Fredoka"].map((f) => document.fonts && document.fonts.load(f)))],
    ["Loading textures", () => Promise.all(["img/rug.png", "img/photo.jpg", "img/spotify.png", "img/ui/bow.png", "img/ui/dolby.png", "img/ui/atmos.png", "img/ui/dd.png", "img/ui/dvision.png", "img/ui/hdr10.png"].map(preImg))],
    ["Preparing screens", async () => { try { build(); } catch (e) {} }],
    ["Preparing audio", async () => { try { const C = window.AudioContext || window.webkitAudioContext; if (C) { const x = new C(); x.close && x.close(); } } catch (e) {} }],
  ];
  await Promise.all(jobs.map(([m, f]) => lim(f(), 6000)));
  await wsleep(Math.max(500, min - (performance.now() - t0)));
}

window.OB2 = {
  warm,
  run(c) {
    G = load(GK, GDEF);
    if (!localStorage.getItem(GK)) G.q = "ultra";
    build(); tab = "g"; render();
    const gfx = () => {
      c.show("s7"); c.brand(null);
      const nb = $("#next"); nb.textContent = "Continue";
      c.nextBtn(true, () => { persist(); c.done(); });
    };
    gfx();
  },
};
export {};
