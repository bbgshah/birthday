import { HEART, LOGO, PIN, USER, wallpaper } from "../../../../windows-common";
import type { Engine } from "../engine";
import "../../../../windows.css";
import "./desktop.css";

const pad = (n: number) => String(n).padStart(2, "0");
const keypad = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join("") +
  '<div class="sp"></div><button data-k="0">0</button><button data-k="b" aria-label="Backspace">⌫</button>';

// The studio monitors run the same pink desktop as the bedroom PCs (src/windows.ts, shared windows.css).
// Tap a monitor to zoom in, double-tap the background for full screen (landscape on phones).
// A monitor owns its session. The rack and media transports outlive its windows.
export function studioDesktop(screen: HTMLElement, engine: Engine, right: boolean,
  start: () => void, show: (id: string) => void, leave: () => void) {
  const header = screen.querySelector("header")!, article = screen.querySelector("article")!;
  const title = header.querySelector("strong")!, maximize = header.querySelector<HTMLElement>("[data-max]")!;
  const win = document.createElement("div");
  win.className = "wnd studio-window";
  win.hidden = true;
  header.className = "wt";
  title.className = "wn";
  header.querySelector("[data-power]")!.className = "wm";
  for (const button of header.querySelectorAll("[data-min],[data-max],[data-close]")) button.classList.add("wx");
  win.append(header, article);
  screen.classList.add("wos", "sos", "scr");
  screen.dataset.base = "1280"; // logical width the runtime scales onto the 3D monitor
  screen.dataset.s = "boot";
  screen.insertAdjacentHTML("beforeend",
    '<div class="wp"></div><div class="wp wpb"></div>' +
    `<section class="boot">${LOGO}<div class="spin"></div></section>` +
    '<section class="lock"><div class="lt"></div><div class="ld"></div><div class="lh">Tap or press any key to unlock</div></section>' +
    `<section class="pin"><div class="av">${HEART}</div><div class="un">${USER}</div><div class="dots"><i></i><i></i><i></i><i></i></div><div class="pm">Enter your PIN</div><div class="kp">${keypad}</div></section>` +
    `<section class="hi"><div class="spin"></div><div class="h1">Hi, ${USER}</div><div class="h2">Getting everything ready…</div></section>` +
    '<section class="dsk"><div class="icons"></div><div class="wl"></div>' +
      '<div class="sm"><div class="ss">Search apps, settings, and documents</div><div class="sh">Pinned</div><div class="sg"></div>' +
      `<div class="sf"><div class="su"><span class="sa">${HEART}</span><span class="sn">${USER}</span></div><div class="sb"><button data-p="lock">Lock</button><button data-p="off">Leave PC</button></div></div></div>` +
      `<div class="tb"><div class="tq"></div><div class="tc"><button class="st" aria-label="Start">${LOGO}</button><div class="ts">Search</div></div><div class="tk"><div class="tt"></div><div class="td"></div></div></div>` +
    '</section>' +
    '<button class="x" aria-label="Leave PC">✕</button>');
  const q = (selector: string) => screen.querySelector<HTMLElement>(selector)!;
  const sm = q(".sm"), wl = q(".wl"), tasks = q(".tq");
  wl.append(win);

  const running = new Map<string, { task: HTMLElement; large: boolean; scroll: number }>();
  let current = "", state = "boot", digits = "", busy = false, full = false;
  let lastTap = 0, tapX = 0, tapY = 0, clock = 0, hideTimer = 0, timers: number[] = [];
  const at = (ms: number, run: () => void) => { timers.push(window.setTimeout(run, ms)); };
  const setState = (next: string) => { state = next; screen.dataset.s = next; };
  const dots = () => screen.querySelectorAll(".dots i").forEach((dot, i) => dot.classList.toggle("on", i < digits.length));

  function tick() {
    const now = new Date(), time = pad(now.getHours()) + ":" + pad(now.getMinutes());
    q(".lt").textContent = q(".tt").textContent = time;
    q(".ld").textContent = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    q(".td").textContent = now.toLocaleDateString(undefined, { day: "numeric", month: "numeric", year: "numeric" });
  }
  function minimize() {
    if (!current) return;
    const item = running.get(current)!;
    item.scroll = article.scrollTop;
    item.task.setAttribute("aria-pressed", "false");
    current = "";
    win.classList.remove("in");
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => { if (!current) win.hidden = true; }, 320);
  }
  function resize(large: boolean) {
    win.classList.toggle("large", large);
    maximize.textContent = large ? "❐" : "□";
    maximize.setAttribute("aria-label", large ? "Restore" : "Maximize");
    win.style.left = win.style.top = win.style.translate = "";
  }
  function launch(id: string, name: string) {
    if (state !== "dsk") return;
    minimize();
    if (!running.has(id)) {
      const task = document.createElement("button");
      task.textContent = name;
      task.onclick = () => current === id ? minimize() : launch(id, name);
      tasks.append(task);
      running.set(id, { task, large: false, scroll: 0 });
    }
    current = id;
    const item = running.get(id)!;
    item.task.setAttribute("aria-pressed", "true");
    title.textContent = name;
    clearTimeout(hideTimer);
    win.hidden = false;
    resize(item.large);
    show(id);
    article.scrollTop = item.scroll;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (current === id) win.classList.add("in"); }));
  }

  // Desktop and Start menu icons. Every app downloads nothing extra: the console content is shared.
  const apps: [string, string, string][] = [
    ["overview", right ? "Video console" : "Audio console", "▥"],
    ["motion", "Movement", "◎"],
    ["media", "Media & Drive", "▶"],
    ["pcm", "WAV stems", "≋"],
    ["rack", "Rack controls", "☷"],
  ];
  for (const d of engine.devs) if (d.def.id !== "pow") apps.push([d.def.id, d.def.name, d.def.id.toUpperCase().slice(0, 3)]);
  const icon = ([id, name, glyph]: [string, string, string]) => {
    const button = document.createElement("button"), thumb = document.createElement("span");
    const tile = document.createElement("span"), label = document.createElement("span");
    button.className = "ic";
    button.dataset.app = id;
    button.dataset.name = name;
    thumb.className = "th";
    tile.className = "tile";
    tile.textContent = glyph;
    label.className = "lb";
    label.textContent = name;
    thumb.append(tile);
    button.append(thumb, label);
    return button;
  };
  q(".icons").append(...apps.map(icon));
  q(".sg").append(...apps.slice(0, 8).map(icon));

  header.querySelector<HTMLElement>("[data-min]")!.onclick = minimize;
  maximize.onclick = () => {
    const item = running.get(current);
    if (!item) return;
    item.large = !item.large;
    resize(item.large);
  };
  header.querySelector<HTMLElement>("[data-close]")!.onclick = () => {
    const id = current;
    minimize();
    running.get(id)?.task.remove();
    running.delete(id);
  };

  // Drag a window by its title bar. The deltas go through the inverse of the screen's own transform,
  // so dragging follows the finger on the zoomed 3D monitor and in rotated landscape full screen.
  let sx = 0, sy = 0, left0 = 0, top0 = 0, dragging = false;
  header.addEventListener("pointerdown", event => {
    if ((event.target as HTMLElement).closest("button") || win.classList.contains("large")) return;
    if (win.style.translate !== "none") {
      left0 = win.offsetLeft - win.offsetWidth / 2;
      top0 = win.offsetTop - win.offsetHeight / 2;
      win.style.translate = "none";
    } else { left0 = win.offsetLeft; top0 = win.offsetTop; }
    win.style.left = left0 + "px";
    win.style.top = top0 + "px";
    sx = event.clientX; sy = event.clientY; dragging = true;
    header.setPointerCapture(event.pointerId);
  });
  header.addEventListener("pointermove", event => {
    if (!dragging) return;
    const inverse = new DOMMatrix(getComputedStyle(screen).transform).inverse();
    const dx = event.clientX - sx, dy = event.clientY - sy;
    win.style.left = Math.max(0, Math.min(left0 + inverse.a * dx + inverse.c * dy, wl.clientWidth - win.offsetWidth)) + "px";
    win.style.top = Math.max(0, Math.min(top0 + inverse.b * dx + inverse.d * dy, wl.clientHeight - header.offsetHeight)) + "px";
  });
  const drop = () => { dragging = false; };
  header.addEventListener("pointerup", drop);
  header.addEventListener("pointercancel", drop);

  // Double-tap: full screen. On a portrait phone the desktop turns sideways so it always reads as landscape.
  const orient = () => { if (innerHeight > innerWidth) screen.dataset.rot = "1"; else delete screen.dataset.rot; };
  function setFull(next: boolean) {
    if (full === next) return;
    full = next;
    screen.classList.toggle("fl", next);
    screen.classList.toggle("scr", !next);
    screen.classList.remove("sw");
    void screen.offsetWidth;
    screen.classList.add("sw");
    win.style.left = win.style.top = win.style.translate = "";
    if (next) {
      if (document.pointerLockElement) document.exitPointerLock();
      orient();
      addEventListener("resize", orient);
    } else {
      removeEventListener("resize", orient);
      delete screen.dataset.rot;
    }
  }

  function press(key: string) {
    if (state !== "pin" || busy) return;
    if (key === "b") digits = digits.slice(0, -1);
    else if (digits.length < 4) digits += key;
    dots();
    if (digits.length < 4) return;
    busy = true;
    at(240, () => {
      if (digits === PIN) {
        q(".pm").textContent = "";
        setState("hi");
        start();
        at(3000, () => setState("dsk"));
      } else {
        const row = q(".dots");
        row.classList.add("shake");
        q(".pm").textContent = "The PIN is incorrect. Try again.";
        at(520, () => { row.classList.remove("shake"); digits = ""; dots(); busy = false; });
      }
    });
  }
  function unlock() {
    if (state !== "lock") return;
    digits = ""; busy = false; dots();
    q(".pm").textContent = "Enter your PIN";
    setState("pin");
  }
  function lock() {
    timers.forEach(clearTimeout); timers = [];
    minimize();
    setState("lock");
  }
  function reset() {
    timers.forEach(clearTimeout); timers = [];
    clearInterval(clock);
    clearTimeout(hideTimer);
    screen.classList.add("nt");
    setFull(false);
    digits = ""; busy = false; current = "";
    win.classList.remove("in");
    win.hidden = true;
    running.clear();
    tasks.replaceChildren();
    win.style.left = win.style.top = win.style.translate = "";
    sm.classList.remove("open");
    setState("boot");
    dots();
    q(".pm").textContent = "Enter your PIN";
    q(".dots").classList.remove("shake");
    void screen.offsetWidth;
    screen.classList.remove("nt");
  }

  screen.addEventListener("click", event => {
    const target = event.target as HTMLElement;
    if (!target.closest("button, .wnd, .sm, input, select")) {
      const now = Date.now();
      if (now - lastTap < 350 && Math.hypot(event.clientX - tapX, event.clientY - tapY) < 40) {
        lastTap = 0;
        setFull(!full);
        return;
      }
      lastTap = now; tapX = event.clientX; tapY = event.clientY;
    }
    if (target.closest(".x")) return leave();
    const keyButton = target.closest<HTMLElement>("[data-k]");
    if (keyButton) return press(keyButton.dataset.k!);
    if (state === "lock") return unlock();
    if (target.closest(".st")) { sm.classList.toggle("open"); return; }
    const power = target.closest<HTMLElement>("[data-p]");
    if (power) { sm.classList.remove("open"); return power.dataset.p === "off" ? leave() : lock(); }
    const app = target.closest<HTMLElement>("[data-app]");
    if (app) { sm.classList.remove("open"); return launch(app.dataset.app!, app.dataset.name!); }
    if (!target.closest(".sm")) sm.classList.remove("open");
  });
  screen.onkeydown = event => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      if (sm.classList.contains("open")) sm.classList.remove("open");
      else if (current) minimize();
      else if (full) setFull(false);
      else leave();
    } else if (state === "lock") {
      if (!/^(Shift|Control|Alt|Meta)$/.test(event.key)) { event.preventDefault(); unlock(); }
    } else if (state === "pin" && !event.repeat) {
      if (/^\d$/.test(event.key)) { event.preventDefault(); press(event.key); }
      else if (event.key === "Backspace") { event.preventDefault(); press("b"); }
    }
  };

  return {
    boot() {
      reset();
      tick();
      clock = window.setInterval(() => { if (!document.hidden) tick(); }, 1000);
      // Built after the zoom finishes; the shared wallpaper is first seen on the lock screen.
      at(500, () => {
        const wall = wallpaper();
        q(".wp").style.backgroundImage = `url(${wall.url})`;
        q(".wpb").style.backgroundImage = `url(${wall.blur})`;
      });
      at(3600, () => setState("lock"));
    },
    reset,
    visible: () => !!current && !screen.hidden,
  };
}
