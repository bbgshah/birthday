import * as THREE from "three";

import { CONTROL_ROOMS } from "../layout";
import type { Point } from "../layout";
import { buildAcoustics } from "./acoustics";
import { Engine } from "./engine";
import { buildScene } from "./scene";
import { createLocalAudio } from "./local-audio";
import type { createCinemaPlayer } from "../movie";
import { paintVideo } from "./video";

type Interact = (size: [number, number, number], pos: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
export interface StudioApi { interact: Interact; os: ReturnType<typeof createCinemaPlayer> }

// AUD-N: a working audio/video control room. Nothing plays until the equipment is powered and cabled correctly.
export function buildStudio(contents: THREE.Group, api: StudioApi) {
  const r = CONTROL_ROOMS[0], e = new Engine();
  const inRoom = (p: Point) => p.x > r.x1 && p.x < r.x2 && p.z > r.z1 && p.z < r.z2 && p.y < 3.2;
  buildAcoustics(contents, r.x2 - r.x1, r.z2 - r.z1, { doorX: r.doorX - (r.x1 + r.x2) / 2, power: () => { e.ensure(); const p = e.dev("pow"); e.set(p, "main", p.st.main ? 0 : 1); return p.st.main === 1; }, interact: api.interact, inRoom });

  const feed = document.createElement("canvas"); feed.width = 1152; feed.height = 512;
  const fx = feed.getContext("2d")!; let fed = false, lastF = 0, audible = true;
  const scene = buildScene(contents, e, { interact: api.interact, inRoom, feed, movie: api.os });
  const video = api.os.video;
  const server = e.dev("ms");
  server.n.movie = api.os.movie;
  server.n.pick = api.os.pick;
  api.os.attachAudio({
    ...createLocalAudio(e),
    setPlaying: on => e.set(server, "play", Number(on)),
    setLoop: on => e.set(server, "loop", Number(on)),
  });
  e.subs.add(api.os.syncTransport);
  let direct: GainNode | undefined, studio: GainNode | undefined;
  function routeMovie() {
    if (!e.ctx) return;
    if (!direct || !studio) {
      const source = e.ctx.createMediaElementSource(video);
      direct = e.ctx.createGain();
      studio = e.ctx.createGain();
      source.connect(direct).connect(e.ctx.destination);
      source.connect(studio).connect(e.dev("ms").n.mix);
    }
    const active = e.dev("pow").st.main === 1;
    direct.gain.value = active ? 0 : 1;
    studio.gain.value = active ? 1 : 0;
  }
  e.subs.add(routeMovie);
  video.addEventListener("play", () => {
    if (e.ctx) e.ensure();
    e.stopTests();
    e.set(e.dev("ms"), "play", 0);
  });
  e.subs.add(() => { if (e.dev("ms").st.play) api.os.pause(); });

  (window as any).Studio = { engine: e };
  return {
    update(camera: THREE.Camera, zone: string) {
      const p = camera.position;
      if (e.ctx) {
        // Suspend the studio audio graph outside the auditorium.
        const heard = zone === "auditorium";
        if (heard !== audible) {
          if (!heard) {
            e.stopTests();
            e.set(server, "play", 0);
          }
          audible = heard; void (heard ? e.ctx.resume() : e.ctx.suspend()); }
        if (heard) e.sp.update(camera, inRoom(p));
      }
      scene.update(camera, zone);
      if (zone !== "auditorium") return;
      if (!fed && !e.ctx && !api.os.movie()) return;
      const now = performance.now();
      if (now - lastF < 40) return;
      lastF = now;
      const movie = api.os.movie();
      const signal = e.ctx ? e.screen() : null;
      if (signal) {
        paintVideo(fx, feed.width, feed.height, signal);
        api.os.feed(feed);
        fed = true;
      } else {
        if (fed) api.os.feed(null);
        fed = false;
        fx.fillStyle = "#050506";
        fx.fillRect(0, 0, feed.width, feed.height);
        if (movie && movie.readyState >= 2) {
          const scale = Math.min(feed.width / movie.videoWidth, feed.height / movie.videoHeight);
          const w = movie.videoWidth * scale, h = movie.videoHeight * scale;
          fx.drawImage(movie, (feed.width - w) / 2, (feed.height - h) / 2, w, h);
        }
      }
    },
  };
}
