import * as THREE from "three";

import { housePower } from "../../mansion/power";
import { CONTROL_ROOMS } from "../layout";
import type { Point } from "../layout";
import { buildAcoustics } from "./acoustics";
import { Engine } from "./engine";
import { buildScene } from "./scene";
import { createLocalAudio } from "./local-audio";
import type { createCinemaPlayer } from "../movie";
import { paintNoSignal, paintVideo } from "./video";
import type { VDesc } from "./types";

type Interact = (size: [number, number, number], pos: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
export interface StudioApi { interact: Interact; os: ReturnType<typeof createCinemaPlayer> }

export function buildStudio(contents: THREE.Group, { interact, os }: StudioApi) {
  const r = CONTROL_ROOMS[0], e = new Engine();
  const power = e.dev("pow"), server = e.dev("ms");
  const inRoom = (p: Point) => p.x > r.x1 && p.x < r.x2 && p.z > r.z1 && p.z < r.z2 && p.y < 3.2;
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
  const scene = buildScene(contents, e, {
    interact: (size, pos, label, range, available, action) =>
      interact(size, pos, label, range, p => housePower.on("studio") && available(p), action),
    inRoom, feed, movie: os,
  });
  let studioLive = housePower.on("studio");
  housePower.listen(() => {
    const next = housePower.on("studio");
    if (studioLive && !next) {
      e.stopTests();
      e.set(server, "play", 0);
      e.set(power, "main", 0);
      os.clearTransmission();
      os.pause();
      os.feed(null);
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
  os.attachAudio({
    ...createLocalAudio(e),
    prepare,
    output: on => {
      if (on) prepare();
      e.sp?.setTransmitting(on);
    },
    setPlaying: on => { if (on) prepare(); e.set(server, "play", Number(on)); },
    setLoop: on => e.set(server, "loop", Number(on)),
  });
  e.subs.add(os.syncTransport);
  video.addEventListener("play", () => {
    e.stopTests();
    e.set(server, "play", 0);
  });
  e.subs.add(() => { if (server.st.play) os.pause(); });
  (window as any).Studio = { engine: e };

  let picture: VDesc | null = null, output: HTMLCanvasElement | null = null;
  let seenVideoTime = -1, lastFrame = 0, audible = false;
  function paint(next: VDesc | null) {
    const time = next?.el instanceof HTMLVideoElement ? next.el.currentTime : -1;
    const changed = picture?.el !== next?.el || picture?.fit !== next?.fit || picture?.br !== next?.br ||
      picture?.ct !== next?.ct || picture?.sat !== next?.sat || picture?.rasterHeight !== next?.rasterHeight ||
      picture?.osd.join("\n") !== next?.osd.join("\n") || time !== seenVideoTime || Boolean(next?.render);
    if (!changed) return false;
    picture = next;
    seenVideoTime = time;
    paintVideo(fx, feed.width, feed.height, next);
    return true;
  }

  return {
    update(camera: THREE.Camera, zone: string) {
      // In the hall you hear the hall system; on the roof only inside the control room, at the desk monitors.
      const inside = zone === "roof" && inRoom(camera.position);
      const heard = (zone === "auditorium" || inside) && housePower.on("studio");
      if (e.ctx && heard !== audible) {
        audible = heard;
        if (!heard) {
          e.stopTests();
          e.set(server, "play", 0);
          os.pause();
        }
        void (heard ? e.ctx.resume() : e.ctx.suspend()).catch(() => {});
      }
      if (heard) e.sp?.update(camera, inside);
      if (!heard) { output = null; return; }

      const now = performance.now();
      if (now >= lastFrame) {
        lastFrame = Math.max(now, lastFrame) + 1000 / 30 - 1;
        const next = os.transmitting ? e.screen() : os.signal() ?? (os.isAudio() ? server.def.video?.(server, e, "hdmi") ?? null : null);
        const changed = paint(next);
        const target = power.st.main && housePower.on("cinemaAV") ? (os.transmitting && next ? feed : standby) : null;
        if (target !== output || (target === feed && changed)) {
          output = target;
          os.feed(target);
        }
      }
      scene.update(camera, zone);
    },
  };
}
