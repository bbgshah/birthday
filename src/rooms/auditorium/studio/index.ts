import * as THREE from "three";

import { CONTROL_ROOMS } from "../layout";
import type { Point } from "../layout";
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
  const scene = buildScene(contents, e, ui, { interact: api.interact, inRoom });
  const feed = document.createElement("canvas"); feed.width = 1152; feed.height = 512;
  const fx = feed.getContext("2d")!; let fed = false, lastF = 0;
  (window as any).Studio = { engine: e, ui };
  return {
    update(camera: THREE.Camera, zone: string) {
      const p = camera.position;
      if (e.ctx) e.sp.update(camera, zone, inRoom(p));
      scene.update(camera, zone);
      if (zone !== "auditorium") return;
      const now = performance.now();
      if (now - lastF < 40) return; lastF = now;
      const v = e.screen();
      if (v) { paintVideo(fx, feed.width, feed.height, v); api.os.feed(feed); fed = true; } else if (fed) { api.os.feed(null); fed = false; }
    },
  };
}
