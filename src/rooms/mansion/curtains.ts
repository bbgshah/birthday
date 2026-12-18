import { createMotion } from "../motion";
import * as THREE from "three";
import { Batch, boxG, type V3 } from "../auditorium/prop";
import type { Finish, Interact } from "./kit";
import { EYE, UPPER, within, type Point } from "./layout";

export type CurtainControl = { open: boolean };

export function curtainControl(key: string, open = true): CurtainControl {
  const control = { open };
  const host = window as Window & { SyncShared?: Record<string, unknown> };
  (host.SyncShared ??= {})[`curtain:${key}`] = {
    get: () => ({ open: control.open }),
    set: (value: { open?: unknown } | null) => {
      if (typeof value?.open === "boolean") control.open = value.open;
    },
  };
  return control;
}

type Track = {
  center: V3;
  width: number;
  height: number;
  alongX: boolean;
  label: string;
  available: (player: Point) => boolean;
  control: CurtainControl;
};

export function buildCurtain(root: THREE.Group, materials: Finish, interact: Interact, track: Track) {
  const { center: [x, floor, z], width, height, alongX, label, available, control } = track;
  const silver = materials.hardware;
  const fabric = materials.linen.clone();
  fabric.color.setHex(0xd5d0c8);
  fabric.side = THREE.DoubleSide;
  const frame = new THREE.Group();
  frame.name = label;
  frame.position.set(x, floor, z);
  frame.rotation.y = alongX ? 0 : Math.PI / 2;
  root.add(frame);

  const rail = new Batch();
  rail.add(boxG(width + .12, .058, .10), silver, [0, height + .045, 0]);
  for (const side of [-1, 1]) {
    rail.add(boxG(.065, .08, .11), silver, [side * (width / 2 + .035), height + .045, 0]);
  }
  rail.flush(frame, "Curtain track");

  const bottom = .08;
  const span = width / 2 + .012;
  const folds = Math.max(7, Math.round(span * 3.7));
  const tape = silver.clone();
  tape.side = THREE.DoubleSide;
  const panels = [-1, 1].map(side => {
    const panel = new THREE.Group();
    panel.position.x = side * width / 2;
    frame.add(panel);
    const parts = new Batch();
    const depth = (u: number, v: number) => Math.sin(u * folds * Math.PI * 2 + .38 * Math.sin(v * Math.PI)) * (.042 + .022 * (1 - v));
    function strip(left: number, right: number, low: number, high: number, material: THREE.Material, lift = 0) {
      const cloth = new THREE.PlaneGeometry(right - left, high - low, Math.max(1, Math.round((right - left) / span * folds * 6)), 6);
      const vertices = cloth.getAttribute("position");
      for (let i = 0; i < vertices.count; i++) {
        const px = vertices.getX(i) + (left + right) / 2;
        const y = vertices.getY(i) + (low + high) / 2;
        vertices.setXYZ(i, -side * px, y, depth(px / span, (y - bottom) / (height - bottom)) + lift);
      }
      cloth.computeVertexNormals();
      parts.add(cloth, material, [0, 0, 0]);
      cloth.dispose();
    }
    // Silver woven tape follows the folds along the leading edge and bottom hem.
    strip(0, span, bottom, height, fabric);
    for (const offset of [-.006, .006]) {
      strip(0, span, bottom + .055, bottom + .085, tape, offset);
      strip(span - .042, span - .018, bottom, height, tape, offset);
    }
    parts.flush(panel, "Pleated curtain");
    return panel;
  });
  const size: V3 = alongX ? [width, height - .22, .20] : [.20, height - .22, width];
  interact(size, { x, y: floor + height / 2, z }, label, Math.hypot(width * .5, 2.7), available, () => {
    control.open = !control.open;
  });

  const gathered = Math.min(.42, Math.max(.20, span * .13)) / span;
  const draw = createMotion(control.open ? 1 : 0, 1.35);
  let scale = control.open ? gathered : 1;
  for (const panel of panels) panel.scale.x = scale;
  return (dt: number) => {
    const next = THREE.MathUtils.lerp(1, gathered, draw(control.open ? 1 : 0, dt));
    if (scale === next) return;
    scale = next;
    for (const panel of panels) panel.scale.x = scale;
  };
}

export function suiteCurtains(root: THREE.Group, materials: Finish, interact: Interact, room: { id: string; x1: number; x2: number; z1: number; z2: number }) {
  const west = (room.x1 + room.x2) / 2 < 18;
  const rear = room.z1 < 0;
  const available = (p: Point) => Math.abs(p.y - UPPER - EYE) < .5 && within(room, p.x, p.z);
  const height = 4.08;
  const build = (track: Omit<Track, "height" | "available">) => buildCurtain(root, materials, interact, { ...track, height, available });
  const side = build({
    center: [west ? room.x1 + .20 : room.x2 - .20, UPPER, (room.z1 + room.z2) / 2],
    width: room.z2 - room.z1 - .74, alongX: false, label: "Side curtains", control: curtainControl(`${room.id}:side`),
  });
  const back = build({
    center: [(room.x1 + room.x2) / 2, UPPER, rear ? room.z1 + .20 : room.z2 - .20],
    width: room.x2 - room.x1 - .74, alongX: true, label: "Back curtains", control: curtainControl(`${room.id}:back`),
  });
  return (dt: number) => { side(dt); back(dt); };
}
