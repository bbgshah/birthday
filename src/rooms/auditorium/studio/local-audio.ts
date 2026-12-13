import type { Engine } from "./engine";

// Local tracks stay on this device and feed the same rack outputs as the media server.
export function createLocalAudio(e: Engine) {
  const server = e.dev("ms");
  let request = 0;
  let cancelPending: (() => void) | undefined;
  let current: { element: HTMLAudioElement; source: MediaElementAudioSourceNode; url: string } | undefined;

  function release(element: HTMLAudioElement, url: string) {
    element.pause();
    element.removeAttribute("src");
    element.load();
    URL.revokeObjectURL(url);
  }

  return {
    cancel() {
      request++;
      cancelPending?.();
      cancelPending = undefined;
    },
    clear() {
      if (!current) return;
      const { source, element, url } = current;
      current = undefined;
      e.set(server, "play", 0);
      source.disconnect();
      release(element, url);
      server.n.el = undefined;
      server.n.fileName = undefined;
      server.n.onPlaybackError = undefined;
    },
    async load(file: File, report: (message: string) => void) {
      const attempt = ++request;
      cancelPending?.();
      const ctx = e.ensure();
      const flac = /\.flac$/i.test(file.name) || /^audio\/(?:x-)?flac$/i.test(file.type);
      // Some file pickers provide no MIME type or use application/octet-stream.
      const url = URL.createObjectURL(flac ? file.slice(0, file.size, "audio/flac") : file);
      const element = document.createElement("audio");
      element.preload = "metadata";
      const playable = await new Promise<boolean>(resolve => {
        const finish = (ok: boolean) => {
          clearTimeout(timeout);
          element.onloadedmetadata = element.onerror = null;
          resolve(ok);
        };
        const timeout = window.setTimeout(() => finish(false), 15_000);
        cancelPending = () => finish(false);
        element.onloadedmetadata = () => finish(true);
        element.onerror = () => finish(false);
        element.src = url;
      });
      if (attempt === request) cancelPending = undefined;
      if (!playable || attempt !== request) {
        release(element, url);
        if (attempt === request) report(flac ? "This FLAC could not be decoded. Try another FLAC file." : "This audio file could not play.");
        return;
      }

      let source: MediaElementAudioSourceNode;
      try {
        source = ctx.createMediaElementSource(element);
        source.connect(server.n.mix);
      } catch {
        release(element, url);
        report("The audio file could not connect to the console.");
        return;
      }
      if (current) {
        current.source.disconnect();
        release(current.element, current.url);
      }
      current = { element, source, url };
      server.n.el = element;
      server.n.fileName = file.name;
      server.n.onPlaybackError = report;
      element.addEventListener("ended", () => { if (current?.element === element) e.set(server, "play", 0); });
      element.addEventListener("error", () => {
        if (current?.element !== element) return;
        e.set(server, "play", 0);
        report("This audio file could not play.");
      });
      e.set(server, "pwr", 1);
      return element;
    },
    toggle() {
      e.ensure();
      if (current) e.set(server, "play", server.st.play ? 0 : 1);
    },
  };
}
