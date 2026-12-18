import * as THREE from "three";

import { HALL } from "../hall-speakers";
import { HEIGHT, TOP, isSub } from "./channels";
import { safeSample } from "./discrete";
import { DB, G } from "./util";

export { HALL };
export const HALL_OFFSET_DB = 9;
const HALL_GAIN = .25 * DB(HALL_OFFSET_DB);
const MAIN_DISTANCE = { ref: 4, rolloff: .9 };
const SUB_DISTANCE = { ref: 8, rolloff: .58 };
const distanceProfile = (channel: number) => isSub(channel) ? SUB_DISTANCE : MAIN_DISTANCE;

export function hallDistanceGain(channel: number, distance: number) {
  const { ref, rolloff } = distanceProfile(channel);
  return ref / (ref + rolloff * Math.max(0, distance - ref));
}
export const MIN_HALL_VOLUME = -60;
export const DEFAULT_HALL_VOLUME = 0;
export const hallVolumeGain = (db: number) => !Number.isFinite(db) || db <= MIN_HALL_VOLUME ? 0 : DB(db);

function panner(c: AudioContext, p: { x: number; y: number; z: number }, ref: number, model: PanningModelType = "equalpower", rolloff = .9) {
  const n = c.createPanner();
  n.panningModel = model; n.distanceModel = "inverse"; n.refDistance = ref; n.rolloffFactor = rolloff; n.maxDistance = 200;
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
    this.hallVolume = G(c, HALL_GAIN * hallVolumeGain(DEFAULT_HALL_VOLUME), 2);
    this.hallGain.connect(this.hallVolume).connect(master);
    this.preview = G(c, 0, 2);
    this.preview.connect(master);
    // Keep the 64 patch feeds and trims independent. Eight overhead sectors
    // add binaural elevation at the listener without running 28 convolvers.
    const elevationSector = (i: number) => {
      if (i < TOP) return Math.floor((i - HEIGHT) / 4);
      const tile = i - TOP, row = Math.floor(tile / 4);
      const side = row === 1 ? tile % 2 : Number(row === 2);
      return 4 + 2 * side + Number(tile % 4 >= 2);
    };
    const overhead = Array.from({ length: 8 }, (_, sector) => {
      const speakers = HALL.filter((_, i) => i >= HEIGHT && elevationSector(i) === sector);
      const mean = (axis: "x" | "y" | "z") => speakers.reduce((sum, speaker) => sum + speaker[axis], 0) / speakers.length;
      const node = panner(c, { x: mean("x"), y: mean("y"), z: mean("z") }, 4, "HRTF");
      node.connect(this.hallGain);
      return node;
    });
    this.hall = HALL.map((p, index) => {
      const trim = G(c, 1, 1);
      if (index >= HEIGHT) trim.connect(overhead[elevationSector(index)]);
      else {
        const { ref, rolloff } = distanceProfile(index);
        trim.connect(panner(c, p, ref, "equalpower", rolloff)).connect(this.hallGain);
      }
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
