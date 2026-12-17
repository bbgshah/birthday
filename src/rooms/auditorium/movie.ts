import { createDriveAudioCard } from "./drive/audio-card";
import type { DriveMovie } from "./drive/source";
import { driveMediaURL, mountDriveLibrary } from "./drive/library";
import { housePower } from "../mansion/power";
import { displayGlass } from "../mansion/display-glass";
import * as THREE from "three";
import { SCREEN } from "./layout";
import type { VDesc } from "./studio/types";

type AudioTransport = {
  load(file: File, report: (message: string) => void): Promise<HTMLAudioElement | undefined>;
  cancel(): void;
  clear(): void;
  toggle(): void;
  setPlaying(on: boolean): void;
  setLoop(on: boolean): void;
  prepare(): void;
  output(transmit: boolean): void;
};

export function createCinemaPlayer(panel: THREE.Mesh) {
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "metadata";
  let current: HTMLMediaElement | HTMLImageElement = video;
  let imageURL: string | undefined, videoURL: string | undefined;
  let label = "", transmitting = false, selection = 0;
  let transport: AudioTransport | undefined;
  let driveMovie: DriveMovie | undefined, remoteDrive = false;
  let driveAudioCard: ReturnType<typeof createDriveAudioCard> | undefined;

  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Audi Screen 1 playback controls");
  dialog.style.cssText = "color-scheme:dark;color:#fff;background:#151922;border:1px solid #626b80;border-radius:16px;padding:20px;max-width:min(430px,85vw);z-index:2147483647;font:inherit";
  const controls = document.createElement("div");
  controls.innerHTML = `
    <p><button type="button" data-open-media>Open media</button>
      <input type="file" aria-label="Open local image, video or audio" accept="image/*,video/*,audio/*,audio/mpeg,.mp3,.flac,.mkv,.m4a,.m4v,.opus,.heic,.heif" hidden></p>
    <p role="status">Choose a local image, video or audio file.</p>
    <p role="group" aria-label="Auditorium output">
      <button type="button" data-preview-mode aria-pressed="true">Preview</button>
      <button type="button" data-transmit aria-pressed="false">Transmit</button>
    </p>
    <p><button type="button" data-play="video" disabled>Play</button>
      <input type="range" data-seek aria-label="Seek media" min="0" max="0" step="0.1" disabled>
      <label data-loop hidden><input type="checkbox"> Loop audio</label></p>`;
  const form = document.createElement("form");
  form.method = "dialog";
  form.innerHTML = "<button>Close controls</button>";
  dialog.append(controls, form);
  document.body.append(dialog);

  const status = controls.querySelector<HTMLElement>("[role=status]")!;
  const play = controls.querySelector<HTMLButtonElement>("[data-play]")!;
  const seek = controls.querySelector<HTMLInputElement>("[data-seek]")!;
  const file = controls.querySelector<HTMLInputElement>('[type="file"]')!;
  const loop = controls.querySelector<HTMLInputElement>('[type="checkbox"]')!;
  const preview = controls.querySelector<HTMLButtonElement>("[data-preview-mode]")!;
  const transmit = controls.querySelector<HTMLButtonElement>("[data-transmit]")!;
  function setOutput(on: boolean) {
    on = on && housePower.on("cinemaAV");
    const changed = transmitting !== on;
    transmitting = on;
    preview.setAttribute("aria-pressed", String(!on));
    transmit.setAttribute("aria-pressed", String(on));
    transport?.output(on);
    if (changed && driveMovie && !remoteDrive) controls.dispatchEvent(new Event("cinema-drive-state"));
  }
  preview.onclick = () => setOutput(false);
  transmit.onclick = () => setOutput(true);
  dialog.addEventListener("keydown", event => event.stopPropagation());
  const pick = () => file.click();
  controls.querySelector<HTMLButtonElement>("[data-open-media]")!.onclick = pick;
  const isAudio = () => current instanceof HTMLAudioElement;
  const media = () => current instanceof HTMLMediaElement ? current : undefined;

  function syncTransport() {
    const el = media();
    const audio = isAudio();
    play.dataset.play = current === video ? "video" : audio ? "audio" : "image";
    play.disabled = !el || el.readyState < 1 || !!el.error;
    play.textContent = !el || el.paused ? "Play" : "Pause";
    play.hidden = seek.hidden = !el;
    const finite = !!el && !play.disabled && Number.isFinite(el.duration) && el.duration > 0;
    seek.disabled = !finite;
    seek.max = finite ? String(el.duration) : "0";
    if (document.activeElement !== seek) seek.value = finite ? String(el.currentTime) : "0";
    loop.closest("label")!.hidden = !audio;
    loop.checked = audio && !!el?.loop;
  }
  function bindEvents(el: HTMLMediaElement) {
    for (const event of ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended", "error"])
      el.addEventListener(event, () => { if (el === current) syncTransport(); });
  }
  bindEvents(video);
  function start() {
    transport?.prepare();
    void video.play().catch(error => {
      if (error.name !== "AbortError" && !video.error && current === video) status.textContent = "Press Play to start the video.";
    });
  }
  video.addEventListener("error", async () => {
    if (current !== video) return;
    if (!driveMovie) { status.textContent = "This video could not play. Try an H.264 MP4."; return; }
    const movie = driveMovie, src = video.src, error = video.error;
    const base = `Drive could not play this movie. Media error ${error?.code ?? "?"} ${error?.message ?? ""}`;
    status.textContent = base + ". Asking Drive why…";
    let detail: string;
    try {
      const stop = new AbortController();
      const res = await fetch(src, { referrerPolicy: "strict-origin-when-cross-origin", signal: stop.signal });
      if (res.ok) { detail = `Drive answered ${res.status} (${res.headers.get("content-type")}), so access works.`; stop.abort(); }
      else {
        const text = await res.text();
        let reason = text.replace(/<[^>]*>/g, " ");
        try { const e = JSON.parse(text).error; reason = `${e.errors?.[0]?.reason ?? ""} ${e.message}`; } catch { /* not JSON */ }
        detail = `Drive answered ${res.status}: ${reason.replace(/\s+/g, " ").trim().slice(0, 240)}`;
      }
    } catch (e) { detail = `Request failed: ${e}`; }
    if (driveMovie === movie && current === video) status.textContent = `${base}. ${detail}`;
  });

  function releaseImage() {
    if (imageURL) URL.revokeObjectURL(imageURL);
    imageURL = undefined;
  }
  function releaseVideo() {
    video.pause();
    if (video.hasAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
    video.removeAttribute("crossorigin");
    if (videoURL) URL.revokeObjectURL(videoURL);
    videoURL = undefined;
    driveMovie = undefined;
    driveAudioCard = undefined;
    remoteDrive = false;
  }

  function useDrive(movie: DriveMovie, remote: boolean) {
    const url = driveMediaURL(movie);
    if (!url) return false;
    if (driveMovie?.id === movie.id) return true;
    selection++;
    setOutput(false);
    transport?.cancel();
    transport?.clear();
    releaseImage();
    releaseVideo();
    driveMovie = movie;
    if (movie.kind === "audio") driveAudioCard = createDriveAudioCard(video,movie.title);
    remoteDrive = remote;
    current = video;
    label = movie.title;
    status.textContent = label;
    video.crossOrigin = "anonymous";
    video.src = url;
    video.load();
    syncTransport();
    return true;
  }
  function clearSharedDrive() {
    if (!remoteDrive) return;
    setOutput(false);
    releaseVideo();
    label = "";
    status.textContent = "The host stopped the Drive stream.";
    syncTransport();
  }
  mountDriveLibrary(controls, movie => {
    if (!useDrive(movie,false)) return false;
    controls.dispatchEvent(new Event("cinema-drive-state"));
    return true;
  });

  function togglePlayback() {
    if (isAudio()) transport?.toggle();
    else if (current === video) { if (video.paused) start(); else video.pause(); }
  }
  play.onclick = togglePlayback;
  seek.oninput = () => { const el = media(); if (el && !seek.disabled) el.currentTime = seek.valueAsNumber; };
  seek.onblur = syncTransport;
  loop.onchange = () => transport?.setLoop(loop.checked);
  file.onchange = async () => {
    const selected = file.files?.[0];
    file.value = "";
    if (!selected) return;
    const attempt = ++selection;
    // Changing the selected media returns the auditorium output to Preview.
    setOutput(false);
    transport?.cancel();
    status.textContent = "Opening " + selected.name + "…";
    const audioExtension = /\.(flac|mp3|wav|m4a|aac|ogg|opus|aiff?|alac)$/i.test(selected.name);
    const picture = selected.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|avif|bmp|svg|ico|heic|heif|tiff?)$/i.test(selected.name);
    if (picture && !audioExtension) {
      const image = new Image(), url = URL.createObjectURL(selected);
      image.src = url;
      try { await image.decode(); }
      catch {
        URL.revokeObjectURL(url);
        if (attempt === selection) status.textContent = "This image could not open in this browser.";
        return;
      }
      if (attempt !== selection) { URL.revokeObjectURL(url); return; }
      releaseVideo();
      releaseImage();
      transport?.clear();
      imageURL = url;
      current = image;
    } else if (!audioExtension && (selected.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv|avi|mpe?g)$/i.test(selected.name))) {
      releaseImage();
      releaseVideo();
      transport?.clear();
      current = video;
      videoURL = URL.createObjectURL(selected);
      video.src = videoURL;
      start();
    } else {
      if (!transport) { status.textContent = "Audio playback is unavailable."; return; }
      const audio = await transport.load(selected, message => {
        if (attempt === selection) status.textContent = message;
      });
      if (attempt !== selection || !audio) return;
      releaseVideo();
      releaseImage();
      current = audio;
      bindEvents(audio);
      transport.setPlaying(true);
    }
    label = selected.name;
    status.textContent = label;
    syncTransport();
  };

  const pause = () => { if (!video.paused) video.pause(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  let feedMesh: THREE.Mesh | undefined, feedTex: THREE.CanvasTexture | undefined;

  function feed(source: HTMLCanvasElement | null) {
    if (!source) { if (feedMesh) feedMesh.visible = false; return; }
    if (!feedMesh) {
      feedTex = new THREE.CanvasTexture(source);
      feedTex.colorSpace = THREE.SRGBColorSpace;
      feedTex.minFilter = THREE.LinearFilter;
      feedTex.generateMipmaps = false;
      feedTex.repeat.x = -1;
      feedTex.offset.x = 1;
      const arc = SCREEN.panelWidth / SCREEN.radius, radius = SCREEN.radius - .02;
      feedMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, SCREEN.panelHeight, 40, 1, true, -Math.PI / 2 - arc / 2, arc),
        displayGlass({ map: feedTex, side: THREE.BackSide }, "cinema", "cinemaAV", .035),
      );
      feedMesh.name = "Studio feed";
      panel.add(feedMesh);
    }
    feedMesh.visible = true;
    feedTex!.image = source;
    feedTex!.needsUpdate = true;
  }

  function signal(): VDesc | null {
    if (driveAudioCard && video.readyState >= 2) return driveAudioCard;
    if (current === video && video.readyState >= 2 && video.videoWidth) {
      return { el: video, w: video.videoWidth, h: video.videoHeight, name: label, res: driveMovie ? "Drive video" : "Local video", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
    }
    if (current instanceof HTMLImageElement) {
      return { el: current, w: current.naturalWidth, h: current.naturalHeight, name: label, res: "Local image", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
    }
    return null;
  }

  (window as any).Cinema = {
    video, controls,
    active: () => current === video && Boolean(videoURL || driveMovie),
    drive: () => driveMovie,
    useSharedDrive: (movie: DriveMovie) => useDrive(movie,true),
    clearSharedDrive,
    transmitting: () => transmitting,
    output: setOutput,
  };
  return {
    pick,
    media,
    get title() { return label; },
    togglePlayback,
    clearTransmission: () => setOutput(false),
    isAudio,
    signal,
    get transmitting() { return transmitting; },
    attachAudio(audio: AudioTransport) { transport = audio; },
    syncTransport,
    mount(target?: HTMLElement) {
      if (target) target.append(controls);
      else dialog.insertBefore(controls, form);
    },
    video,
    pause,
    feed,
    open() {
      if (document.pointerLockElement) document.exitPointerLock();
      dialog.insertBefore(controls, form);
      if (!dialog.open) dialog.showModal();
    },
  };
}
