import * as THREE from "three";

import { AUDITORIUM, CONTROL_ROOMS } from "../layout";
import type { Point } from "../layout";
import { buildAcoustics } from "./acoustics";
import { Engine } from "./engine";
import { buildScene } from "./scene";
import { paintVideo } from "./video";

type Interact = (size: [number, number, number], pos: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
export interface StudioApi { interact: Interact; os: { feed(cv: HTMLCanvasElement | null): void } }

// AUD-N: a working audio/video control room. Nothing plays until the equipment is powered and cabled correctly.
export function buildStudio(contents: THREE.Group, api: StudioApi) {
  const r = CONTROL_ROOMS[0], e = new Engine();
  const inRoom = (p: Point) => p.x > r.x1 && p.x < r.x2 && p.z > r.z1 && p.z < r.z2 && p.y < 3.2;
  buildAcoustics(contents, r.x2 - r.x1, r.z2 - r.z1, { doorX: r.doorX - (r.x1 + r.x2) / 2, power: () => { e.ensure(); const p = e.dev("pow"); e.set(p, "main", p.st.main ? 0 : 1); return p.st.main === 1; }, interact: api.interact, inRoom });
  const scene = buildScene(contents, e, { interact: api.interact, inRoom });
  const feed = document.createElement("canvas"); feed.width = 1152; feed.height = 512;
  const fx = feed.getContext("2d")!; let fed = false, lastF = 0, audible = true;
  const dir = new THREE.Vector3();
  (window as any).Studio = { engine: e };
  return {
    update(camera: THREE.Camera, zone: string) {
      const p = camera.position;
      if (e.ctx) {
        // The studio is only audible from the auditorium, hall and stairs; suspend its audio graph elsewhere.
        const heard = zone === "auditorium" || zone === "hall" || zone === "stairs";
        if (heard !== audible) { audible = heard; void (heard ? e.ctx.resume() : e.ctx.suspend()); }
        if (heard) e.sp.update(camera, zone, inRoom(p));
      }
      scene.update(camera, zone);
      if (zone !== "auditorium") return;
      // Skip the cinema feed while the screen cannot be seen: in the garage, or facing away.
      if (p.x < AUDITORIUM.x1 || camera.getWorldDirection(dir).x > .7) return;
      const now = performance.now();
      if (now - lastF < 40) return; lastF = now;
      const v = e.screen();
      if (v) { paintVideo(fx, feed.width, feed.height, v); api.os.feed(feed); fed = true; } else if (fed) { api.os.feed(null); fed = false; }
    },
  };
}
