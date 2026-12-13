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
      const mp3 = /\.mp3$/i.test(file.name) || /^audio\/(?:x-)?(?:mp3|mpeg3?|mpeg-3)$/i.test(file.type);
      // Desktop and mobile pickers can omit the type or report a generic MIME type.
      const type = flac ? "audio/flac" : mp3 ? "audio/mpeg" : file.type;
      const media = type === file.type ? file : file.slice(0, file.size, type);
      const url = URL.createObjectURL(media);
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
        if (attempt === request) {
          const format = flac ? "FLAC" : mp3 ? "MP3" : "audio file";
          report(`This ${format} could not be decoded.`);
        }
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
