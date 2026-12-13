import { nowPlaying } from "./now-playing";
import type { Engine } from "./engine";
import type { MediaItem } from "../../../tvos/types";
import type { Mesh } from "three";

export function createConsole(e: Engine, canvas: HTMLCanvasElement, pauseMovie: () => void,
  movie: HTMLDialogElement, feed: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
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
  const power = () => {
    e.ensure();
    if (!main.st.main) e.set(main, "main", 1);
  };
  const player = get("[data-player]"), embed = get("[data-embed]"), list = get("[data-list]");
  // Keep one iframe alive when switching from the desk to the cinema seats.
  const dock = document.createElement("div");
  const stop = document.createElement("button");
  stop.textContent = "Stop YouTube";
  stop.style.cssText = "background:#142331;color:white;border:0;padding:7px 12px;display:block;margin-left:auto";
  stop.onclick = () => stopMusic();
  dock.append(embed, stop);
  document.body.append(dock);
  let session: ReturnType<typeof nowPlaying> | undefined;
  let request = 0;
  function positionPlayer() {
    const atDesk = right && !screen.hidden && !player.hidden;
    dock.hidden = !session;
    if (!session) return;
    const style = atDesk
      ? "left:50%;top:50%;width:660px;height:371px;transform:" + screen.style.transform + " translateY(60px)"
      : "right:10px;bottom:10px;width:min(320px,95vw);height:200px";
    if (dock.dataset.layout === style) return;
    dock.dataset.layout = style;
    dock.style.cssText = "position:fixed;z-index:2147483647;" + style;
    stop.hidden = atDesk;
    stop.style.display = atDesk ? "none" : "block";
    if (!atDesk) dock.style.bottom = "48px";
  }
  dock.hidden = true;
  const share = get<HTMLButtonElement>("[data-share]");
  const shareStatus = get("[data-share-status]");
  let tab: MediaStream | undefined;
  let tabAudio: MediaStreamAudioSourceNode | undefined;
  let choosingTab = false;
  let shareMessage = "";

  function updateShareButton() {
    share.hidden = !session || !navigator.mediaDevices?.getDisplayMedia;
    share.disabled = choosingTab;
    share.textContent = tab ? "Stop tab meter" : "Meter tab audio";
    shareStatus.textContent = shareMessage;
  }

  function stopTabMeter() {
    tabAudio?.disconnect();
    tab?.getTracks().forEach(track => track.stop());
    if (tab) e.sp.setMonitoringOnly(false);
    tab = tabAudio = undefined;
    shareMessage = "";
    updateShareButton();
  }

  share.onclick = async () => {
    if (tab) return stopTabMeter();
    const trackSession = session;
    if (!trackSession || choosingTab) return;
    choosingTab = true;
    shareMessage = "Choose the Birthday tab and enable Share tab audio.";
    updateShareButton();
    try {
      const options = {
        video: { displaySurface: "browser" },
        audio: { channelCount: { ideal: 2 }, suppressLocalAudioPlayback: false },
        preferCurrentTab: true,
        systemAudio: "exclude",
      };
      const shared = await navigator.mediaDevices.getDisplayMedia(options);
      const video = shared.getVideoTracks()[0];
      const audio = shared.getAudioTracks()[0];
      if (session !== trackSession || !audio || video?.getSettings().displaySurface !== "browser") {
        shared.getTracks().forEach(track => track.stop());
        if (session === trackSession) shareMessage = "Select a browser tab with Share tab audio enabled.";
        return;
      }
      tab = shared;
      audio.addEventListener("ended", stopTabMeter, { once: true });
      video.addEventListener("ended", stopTabMeter, { once: true });
      // Meter the tab mix through the rack. The tab already plays audio locally.
      e.sp.setMonitoringOnly(true);
      tabAudio = e.ctx!.createMediaStreamSource(shared);
      tabAudio.connect(server.n.mix);
      shareMessage = "Tab audio is feeding the studio meters.";
    } catch {
      stopTabMeter();
      if (session === trackSession) shareMessage = "Tab audio sharing did not start.";
    } finally {
      choosingTab = false;
      updateShareButton();
    }
  };

  function stopMusic() {
    request++;
    session?.dispose();
    session = undefined;
    stopTabMeter();
    server.n.nowPlaying = undefined;
    dock.hidden = true;
    embed.replaceChildren();
    list.replaceChildren();
    player.hidden = true;
    program.hidden = !right;
    get("[data-music]").textContent = "YouTube";
  }
  get("[data-close]").onclick = leave;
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
    media.value = "ms";
    controls();
  };
  get("[data-audio]").onclick = () => e.act(server, "loadAudio");
  get("[data-music]").onclick = () => {
    if (!player.hidden) return stopMusic();
    power();
    e.set(server, "pwr", 1);
    player.hidden = false;
    program.hidden = true;
    get("[data-music]").textContent = "Cinema";
    get("[data-player] input").focus();
  };
  function stream(id: string, item?: MediaItem) {
    if (!/^[\w-]{11}$/.test(id)) return;
    request++;
    session?.dispose();
    pauseMovie();
    e.stopTests();
    e.set(server, "play", 0);
    const frame = document.createElement("iframe");
    frame.title = "YouTube music player";
    frame.allow = "autoplay; encrypted-media";
    frame.style.cssText = "display:block;width:100%;height:100%;border:0";
    frame.src = "https://www.youtube.com/embed/" + id + "?playsinline=1&autoplay=1&enablejsapi=1&origin=" + encodeURIComponent(location.origin);
    embed.style.height = "100%";
    embed.replaceChildren(frame);
    session = nowPlaying(frame, item ?? { id, title: "YouTube Music", by: "" });
    server.n.nowPlaying = session.signal;
    updateShareButton();
    positionPlayer();
    list.replaceChildren();
    controls();
  }
  get("[data-player] form").onsubmit = async event => {
    event.preventDefault();
    const query = get<HTMLInputElement>("[data-player] input").value.trim();
    if (session) {
      stopMusic();
      player.hidden = false;
      program.hidden = true;
      get("[data-music]").textContent = "Cinema";
    }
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
      button.onclick = () => stream(item.id, item);
      list.append(button);
    }
  };
  function controls() {
    const d = e.dev(right ? media.value : select.value);
    const grid = (right ? program : monitor).querySelector("section")!;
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
  }
  media.onchange = select.onchange = controls;
  e.subs.add(() => {
    if (!main.st.main || !server.st.pwr || (server.st.play && session)) stopMusic();
    if (!screen.hidden && !screen.querySelector('section input[type="range"]:focus')) controls();
  });
  const history: number[][] = [];
  const speakers = e.dev("spk").ports;
  function draw() {
    if (session) positionPlayer();
    const rms = speakers.map(p => e.lvl(p));
    history.push(rms);
    if (history.length > 100) history.shift();
    ctx.fillStyle = "#091420";
    ctx.fillRect(0, 0, 960, 540);
    ctx.font = "bold 24px monospace";
    ctx.fillStyle = "#bdeee9";
    ctx.fillText("AUD-N  /  7.1     " + (main.st.main ? "ACTIVE" : "STANDBY"), 26, 40);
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
    ctx.fillText("MAX RMS HISTORY", 26, 525);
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
      const ports = d.ports.filter(p => p.cables.length);
      const peak = Math.max(-90, ...ports.flatMap(p => Array.from({ length: p.def.ch ?? 1 }, (_, i) => e.pk(p, i))));
      const level = ports.length ? "Port peak " + (peak <= -90 ? "—" : peak.toFixed(1)) + " dBFS" : "No signal ports";
      get("[role=status]").textContent = tab ? "Tab mix · " + level
        : session ? shareMessage || "YouTube player · tab audio not shared"
        : (e.pwr(d) ? "Powered" : "Off") + " · " + level;
    }
  }
  function close() {
    if (session) positionPlayer();
    else stopMusic();
    movie.append(...get("[data-movie]").childNodes);
  }
  function open(mesh: Mesh, playback: boolean) {
    e.ensure();
    right = playback;
    monitor.hidden = right;
    program.hidden = !right || !!session;
    player.hidden = !right || !session;
    get("header strong").textContent = right ? "AUDI SCREEN 1   /   PLAYBACK" : "AUD-N   /   MONITORING";
    get("[data-demo]").hidden = get("[data-music]").hidden = get("[data-audio]").hidden = !right;
    if (right) get("[data-movie]").append(...movie.childNodes);
    updateShareButton();
    controls();
    monitor.scrollTop = program.scrollTop = player.scrollTop = 0;
    window.dispatchEvent(new CustomEvent("studio:focus", { detail: { mesh, screen, close } }));
  }
  return { draw, open, stopMusic };
}
