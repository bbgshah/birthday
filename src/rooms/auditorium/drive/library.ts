import { listMovies, mediaURL, type DriveMovie } from "./source";

const browserKey = import.meta.env.VITE_DRIVE_API_KEY?.trim() ?? "";
const host = () => (window as Window & { isCinemaPartyHost?: () => boolean }).isCinemaPartyHost?.() === true;

export function driveMediaURL(movie: unknown) {
  return mediaURL(movie,browserKey);
}

export function mountDriveLibrary(controls: HTMLElement, load: (movie: DriveMovie) => boolean) {
  const tools = document.createElement("div");
  tools.innerHTML = '<p><button type="button">Drive movies</button></p><section hidden><p role="status" aria-live="polite"></p><select aria-label="Drive movie"></select> <button type="button">Load in Preview</button> <button type="button">More movies</button></section>';
  controls.prepend(tools);
  const [open, choose, more] = tools.querySelectorAll("button");
  const section = tools.querySelector("section")!;
  const info = tools.querySelector("p[role=status]")!;
  const picker = tools.querySelector("select")!;
  const catalog = new Map<string, DriveMovie>();
  let next: string | undefined, busy = false;

  function sync() {
    picker.hidden = choose.hidden = catalog.size === 0;
    choose.disabled = busy || !picker.value;
    more.hidden = !next;
    more.disabled = open.disabled = busy;
  }
  async function browse(append: boolean) {
    section.hidden = false;
    if (!browserKey) { info.textContent = "Drive movies will be available after the browser API key is configured."; return; }
    if (busy) return;
    if (!host()) { info.textContent = "The party host selects the Drive movie."; return; }
    busy = true;
    sync();
    info.textContent = "Loading Drive movies…";
    try {
      const page = await listMovies(browserKey,append ? next : undefined);
      if (!append) { picker.replaceChildren(); catalog.clear(); }
      for (const m of page.movies) {
        if (catalog.has(m.id)) continue;
        catalog.set(m.id,m);
        picker.add(new Option(m.title,m.id));
      }
      next = page.next;
      info.textContent = catalog.size ? "Select a movie or song to preview." :
        next ? "This page has no supported movies. Choose More movies." : "No supported downloadable media in the folder.";
    } catch (error) {
      info.textContent = error instanceof Error ? error.message : "Drive could not connect.";
    } finally {
      busy = false;
      sync();
    }
  }
  open.onclick = () => void browse(false);
  more.onclick = () => void browse(true);
  choose.onclick = () => {
    const movie = catalog.get(picker.value);
    if (!host() || !movie || !load(movie)) return;
    info.textContent = "Media loaded. Press Play to cue it, then Transmit to share playback.";
  };
  picker.onchange = sync;
  sync();
}
