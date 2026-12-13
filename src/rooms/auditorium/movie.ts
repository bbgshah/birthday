import * as THREE from "three";

import { SCREEN } from "./layout";

type AudioTransport = {
  load(file: File, report: (message: string) => void): Promise<HTMLAudioElement | undefined>;
  cancel(): void;
  toggle(): void;
};

export function createCinemaPlayer(panel: THREE.Mesh) {
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "metadata";
  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.x = -1;
  texture.offset.x = 1;
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, toneMapped: false });
  let image: THREE.Mesh | undefined;
  let fileURL: string | undefined;

  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Audi Screen 1 playback controls");
  dialog.style.cssText = "color-scheme:dark;color:#fff;background:#151922;border:1px solid #626b80;border-radius:16px;padding:20px;max-width:min(430px,85vw);z-index:2147483647;font:inherit";
  const controls = document.createElement("div");
  controls.innerHTML = `
    <p><button type="button" data-open-media>Open media</button>
      <input type="file" aria-label="Open local audio or video" accept="audio/*,video/*,.flac,.mp3,.wav,.m4a,.aac,.ogg,.opus,.mp4,.mov,.webm,.m4v" hidden></p>
    <p role="status">Choose a local audio or video file.</p>
    <p><button type="button" data-play="video" disabled>Play</button>
      <input type="range" data-seek aria-label="Seek media" min="0" max="0" step="0.1" disabled>
      <label data-loop hidden><input type="checkbox"> Loop audio</label></p>`;
  const form = document.createElement("form");
  form.method = "dialog";
  form.innerHTML = "<button>Close controls</button>";
  dialog.append(controls, form);
  document.body.append(dialog);
  dialog.addEventListener("keydown", event => event.stopPropagation());
  const status = controls.querySelector<HTMLElement>("[role=status]")!;
  const play = controls.querySelector<HTMLButtonElement>("[data-play]")!;
  const seek = controls.querySelector<HTMLInputElement>("[data-seek]")!;
  const file = controls.querySelector<HTMLInputElement>('[type="file"]')!;
  const loop = controls.querySelector<HTMLInputElement>('[type="checkbox"]')!;
  let current: HTMLMediaElement = video;
  let transport: (AudioTransport & { setPlaying(on: boolean): void; setLoop(on: boolean): void }) | undefined;
  let selection = 0;
  const pick = () => file.click();
  controls.querySelector<HTMLButtonElement>("[data-open-media]")!.onclick = pick;

  function syncTransport() {
    const videoActive = current === video;
    play.dataset.play = videoActive ? "video" : "audio";
    play.disabled = current.readyState < 1 || !!current.error;
    play.textContent = current.paused ? "Play" : "Pause";
    const finite = !play.disabled && Number.isFinite(current.duration) && current.duration > 0;
    seek.disabled = !finite;
    seek.max = finite ? String(current.duration) : "0";
    seek.value = finite ? String(current.currentTime) : "0";
    loop.closest("label")!.hidden = videoActive;
    loop.checked = !videoActive && current.loop;
  }
  function bindEvents(el: HTMLMediaElement) {
    for (const event of ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended", "error"])
      el.addEventListener(event, () => { if (el === current) syncTransport(); });
  }
  bindEvents(video);
  function start() {
    void video.play().catch(error => {
      if (error.name !== "AbortError" && !video.error && current === video) status.textContent = "Press Play to start the movie.";
    });
  }

  function load(file: File) {
    video.pause();
    if (image) image.visible = false;
    if (fileURL) URL.revokeObjectURL(fileURL);
    fileURL = URL.createObjectURL(file);
    current = video;
    status.textContent = file.name;
    video.src = fileURL;
    syncTransport();
    start();
  }

  video.addEventListener("loadeddata", () => {
    if (!video.videoWidth || !video.videoHeight) return;
    const ratio = video.videoWidth / video.videoHeight;
    const width = Math.min(SCREEN.panelWidth, SCREEN.panelHeight * ratio);
    const height = Math.min(SCREEN.panelHeight, SCREEN.panelWidth / ratio);
    const radius = SCREEN.radius - .012;
    const arc = width / SCREEN.radius;
    const geometry = new THREE.CylinderGeometry(radius, radius, height, 40, 1, true, -Math.PI / 2 - arc / 2, arc);
    if (!image) {
      image = new THREE.Mesh(geometry, material);
      image.name = "Audi Screen 1 movie";
      panel.add(image);
    } else {
      image.geometry.dispose();
      image.geometry = geometry;
    }
    image.visible = true;
    if (current === video) syncTransport();
  });
  video.addEventListener("error", () => {
    if (image) image.visible = false;
    if (current === video) status.textContent = "This video could not play. Try an H.264 MP4.";
  });
  play.onclick = () => {
    if (current !== video) transport?.toggle();
    else if (video.paused) start();
    else video.pause();
  };
  seek.oninput = () => { if (!seek.disabled) current.currentTime = seek.valueAsNumber; };
  loop.onchange = () => transport?.setLoop(loop.checked);
  file.onchange = async () => {
    const selected = file.files?.[0];
    file.value = "";
    if (!selected) return;
    const attempt = ++selection;
    const audioExtension = /\.(flac|mp3|wav|m4a|aac|ogg|opus)$/i.test(selected.name);
    if (!audioExtension && (selected.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv)$/i.test(selected.name))) {
      transport?.cancel();
      transport?.setPlaying(false);
      load(selected);
      return;
    }
    if (!transport) { status.textContent = "Audio playback is unavailable."; return; }
    status.textContent = "Opening " + selected.name + "…";
    const audio = await transport.load(selected, message => {
      if (attempt === selection) status.textContent = message;
    });
    if (attempt !== selection || !audio) return;
    video.pause();
    if (image) image.visible = false;
    current = audio;
    bindEvents(audio);
    syncTransport();
    status.textContent = selected.name;
    transport.setPlaying(true);
  };

  const pause = () => { if (!video.paused) video.pause(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

  // Picture from the studio's display processor (a canvas). Covers the whole panel while a signal arrives.
  let feedMesh: THREE.Mesh | undefined, feedTex: THREE.CanvasTexture | undefined;
  function feed(source: HTMLCanvasElement | null) {
    if (!source) { if (feedMesh) feedMesh.visible = false; return; }
    if (!feedMesh) {
      feedTex = new THREE.CanvasTexture(source);
      feedTex.colorSpace = THREE.SRGBColorSpace; feedTex.minFilter = THREE.LinearFilter; feedTex.generateMipmaps = false;
      feedTex.repeat.x = -1; feedTex.offset.x = 1;
      const arc = SCREEN.panelWidth / SCREEN.radius, radius = SCREEN.radius - .02;
      feedMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, SCREEN.panelHeight, 40, 1, true, -Math.PI / 2 - arc / 2, arc),
        new THREE.MeshBasicMaterial({ map: feedTex, side: THREE.BackSide, toneMapped: false }),
      );
      feedMesh.name = "Studio feed";
      panel.add(feedMesh);
    }
    feedMesh.visible = true;
    feedTex!.needsUpdate = true;
  }

  (window as any).Cinema = { video, controls, active: () => current === video && Boolean(video.src) };

  return {
    controls,
    pick,
    isAudio: () => current !== video,
    attachAudio(audio: NonNullable<typeof transport>) { transport = audio; },
    syncTransport,
    mount(target?: HTMLElement) {
      if (target) target.append(controls);
      else dialog.insertBefore(controls, form);
    },
    video,
    movie: () => image?.visible ? video : null,
    pause,
    feed,
    open() {
      if (document.pointerLockElement) document.exitPointerLock();
      dialog.insertBefore(controls, form);
      if (!dialog.open) dialog.showModal();
    },
  };
}
