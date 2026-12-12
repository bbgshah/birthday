import * as THREE from "three";

import { AUDITORIUM, CONTROL_ROOMS } from "../layout";
import { F, G } from "./util";

// Where the sound really comes from: eight cinema speakers in the auditorium plus two near-field monitors on the console.
// Each is an HRTF panner at its world position, so level, direction and distance follow the player.
const A = AUDITORIUM, Z = A.z, R0 = CONTROL_ROOMS[0];
export const ROOM_C = { x: (R0.x1 + R0.x2) / 2, z: (R0.z1 + R0.z2) / 2 };
export const HALL = [   // FL FR C LFE SL SR BL BR, matching the line arrays and wall surrounds in speakers.ts (left = +z facing the screen)
  { x: A.x - 3.8, y: 8.3, z: A.z + 8.9 }, { x: A.x - 3.8, y: 8.3, z: A.z - 8.9 }, { x: A.x1 + .5, y: 7.6, z: Z },
  { x: A.x1 + 1, y: .6, z: Z + 3.5 },
  { x: A.x + .3, y: 8, z: A.z + 9.3 }, { x: A.x + .3, y: 8, z: A.z - 9.3 },
  { x: A.x + 5.8, y: 8, z: A.z + 9.3 }, { x: A.x + 5.8, y: 8, z: A.z - 9.3 },
];
export const NEAR = [{ x: ROOM_C.x - 2.3, y: 1.12, z: ROOM_C.z + .9 }, { x: ROOM_C.x - 2.3, y: 1.12, z: ROOM_C.z - .9 }];

function panner(c: AudioContext, p: { x: number; y: number; z: number }, ref: number) {
  const n = c.createPanner();
  n.panningModel = "HRTF"; n.distanceModel = "inverse"; n.refDistance = ref; n.rolloffFactor = .9; n.maxDistance = 200;
  if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z);
  return n;
}

export class Spatial {
  hall: PannerNode[]; near: PannerNode[];
  private hb: GainNode; private nb: GainNode; private hl: BiquadFilterNode; private nl: BiquadFilterNode;
  private v = new THREE.Vector3();
  constructor(private c: AudioContext) {
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2;
    const master = G(c, 3); master.connect(lim); lim.connect(c.destination);
    this.hb = G(c, 0); this.nb = G(c, 0); this.hl = F(c, "lowpass", 20000, .5); this.nl = F(c, "lowpass", 20000, .5);
    this.hb.connect(this.hl); this.hl.connect(master); this.nb.connect(this.nl); this.nl.connect(master);
    this.hall = HALL.map(p => { const n = panner(c, p, 4); n.connect(this.hb); return n; });
    this.near = NEAR.map(p => { const n = panner(c, p, 1.2); n.connect(this.nb); return n; });
  }
  // inside = player in the control room; zone as reported by the house.
  update(cam: THREE.Camera, zone: string, inside: boolean) {
    const c = this.c, t = c.currentTime, L = c.listener, p = cam.position, f = cam.getWorldDirection(this.v);
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    // Glass and walls: muffled through the control-room window, barely heard from the hall.
    const hall = inside ? [.5, 2400] : zone === "auditorium" ? [1, 20000] : zone === "hall" || zone === "stairs" ? [.12, 700] : [0, 400];
    const near = inside ? [1, 20000] : zone === "auditorium" ? [.25, 1600] : [0, 400];
    this.hb.gain.setTargetAtTime(hall[0], t, .15); this.hl.frequency.setTargetAtTime(hall[1], t, .15);
    this.nb.gain.setTargetAtTime(near[0], t, .15); this.nl.frequency.setTargetAtTime(near[1], t, .15);
  }
}
