import { sharedPanel } from "../../../../party-state";
import { housePower } from "../../../mansion/power";
import { HEART, LOGO, PIN, USER, applyDesktopWallpaper } from "../../../../windows-common";
import type { Engine } from "../engine";
import type {RackWorkspace,WindowLayout} from "./workspace.ts";
import "../../../../windows.css";
import "./desktop.css";
import {buildDesktopWidget,tickDesktopWidget} from "../../../../desktop-widget.ts";

const pad = (n: number) => String(n).padStart(2, "0");
const keypad = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join("") +
  '<div class="sp"></div><button data-k="0">0</button><button data-k="b" aria-label="Backspace">⌫</button>';

// The studio monitors run the same pink desktop as the bedroom PCs (src/windows.ts, shared windows.css).
// Keep a single logical canvas across rotations and visits.
// A monitor owns its session. The rack and media transports outlive its windows.
export function studioDesktop(screen: HTMLElement, engine: Engine, right: boolean,
  start: () => void, show: (id: string, remote?:boolean) => void, leave: () => void, freeze: () => void, device:HTMLSelectElement, matrix:HTMLSelectElement,workspace:RackWorkspace) {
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
      `<div class="sf"><div class="su"><span class="sa">${HEART}</span><span class="sn">${USER}</span></div><div class="sb"><button data-p="lock">Lock</button><button data-p="off">Shut down</button></div></div></div>` +
      `<div class="tb"><div class="tq"></div><div class="tc"><button class="st" aria-label="Start">${LOGO}</button><div class="ts">Search</div></div><div class="tk"><div class="tt"></div><div class="td"></div></div></div>` +
    '</section>' +
    '<button class="x" aria-label="Leave PC">Leave PC</button>');
  const q = (selector: string) => screen.querySelector<HTMLElement>(selector)!;
  const sm = q(".sm"), wl = q(".wl"), tasks = q(".tq");
  wl.append(win);
  buildDesktopWidget(screen);
  window.addEventListener("appearance:changed",()=>{if(!screen.hidden){applyDesktopWallpaper(screen);tick();}});

  const running = new Map<string, { task: HTMLElement }&WindowLayout>();
  let currentLocal=false;
  let current = "", state = "boot", digits = "", busy = false;
  let clock = 0, hideTimer = 0, timers: number[] = [];
  const at = (ms: number, run: () => void) => { timers.push(window.setTimeout(run, ms)); };
  const setState = (next: string) => { state = next; screen.dataset.s = next; if (screen.hidden) freeze(); };
  const dots = () => screen.querySelectorAll(".dots i").forEach((dot, i) => dot.classList.toggle("on", i < digits.length));

  function tick() {
    const now = new Date(), time = pad(now.getHours()) + ":" + pad(now.getMinutes());
    tickDesktopWidget(screen,now);
    q(".lt").textContent = q(".tt").textContent = time;
    q(".ld").textContent = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    q(".td").textContent = now.toLocaleDateString(undefined, { day: "numeric", month: "numeric", year: "numeric" });
  }
  const activeScroll=()=>win.querySelector<HTMLElement>("article:not([hidden]),:scope > section:not([hidden])")??article;
  function saveWindow(){
    const item=running.get(current);if(!item||!currentLocal)return;
    item.scroll=activeScroll().scrollTop;
    if(!item.large){
      item.x=win.style.translate==="none"?parseFloat(win.style.left):undefined;
      item.y=win.style.translate==="none"?parseFloat(win.style.top):undefined;
    }
    workspace.window(current,{large:item.large,scroll:item.scroll,x:item.x,y:item.y});
  }
  function minimize(persist=true) {
    if (!current) return;
    const item = running.get(current)!;
    if(persist)saveWindow();
    item.scroll = activeScroll().scrollTop;
    item.task.setAttribute("aria-pressed", "false");
    current = "";currentLocal=false;
    win.classList.remove("in");
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => { if (!current) win.hidden = true; }, 320);
  }
  function resize(large: boolean,layout?:WindowLayout) {
    win.classList.toggle("large", large);
    maximize.textContent = large ? "❐" : "□";
    maximize.setAttribute("aria-label", large ? "Restore" : "Maximize");
    win.style.left = win.style.top = win.style.translate = "";
    if(!large&&layout&&Number.isFinite(layout.x)&&Number.isFinite(layout.y)){
      win.style.translate="none";
      win.style.left=Math.max(0,Math.min(layout.x!,wl.clientWidth-win.offsetWidth))+"px";
      win.style.top=Math.max(0,Math.min(layout.y!,wl.clientHeight-header.offsetHeight))+"px";
    }
  }
  function launch(id: string, name: string, remote=false) {
    if (state !== "dsk") return;
    minimize(!remote);
    if (!running.has(id)) {
      const task = document.createElement("button");
      task.textContent = name;
      task.onclick = () => current === id ? minimize() : launch(id, name);
      tasks.append(task);
      running.set(id, { task, ...(remote?{large:false,scroll:0}:workspace.get().windows[id]??{large:false,scroll:0}) });
    }
    current = id;currentLocal=!remote;
    const item = running.get(id)!;
    if(!remote&&workspace.get().windows[id]){
      const saved=workspace.get().windows[id];
      Object.assign(item,saved,{x:saved.x,y:saved.y});
    }
    item.task.setAttribute("aria-pressed", "true");
    title.textContent = name;
    clearTimeout(hideTimer);
    win.hidden = false;
    resize(item.large,remote?undefined:item);
    show(id,remote);
    activeScroll().scrollTop = item.scroll;
    if(remote) win.classList.add("in");
    else requestAnimationFrame(() => requestAnimationFrame(() => { if (current === id) win.classList.add("in"); }));
  }

  // Desktop and Start menu icons. Every app downloads nothing extra: the console content is shared.
  const apps: [string, string, string][] = [
    ["overview", right ? "Video console" : "Audio console", "▥"],
    ["motion", "Movement", "◎"],
    ["media", "Server", "▶"],
    ["pcm", "WAV stems", "≋"],
    ["rack", "Rack controls", "☷"],
    ["routing","Routing & diagnostics","⇄"],
    ["lighting","Lighting scenes","☀"],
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

  header.querySelector<HTMLElement>("[data-min]")!.onclick = ()=>minimize();
  maximize.onclick = () => {
    const item = running.get(current);
    if (!item) return;
    currentLocal=true;
    if(!item.large)saveWindow();
    item.large = !item.large;
    resize(item.large,item);
    saveWindow();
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
  const drop = () => {if(dragging){currentLocal=true;saveWindow();}dragging = false; };
  header.addEventListener("pointerup", drop);
  header.addEventListener("pointercancel", drop);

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
    minimize(false);
    setState("lock");
  }
  function reset() {
    timers.forEach(clearTimeout); timers = [];
    clearTimeout(clock);
    clearTimeout(hideTimer);
    screen.classList.add("nt");

    digits = ""; busy = false; current = "";currentLocal=false;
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
    if (target.closest(".x")) return leave();
    const keyButton = target.closest<HTMLElement>("[data-k]");
    if (keyButton) return press(keyButton.dataset.k!);
    if (state === "lock") return unlock();
    if (target.closest(".st")) { sm.classList.toggle("open"); return; }
    const power = target.closest<HTMLElement>("[data-p]");
    if (power) { sm.classList.remove("open"); return power.dataset.p === "off" ? housePower.set("studio",false) : lock(); }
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
      else leave();
    } else if (state === "lock") {
      if (!/^(Shift|Control|Alt|Meta)$/.test(event.key)) { event.preventDefault(); unlock(); }
    } else if (state === "pin" && !event.repeat) {
      if (/^\d$/.test(event.key)) { event.preventDefault(); press(event.key); }
      else if (event.key === "Backspace") { event.preventDefault(); press("b"); }
    }
  };

  function boot() {
    reset();
    at(3600, () => setState("lock"));
  }
  let powered = housePower.on("studio");
  if (powered) boot(); else freeze();
  housePower.listen(() => {
    const next = housePower.on("studio");
    if (powered === next) return;
    powered = next;
    if (next) boot();
    else {
      if (!screen.hidden) leave();
      reset();
    }
  });
  // One shared session per physical PC. Never send keystrokes or file inputs.
  const snapshot=()=>({
    unlocked:state==="dsk", app:current, large:!!running.get(current)?.large,
    device:current && !device.hidden ? device.value : "",
    matrix:current ? matrix.value : "oa", menu:sm.classList.contains("open"),
    left:current ? parseInt(win.style.left)||0 : 0, top:current ? parseInt(win.style.top)||0 : 0,
    moved:!!current && win.style.translate==="none",
  });
  sharedPanel("desktop:"+(right?"video":"audio"),snapshot,value=>{
    if(!powered)return false;
    const before=snapshot();
    if((Object.keys(before) as (keyof typeof before)[]).every(k=>before[k]===value[k]))return;
    if(!value.unlocked) {
      if(state==="dsk" || state==="hi")lock();
      return;
    }
    const app=apps.find(([id])=>id===value.app);
    if(value.app && !app)return;
    if(state!=="dsk"){
      timers.forEach(clearTimeout); timers=[];
      digits="";busy=false;dots();
      setState("dsk");
    }
    if(!app) {
      minimize(false);
      win.hidden=true;
    } else {
      if(current!==app[0])launch(app[0],app[1],true);
      currentLocal=false;
      const item=running.get(current)!;
      if(item.large!==value.large){item.large=value.large;resize(value.large);}
      if(value.moved && !item.large){
        win.style.translate="none";
        win.style.left=Math.max(0,Math.min(1260,value.left))+"px";
        win.style.top=Math.max(0,Math.min(650,value.top))+"px";
      } else win.style.left=win.style.top=win.style.translate="";
      if(!device.hidden && device.value!==value.device && Array.from(device.options).some(o=>o.value===value.device)){
        device.value=value.device;
        device.dispatchEvent(new Event("change"));
      }
      if(value.matrix==="oa"||value.matrix==="ob")matrix.value=value.matrix;
    }
    sm.classList.toggle("open",value.menu);
    // Capture one remote change at logical resolution without taking keyboard focus.
    if(screen.hidden) {
      const old=screen.style.transform;
      screen.style.transform="none";
      screen.classList.add("nt");
      screen.hidden=false;
      try { tick(); freeze(); }
      finally {screen.hidden=true;screen.style.transform=old;screen.classList.remove("nt");}
    }
  });
  return {
    resetWorkspace(){
      for(const item of running.values()){item.large=false;item.scroll=0;item.x=item.y=undefined;}
      if(current){resize(false);activeScroll().scrollTop=0;}
    },
    focus() {
      applyDesktopWallpaper(screen);
      tick();
      clearTimeout(clock);
      const scheduleClock = () => {
        clock = window.setTimeout(() => {
          if (!document.hidden && !screen.hidden) tick();
          scheduleClock();
        }, 60000 - Date.now() % 60000);
      };
      scheduleClock();
      if (current) {
        const selected=device.value;
        show(current);
        if (!device.hidden && selected && selected!==device.value) {
          device.value=selected;
          device.dispatchEvent(new Event("change"));
        }
      }
    },
    blur() { clearTimeout(clock); dragging=false; sm.classList.remove("open"); },
    visible: () => !!current && !screen.hidden,
  };
}
