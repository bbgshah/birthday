import { createStudioPlayback } from "./console/playback";
import { drawEquipmentControls } from "./console/equipment";
import { createMeterDisplay, devicePeak } from "./console/meters";
import type { Engine } from "./engine";
import type { Mesh } from "three";

export function createConsole(e: Engine, canvas: HTMLCanvasElement, pauseMovie: () => void,
  movie: HTMLDialogElement, feed: HTMLCanvasElement) {
  // At the end of the camera move the screen fills exactly the monitor's projected rectangle.
  const screen = document.createElement("div");
  screen.hidden = true;
  screen.tabIndex = -1;
  screen.className = "aud-console";
  screen.innerHTML = `
    <style>
      .aud-console{position:fixed;left:50%;top:50%;width:960px;height:537px;overflow:hidden;
        z-index:2147483646;outline:none;background:#091420;color:#e1f3f8;font:18px system-ui;color-scheme:dark}
      .aud-console[hidden],.aud-console [hidden]{display:none!important}
      .aud-console header{display:flex;align-items:center;gap:16px;padding:10px 18px;background:#162636;height:62px;box-sizing:border-box}
      .aud-console strong{margin-right:auto;letter-spacing:2px;color:#7ee4c3}
      .aud-console :is(button,select,input){font:inherit;padding:8px 12px;border-radius:6px;border:1px solid #465666;background:#223244;color:white;max-width:100%;box-sizing:border-box}
      .aud-console :is(button,select){cursor:pointer}
      .aud-console :is(button:hover,button:focus-visible){background:#36526b}
      .aud-console input{user-select:text;-webkit-user-select:text;touch-action:auto}
      .aud-console input[type=range]{accent-color:#76dfc0;touch-action:none}
      .aud-console :is(article,aside){height:475px;overflow:auto;touch-action:pan-y;box-sizing:border-box;padding:14px}
      .aud-console article{display:grid;grid-template-columns:56% 1fr;gap:16px}
      .aud-console :is(aside,section,form){touch-action:pan-y}
      .aud-console label{display:grid;gap:5px;color:#bcd1df;min-width:0}
      .aud-console section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .aud-console article>div{min-width:0}
      .aud-console article>div:first-child{position:sticky;top:0;align-self:start}
      .aud-console canvas{width:100%;display:block}
      .aud-console [data-player]{text-align:center}
      .aud-console [data-movie] strong,.aud-console [data-movie] form{display:none}
      .aud-console [data-movie] input[type=file]{width:100%;font-size:16px}
      .aud-console [data-movie] input[type=range]{width:66%}
      .aud-console [data-list]{max-height:300px;overflow:auto;touch-action:pan-y}
      .aud-console [data-list] button{display:block;width:100%;text-align:left}
    </style>
    <header><strong></strong><button data-power>Power</button><button data-demo>Studio demo</button>
      <button data-audio>Open audio</button><button data-music>YouTube</button><button data-share hidden>Meter tab audio</button><button data-close>Back</button></header>
    <article data-monitor>
      <div><canvas width="960" height="540"></canvas><p role="status"></p></div>
      <div><select aria-label="Studio device"></select><section style="margin-top:16px"></section></div>
    </article>
    <article data-program>
      <div><canvas width="1152" height="512"></canvas><div data-movie></div></div>
      <div><select aria-label="Media server"></select><section style="margin-top:16px"></section></div>
    </article>
    <aside data-player hidden>
      <form><input required placeholder="Song or YouTube link" aria-label="Song or YouTube link"> <button>Search</button></form>
      <div data-list></div><p data-share-status aria-live="polite"></p><div data-embed></div>
    </aside>`;
  document.body.append(screen);
  const leave = () => window.dispatchEvent(new Event("studio:leave"));
  screen.onkeydown = event => {
    event.stopPropagation();
    if (event.key === "Escape") leave();
  };
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => screen.querySelector<T>(selector)!;
  const monitor = get("[data-monitor]"), program = get("[data-program]");
  const preview = get<HTMLCanvasElement>("[data-program] canvas").getContext("2d")!;
  const media = get<HTMLSelectElement>("[data-program] select");
  let right = false;
  const mirror = get<HTMLCanvasElement>("canvas").getContext("2d")!;
  const select = get<HTMLSelectElement>("select");
  for (const d of e.devs) {
    const menu = ["ms", "tpg", "vmx", "vsc", "dpx", "mon"].includes(d.def.id) ? media : select;
    menu.add(new Option(d.def.model + " · " + d.def.name, d.def.id));
  }
  select.value = "mx";
  media.value = "ms";
  const main = e.dev("pow"), server = e.dev("ms");
  const playback = createStudioPlayback(e, screen, program, () => right, pauseMovie, () => { media.value = "ms"; }, controls);
  get("[data-close]").onclick = leave;
  function controls() {
    const d = e.dev(right ? media.value : select.value);
    const grid = (right ? program : monitor).querySelector("section")!;
    drawEquipmentControls(e, d, grid);
  }
  media.onchange = select.onchange = controls;
  e.subs.add(() => {
    if (!main.st.main || !server.st.pwr || (server.st.play && playback.active)) playback.stopMusic();
    if (!screen.hidden && !screen.querySelector('section input[type="range"]:focus')) controls();
  });
  const drawMeters = createMeterDisplay(e, canvas);
  function draw() {
    if (playback.active) playback.positionPlayer();
    drawMeters();
    if (!screen.hidden) {
      get("[data-power]").textContent = main.st.main ? "Power off" : "Power on";
      if (right) {
        const audioFile = server.st.src === 3 && server.n.el && !server.n.isVideo;
        preview.canvas.hidden = !!audioFile;
        if (!program.hidden && !audioFile) preview.drawImage(feed, 0, 0);
        return;
      }
      mirror.drawImage(canvas, 0, 0);
      const d = e.dev(select.value);
      const level = devicePeak(e, d);
      const status = playback.monitoringLabel;
      get("[role=status]").textContent = playback.meteringTab ? status + " · " + level
        : status || (e.pwr(d) ? "Powered" : "Off") + " · " + level;
    }
  }
  function close() {
    if (playback.active) playback.positionPlayer();
    else playback.stopMusic();
    movie.append(...get("[data-movie]").childNodes);
  }
  function open(mesh: Mesh, showPlayback: boolean) {
    e.ensure();
    right = showPlayback;
    monitor.hidden = right;
    playback.open(right);
    get("header strong").textContent = right ? "AUDI SCREEN 1   /   PLAYBACK" : "AUD-N   /   MONITORING";
    get("[data-demo]").hidden = get("[data-music]").hidden = get("[data-audio]").hidden = !right;
    if (right) get("[data-movie]").append(...movie.childNodes);
    controls();
    monitor.scrollTop = program.scrollTop = 0;
    window.dispatchEvent(new CustomEvent("studio:focus", { detail: { mesh, screen, close } }));
  }
  return { draw, open, stopMusic: playback.stopMusic };
}
