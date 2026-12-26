import * as THREE from "three";

import { housePower } from "../../mansion/power";
import { CONTROL_ROOMS } from "../layout";
import type { Point } from "../layout";
import { buildAcoustics } from "./acoustics";
import { Engine } from "./engine";
import { buildScene } from "./scene";
import { STEM_INPUT } from "./devices/processing";
import { createStemTransport } from "./stem-transport";
import { createLocalAudio } from "./local-audio";
import type { createCinemaPlayer } from "../movie";
import { paintNoSignal, paintVideo, pictureSizes } from "./video";
import { createVideoFrameObserver } from "./frame-observer";
import type { VDesc } from "./types";

type Interact = (size: [number, number, number], pos: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
interface StudioApi { interact: Interact; os: ReturnType<typeof createCinemaPlayer> }

export function buildStudio(contents: THREE.Group, { interact, os }: StudioApi) {
  const r = CONTROL_ROOMS[0], e = new Engine();
  const scaler = e.dev("vsc"), size = os.pictureSize;
  pictureSizes.forEach((label,i) => size.add(new Option(label,String(i))));
  const syncSize = () => {
    if (size.selectedIndex !== scaler.st.fit) size.selectedIndex = scaler.st.fit;
  };
  syncSize();
  e.subs.add(syncSize);
  size.onchange = () => e.set(scaler,"fit",size.selectedIndex);
  const stems = createStemTransport(e);
  const power = e.dev("pow"), server = e.dev("ms");
  const inRoom = (p: Point) => p.x > r.x1 && p.x < r.x2 && p.z > r.z1 && p.z < r.z2 && p.y > .5 && p.y < 3.2;
  buildAcoustics(contents, r.x2 - r.x1, r.z2 - r.z1, {
    doorX: r.doorX - (r.x1 + r.x2) / 2,
    toggleRack: () => { e.ensure(); e.set(power, "main", Number(!power.st.main)); },
    rackOn: () => power.st.main === 1,
    onRackChange: update => { e.subs.add(update); },
    interact, inRoom,
  });
  const feed = document.createElement("canvas"); feed.width = 1152; feed.height = 512;
  const standby = document.createElement("canvas"); standby.width = feed.width; standby.height = feed.height;
  paintNoSignal(standby.getContext("2d")!, standby.width, standby.height);
  const fx = feed.getContext("2d")!;
  paintNoSignal(fx, feed.width, feed.height);
  let output: HTMLCanvasElement | null = null;
  const scene = buildScene(contents, e, {
    interact: (size, pos, label, range, available, action) =>
      interact(size, pos, label, range, p => housePower.on("studio") && available(p), action),
    inRoom, feed, programmeFrame: () => output === feed ? feed : null, movie: os, stems,
  });
  let studioLive = housePower.on("studio");
  if(studioLive && !power.st.main) e.set(power,"main",1);
  housePower.listen(() => {
    const next = housePower.on("studio");
    if (!studioLive && next) e.set(power,"main",1);
    if (studioLive && !next) {
      e.stopTests();
      e.set(server, "play", 0);
      e.set(power, "main", 0);
      os.clearTransmission();
      os.pause();
      os.feed(null);
      output=null;
    }
    studioLive = next;
  });

  server.n.picture = os.signal;
  server.n.isAudio = os.isAudio;
  server.n.pick = os.pick;
  const video = os.video;
  let videoSource: MediaElementAudioSourceNode | undefined;
  function prepare() {
    const ctx = e.ensure();
    if (!videoSource) {
      videoSource = ctx.createMediaElementSource(video);
      videoSource.connect(server.n.mix);
    }
    if (housePower.on("studio") && !power.st.main) e.set(power, "main", 1);
  }
  function prepareMedia() {
    prepare();
    const matrix = e.dev("avp");
    if (matrix.st.in === STEM_INPUT) { stems.pause(); e.set(matrix, "in", 0); }
    if (!server.st.pwr) e.set(server, "pwr", 1);
  }
  os.attachAudio({
    ...createLocalAudio(e),
    prepare,
    playbackBlock: transmitting => {
      if (!housePower.on("studio")) return "Turn on Studio supply to play media.";
      if (transmitting && !e.dev("pa").st.pwr) return "Switch on the amplifier bank to transmit.";
      if (!e.mains[1] || (transmitting && !e.dev("pa").n.ready)) return "Rack is starting.";
    },
    output: on => {
      if (on) prepare();
      else stems.pause();
      e.sp?.setTransmitting(on);
      const matrix = e.dev("avp");
      if (matrix.n.transmitting !== on) {
        matrix.n.transmitting = on;
        matrix.def.apply?.(matrix, e);
      }
    },
    setPlaying: on => { if (on) prepareMedia(); e.set(server, "play", Number(on)); },
    setLoop: on => e.set(server, "loop", Number(on)),
  });
  e.subs.add(os.syncTransport);
  video.addEventListener("play", () => {
    if (video.dataset.preloading) return;
    prepareMedia();
    e.stopTests();
    e.set(server, "play", 0);
  });
  e.subs.add(() => {
    if (!server.st.play) return;
    os.pause();
  });
  (window as any).Studio = { engine: e };

  let picture: VDesc | null = null;
  const frames=createVideoFrameObserver(video);
  video.addEventListener("emptied",()=>{
    frames.setActive(false);
    frames.reset();
    seenVideoTime=-1;
    picture=null;
  });
  // The media decoder may be required for audio or shared playback while
  // hidden. Stop only the visual observer, not the playback transport.
  const onVisibility=()=>{if(document.hidden)frames.setActive(false)};
  document.addEventListener("visibilitychange",onVisibility);
  video.addEventListener("cinema-retired",()=>{
    frames.setActive(false);
    document.removeEventListener("visibilitychange",onVisibility);
  },{once:true});
  let seenVideoTime = -1, lastFrame = 0, audible = false;
  function paint(next: VDesc | null) {
    const time = next?.el instanceof HTMLVideoElement ? (frames.frame >= 0 ? frames.frame : next.el.currentTime) : -1;
    const changed = picture?.el !== next?.el || picture?.fit !== next?.fit || picture?.br !== next?.br ||
      picture?.ct !== next?.ct || picture?.sat !== next?.sat || picture?.rasterHeight !== next?.rasterHeight ||
      picture?.osd.join("\n") !== next?.osd.join("\n") || time !== seenVideoTime || Boolean(next?.render);
    if (!changed || !paintVideo(fx, feed.width, feed.height, next)) return false;
    picture = next;
    seenVideoTime = time;
    return true;
  }

  return {
    update(camera: THREE.Camera, zone: string, listener: THREE.Camera,galleryOpening=0,studioOpening=0,liftOpening?:number) {
      const inside = zone === "auditorium" && inRoom(camera.position);
      const gallery = zone === "speaker-gallery";
      const heard = (gallery || zone === "auditorium") && housePower.on("studio");
      if (e.ctx && heard !== audible) {
        audible = heard;
        if (!heard) {
          stems.pause();
          e.stopTests();
          e.set(server, "play", 0);
          os.pause();
        }
        void (heard ? e.ctx.resume() : e.ctx.suspend()).catch(() => {});
      }
      if (heard) e.sp?.update(listener, inside,gallery?"gallery":liftOpening!==undefined?"lift":inside?"studio":"hall",gallery?galleryOpening:liftOpening??studioOpening);
      if (!heard || gallery) {
        frames.setActive(false);
        if (output) { os.feed(null); output = null; }
        scene.update(camera, "");
        return;
      }

      const now = performance.now();
      if (document.hidden || video.dataset.preloading) { frames.setActive(false); return; }
      const preview = !os.transmitting && inside && scene.needsPreview();
      frames.setActive(os.transmitting || preview);
      // Keep the last good frame during a seek or decoder underrun.
      const buffering=os.transmitting && os.remote.active() && !video.error && (video.seeking || video.readyState<2);
      if (!buffering && now >= lastFrame) {
        lastFrame = now + (os.transmitting ? 1000 / 30 - 1 : 90);
        const next = os.transmitting ? e.screen() : !preview ? null : os.signal() ?? (os.isAudio() ? server.def.video?.(server, e, "hdmi") ?? null : null);
        if (!os.transmitting && next && !next.render) next.fit = scaler.st.fit;
        const changed = paint(next);
        const target = power.st.main && housePower.on("cinemaAV") ? (os.transmitting && next ? feed : standby) : null;
        if (target !== output || (target === feed && changed)) {
          output = target;
          os.feed(target);
        }
      }
      e.meterBudget = 12;
      scene.update(camera, zone);
    },
  };
}
