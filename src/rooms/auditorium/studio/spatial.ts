import * as THREE from "three";

import { AUDITORIUM, CONTROL_ROOMS, SCREEN } from "../layout";
import { F, G } from "./util";

// The eight amplifier channels drive the front arrays, center, subwoofer and side/rear speaker pairs.
const A = AUDITORIUM, Z = A.z, R0 = CONTROL_ROOMS[0];
const ROOM_C = { x: (R0.x1 + R0.x2) / 2, z: (R0.z1 + R0.z2) / 2 };
const HALL = [   // FL FR C LFE SL SR BL BR, matching the line arrays and wall surrounds in speakers.ts (left = +z facing the screen)
  { x: A.x - 3.8, y: 8.3, z: A.z + 8.9 }, { x: A.x - 3.8, y: 8.3, z: A.z - 8.9 }, { x: SCREEN.apex + 1, y: SCREEN.bottom - .4, z: Z },
  { x: A.x - 4.7, y: .45, z: Z },
  { x: A.x - 1.2, y: 8, z: A.z + 9.3 }, { x: A.x - 1.2, y: 8, z: A.z - 9.3 },
  { x: A.x + 4.55, y: 8, z: A.z + 9.3 }, { x: A.x + 4.55, y: 8, z: A.z - 9.3 },
];
const NEAR = [{ x: ROOM_C.x - 2.3, y: 1.12, z: ROOM_C.z + 1.65 }, { x: ROOM_C.x - 2.3, y: 1.12, z: ROOM_C.z - 1.65 }];

function panner(c: AudioContext, p: { x: number; y: number; z: number }, ref: number) {
  const n = c.createPanner();
  n.panningModel = "HRTF"; n.distanceModel = "inverse"; n.refDistance = ref; n.rolloffFactor = .9; n.maxDistance = 200;
  if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z);
  return n;
}

export class Spatial {
  hall: AudioNode[]; near: PannerNode[];
  preview: GainNode;
  private hb: GainNode; private nb: GainNode; private hl: BiquadFilterNode; private nl: BiquadFilterNode;
  private transmitting = false;
  private v = new THREE.Vector3();
  constructor(private c: AudioContext) {
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2;
    const master = G(c, 3); master.connect(lim);
    lim.connect(c.destination);
    this.hb = G(c, 0); this.nb = G(c, 0); this.hl = F(c, "lowpass", 20000, .5); this.nl = F(c, "lowpass", 20000, .5);
    this.hb.connect(this.hl); this.hl.connect(master); this.nb.connect(this.nl); this.nl.connect(master);
    this.preview = G(c, 0, 2);
    this.preview.connect(master);
    this.hall = HALL.map((p, index) => {
      const n = panner(c, p, index === 3 ? 6 : 4);
      if (index === 3) {
        const low = F(c, "lowpass", 110, .707);
        low.connect(n);
        n.connect(G(c, 1.45)).connect(this.hb);
        return low;
      }
      n.connect(this.hb);
      return n;
    });
    this.near = NEAR.map(p => { const n = panner(c, p, 1.2); n.connect(this.nb); return n; });

    // Keep bass dry. A short, dark stereo decay adds room reflections without muddying speech.
    const room = c.createConvolver(), size = Math.round(c.sampleRate * .72);
    const impulse = c.createBuffer(2, size, c.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = impulse.getChannelData(channel);
      for (let i = Math.round(c.sampleRate * .024); i < size; i++) {
        samples[i] = (Math.random() * 2 - 1) * Math.exp(-7 * i / size);
      }
    }
    room.buffer = impulse;
    this.hl.connect(F(c, "highpass", 150, .6)).connect(room).connect(F(c, "lowpass", 3600, .6))
      .connect(G(c, .2)).connect(master);
  }
  setTransmitting(active: boolean) { this.transmitting = active; }

  update(cam: THREE.Camera, inside: boolean) {
    const c = this.c, t = c.currentTime, L = c.listener, p = cam.position, f = cam.getWorldDirection(this.v);
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    // Muffle speakers on the opposite side of the control-room window.
    this.hb.gain.setTargetAtTime(this.transmitting ? (inside ? .48 : 1) : 0, t, .09);
    this.hl.frequency.setTargetAtTime(inside ? 2400 : 20000, t, .15);
    this.nb.gain.setTargetAtTime(this.transmitting && inside ? .65 : 0, t, .09);
    this.nl.frequency.setTargetAtTime(inside ? 20000 : 1600, t, .15);
    this.preview.gain.setTargetAtTime(inside && !this.transmitting ? .24 : 0, t, .09);
  }
}
