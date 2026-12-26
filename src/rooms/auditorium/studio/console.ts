import { studioDesktop } from "./console/desktop";
import type { createStemTransport } from "./stem-transport";
import { freezeDesktop } from "./console/snapshot";
import { paintVideo } from "./video";
import { frontSize } from "./panel";
import { mountEquipmentControls } from "./console/equipment";
import { createMeterDisplay } from "./console/meters";
import {createRackWorkspace} from "./console/workspace.ts";
import {routingPanel} from "./console/routing";
import {lightingScenesPanel} from "./console/lighting-scenes-ui.ts";
import type { createCinemaPlayer } from "../movie";
import type { Engine } from "./engine";
import type { Mesh } from "three";

const videoDevices = new Set(["ms", "tpg", "vmx", "vsc", "dpx", "mon"]);
const audioPreviews = new Set(["avp", "dcp", "dac", "rta", "vu", "cue", "fosi"]);

import { movementDisplay } from "./movement-display";
export function createConsole(e: Engine, canvas: HTMLCanvasElement,
  movie: ReturnType<typeof createCinemaPlayer>, feed: HTMLCanvasElement, stems: ReturnType<typeof createStemTransport>,
  freezeTarget: HTMLCanvasElement, upload: () => void, monitorFrame?: () => HTMLCanvasElement) {
  const screen = document.createElement("div");
  screen.hidden = true;
  screen.tabIndex = -1;
  screen.className = "aud-console";
  screen.innerHTML = `
    <style>
      .aud-console{position:fixed;inset:0;height:100dvh;overflow:hidden;
        z-index:2147483646;outline:none;background:#091420;color:#e1f3f8;font:18px system-ui;color-scheme:dark}
      .aud-console[hidden],.aud-console [hidden]{display:none!important}
      .aud-console header{display:flex;align-items:center;background:#162636}
      .aud-console header strong{margin-right:auto;color:#7ee4c3}
      .aud-console :is(button,select,input){font:inherit;padding:8px 12px;border-radius:6px;border:1px solid #465666;background:#223244;color:white;max-width:100%;box-sizing:border-box}
      .aud-console :is(button,select){cursor:pointer}
      .aud-console :is(button:hover,button:focus-visible){background:#36526b}
      .aud-console [aria-pressed=true]{border-color:#7ee4c3;color:#a7f5df}
      .aud-console article{overflow:auto;touch-action:pan-y;box-sizing:border-box;gap:18px}
      .aud-console article>div{min-width:0}
      .aud-console canvas{width:100%;display:block}
      .aud-console [data-preview]{background:#0c1c2b}
      .aud-console [data-equipment]{border-left:2px solid var(--equipment-accent,#7ee4c3);padding:12px;margin-top:12px;background:#102031}
      .aud-console h2{font-size:22px;margin:0 0 6px}
      .aud-console fieldset{border:0;min-width:0;padding:8px 0;margin:0;display:grid;gap:10px}
      .aud-console legend{color:var(--equipment-accent,#7ee4c3);font-size:15px}
      .aud-console fieldset label{display:grid;gap:5px;color:#bcd1df;min-width:0}
      .aud-console input[type=range]{accent-color:#76dfc0;touch-action:none;width:100%}
      .aud-console label output{font-variant-numeric:tabular-nums}
      .aud-console [data-movie] :is(p,label){display:flex;align-items:center;gap:8px}
      .aud-console [data-movie] [role=status]{overflow-wrap:anywhere}
      .aud-console [data-movie] [data-seek]{flex:1;min-width:60px}
      .aud-console [data-readings]{display:grid;gap:4px;font:14px monospace}
      .aud-console [data-channel]{display:grid;grid-template-columns:5ch 1fr;align-items:center;gap:10px}
      .aud-console [data-channel] meter{width:100%;height:14px}
    </style>
    <header><strong></strong><button data-power type="button"></button><button data-min aria-label="Minimize">−</button><button data-max aria-label="Maximize">□</button><button data-close aria-label="Close">✕</button></header>
    <article>
      <div><canvas data-preview width="480" height="270"></canvas><label data-matrix-preview hidden>Preview output <select aria-label="Preview matrix output"><option value="oa">Output A</option><option value="ob">Output B</option></select></label><div data-movie></div><section data-stems hidden aria-label="Discrete PCM transport">
        <p><button type="button" data-stem-open>Open WAV stems</button> <button type="button" data-stem-play disabled>Play stems</button>
        <input type="file" accept=".wav,audio/wav" aria-label="Open discrete WAV stems" hidden></p>
        <input type="range" min="0" max="0" step=".01" data-stem-seek aria-label="Seek discrete stems" disabled>
        <p data-stem-status role="status"></p></section></div>
      <div><select aria-label="Equipment"></select><div data-equipment></div></div>
    </article>`;
  document.body.append(screen);
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => screen.querySelector<T>(selector)!;
  const select = get<HTMLSelectElement>('[aria-label="Equipment"]');
  const matrixPreview = get<HTMLSelectElement>("[data-matrix-preview] select");
  const preview = get<HTMLCanvasElement>("[data-preview]").getContext("2d")!;
  const face = document.createElement("canvas").getContext("2d")!;
  const equipment = get("[data-equipment]");
  const main = e.dev("pow");
  const leave = () => window.dispatchEvent(new Event("studio:leave"));
  get("[data-power]").onclick = () => { e.ensure(); e.set(main, "main", Number(!main.st.main)); };
  const right = !!monitorFrame;
  let selection: ReturnType<typeof mountEquipmentControls> | undefined;
  const workspace=createRackWorkspace(right,e.devs.filter(d=>d!==main).map(d=>d.def.id),
    ["overview","motion","media","pcm","rack","routing","lighting",...e.devs.map(d=>d.def.id)]);
  let remembered=workspace.get().device,currentApp="";
  const lighting=lightingScenesPanel();
  const routing=routingPanel(e,movie,stems,workspace,()=>{remembered=workspace.get().device;desktop.resetWorkspace();});

  function selectDevice() {
    const d = e.dev(select.value);
    if (!d) return;
    if (!select.hidden && videoDevices.has(select.value)===right) {
      remembered=select.value;
    }
    get("[data-matrix-preview]").hidden = d.def.id !== "vmx";
    selection = mountEquipmentControls(e, d, equipment);
  }
  select.onchange = event=>{selectDevice();if(event.isTrusted&&!select.hidden){
    if(currentApp==="rack")workspace.update({rackDevice:select.value});
    else workspace.update({device:select.value});
  }};
  matrixPreview.value=workspace.get().matrix;
  matrixPreview.onchange=event=>{if(event.isTrusted)workspace.update({matrix:matrixPreview.value as "oa"|"ob"});};
  e.subs.add(() => {
    if (!desktop.visible()) return;
    if(!lighting.panel.hidden){lighting.refresh();return;}
    if(!routing.panel.hidden){routing.refresh(true);return;}
    if(!movement.panel.hidden){movement.draw();return;}
    get("[data-power]").textContent = main.st.main ? "Power off" : "Power on";
    selection?.update();
  });
  const stemPanel = get("[data-stems]"), stemFile = stemPanel.querySelector<HTMLInputElement>('[type="file"]')!;
  const stemPlay = get<HTMLButtonElement>("[data-stem-play]"), stemSeek = get<HTMLInputElement>("[data-stem-seek]");
  const stemStatus = get("[data-stem-status]");

  get("[data-stem-open]").onclick = () => stemFile.click();
  stemFile.onchange = () => {
    const file = stemFile.files?.[0];
    if (file) void stems.load(file);
    stemFile.value = "";
  };
  stemPlay.onclick = () => {
    if (stems.state().playing) { stems.pause(); return; }
    movie.setOutput(true);
    if (movie.transmitting) { movie.pause(); stems.play(); }
    else stemStatus.textContent = "Turn on Screen + audio before transmitting";
  };
  stemSeek.oninput = () => stems.seek(stemSeek.valueAsNumber);
  function updateStems() {
    const { title, status, playing, time, duration } = stems.state();
    stemPlay.disabled = stemSeek.disabled = !duration;
    stemPlay.textContent = playing ? "Pause stems" : "Play stems";
    stemSeek.max = String(duration);
    if (document.activeElement !== stemSeek) stemSeek.value = String(time);
    const line = title && title !== status ? title + " · " + status : status;
    if (stemStatus.textContent !== line) stemStatus.textContent = line;
  }
  const drawMeters = right ? () => {} : createMeterDisplay(e, canvas);

  const movement=movementDisplay(()=>workspace.get().channel);
  const article=screen.querySelector("article")!;

  movement.panel.style.cssText="overflow:auto;min-height:0;padding:12px";
  movement.panel.hidden=true;
  function draw() {
    if (!desktop.visible()) return;
    if(!lighting.panel.hidden){lighting.refresh();return;}
    if(!routing.panel.hidden){routing.refresh();return;}
    if(!movement.panel.hidden){movement.draw();return;}
    if (!stemPanel.hidden) updateStems();
    const d = e.dev(select.value);
    const video = videoDevices.has(d.def.id);
    const output = video && d !== e.dev("ms") && d !== e.dev("mon")
      ? (d.def.id === "vmx" ? e.port(d, matrixPreview.value) : d.ports.find(port => port.def.dir === "out" && port.def.sig === "hdmi")) : undefined;
    if (monitorFrame && d.def.id === "mon") {
      preview.drawImage(monitorFrame(), 0, 0, preview.canvas.width, preview.canvas.height);
    } else if (output) {
      const signal = e.pwr(d) ? d.def.video?.(d, e, output.def.id) ?? null : null;
      paintVideo(preview, preview.canvas.width, preview.canvas.height, signal);
    } else if (!video && audioPreviews.has(d.def.id) && d.def.art) {
      const { w, h } = frontSize(d);
      if (face.canvas.width !== w || face.canvas.height !== h) { face.canvas.width = w; face.canvas.height = h; }
      d.def.art(d, e, face, w, h);
      const width = preview.canvas.width, height = preview.canvas.height, scale = Math.min(width / w, height / h);
      preview.fillStyle = "#091420";
      preview.fillRect(0, 0, width, height);
      preview.drawImage(face.canvas, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale);
    } else if (!video || main.st.main) {
      if (!video) drawMeters();
      preview.drawImage(video ? feed : canvas, 0, 0, preview.canvas.width, preview.canvas.height);
    }
    else {
      preview.fillStyle = "#000000";
      preview.fillRect(0, 0, preview.canvas.width, preview.canvas.height);
    }
    selection?.readings();
  }

  function setup(app:string, remote=false) {
    currentApp=app;
    article.hidden=app==="motion"||app==="routing"||app==="lighting";
    movement.panel.hidden=app!=="motion";routing.panel.hidden=app!=="routing";lighting.panel.hidden=app!=="lighting";
    if(app==="routing"||app==="motion"||app==="lighting"){
      select.hidden=true;get("[data-power]").hidden=true;
      if(app==="lighting")lighting.refresh(true);
      else if(app==="routing")routing.show(!remote||!screen.hidden);
      else movement.draw();
      return;
    }
    const overview=app==="overview", media=app==="media", pcm=app==="pcm";
    const rack=app==="rack";
    get("article").classList.toggle("single",media||pcm);
    get("[data-movie]").hidden=!(overview||media);
    stemPanel.hidden=!(pcm || (overview&&!right));
    select.parentElement!.hidden=media||pcm;
    select.hidden=!(overview||rack);
    get("[data-power]").hidden=!(overview||rack);

    get("[data-power]").textContent = main.st.main ? "Power off" : "Power on";
    select.replaceChildren();
    for (const d of e.devs) {
      if (d === main || (overview && videoDevices.has(d.def.id) !== right)) continue;
      select.add(new Option(d.def.name + " · " + d.def.model, d.def.id));
    }
    select.value = overview ? remembered : rack ? workspace.get().rackDevice : media ? "ms" : pcm ? "mx" : app;
    if (!select.value) select.selectedIndex=0;
    if (!remote || !screen.hidden) movie.mount(get("[data-movie]"));
    selectDevice();
    if (!remote || !screen.hidden) movie.syncTransport();
    get("article").scrollTop = 0;
  }

  function freeze() {
    try {
      freezeDesktop(screen, freezeTarget);
      upload();
    } catch (err) { console.warn("Could not cache studio desktop", err); }
  }
  const desktop=studioDesktop(screen,e,right,()=>e.ensure(),setup,leave,freeze,select,matrixPreview,workspace);

  article.after(movement.panel,routing.panel,lighting.panel);
  movement.panel.style.flex="1";routing.panel.style.flex="1";lighting.panel.style.flex="1";
  function open(mesh: Mesh, close: () => void = () => movie.mount()) {
    window.dispatchEvent(new CustomEvent("studio:focus", {
      detail: { mesh, screen, freeze, focus: desktop.focus, close:()=>{desktop.blur();close();} },
    }));
  }

  return {
    draw, open, focused: () => !screen.hidden, active: desktop.visible,
    needsPreview: () => desktop.visible() && !article.hidden && select.value === "ms",
  };
}
