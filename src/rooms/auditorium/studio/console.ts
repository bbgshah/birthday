import type { Engine } from "./engine";
import type { MediaItem } from "../../../tvos/types";

export function createConsole(e: Engine, canvas: HTMLCanvasElement, pauseMovie: () => void) {
  const ctx = canvas.getContext("2d")!;
  const dialog = document.createElement("dialog");
  dialog.style.cssText = "width:min(900px,92vw);max-height:85dvh;background:#101922;color:#edf4fa;border:1px solid #445363;border-radius:14px;padding:14px;color-scheme:dark;font:15px system-ui";
  dialog.innerHTML = `
    <style>
      .aud-console :is(button,select,input){font:inherit;padding:8px;border-radius:6px;border:1px solid #465666;background:#223244;color:white;max-width:100%}
      .aud-console label{display:grid;gap:5px;color:#bcd1df}
      .aud-console section{display:grid;grid-template-columns:repeat(auto-fit,minmax(156px,1fr));gap:12px}
      .aud-console button:hover{background:#36526b}
    </style>
    <div style="position:sticky;top:0;background:#101922;padding:6px 0;z-index:1">
      <button data-close style="float:right">Close</button>
      <button data-power>Power</button> <button data-demo>Studio demo</button>
      <button data-music>YouTube Music</button>
    </div>
    <div data-player hidden>
      <form><input required placeholder="Song or YouTube link" aria-label="Song or YouTube link"> <button>Search</button></form>
      <div data-list style="max-height:120px;overflow:auto"></div>
      <div data-embed></div>
      <p>External YouTube playback bypasses the studio meters. Closing the console stops playback.</p>
    </div>
    <canvas width="960" height="540" style="width:100%;max-height:40vh;object-fit:contain"></canvas>
    <select aria-label="Studio device"></select>
    <p role="status"></p><section></section><p data-patch></p>`;
  dialog.className = "aud-console";
  document.body.append(dialog);
  dialog.onkeydown = event => event.stopPropagation();
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!;
  const mirror = get<HTMLCanvasElement>("canvas").getContext("2d")!;
  const select = get<HTMLSelectElement>("select");
  for (const d of e.devs) select.add(new Option(d.def.model + " · " + d.def.name, d.def.id));
  select.value = "ms";
  const main = e.dev("pow"), server = e.dev("ms");
  const power = () => {
    e.ensure();
    if (!main.st.main) e.set(main, "main", 1);
  };
  const player = get("[data-player]"), embed = get("[data-embed]"), list = get("[data-list]");
  let request = 0;
  function stopMusic() {
    request++;
    embed.replaceChildren();
    list.replaceChildren();
    player.hidden = true;
  }
  dialog.onclose = stopMusic;
  get("[data-close]").onclick = () => dialog.close();
  get("[data-power]").onclick = () => {
    e.ensure();
    e.set(main, "main", main.st.main ? 0 : 1);
  };
  get("[data-demo]").onclick = () => {
    stopMusic();
    power();
    e.set(server, "pwr", 1);
    e.set(server, "src", 1);
    e.set(server, "play", 1);
    select.value = "ms";
    controls();
  };
  get("[data-music]").onclick = () => {
    if (!player.hidden) return stopMusic();
    power();
    player.hidden = false;
    get("input").focus();
  };
  function stream(id: string) {
    if (!/^[\w-]{11}$/.test(id)) return;
    pauseMovie();
    e.set(server, "play", 0);
    const frame = document.createElement("iframe");
    frame.title = "YouTube music player";
    frame.allow = "autoplay; encrypted-media";
    frame.style.cssText = "width:min(100%,480px);height:240px;border:0";
    frame.src = "https://www.youtube.com/embed/" + id + "?playsinline=1&autoplay=1";
    embed.replaceChildren(frame);
    list.replaceChildren();
    controls();
  }
  get("form").onsubmit = async event => {
    event.preventDefault();
    const query = get<HTMLInputElement>("input").value.trim();
    const token = ++request;
    const id = query.match(/(?:^|youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})(?:$|[?&#])/);
    if (id) return stream(id[1]);
    list.textContent = "Searching YouTube…";
    const tv = (window as Window & { TVC?: { search(q: string): Promise<MediaItem[]> } }).TVC;
    const items = await tv?.search(query).catch(() => []);
    if (token !== request) return;
    list.textContent = items?.length ? "" : "No results available. Paste a YouTube link.";
    for (const item of items?.slice(0, 12) ?? []) {
      const button = document.createElement("button");
      button.textContent = item.title + " · " + item.by;
      button.onclick = () => stream(item.id);
      list.append(button);
    }
  };
  function controls() {
    const d = e.dev(select.value), grid = get("section");
    grid.replaceChildren();
    const switches = d.def.stage ? [{ k: "toggle" as const, id: "pwr", name: "Power", grp: "" }] : [];
    for (const control of [...switches, ...d.def.ctls]) {
      const label = document.createElement("label");
      const name = [control.grp, control.name].filter(Boolean).join(" · ");
      label.textContent = name;
      if (control.k === "knob") {
        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = String(control.min);
        slider.max = String(control.max);
        slider.step = String(control.step ?? .01);
        slider.value = String(d.st[control.id]);
        const value = document.createElement("output");
        const update = () => value.textContent = slider.value + " " + (control.unit ?? "");
        update();
        slider.oninput = () => { e.set(d, control.id, slider.valueAsNumber); update(); };
        label.append(slider, value);
      } else if (control.k === "select") {
        const choices = document.createElement("select");
        control.opts.forEach(opt => choices.add(new Option(opt)));
        choices.selectedIndex = d.st[control.id];
        choices.onchange = () => e.set(d, control.id, choices.selectedIndex);
        label.append(choices);
      } else {
        const button = document.createElement("button");
        button.textContent = control.k === "button" ? name : d.st[control.id] ? "On" : "Off";
        button.onclick = () => {
          if (control.k === "button") e.act(d, control.id);
          else e.set(d, control.id, d.st[control.id] ? 0 : 1);
          controls();
        };
        label.append(button);
      }
      grid.append(label);
    }
    get("[data-patch]").textContent = e.cables.filter(c => c.a.dev === d || c.b.dev === d)
      .map(c => c.a.label + " → " + c.b.label).join("  •  ");
  }
  select.onchange = controls;
  e.subs.add(() => {
    if (!main.st.main || server.st.play && embed.childElementCount) stopMusic();
    if (dialog.open && !dialog.querySelector('input[type="range"]:focus')) controls();
  });
  const history: number[][] = [];
  const speakers = e.dev("spk").ports;
  function draw() {
    const rms = speakers.map(p => e.lvl(p));
    history.push(rms);
    if (history.length > 100) history.shift();
    ctx.fillStyle = "#091420";
    ctx.fillRect(0, 0, 960, 540);
    ctx.font = "bold 24px monospace";
    ctx.fillStyle = "#bdeee9";
    ctx.fillText("AUD-N  /  7.1     " + (main.st.main ? "ACTIVE" : "STANDBY") + "      " + e.cables.length + " PATCHES", 26, 40);
    ctx.font = "18px monospace";
    ctx.fillText("RMS                       PEAK dBFS     CHANNEL HISTORY", 26, 84);
    speakers.forEach((port, i) => {
      const y = 104 + 40 * i;
      const pk = e.pk(port);
      ctx.fillStyle = "#dfebfa";
      ctx.fillText(port.def.name.split(" ")[1], 26, y + 18);
      ctx.fillText(pk < -89 ? "—" : pk.toFixed(1), 325, y + 18);
      ctx.fillStyle = "#223448";
      ctx.fillRect(82, y, 224, 20);
      ctx.fillStyle = pk >= -1 ? "#ff695a" : "#57e0b3";
      ctx.fillRect(82, y, Math.min(224, Math.max(0, rms[i] + 64) * 3.5), 20);
      history.forEach((sample, j) => {
        const level = Math.max(0, Math.min(1, (sample[i] + 70) / 70));
        ctx.fillStyle = 'hsl(' + (210 - 210 * level) + ' 80% ' + (10 + level * 48) + '%)';
        ctx.fillRect(420 + (100 - history.length + j) * 5, y, 4, 23);
      });
    });
    ctx.strokeStyle = "#ffc068";
    ctx.lineWidth = 3;
    ctx.beginPath();
    history.forEach((sample, j) => ctx.lineTo(26 + (100 - history.length + j) * 9, 495 - Math.max(0, 60 + Math.max(...sample))));
    ctx.stroke();
    ctx.fillStyle = "#a9bbd0";
    ctx.fillText("MAX RMS HISTORY                              TAP TO CONTROL", 26, 525);
    if (dialog.open) {
      mirror.drawImage(canvas, 0, 0);
      get("[data-power]").textContent = main.st.main ? "Power off" : "Power on";
      const d = e.dev(select.value);
      const ports = d.ports.filter(p => p.cables.length);
      const peak = Math.max(-90, ...ports.flatMap(p => Array.from({ length: p.def.ch ?? 1 }, (_, i) => e.pk(p, i))));
      get("[role=status]").textContent = (e.pwr(d) ? "Powered" : "Off") + " · " + (ports.length ? "Port peak " + (peak <= -90 ? "—" : peak.toFixed(1)) + " dBFS" : "No signal ports");
    }
  }
  return { draw, open() {
    if (document.pointerLockElement) document.exitPointerLock();
    e.ensure();
    controls();
    dialog.showModal();
    draw();
  } };
}
