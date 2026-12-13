import * as THREE from "three";

import { SCREEN } from "./layout";

const demoURL = new URL("../../assets/cinema-test.mp4", import.meta.url).href;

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
  dialog.innerHTML = `
    <strong>Audi Screen 1</strong>
    <p role="status">Choose a test clip or a movie file.</p>
    <p><button type="button" data-demo>Play test clip</button> <label>Open movie <input type="file" accept="video/*"></label></p>
    <p><button type="button" data-play disabled>Play</button> <input type="range" aria-label="Seek" min="0" max="0" step="0.1" disabled></p>
    <form method="dialog"><button>Close controls</button></form>`;
  document.body.append(dialog);
  dialog.addEventListener("keydown", event => event.stopPropagation());
  const status = dialog.querySelector("p")!;
  const play = dialog.querySelector<HTMLButtonElement>("[data-play]")!;
  const seek = dialog.querySelector<HTMLInputElement>('[type="range"]')!;
  const file = dialog.querySelector<HTMLInputElement>('[type="file"]')!;

  function start() {
    void video.play().catch(error => {
      if (error.name !== "AbortError" && !video.error) status.textContent = "Press Play to start the movie.";
    });
  }

  function load(url: string, label: string, objectURL?: string) {
    video.pause();
    if (image) image.visible = false;
    if (fileURL) URL.revokeObjectURL(fileURL);
    fileURL = objectURL;
    seek.value = "0";
    seek.disabled = play.disabled = true;
    status.textContent = label;
    video.src = url;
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
    play.disabled = false;
  });
  video.addEventListener("durationchange", () => {
    const finite = Number.isFinite(video.duration) && video.duration > 0;
    seek.disabled = !finite;
    seek.max = finite ? String(video.duration) : "0";
  });
  video.addEventListener("timeupdate", () => { seek.value = String(video.currentTime); });
  video.addEventListener("error", () => {
    if (image) image.visible = false;
    play.disabled = seek.disabled = true;
    status.textContent = "This video could not play. Try an H.264 MP4.";
  });
  for (const event of ["play", "pause", "ended"]) {
    video.addEventListener(event, () => { play.textContent = video.paused ? "Play" : "Pause"; });
  }
  play.onclick = () => { if (video.paused) start(); else video.pause(); };
  seek.oninput = () => { if (!seek.disabled) video.currentTime = seek.valueAsNumber; };
  dialog.querySelector<HTMLButtonElement>("[data-demo]")!.onclick = () => load(demoURL, "Cinema test clip");
  file.onchange = () => {
    const selected = file.files?.[0];
    if (!selected) return;
    const url = URL.createObjectURL(selected);
    load(url, selected.name, url);
    file.value = "";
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

  (window as any).Cinema = { video, controls: dialog, demo: () => load(demoURL, "Cinema test clip"), isDemo: () => !!video.src && !fileURL };

  return {
    controls: dialog,
    video,
    movie: () => image?.visible ? video : null,
    pause,
    feed,
    open() {
      if (document.pointerLockElement) document.exitPointerLock();
      if (!dialog.open) dialog.showModal();
    },
  };
}
