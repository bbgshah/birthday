import * as THREE from "three";

import { HALL } from "../hall-speakers";
import { isSub } from "./channels";
import { safeSample } from "./discrete";
import { DB, G } from "./util";

export { HALL };
const HALL_GAIN = .25;
export const MIN_HALL_VOLUME = -60;
export const hallVolumeGain = (db: number) => !Number.isFinite(db) || db <= MIN_HALL_VOLUME ? 0 : DB(db);

function panner(c: AudioContext, p: { x: number; y: number; z: number }, ref: number) {
  const n = c.createPanner();
  n.panningModel = "equalpower"; n.distanceModel = "inverse"; n.refDistance = ref; n.rolloffFactor = .9; n.maxDistance = 200;
  if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z);
  return n;
}

export class Spatial {
  readonly hall: GainNode[];
  readonly preview: GainNode;
  private readonly hallGain: GainNode;
  private readonly hallVolume: GainNode;
  private transmitting = false;
  private inside = false;
  private readonly v = new THREE.Vector3();
  private pose = "";
  constructor(private c: AudioContext) {
    const ceiling = c.createWaveShaper();
    const curve = new Float32Array(8193);
    for (let i = 0; i < curve.length; i++) curve[i] = safeSample(128 * (2 * i / (curve.length - 1) - 1));
    ceiling.curve = curve;
    const master = G(c, 1 / 128, 2);
    master.channelInterpretation = "speakers";
    master.connect(ceiling).connect(c.destination);
    this.hallGain = G(c, 0, 2);
    this.hallVolume = G(c, HALL_GAIN, 2);
    this.hallGain.connect(this.hallVolume).connect(master);
    this.preview = G(c, 0, 2);
    this.preview.connect(master);
    this.hall = HALL.map((p, index) => {
      const subwoofer = isSub(index);
      const n = panner(c, p, subwoofer ? 6 : 4);
      const trim = G(c, 1, 1);
      trim.connect(n).connect(this.hallGain);
      return trim;
    });
  }

  setHallLevels(master: number, channels: number[]) {
    const t = this.c.currentTime;
    this.hallVolume.gain.setTargetAtTime(HALL_GAIN * hallVolumeGain(master), t, .025);
    this.hall.forEach((trim, i) => trim.gain.setTargetAtTime(hallVolumeGain(channels[i]), t, .025));
  }

  private syncOutput() {
    const t = this.c.currentTime;
    this.preview.gain.setTargetAtTime(this.inside && !this.transmitting ? .24 : 0, t, .012);
    this.hallGain.gain.setTargetAtTime(this.transmitting ? (this.inside ? .4 : 1) : 0, t, .045);
  }

  setTransmitting(active: boolean) {
    if (active === this.transmitting) return;
    this.transmitting = active;
    this.syncOutput();
  }

  update(cam: THREE.Camera, inside: boolean) {
    const L = this.c.listener, p = cam.position, f = cam.getWorldDirection(this.v);
    if (![p.x, p.y, p.z, f.x, f.y, f.z].every(Number.isFinite)) return;
    const pose = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)},${f.x.toFixed(3)},${f.y.toFixed(3)},${f.z.toFixed(3)}`;
    if (pose === this.pose) { if (inside !== this.inside) { this.inside = inside; this.syncOutput(); } return; }
    this.pose = pose;
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    if (inside !== this.inside) {
      this.inside = inside;
      this.syncOutput();
    }
  }
}
