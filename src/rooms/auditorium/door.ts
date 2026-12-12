import * as THREE from "three";

import { roundedBoxGeometry, type Kit } from "./kit";
import type { Point } from "./layout";

type Spec = {
  x: number; z: number; y?: number; width: number; height: number;
  axis: "x" | "z";            // direction the leaves slide along
  leaves: 1 | 2; slide?: 1 | -1; // one leaf slides toward `slide`, two leaves part outward
  glass: boolean; near: (player: Point) => boolean; name: string;
};

// Auto-opening sliding door: a few meshes per leaf, moved by `update` only while it is changing.
export function buildSlider({ parent, mats: m }: Kit, s: Spec) {
  const y0 = s.y ?? 0, w = s.width / s.leaves, flat = s.axis === "z";
  const part = (leaf: THREE.Group, len: number, h: number, t: number, y: number, face: number, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(roundedBoxGeometry(flat ? t : len, h, flat ? len : t, Math.min(.025, t * .35)).clone(), mat);
    mesh.position.set(flat ? face : 0, y0 + y, flat ? 0 : face);
    leaf.add(mesh);
  };
  const leaves = Array.from({ length: s.leaves }, (_, i) => {
    const leaf = new THREE.Group();
    leaf.name = `${s.name} ${i + 1}`;
    parent.add(leaf);
    if (s.glass) {
      part(leaf, w - .12, s.height - .4, .02, s.height / 2, 0, m.glass);
      part(leaf, w, .14, .05, s.height - .15, 0, m.silver);
      part(leaf, w, .16, .05, .08, 0, m.silver);
    } else {
      part(leaf, w, s.height - .1, .05, s.height / 2, 0, m.silver);
    }
    for (const face of [-1, 1]) part(leaf, w - .3, .04, .04, 1, face * .06, m.silver);
    return leaf;
  });
  let progress = 0;
  const place = () => leaves.forEach((leaf, i) => {
    const centre = flat ? s.z : s.x;
    const along = s.leaves === 2 ? centre + (i ? 1 : -1) * (w / 2 + progress * w) : centre + (s.slide ?? 1) * progress * w;
    if (flat) leaf.position.set(s.x, 0, along); else leaf.position.set(along, 0, s.z);
  });
  place();
  return {
    leaves,
    open: () => progress,
    update(player: Point, dt: number) {
      const target = s.near(player) ? 1 : 0, diff = target - progress;
      if (diff === 0) return;
      progress = Math.abs(diff) < .002 ? target : progress + diff * Math.min(1, 6 * dt);
      place();
    },
  };
}

// Auto-opening curved glass door on the arc of radius `r` around (cx, cz): two leaves spanning `half` radians each either side
// of the straight-ahead (-x) direction, sliding apart by rotating about the arc's axis (same curvature as the screen).
export function buildArcSlider({ parent, mats: m }: Kit, s: {
  name: string; cx: number; cz: number; r: number; half: number; height: number; near: (player: Point) => boolean;
}) {
  const leaves = [-1, 1].map(side => {
    const leaf = new THREE.Group();
    leaf.name = `${s.name} ${side < 0 ? 1 : 2}`;
    const t0 = -Math.PI / 2 + (side < 0 ? -s.half : 0);
    const seg = (h: number, y: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r, h, 10, 1, true, t0, s.half), mat);
      mesh.position.y = y;
      leaf.add(mesh);
    };
    seg(s.height - .4, s.height / 2, m.glass);
    seg(.14, s.height - .15, m.silverBoth);
    seg(.16, .08, m.silverBoth);
    leaf.position.set(s.cx, 0, s.cz);
    parent.add(leaf);
    return leaf;
  });
  let progress = 0;
  const place = () => leaves.forEach((leaf, i) => { leaf.rotation.y = (i ? 1 : -1) * progress * s.half; });
  place();
  return {
    leaves,
    open: () => progress,
    update(player: Point, dt: number) {
      const target = s.near(player) ? 1 : 0, diff = target - progress;
      if (diff === 0) return;
      progress = Math.abs(diff) < .002 ? target : progress + diff * Math.min(1, 6 * dt);
      place();
    },
  };
}
