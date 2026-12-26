import {mediaDecodeMessage} from "./studio/audio-reliability.ts";
import { cacheTitle } from "./drive/cache";
import { createDriveAudioCard } from "./drive/audio-card";
import type { DriveMovie } from "./drive/source";
import { driveMediaURL, mountDriveLibrary } from "./drive/library";
import { housePower } from "../mansion/power";
import { watchScreen } from "../mansion/screen-light";
import * as THREE from "three";
import type { VDesc } from "./studio/types";

type AudioTransport = {
  load(file: File, report: (message: string) => void): Promise<HTMLAudioElement | undefined>;
  cancel(): void;
  clear(): void;
  setPlaying(on: boolean): void;
  setLoop(on: boolean): void;
  prepare(): void;
  playbackBlock(transmit: boolean): string | undefined;
  output(transmit: boolean): void;
};

let movieSession:AbortController|undefined;
export function createCinemaPlayer(panel: THREE.Mesh) {
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "metadata";
  let current: HTMLMediaElement | HTMLImageElement = video;
  let imageURL: string | undefined, videoURL: string | undefined;
  let pendingImage:{image:HTMLImageElement;url:string;cancel:()=>void}|undefined;
  let label = "", transmitting = false, selection = 0, waitingForRack = false;
  let transport: AudioTransport | undefined;
  let queuedTransmit: HTMLMediaElement | undefined;
  let download:AbortController|undefined;
  function request(command:string,value?:unknown){
    return !controls.dispatchEvent(new CustomEvent("party-command",{cancelable:true,detail:{command,value}}));
  }
  let driveMovie: DriveMovie | undefined, remoteDrive = false;
  let driveAudioCard: ReturnType<typeof createDriveAudioCard> | undefined;

  const controls = document.createElement("div");
  controls.className="cinema-transport";
  controls.innerHTML = `
    <p class="media-local"><button type="button" data-open-media>Open media</button>
      <input type="file" aria-label="Open local image, video or audio" accept="image/*,video/*,audio/*,audio/mpeg,.mp3,.flac,.mkv,.m4a,.m4v,.opus,.heic,.heif" hidden></p>
    <p data-media-status role="status">Choose a local image, video or audio file.</p>
    <p data-buffer role="status"></p>
    <button type="button" data-enable hidden>Enable playback</button>
    <p role="group" aria-label="Auditorium output">
      <button type="button" data-preview-mode aria-pressed="true">Preview</button>
      <button type="button" data-transmit aria-pressed="false">Transmit</button>
    </p>
    <p class="media-timeline"><button type="button" data-play="video" disabled>Play</button>
      <input type="range" data-seek aria-label="Seek media" min="0" max="0" step="0.1" disabled>
      <span data-times hidden></span>
      <label data-loop hidden><input type="checkbox"> Loop audio</label></p>
    <label data-picture>Picture size<select aria-label="Picture size"></select></label>`;
  // Keep the original file input connected for rack shortcuts on mobile Safari.
  const parking=document.createElement("div");
  parking.hidden=true;
  parking.append(controls);
  document.body.append(parking);
  const status = controls.querySelector<HTMLElement>("[data-media-status]")!;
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
    if (!on) queuedTransmit = undefined;
    preview.setAttribute("aria-pressed", String(!on));
    transmit.setAttribute("aria-pressed", String(on));
    transport?.output(on);
    if (changed && driveMovie && !remoteDrive) controls.dispatchEvent(new Event("cinema-drive-state"));
  }
  preview.onclick = () => {if(!remoteDrive||!request("preview"))setOutput(false);};
  transmit.onclick = () => {
    if(remoteDrive&&request("transmit"))return;
    const alreadyPlaying=media()?.paused===false;
    setOutput(true);
    if (!transmitting) {
      status.textContent = "Turn on Screen + audio to transmit.";
      return;
    }
    const el = media();
    if (!alreadyPlaying && label && el?.paused && !el.error) {
      queuedTransmit = el;
      start();
    }
  };
  const times=controls.querySelector<HTMLElement>("[data-times]")!;
  const clock=(seconds:number)=>Math.floor(seconds/60)+":"+String(Math.floor(seconds%60)).padStart(2,"0");
  let pickedFromPhone=false;
  const pick = () => {
    if (remoteDrive) return;
    transport?.prepare();
    pickedFromPhone=!!controls.closest(".home-cinema");
    file.click();
  };
  controls.querySelector<HTMLButtonElement>("[data-open-media]")!.onclick = pick;
  const isAudio = () => current instanceof HTMLAudioElement;
  const media = () => current instanceof HTMLMediaElement ? current : undefined;

  function syncTransport() {
    const el = media();
    if (waitingForRack && el && !el.error) {
      const block = transport?.playbackBlock(transmitting);
      if (block) status.textContent = block;
      else {
        waitingForRack = false;
        if (queuedTransmit === el && transmitting) {
          queueMicrotask(() => { if (queuedTransmit === el && media() === el && transmitting) start(); });
        } else status.textContent = "Rack ready. Press Play.";
      }
    }
    const audio = isAudio();
    play.dataset.play = current === video ? "video" : audio ? "audio" : "image";
    play.disabled = !el || el.readyState < 1 || !!el.error;
    play.textContent = !el || el.paused ? "Play" : "Pause";
    play.hidden = seek.hidden = !el;

    const finite = !!el && !play.disabled && Number.isFinite(el.duration) && el.duration > 0;
    times.hidden=!finite || !controls.closest(".home-cinema");
    if(el && !times.hidden){
      const value=clock(el.currentTime)+" / "+clock(el.duration);
      if(times.textContent!==value)times.textContent=value;
    }
    seek.disabled = !finite;
    seek.max = finite ? String(el.duration) : "0";
    if (document.activeElement !== seek) seek.value = finite ? String(el.currentTime) : "0";
    loop.closest("label")!.hidden = !audio;
    loop.checked = audio && !!el?.loop;
  }
  function bindEvents(el: HTMLMediaElement) {
    for (const event of ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended", "error"])
      el.addEventListener(event, () => {
        if (el !== current) return;
        // Preserve playback events and queued starts even when the transport is parked.
        if (event === "timeupdate" && !waitingForRack &&
            (document.hidden || controls.closest("[hidden]"))) return;
        syncTransport();
      });
  }
  bindEvents(video);
  function start() {
    transport?.prepare();
    const block = transport?.playbackBlock(transmitting);
    if (block) {
      waitingForRack = true;
      status.textContent = block;
      return;
    }
    queuedTransmit = undefined;
    waitingForRack = false;
    status.textContent = label;
    if (current instanceof HTMLAudioElement) {
      transport?.setPlaying(true);
      return;
    }
    if (driveMovie && transmitting && !controls.dispatchEvent(new Event("party-drive-start",{cancelable:true}))) return;
    void video.play().catch(error => {
      if (error.name !== "AbortError" && !video.error && current === video) status.textContent = "Press Play to start the video.";
    });
  }
  video.addEventListener("error", () => {
    if (current === video) status.textContent = driveMovie
      ? mediaDecodeMessage(video.error?.code,driveMovie.kind==="audio"?"audio":"video",true)+" Check Viewer access and download permissions."
      : mediaDecodeMessage(video.error?.code,"video");
  });

  function cancelPendingImage() {
    const pending=pendingImage;
    pendingImage=undefined;
    if(!pending)return;
    pending.cancel();
    pending.image.removeAttribute("src");
    URL.revokeObjectURL(pending.url);
  }
  function releaseImage() {
    if (imageURL) URL.revokeObjectURL(imageURL);
    imageURL = undefined;
    if(current instanceof HTMLImageElement)current.removeAttribute("src");
  }
  function releaseVideo() {
    if (driveMovie && !remoteDrive && transmitting) setOutput(false);
    controls.dispatchEvent(new Event("cinema-drive-clear"));
    download?.abort();
    download=undefined;
    delete video.dataset.download;
    video.pause();
    if (video.hasAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
    video.removeAttribute("crossorigin");
    if (videoURL) URL.revokeObjectURL(videoURL);
    videoURL = undefined;
    video.preload="metadata";
    controls.querySelector<HTMLElement>("[data-buffer]")!.textContent="";
    controls.querySelector<HTMLButtonElement>("[data-enable]")!.hidden=true;
    driveMovie = undefined;
    driveAudioCard = undefined;
    remoteDrive = false;
  }

  function useDrive(movie: DriveMovie, remote: boolean) {
    const url = driveMediaURL(movie);
    if (!url) return false;
    if (driveMovie?.id === movie.id) return true;
    selection++;
    cancelPendingImage();
    waitingForRack = false;
    setOutput(false);
    transport?.cancel();
    transport?.clear();
    releaseImage();
    releaseVideo();
    driveMovie = movie;
    controls.dispatchEvent(new Event("cinema-drive-load"));
    if (movie.kind === "audio") driveAudioCard = createDriveAudioCard(video,movie.title);
    remoteDrive = remote;
    current = video;
    label = movie.title;
    status.textContent = label;
    video.preload="auto";
    video.crossOrigin = "anonymous";
    const job=download=new AbortController();
    video.dataset.download="0";
    const timeout=setTimeout(()=>job.abort(),120000);
    void cacheTitle(url,job.signal,n=>{
      if(download===job)video.dataset.download=String(n);
    }).catch(()=>undefined).then(blob=>{
      clearTimeout(timeout);
      if(download!==job)return;
      download=undefined;
      delete video.dataset.download;
      video.src=blob?(videoURL=URL.createObjectURL(blob)):url;
      video.load();
    });
    syncTransport();
    return true;
  }
  function clearSharedDrive() {
    if (!remoteDrive) return;
    setOutput(false);
    releaseVideo();
    label = "";
    status.textContent = "The host stopped the Server stream.";
    syncTransport();
  }
  mountDriveLibrary(controls, movie => {
    if(request("select",movie))return true;
    if (!useDrive(movie,false)) return false;
    controls.dispatchEvent(new Event("cinema-drive-state"));
    return true;
  });

  function togglePlayback() {
    if (remoteDrive && request("toggle"))return;
    if (current instanceof HTMLAudioElement) { if (current.paused) start(); else transport?.setPlaying(false); }
    else if (current === video) { if (video.paused) start(); else video.pause(); }
  }
  play.onclick = togglePlayback;
  function seekMedia(time:number) {
    const el=media();
    if(remoteDrive && request("seek",time))return;
    if (el && Number.isFinite(time)) el.currentTime=time;
  }
  seek.oninput = () => { if (!seek.disabled) seekMedia(seek.valueAsNumber); };
  seek.onchange = () => seek.blur();
  seek.onblur = syncTransport;
  loop.onchange = () => transport?.setLoop(loop.checked);
  file.onchange = async () => {
    const selected = file.files?.[0];
    file.value = "";
    if (!selected) return;
    const attempt = ++selection;
    cancelPendingImage();
    const playToHall = pickedFromPhone || transmitting;
    queuedTransmit = undefined;
    waitingForRack = false;
    transport?.cancel();
    status.textContent = "Opening " + selected.name + "…";
    const audioExtension = /\.(flac|mp3|wav|m4a|aac|ogg|opus|aiff?|alac)$/i.test(selected.name);
    const picture = selected.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|avif|bmp|svg|ico|heic|heif|tiff?)$/i.test(selected.name);
    if (picture && !audioExtension) {
      const image = new Image(), url = URL.createObjectURL(selected);
      let cancel=()=>{};
      const canceled=new Promise<never>((_,reject)=>{cancel=()=>reject(Error("Image opening canceled"));});
      pendingImage={image,url,cancel};
      image.src=url;
      const timeout=setTimeout(cancel,12000);
      try{await Promise.race([image.decode(),canceled]);}
      catch{
        if(pendingImage?.image===image)cancelPendingImage();
        if(attempt===selection)status.textContent="This image could not open in this browser.";
        return;
      }finally{clearTimeout(timeout);}
      if(attempt!==selection||pendingImage?.image!==image)return;
      pendingImage=undefined; // ownership transfers to the selected programme
      releaseVideo();
      releaseImage();
      transport?.clear();
      imageURL = url;
      current = image;
      setOutput(playToHall);
    } else if (!audioExtension && (selected.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv|avi|mpe?g)$/i.test(selected.name))) {
      releaseImage();
      releaseVideo();
      transport?.clear();
      current = video;
      videoURL = URL.createObjectURL(selected);
      video.src = videoURL;
      setOutput(playToHall);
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
      setOutput(playToHall);
    }
    label = selected.name;
    status.textContent = label;
    if (current instanceof HTMLMediaElement) start();
    syncTransport();
  };

  const pause = () => { if (!video.paused && !(driveMovie && transmitting)) video.pause(); };
  movieSession?.abort();
  movieSession=new AbortController();
  movieSession.signal.addEventListener("abort",()=>{
    selection++;
    cancelPendingImage();
    releaseImage();
    download?.abort();
    video.dispatchEvent(new Event("cinema-retired"));
    video.pause();
    video.removeAttribute("src");
    video.load();
    if(videoURL)URL.revokeObjectURL(videoURL);
    videoURL=undefined;
    parking.remove();
  },{once:true});
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); },{signal:movieSession.signal});
  let feedMesh: THREE.Mesh | undefined, feedTex: THREE.CanvasTexture<HTMLCanvasElement|null> | undefined;
  let feedIdle:ReturnType<typeof setTimeout>|undefined;
  function releaseFeed(){
    if(!feedTex||feedMesh?.visible)return;
    // The feed texture is uniquely owned here; the curved panel geometry
    // and the producer's canvases are shared and must never be disposed.
    if(feedMesh){
      const material=feedMesh.material as THREE.MeshBasicMaterial;
      material.map=null;
      material.needsUpdate=true;
    }
    feedTex.dispose();
    feedTex.image=null;
  }
  movieSession.signal.addEventListener("abort",()=>{
    clearTimeout(feedIdle);
    watchScreen(null);
    if(feedMesh){
      feedMesh.removeFromParent();
      (feedMesh.material as THREE.Material).dispose();
      feedMesh.visible=false;
    }
    releaseFeed();
  },{once:true});

  function feed(source: HTMLCanvasElement | null) {
    watchScreen(source);
    panel.visible = !source;
    if (!source) {
      if(feedMesh){
        feedMesh.visible=false;
        // Small idle grace avoids reallocating on gallery/lift thresholds.
        if(feedIdle===undefined&&feedTex?.image)feedIdle=setTimeout(()=>{feedIdle=undefined;releaseFeed();},5000);
      }
      return;
    }
    clearTimeout(feedIdle);feedIdle=undefined;
    if (!feedMesh) {
      feedTex = new THREE.CanvasTexture(source);
      feedTex.colorSpace = THREE.SRGBColorSpace;
      feedTex.minFilter = THREE.LinearFilter;
      feedTex.generateMipmaps = false;
      feedTex.repeat.x = -1;
      feedTex.offset.x = 1;
      feedMesh = new THREE.Mesh(
        panel.geometry,
        new THREE.MeshBasicMaterial({map:feedTex, side:THREE.BackSide, toneMapped:false}),
      );
      feedMesh.name = "Studio feed";
      // Sibling surfaces share the exact arc. Only one participates in a draw.
      feedMesh.position.copy(panel.position);
      panel.parent!.add(feedMesh);
    }
    const material=feedMesh.material as THREE.MeshBasicMaterial;
    if(!material.map){material.map=feedTex!;material.needsUpdate=true;}
    feedMesh.visible = true;
    feedTex!.image = source;
    feedTex!.needsUpdate = true;
  }

  function signal(): VDesc | null {
    if (driveAudioCard && video.readyState >= 2) return driveAudioCard;
    if (current === video && video.readyState >= 2 && video.videoWidth) {
      return { el: video, w: video.videoWidth, h: video.videoHeight, name: label, res: driveMovie ? "Server video" : "Local video", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
    }
    if (current instanceof HTMLImageElement) {
      return { el: current, w: current.naturalWidth, h: current.naturalHeight, name: label, res: "Local image", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
    }
    return null;
  }

  const remote = {
    atLanding:false,
    video, controls, syncTransport,
    releasePhone(target: HTMLElement) {
      if (controls.parentElement===target) parking.append(controls);
    },
    readyForDrive:()=>!transport?.playbackBlock(transmitting),
    active: () => current === video && Boolean(videoURL || driveMovie),
    drive: () => driveMovie,
    selectDrive:(movie:DriveMovie)=>useDrive(movie,false),
    useSharedDrive: (movie: DriveMovie) => useDrive(movie,true),
    clearSharedDrive,
    transmitting: () => transmitting,
    output: setOutput,
  };
  Object.assign(window,{Cinema:remote});
  return {
    pick,remote,
    pictureSize: controls.querySelector<HTMLSelectElement>("[data-picture] select")!,
    media,
    get title() { return label; },
    togglePlayback, seekMedia,
    setOutput: (on:boolean)=>{ if (!remoteDrive||!request(on?"transmit":"preview")) setOutput(on); },
    clearTransmission: () => setOutput(false),
    isAudio,
    signal,
    get transmitting() { return transmitting; },
    attachAudio(audio: AudioTransport) { transport = audio; },
    syncTransport,
    mount(target?: HTMLElement) {
      if (target) target.append(controls);
      else if (!controls.closest(".home-cinema")) parking.append(controls);
    },
    video,
    pause,
    feed,
  };
}
