// @ts-nocheck
// Windows-style OS running on the desk laptop's 3D screen (off by default): boot > lock > PIN > welcome > desktop.
// Double-tap the screen for the fullscreen landscape view.
// Files committed to /desktop appear on the desktop automatically.
import "./windows.css";

const PIN = "0201";
const USER = "Zaina";
const FILES = import.meta.glob("/desktop/*", { eager: true, query: "?url", import: "default" });
const HEART = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/></svg>';
const SW = 1280, SH = 800; // logical size of the OS screen (PC monitor is ~16:10)
const LOGO = '<svg class="lg" viewBox="0 0 88 88" fill="currentColor"><rect x="4" y="4" width="38" height="38" rx="4"/><rect x="46" y="4" width="38" height="38" rx="4"/><rect x="4" y="46" width="38" height="38" rx="4"/><rect x="46" y="46" width="38" height="38" rx="4"/></svg>';

let root, sm, wl, state = "boot", pin = "", busy = false, clockT = 0, timers = [], wz = 10, wallUrl = "", wallBlur = "", lastTap = 0, pend = 0, lastOn = 0, msg = null, msgOff = false, msgEnd = 0, msgWas = false, lx = 0, ly = 0, on = false, full = false, lq = null;

const $ = (h) => { const d = document.createElement("div"); d.innerHTML = h.trim(); return d.firstElementChild; };
const q = (s) => root.querySelector(s);
const pad = (n) => String(n).padStart(2, "0");
const at = (ms, f) => { timers.push(setTimeout(f, ms)); };
const clr = () => { timers.forEach(clearTimeout); timers = []; };
const nameOf = (k) => k.split("/").pop();
const extOf = (k) => (nameOf(k).split(".").pop() || "").toLowerCase();
const isImg = (k) => /^(png|jpe?g|gif|webp|avif|svg|bmp)$/.test(extOf(k));

function heart(x, cx, cy, r) {
  x.beginPath();
  x.moveTo(cx, cy + r * 0.9);
  x.bezierCurveTo(cx - r * 1.6, cy - r * 0.1, cx - r * 0.9, cy - r * 1.2, cx, cy - r * 0.45);
  x.bezierCurveTo(cx + r * 0.9, cy - r * 1.2, cx + r * 1.6, cy - r * 0.1, cx, cy + r * 0.9);
  x.fill();
}
function star(x, cx, cy, r) {
  x.beginPath();
  x.moveTo(cx, cy - r);
  x.quadraticCurveTo(cx, cy, cx + r, cy);
  x.quadraticCurveTo(cx, cy, cx, cy + r);
  x.quadraticCurveTo(cx, cy, cx - r, cy);
  x.quadraticCurveTo(cx, cy, cx, cy - r);
  x.fill();
}

// Shared desktop wallpaper for all three displays.
function wallpaper() {
  if (wallUrl) return wallUrl;
  const c = document.createElement("canvas");
  c.width = 1280; c.height = 1920;
  const x = c.getContext("2d");
  x.fillStyle = "#eeb0c8"; x.fillRect(0, 0, c.width, c.height);
  const S = 1.6, T = 256 * S;
  for (let ty = -1; ty <= c.height / T + 1; ty++) for (let tx = -1; tx <= c.width / T + 1; tx++) {
    x.save(); x.translate(tx * T, ty * T); x.scale(S, S);
    x.fillStyle = "#f9cadb"; heart(x, 64, 70, 20); heart(x, 192, 198, 20);
    x.fillStyle = "#f6bdd2"; heart(x, 192, 70, 13); heart(x, 64, 198, 13);
    x.restore();
  }
  let g = x.createRadialGradient(c.width * 0.5, c.height * 0.3, 0, c.width * 0.5, c.height * 0.3, c.height * 0.7);
  g.addColorStop(0, "rgba(255,240,247,.6)"); g.addColorStop(1, "rgba(255,240,247,0)");
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  g = x.createLinearGradient(0, c.height, c.width, 0);
  g.addColorStop(0, "rgba(168,140,255,.4)"); g.addColorStop(0.6, "rgba(168,140,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "rgba(255,255,255,.85)";
  for (let i = 0; i < 28; i++) {
    const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12345.6789;
    star(x, (a - Math.floor(a)) * c.width, (b - Math.floor(b)) * c.height, 6 + (i % 4) * 4);
  }
  wallUrl = c.toDataURL("image/jpeg", 0.88);
  // pre-blurred copy for PIN/welcome: a live CSS blur under the per-frame perspective matrix3d makes Chrome re-raster at unbounded scale (GPU context loss)
  const b = document.createElement("canvas"); b.width = c.width; b.height = c.height;
  const bx = b.getContext("2d"); bx.filter = "blur(22px) brightness(.82) saturate(1.15)"; bx.drawImage(c, 0, 0);
  wallBlur = b.toDataURL("image/jpeg", 0.88);
  return wallUrl;
}

// point-in-quad test for the projected PC monitor (taps outside it never count as taps on the laptop)
function inQuad(x, y) {
  if (!lq) return false;
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const a = lq[i], b = lq[(i + 1) % 4], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (c !== 0) { if (s && (c > 0) !== (s > 0)) return false; s = c; }
  }
  return true;
}

const extensions = [[1280, 800], [800, 1280]].map(([width, height]) => ({ width, height, panel: null, layer: null }));
const displayNames = ["Centre monitor", "Left monitor", "Portrait monitor"];

function placeExtensions() {
  extensions.forEach(({ width, height, panel }, index) => {
    const quad = on && !full && state === "dsk" && window.LAP?.q(index + 1);
    const matrix = quad && hom(quad, width, height);
    const visible = !!matrix && Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]) > 24 &&
      quad.some(([x, y]) => x > 0 && x < innerWidth && y > 0 && y < LVH());
    panel.hidden = !visible;
    if (visible && panel.style.transform !== matrix) panel.style.transform = matrix;
  });
}

function build() {
  root = $(
    '<div id="win" class="off scr" data-s="boot">' +
      '<div class="wp"></div><div class="wp wpb"></div>' +
      '<section class="boot">' + LOGO + '<div class="spin"></div></section>' +
      '<section class="lock"><div class="lt"></div><div class="ld"></div><div class="lh">Tap or press any key to unlock</div></section>' +
      '<section class="pin"><div class="av">' + HEART + '</div><div class="un"></div><div class="dots"><i></i><i></i><i></i><i></i></div><div class="pm">Enter your PIN</div>' +
        '<div class="kp">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => '<button data-k="' + n + '">' + n + '</button>').join("") +
        '<div class="sp"></div><button data-k="0">0</button><button data-k="b" aria-label="Backspace">⌫</button></div></section>' +
      '<section class="hi"><div class="spin"></div><div class="h1"></div><div class="h2">Getting everything ready…</div></section>' +
      '<section class="dsk"><div class="icons"></div><div class="wl"></div>' +
        '<div class="sm"><div class="ss">Search apps, settings, and documents</div><div class="sh">Pinned</div><div class="sg"></div>' +
        '<div class="sf"><div class="su"><span class="sa">' + HEART + '</span><span class="sn"></span></div><div class="sb"><button data-p="lock">Lock</button><button data-p="off">Shut down</button></div></div></div>' +
        '<div class="tb"><div class="tc"><button class="st" aria-label="Start">' + LOGO + '</button><div class="ts">Search</div></div><div class="tk"><div class="tt"></div><div class="td"></div></div></div>' +
      '</section>' +
      '<button class="x" aria-label="Close">✕</button>' +
    '</div>'
  );
  q(".un").textContent = USER; q(".h1").textContent = "Hi, " + USER; q(".sn").textContent = USER;
  sm = q(".sm"); wl = q(".wl");
  document.body.appendChild(root);
  extensions.forEach((display, index) => {
    const panel = $('<section class="win-extension"><div class="wl"></div></section>');
    panel.setAttribute("aria-label", displayNames[index + 1]);
    panel.style.width = display.width + "px";
    panel.style.height = display.height + "px";
    panel.hidden = true;
    ["pointerdown", "pointermove", "pointerup", "pointercancel", "touchstart", "touchmove", "touchend", "wheel", "click"]
      .forEach(type => panel.addEventListener(type, event => event.stopPropagation(), { passive: true }));
    display.panel = panel;
    display.layer = panel.firstElementChild;
    document.body.appendChild(panel);
  });
  msg = $('<div id="winmsg"><span>Double-tap the screen to maximize / minimize it</span><button type="button" aria-label="Dismiss hint">\u00d7</button></div>');
  document.body.appendChild(msg);
  const mx = msg.querySelector("button");
  mx.addEventListener("click", () => { msgOff = true; msg.classList.remove("on"); });
  ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach((t) => mx.addEventListener(t, (e) => e.stopPropagation()));
  // the hint closes 6s after the last touch on the PC monitor
  root.addEventListener("pointerdown", () => { if (msgWas) msgEnd = Date.now() + 6000; });
  window.addEventListener("resize", sync);

  ["pointerdown", "pointermove", "pointerup", "pointercancel", "touchstart", "touchmove", "touchend", "mousedown", "mouseup", "wheel", "contextmenu", "dblclick"]
    .forEach((t) => root.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));

  root.addEventListener("click", (e) => {
    const t = e.target;
    if ((full || inQuad(e.clientX, e.clientY)) && !t.closest(full ? "button, .sm, .x" : "button, .wnd, .sm")) {
      const now = Date.now();
      if (now - lastTap < 350 && Math.hypot(e.clientX - lx, e.clientY - ly) < 40) { lastTap = 0; return toggleFull(); }
      lastTap = now; lx = e.clientX; ly = e.clientY;
    }
    if (t.closest(".x")) return shut();
    const k = t.closest("[data-k]");
    if (k) return press(k.dataset.k);
    if (state === "lock") return unlock();
    if (t.closest(".st")) { sm.classList.toggle("open"); return; }
    const p = t.closest("[data-p]");
    if (p) { sm.classList.remove("open"); return p.dataset.p === "off" ? shut() : lockNow(); }
    const f = t.closest("[data-f]");
    if (f) { sm.classList.remove("open"); return openFile(f.dataset.f); }
    if (!t.closest(".sm")) sm.classList.remove("open");
  });
}

function mk(cls, k) {
  const b = document.createElement("button");
  b.className = cls; b.dataset.f = k;
  const t = document.createElement("span"); t.className = "th";
  if (isImg(k)) { const i = new Image(); i.src = FILES[k]; i.alt = ""; i.draggable = false; t.append(i); }
  else { const d = document.createElement("span"); d.className = "doc"; const e = document.createElement("b"); e.textContent = extOf(k).slice(0, 4).toUpperCase(); d.append(e); t.append(d); }
  const l = document.createElement("span"); l.className = "lb"; l.textContent = nameOf(k);
  b.append(t, l);
  return b;
}
function fillDesk() {
  const keys = Object.keys(FILES).filter((k) => !nameOf(k).startsWith(".")).sort();
  const ic = q(".icons"), sg = q(".sg");
  ic.textContent = ""; sg.textContent = "";
  keys.forEach((k) => { ic.append(mk("ic", k)); });
  keys.slice(0, 8).forEach((k) => { sg.append(mk("ic", k)); });
}

function tick() {
  const d = new Date();
  q(".lt").textContent = pad(d.getHours()) + ":" + pad(d.getMinutes());
  q(".ld").textContent = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  q(".tt").textContent = pad(d.getHours()) + ":" + pad(d.getMinutes());
  q(".td").textContent = d.toLocaleDateString(undefined, { day: "numeric", month: "numeric", year: "numeric" });
}
function setS(s) { state = s; root.dataset.s = s; }
function dots() { root.querySelectorAll(".dots i").forEach((el, i) => el.classList.toggle("on", i < pin.length)); }
function closeWins() {
  for (const layer of [wl, ...extensions.map(display => display.layer)]) layer.replaceChildren();
}

function reset() {
  clr(); pin = ""; busy = false;
  root.classList.add("nt");
  full = false; root.classList.remove("fl", "hid", "tiny", "sw"); root.classList.add("scr");
  root.style.width = ""; root.style.height = ""; root.style.transform = "";
  setS("boot"); dots(); closeWins(); sm.classList.remove("open");
  q(".pm").textContent = "Enter your PIN"; q(".dots").classList.remove("shake");
  void root.offsetWidth;
  root.classList.remove("nt");
}
function unlock() {
  if (state !== "lock") return;
  pin = ""; busy = false; dots(); q(".pm").textContent = "Enter your PIN";
  setS("pin");
}
function lockNow() { clr(); closeWins(); setS("lock"); }

function press(d) {
  if (state !== "pin" || busy) return;
  if (d === "b") pin = pin.slice(0, -1);
  else if (pin.length < 4) pin += d;
  dots();
  if (pin.length < 4) return;
  busy = true;
  at(240, () => {
    if (pin === PIN) {
      q(".pm").textContent = "";
      setS("hi");
      at(3000, () => setS("dsk"));
    } else {
      const el = q(".dots");
      el.classList.add("shake");
      q(".pm").textContent = "The PIN is incorrect. Try again.";
      at(520, () => { el.classList.remove("shake"); pin = ""; dots(); busy = false; });
    }
  });
}

function openFile(k) {
  const name = nameOf(k), url = FILES[k], ext = extOf(k);
  const w = $('<div class="wnd"><div class="wt"><span class="wn"></span><button class="wm" aria-label="Move to next monitor" title="Move to next monitor">⇥</button><button class="wx" aria-label="Close">✕</button></div><div class="wb"></div></div>');
  w.querySelector(".wn").textContent = name;
  const b = w.querySelector(".wb");
  if (isImg(k)) { const i = new Image(); i.src = url; i.alt = name; b.append(i); }
  else if (/^(mp4|webm|mov|m4v)$/.test(ext)) { const v = document.createElement("video"); v.src = url; v.controls = true; v.playsInline = true; b.append(v); }
  else if (/^(mp3|wav|ogg|m4a|flac)$/.test(ext)) { const a = document.createElement("audio"); a.src = url; a.controls = true; b.append(a); }
  else if (ext === "pdf") { const f = document.createElement("iframe"); f.src = url; b.append(f); }
  else if (/^(txt|md|json|csv|log|html?)$/.test(ext)) {
    const p = document.createElement("pre"); p.textContent = "Loading…"; b.append(p);
    fetch(url).then((r) => r.text()).then((t) => { p.textContent = t; }).catch(() => { p.textContent = "Couldn't open this file."; });
  } else { const a = document.createElement("a"); a.className = "dl"; a.href = url; a.download = name; a.textContent = "Download " + name; b.append(a); }
  w.style.zIndex = ++wz;
  wl.append(w);
  requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add("in")));
  w.addEventListener("pointerdown", () => { w.style.zIndex = ++wz; });
  w.querySelector(".wx").addEventListener("click", () => { w.classList.remove("in"); setTimeout(() => w.remove(), 360); });
  const move = w.querySelector(".wm");
  move.addEventListener("click", () => {
    if (full) return;
    const layers = [wl, ...extensions.map(display => display.layer)];
    const next = (layers.indexOf(w.parentElement) + 1) % layers.length;
    layers[next].append(w);
    w.style.left = w.style.top = w.style.translate = "";
    move.title = "Move to " + displayNames[(next + 1) % layers.length];
  });
  const bar = w.querySelector(".wt"); let sx = 0, sy = 0, l0 = 0, t0 = 0, on = false;
  bar.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    if (w.style.translate !== "none") {
      l0 = w.offsetLeft - w.offsetWidth / 2; t0 = w.offsetTop - w.offsetHeight / 2;
      w.style.translate = "none";
    } else { l0 = w.offsetLeft; t0 = w.offsetTop; }
    w.style.left = l0 + "px"; w.style.top = t0 + "px";
    sx = e.clientX; sy = e.clientY; on = true; bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener("pointermove", (e) => {
    if (!on) return;
    const dx = (e.clientX - sx) / fullscreenScale;
    const dy = (e.clientY - sy) / fullscreenScale;
    w.style.left = (l0 + (fullscreenRotated ? dy : dx)) + "px";
    w.style.top = (t0 + (fullscreenRotated ? -dx : dy)) + "px";
  });
  const end = () => { on = false; };
  bar.addEventListener("pointerup", end); bar.addEventListener("pointercancel", end);
}

// Homography (square -> quad) for the SW x SH element onto corners TL, TR, BR, BL (CSS px); null if back-facing.
function hom(q, width = SW, height = SH) {
  const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3];
  if ((x1 - x0) * (y3 - y0) - (y1 - y0) * (x3 - x0) <= 1) return null;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let g = 0, h = 0;
  if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
    const den = dx1 * dy2 - dx2 * dy1; if (Math.abs(den) < 1e-12) return null;
    g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den;
  }
  const a = (x1 - x0 + g * x1) / width, b = (x3 - x0 + h * x3) / height, d = (y1 - y0 + g * y1) / width, e = (y3 - y0 + h * y3) / height;
  return "matrix3d(" + [a, d, 0, g / width, b, e, 0, h / height, 0, 0, 1, 0, x0, y0, 0, 1].join(",") + ")";
}
let projectedTransform = "";
// Called every frame by the room runtime to project the desktop across the three monitors.
function place() {
  if (!root) return;
  placeExtensions();
  if (full || !on) return;
  const q = window.LAP && window.LAP.q(), m = q && hom(q);
  let ok = !!m, tiny = true;
  if (ok) { const W = innerWidth, H = LVH(); ok = q.every((p) => Math.abs(p[0] - W / 2) < 2 * W && Math.abs(p[1] - H / 2) < 2 * H); }
  if (ok) {
    const w = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]);
    ok = w > 24;
    tiny = w < 170;
    if (ok && projectedTransform !== m) {
      root.style.transform = m;
      projectedTransform = m;
    }
  }
  lq = ok ? q : null;
  root.classList.toggle("hid", !ok); root.classList.toggle("tiny", tiny);
  const want = ok && state !== "boot" && !msgOff, t = Date.now();
  if (want && !msgWas) msgEnd = t + 6000;
  msgWas = want;
  msg.classList.toggle("on", want && t < msgEnd);
}
// Fullscreen view: fixed 800px logical height; rotated 90° when the viewport is portrait.
let fullscreenRotated = false, fullscreenScale = 1;
function layoutFull() {
  const width = innerWidth, height = LVH();
  fullscreenRotated = height > width;
  fullscreenScale = (fullscreenRotated ? width : height) / SH;
  root.style.width = (fullscreenRotated ? height : width) / fullscreenScale + "px";
  root.style.height = SH + "px";
  root.style.transform = fullscreenRotated
    ? "translate(" + width + "px,0) rotate(90deg) scale(" + fullscreenScale + ")"
    : "scale(" + fullscreenScale + ")";
}
function setFull(f) {
  full = f;
  (window as unknown as { WINFULL?: boolean }).WINFULL = f; // l1.ts stops rendering the 3D scene while the OS covers the screen
  root.classList.toggle("fl", f); root.classList.toggle("scr", !f);
  if (f) msg.classList.remove("on");
  root.classList.remove("hid", "tiny", "sw"); void root.offsetWidth; root.classList.add("sw");
  if (f) {
    projectedTransform = "";
    layoutFull();
  } else {
    fullscreenRotated = false;
    fullscreenScale = 1;
    root.style.width = "";
    root.style.height = "";
    place();
  }
}
// Double-tap the screen: maximize in-page (landscape layout, rotated when the viewport is portrait). No Fullscreen API / screen lock (unsupported on iPhone Safari).
function toggleFull() {
  if (full) return exitFull();
  for (const display of extensions) {
    for (const w of [...display.layer.children]) {
      wl.append(w);
      w.style.left = w.style.top = w.style.translate = "";
    }
  }
  setFull(true);
  placeExtensions();
}
function sync() { if (full) layoutFull(); }
function exitFull() { if (full) setFull(false); }

function kd(e) {
  if (!on) return;
  if (!full) { // on the 3D screen only PIN digits are taken, so walking keys keep working
    if (state === "pin" && (/^[0-9]$/.test(e.key) || e.key === "Backspace")) { e.preventDefault(); e.stopImmediatePropagation(); press(e.key === "Backspace" ? "b" : e.key); }
    return;
  }
  e.stopImmediatePropagation();
  if (e.key === "Escape") {
    e.preventDefault();
    if (sm.classList.contains("open")) sm.classList.remove("open");
    else if (wl.lastElementChild) { const w = wl.lastElementChild; w.classList.remove("in"); setTimeout(() => w.remove(), 360); }
    else shut();
    return;
  }
  if (state === "lock") { if (!/^(Shift|Control|Alt|Meta)$/.test(e.key)) { e.preventDefault(); unlock(); } return; }
  if (state === "pin") {
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === "Backspace") { e.preventDefault(); press("b"); }
  }
}
function ku(e) { if (on && full) e.stopImmediatePropagation(); }

function powerOn() {
  if (!root) build();
  if (on) return;
  on = true;
  try { window.AU && AU.boot({ x: 0, y: .95, z: 3.4 }); } catch (e) {}
  q(".wp").style.backgroundImage = "url(" + wallpaper() + ")"; q(".wpb").style.backgroundImage = "url(" + wallBlur + ")";
  for (const display of extensions) display.panel.style.backgroundImage = "url(" + wallUrl + ")";
  fillDesk(); reset(); tick();
  clockT = setInterval(() => { if (!document.hidden) tick(); }, 1000);
  window.addEventListener("keydown", kd, true);
  window.addEventListener("keyup", ku, true);
  window.LAPF = place; place();
  requestAnimationFrame(() => root.classList.remove("off"));
  at(3600, () => setS("lock"));
}
function shut() {
  if (!on) return;
  on = false;
  try { window.AU && AU.shut({ x: 0, y: .95, z: 3.4 }); } catch (e) {} window.LAPF = null; exitFull(); window.WINFULL = false; msgWas = false; msg.classList.remove("on"); clearTimeout(pend); pend = 0;
  clr(); clearInterval(clockT);
  window.removeEventListener("keydown", kd, true);
  window.removeEventListener("keyup", ku, true);
  root.classList.add("off");
  closeWins();
  placeExtensions();
}

// Off by default. Tapping the primary monitor (while seated) toggles power, double-tapping maximizes; the OS then runs on the 3D screen itself.
// A double-tap on the primary monitor must maximize, not power-cycle: when on, a lone tap powers off after 350ms; a second tap in that window maximizes instead.
window.addEventListener("room:computer", () => {
  const now = Date.now();
  if (!on) { powerOn(); lastOn = now; return; }
  if (now - lastOn < 700) return;
  if (pend) { clearTimeout(pend); pend = 0; return toggleFull(); }
  pend = setTimeout(() => { pend = 0; shut(); }, 350);
});
window.WinOS = { open: powerOn, close: shut };
