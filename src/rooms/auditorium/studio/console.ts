import type { createStemTransport } from "./stem-transport";
import { paintVideo } from "./video";
import { frontSize } from "./panel";
import { mountEquipmentControls } from "./console/equipment";
import { createMeterDisplay } from "./console/meters";
import type { createCinemaPlayer } from "../movie";
import type { Engine } from "./engine";
import { Matrix4, Vector3, type Camera, type Mesh, type Object3D } from "three";

const videoDevices = new Set(["ms", "tpg", "vmx", "vsc", "dpx", "mon"]);
const audioPreviews = new Set(["avp", "dcp", "dac", "rta", "vu", "cue", "fosi"]);

export function createConsole(e: Engine, canvas: HTMLCanvasElement,
  movie: ReturnType<typeof createCinemaPlayer>, feed: HTMLCanvasElement, stems: ReturnType<typeof createStemTransport>,
  embedded?: Mesh) {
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
      .aud-console header strong{margin-right:auto;letter-spacing:2px;color:#7ee4c3}
      .aud-console :is(button,select,input){font:inherit;padding:8px 12px;border-radius:6px;border:1px solid #465666;background:#223244;color:white;max-width:100%;box-sizing:border-box}
      .aud-console :is(button,select){cursor:pointer}
      .aud-console :is(button:hover,button:focus-visible){background:#36526b}
      .aud-console [aria-pressed=true]{border-color:#7ee4c3;color:#a7f5df}
      .aud-console article{height:475px;overflow:auto;touch-action:pan-y;box-sizing:border-box;padding:14px;display:grid;grid-template-columns:54% 1fr;gap:18px}
      .aud-console article>div{min-width:0}
      .aud-console canvas{width:100%;display:block}
      .aud-console [data-preview]{background:#0c1c2b}
      .aud-console [data-equipment]{border-left:2px solid var(--equipment-accent,#7ee4c3);padding:12px;margin-top:12px;background:#102031}
      .aud-console h2{font-size:22px;margin:0 0 6px}
      .aud-console fieldset{border:0;padding:8px 0;margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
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
    <header><strong></strong><button data-power type="button"></button><button data-close type="button" aria-label="Close">✕ Close</button></header>
    <article>
      <div><canvas data-preview width="480" height="270"></canvas><label data-matrix-preview hidden>Preview output <select aria-label="Preview matrix output"><option value="oa">Output A</option><option value="ob">Output B</option></select></label><div data-movie></div><section data-stems hidden aria-label="Discrete PCM transport">
        <p><button type="button" data-stem-open>Open WAV stems</button> <button type="button" data-stem-play disabled>Play stems</button>
        <input type="file" accept=".wav,audio/wav" aria-label="Open discrete WAV stems" hidden></p>
        <input type="range" min="0" max="0" step=".01" data-stem-seek aria-label="Seek discrete stems" disabled>
        <p data-stem-status role="status"></p></section></div>
      <div><select aria-label="Equipment"></select><div data-equipment></div></div>
    </article>`;
  document.body.append(screen);
  // The right monitor's interface lives on its glass; taps reach the room until zoomed in.
  let watchdog = 0;
  const zoom = (on: boolean) => {
    screen.style.pointerEvents = on ? "auto" : "none";
    screen.style.zIndex = on ? "2147483646" : "1";
    screen.querySelector<HTMLElement>("[data-close]")!.hidden = !on;
  };
  if (embedded) {
    Object.assign(screen.style, { left: "0", top: "0", transformOrigin: "0 0" });
    screen.onfocus = () => zoom(true);
  }

  const get = <T extends HTMLElement = HTMLElement>(selector: string) => screen.querySelector<T>(selector)!;
  const select = get<HTMLSelectElement>('[aria-label="Equipment"]');
  const matrixPreview = get<HTMLSelectElement>("[data-matrix-preview] select");
  const preview = get<HTMLCanvasElement>("[data-preview]").getContext("2d")!;
  const face = document.createElement("canvas").getContext("2d")!;
  const equipment = get("[data-equipment]");
  const main = e.dev("pow");
  const leave = () => window.dispatchEvent(new Event("studio:leave"));
  get("[data-close]").onclick = leave;
  get("[data-power]").onclick = () => { e.ensure(); e.set(main, "main", Number(!main.st.main)); };
  screen.onkeydown = event => { event.stopPropagation(); if (event.key === "Escape") leave(); };
  let right = !!embedded;
  let selection: ReturnType<typeof mountEquipmentControls> | undefined;
  const remembered = { audio: "mx", video: "ms" };

  function selectDevice() {
    const d = e.dev(select.value);
    if (!d) return;
    if (right) remembered.video = select.value;
    else remembered.audio = select.value;
    get("[data-matrix-preview]").hidden = d.def.id !== "vmx";
    selection = mountEquipmentControls(e, d, equipment);
  }
  select.onchange = selectDevice;
  e.subs.add(() => {
    if (screen.hidden) return;
    get("[data-power]").textContent = main.st.main ? "Power off" : "Power on";
    selection?.update();
  });
  const stemPanel = get("[data-stems]"), stemFile = stemPanel.querySelector<HTMLInputElement>('[type="file"]')!;
  const stemPlay = get<HTMLButtonElement>("[data-stem-play]"), stemSeek = get<HTMLInputElement>("[data-stem-seek]");
  const stemStatus = get("[data-stem-status]");
  stemPanel.hidden = !!embedded;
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
  const drawMeters = embedded ? () => {} : createMeterDisplay(e, canvas);

  function draw() {
    drawMeters();
    if (screen.hidden) return;
    if (!embedded) updateStems();
    const d = e.dev(select.value);
    const output = right && d !== e.dev("ms") && d !== e.dev("mon")
      ? (d.def.id === "vmx" ? e.port(d, matrixPreview.value) : d.ports.find(port => port.def.dir === "out" && port.def.sig === "hdmi")) : undefined;
    if (right && (output || d.def.id === "mon")) {
      const monitorSignal = d.def.id === "mon" ? e.video(e.port(d, "in")) : null;
      const signal = !e.pwr(d) ? null : output
        ? d.def.video?.(d, e, output.def.id) ?? null
        : monitorSignal && { ...monitorSignal, br: monitorSignal.br * d.st.br };
      paintVideo(preview, preview.canvas.width, preview.canvas.height, signal);
    } else if (!right && audioPreviews.has(d.def.id) && d.def.art) {
      const { w, h } = frontSize(d);
      if (face.canvas.width !== w || face.canvas.height !== h) { face.canvas.width = w; face.canvas.height = h; }
      d.def.art(d, e, face, w, h);
      const width = preview.canvas.width, height = preview.canvas.height, scale = Math.min(width / w, height / h);
      preview.fillStyle = "#091420";
      preview.fillRect(0, 0, width, height);
      preview.drawImage(face.canvas, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale);
    } else if (!right || main.st.main) preview.drawImage(right ? feed : canvas, 0, 0, preview.canvas.width, preview.canvas.height);
    else {
      preview.fillStyle = "#0b1119";
      preview.fillRect(0, 0, preview.canvas.width, preview.canvas.height);
    }
    selection?.readings();
  }

  function setup() {
    get("header strong").textContent = right ? "Audi Screen 1" : "Auditorium Audio Console";
    get("[data-power]").textContent = main.st.main ? "Power off" : "Power on";
    select.replaceChildren();
    for (const d of e.devs) {
      if (d === main || videoDevices.has(d.def.id) !== right) continue;
      select.add(new Option(d.def.name + " · " + d.def.model, d.def.id));
    }
    select.value = right ? remembered.video : remembered.audio;
    movie.mount(get("[data-movie]"));
    selectDevice();
    movie.syncTransport();
    get("article").scrollTop = 0;
  }

  function open(mesh: Mesh, close: () => void = () => movie.mount()) {
    e.ensure();
    if (!embedded) setup();
    window.dispatchEvent(new CustomEvent("studio:focus", {
      detail: { mesh, screen, embedded: !!embedded, close: embedded ? () => zoom(false) : close },
    }));
  }

  // Map the 960x537 page onto the monitor's four projected corners.
  function pin(mesh: Mesh, camera: Camera, frame: Object3D | null, visible: boolean) {
    clearTimeout(watchdog);
    const view = document.documentElement, W = innerWidth, H = view.querySelector("canvas")?.clientHeight || innerHeight;
    camera.updateMatrixWorld();
    mesh.updateWorldMatrix(true, false);
    const q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => {
      const v = new Vector3(.59 * x, .33 * y, 0).applyMatrix4(mesh.matrixWorld);
      if (frame) v.applyMatrix4(inverse.copy(frame.matrixWorld).invert());
      const depth = v.clone().applyMatrix4(camera.matrixWorldInverse).z;
      v.project(camera);
      return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, depth];
    });
    const [p0, p1, p2, p3] = q;
    const facing = (p1[0] - p0[0]) * (p3[1] - p0[1]) - (p1[1] - p0[1]) * (p3[0] - p0[0]) > 0;
    screen.hidden = !(visible && facing && q.every(p => p[2] < -.1));
    if (screen.hidden) return;
    // Off screen if frames stop arriving (left the room, or rendering paused).
    watchdog = window.setTimeout(() => (screen.hidden = true), 300);
    const slot = get("[data-movie]");
    if (!slot.childElementCount && !document.querySelector("dialog[open], .aud-console [data-movie]:not(:empty)")) movie.mount(slot);
    const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], dx3 = p0[0] - p1[0] + p2[0] - p3[0],
      dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], dy3 = p0[1] - p1[1] + p2[1] - p3[1],
      den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
    screen.style.transform = `matrix3d(${[(p1[0] - p0[0] + g * p1[0]) / 960, (p1[1] - p0[1] + g * p1[1]) / 960, 0, g / 960,
      (p3[0] - p0[0] + h * p3[0]) / 537, (p3[1] - p0[1] + h * p3[1]) / 537, 0, h / 537, 0, 0, 1, 0, p0[0], p0[1], 0, 1].join(",")})`;
  }
  const inverse = new Matrix4();
  if (embedded) { setup(); zoom(false); }
  return { draw, open, pin, active: () => !screen.hidden };
}
