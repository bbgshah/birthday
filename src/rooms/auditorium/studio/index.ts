import * as THREE from "three";

import { AUDITORIUM, CONTROL_ROOMS } from "../layout";
import type { Point } from "../layout";
import { buildAcoustics } from "./acoustics";
import { Engine } from "./engine";
import { buildScene } from "./scene";
import { Ui } from "./ui";
import { paintVideo } from "./video";

type Interact = (size: [number, number, number], pos: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
export interface StudioApi { interact: Interact; os: { feed(cv: HTMLCanvasElement | null): void } }

// AUD-N: a working audio/video control room. Nothing plays until the equipment is powered and cabled correctly.
export function buildStudio(contents: THREE.Group, api: StudioApi) {
  const r = CONTROL_ROOMS[0], e = new Engine(), ui = new Ui(e);
  const inRoom = (p: Point) => p.x > r.x1 && p.x < r.x2 && p.z > r.z1 && p.z < r.z2 && p.y < 3.2;
  buildAcoustics(contents, r.x2 - r.x1, r.z2 - r.z1);
  const scene = buildScene(contents, e, ui, { interact: api.interact, inRoom });
  const feed = document.createElement("canvas"); feed.width = 1152; feed.height = 512;
  const fx = feed.getContext("2d")!; let fed = false, lastF = 0, audible = true;
  const dir = new THREE.Vector3();
  (window as any).Studio = { engine: e, ui };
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
      // Skip the cinema feed while the screen cannot be seen: overlay open, in the garage, or facing away.
      if ((window as any).WINFULL || p.x < AUDITORIUM.x1 || camera.getWorldDirection(dir).x > .7) return;
      const now = performance.now();
      if (now - lastF < 40) return; lastF = now;
      const v = e.screen();
      if (v) { paintVideo(fx, feed.width, feed.height, v); api.os.feed(feed); fed = true; } else if (fed) { api.os.feed(null); fed = false; }
    },
  };
}
