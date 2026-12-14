export type DriveMovie = { ticket: string; title: string };

function configuredEndpoint() {
  try {
    const url = new URL(import.meta.env.VITE_DRIVE_CINEMA_URL?.trim() ?? "");
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    return url.protocol === "https:" || (local && url.protocol === "http:") ? url.origin : "";
  } catch {
    return "";
  }
}
const endpoint = configuredEndpoint();
const host = () => (window as Window & { isCinemaPartyHost?: () => boolean }).isCinemaPartyHost?.() === true;
const checkMovie = (value: unknown): value is DriveMovie => {
  const movie = value as Partial<DriveMovie> | null;
  return !!movie && typeof movie.ticket === "string" && /^[\w-]{43}$/.test(movie.ticket)
    && typeof movie.title === "string" && movie.title.length <= 512;
};

export function driveMediaURL(movie: unknown) {
  return endpoint && checkMovie(movie) ? new URL("/media/" + movie.ticket, endpoint).href : "";
}

export function mountDriveLibrary(controls: HTMLElement, load: (movie: DriveMovie) => void) {
  if (!endpoint) return (_movie: DriveMovie) => {};
  const tools = document.createElement("div");
  tools.innerHTML = '<p><button type="button">Drive movies</button></p><section hidden><p role="status" aria-live="polite"></p><select aria-label="Drive movie"></select> <button type="button">Load in Preview</button> <button type="button">More movies</button></section>';
  controls.prepend(tools);
  const [open, choose, more] = tools.querySelectorAll("button");
  const section = tools.querySelector("section")!;
  const info = tools.querySelector("p[role=status]")!;
  const picker = tools.querySelector("select")!;
  let session = "", page = "", busy = false;
  const show = () => {
    choose.disabled = busy || !picker.value;
    more.hidden = !page;
    more.disabled = busy;
    open.disabled = busy;
  };
  const run = async (task: () => Promise<void>) => {
    if (busy || !host()) {
      if (!host()) { section.hidden = false; info.textContent = "The party host selects the Drive movie."; }
      return;
    }
    busy = true;
    show();
    try { await task(); }
    catch (error) { info.textContent = error instanceof Error ? error.message : "Drive could not connect."; }
    finally { busy = false; show(); }
  };
  async function api(path: string, bearer = session, method = "GET") {
    const result = await fetch(new URL(path, endpoint), {
      method, headers: bearer ? { Authorization: "Bearer " + bearer } : {},
      signal: AbortSignal.timeout(18000),
    });
    if (result.status === 204) return null;
    const data = await result.json();
    if (!result.ok || data.error) {
      if (result.status === 401 && bearer === session) session = "";
      throw Error(data.error ?? "Drive request failed.");
    }
    return data;
  }
  async function browse(append = false) {
    const list = await api("/movies" + (append ? "?page=" + encodeURIComponent(page) : ""));
    if (!append) picker.replaceChildren();
    for (const m of list.movies) {
      const option = document.createElement("option");
      option.value = m.id;
      option.textContent = m.name;
      picker.append(option);
    }
    page = list.next || "";
    info.textContent = picker.length ? "Select a movie to preview." :
      page ? "This page has no supported videos. Choose More movies." : "No supported downloadable videos in the configured folder.";
  }
  open.onclick = () => {
    section.hidden = false;
    if (session) { void run(() => browse()); return; }
    if (!host()) { info.textContent = "The party host selects the Drive movie."; return; }
    if (busy) return;
    const popup = window.open("about:blank", "_blank");
    if (!popup) { info.textContent = "Allow pop-ups for Google sign-in."; return; }
    popup.opener = null;
    void run(async () => {
      info.textContent = "Complete Google sign-in in the new tab.";
      try {
        const auth = await api("/oauth/start", "", "POST");
        popup.location.href = auth.url;
        for (let i = 0; i < 145; i++) {
          await new Promise(resolve => window.setTimeout(resolve, 2000));
          const result = await api("/oauth/poll", auth.poll);
          if (result) {
            session = result.key;
            await browse();
            return;
          }
        }
        throw Error("Sign-in timed out. Choose Drive movies to retry.");
      } finally { popup.close(); }
    });
  };
  more.onclick = () => void run(() => browse(true));
  choose.onclick = () => void run(async () => {
    const selected = await api("/movies/" + encodeURIComponent(picker.value) + "/stream", session, "POST");
    if (!checkMovie(selected)) throw Error("Invalid movie response.");
    load(selected);
    info.textContent = "Movie loaded. Press Play to cue it, then Transmit to share it.";
  });
  picker.onchange = show;
  show();
  return (movie: DriveMovie) => {
    if (session) void api("/media/"+movie.ticket+"/revoke",session,"POST").catch(()=>{});
  };
}
