import { createMotion } from "../motion";
import { cinemaDoorKey, readyDoorTarget } from "../door-hold.ts";
import { sharedSwitch } from "../../party-state";
import * as THREE from "three";

import { roundedBoxGeometry, type Kit } from "./kit";
import type { Point } from "./layout";

type Spec = {
  x: number; z: number; y?: number; width: number; height: number;
  axis: "x" | "z";            // direction the leaves slide along
  leaves: 1 | 2; slide?: 1 | -1; // one leaf slides toward `slide`, two leaves part outward
  floor?: number;
  name: string;
  near?: (player: Point) => boolean; // opens on approach; without it the door is toggled by tapping
  ready?: () => boolean; // lazy rooms stay sealed until their geometry is attached
  keepOpen?: (player: Point) => boolean; // a tapped door stays open while someone stands in the doorway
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
    part(leaf, w - .035, s.height - .055, .10, s.height / 2, 0, m.silver);
    part(leaf, w - .17, s.height - .22, .022, s.height / 2, .057, m.silver);
    part(leaf, w - .17, s.height - .22, .022, s.height / 2, -.057, m.silver);
    for (const face of [-1, 1]) {
      part(leaf, w - .14, .12, .024, .14, face * .062, m.silver);
      part(leaf, w - .14, .042, .032, s.height - .16, face * .067, m.silver);
    }
    for (const face of [-1, 1]) part(leaf, w - .3, .04, .04, 1, face * .089, m.silver);
    return leaf;
  });
  const move = createMotion(0, .72, .96);
  let progress = 0, hold = 0, wanted = false;
  if(!s.near)sharedSwitch(cinemaDoorKey(s.x,s.z,s.floor??0),()=>wanted,value=>{wanted=value;});
  const place = () => leaves.forEach((leaf, i) => {
    const centre = flat ? s.z : s.x;
    const along = s.leaves === 2 ? centre + (i ? 1 : -1) * (w / 2 + progress * w) : centre + (s.slide ?? 1) * progress * w;
    if (flat) leaf.position.set(s.x, 0, along); else leaf.position.set(along, 0, s.z);
  });
  place();
  return {
    leaves,
    open: () => progress,
    toggle() { wanted = !wanted; },
    update(player: Point, dt: number) {
      const crossing=(p:Point)=>p.y>.5&&p.y<3.2&&Boolean(s.keepOpen?.(p));
      const remote=Boolean(s.keepOpen&&(window as any).partyNearDoor?.(crossing,s.floor??0));
      // The original local keep-open behavior also opens on approach.
      // Mirror it for remote visitors rather than only holding a moving leaf.
      let goal=Number(wanted||crossing(player)||remote);
      if (s.near) {
        hold = s.near(player) || (window as any).partyNearDoor?.(s.near, s.floor) ? .42 : Math.max(0, hold - Math.min(dt, .05));
        goal = hold > 0 ? 1 : 0;
      }
      const next = move(readyDoorTarget(goal,s.ready?.() !== false), dt);
      if (next === progress) return;
      progress = next;
      place();
    },
  };
}
