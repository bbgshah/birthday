import type { Engine } from "../engine";
import { nowPlaying } from "../now-playing";
import type { MediaItem } from "../../../../tvos/types";
import { createTabMeter } from "./tab-meter";

export function createStudioPlayback(e: Engine, screen: HTMLElement, program: HTMLElement,
  isRight: () => boolean, pauseMovie: () => void, selectServer: () => void, refreshControls: () => void) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => screen.querySelector<T>(selector)!;
  const main = e.dev("pow"), server = e.dev("ms");
  function power() {
    e.ensure();
    if (!main.st.main) e.set(main, "main", 1);
  }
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
    const atDesk = isRight() && !screen.hidden && !player.hidden;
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
  const tabMeter = createTabMeter(e, server, get("[data-share]"), get("[data-share-status]"), () => session);

  function stopMusic() {
    request++;
    session?.dispose();
    session = undefined;
    tabMeter.stop();
    server.n.nowPlaying = undefined;
    dock.hidden = true;
    embed.replaceChildren();
    list.replaceChildren();
    player.hidden = true;
    program.hidden = !isRight();
    get("[data-music]").textContent = "YouTube";
  }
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
    selectServer();
    refreshControls();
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
    shown = id;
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
    tabMeter.update();
    positionPlayer();
    list.replaceChildren();
    refreshControls();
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
  let shown = '';
  (window as any).SyncStudio = {
    get: () => session ? shown : '',
    frame: () => session ? embed.querySelector('iframe') : null,
    set: (id: string) => {
      if (!id) { if (session) stopMusic(); return; }
      if (session && shown === id) return;
      power();
      e.set(server, 'pwr', 1);
      player.hidden = false;
      program.hidden = true;
      get('[data-music]').textContent = 'Cinema';
      stream(id);
    },
  };
  return {
    get active() { return !!session; },
    get monitoringLabel() {
      if (tabMeter.active) return "Tab mix";
      return session ? tabMeter.message || "YouTube player · tab audio not shared" : "";
    },
    get meteringTab() { return tabMeter.active; },
    open(right: boolean) {
      program.hidden = !right || !!session;
      player.hidden = !right || !session;
      tabMeter.update();
      player.scrollTop = 0;
    },
    positionPlayer,
    stopMusic,
  };
}
