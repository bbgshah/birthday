import * as THREE from "three";

import { HALL } from "../hall-speakers";
import { isSub } from "./channels";
import { DB, F, G } from "./util";

export { HALL };
const HALL_GAIN = DB(8);
export const MIN_HALL_VOLUME = -60;
export const hallVolumeGain = (db: number) => db <= MIN_HALL_VOLUME ? 0 : DB(db);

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
  private readonly windowFilter: BiquadFilterNode;
  private transmitting = false;
  private inside = false;
  private readonly v = new THREE.Vector3();
  private pose = "";
  constructor(private c: AudioContext) {
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -14; lim.knee.value = 10; lim.ratio.value = 16; lim.attack.value = .001; lim.release.value = .14;
    const master = G(c, 1.6); master.connect(lim);
    // Soft clip after the compressor so overshoots saturate instead of hard clipping.
    const clip = c.createWaveShaper(), curve = new Float32Array(2049);
    for (let k = 0; k < curve.length; k++) curve[k] = Math.tanh(((k / 2048) * 2 - 1) * 1.2) / Math.tanh(1.2) * .95;
    clip.curve = curve; clip.oversample = "none";
    lim.connect(clip).connect(c.destination);
    this.hallGain = G(c, 0);
    this.windowFilter = F(c, "lowpass", 20000);
    // Shape the programme only. The cue bus and measurement taps remain dry.
    const clarity = this.hallGain
      .connect(F(c, "highpass", 25))
      .connect(F(c, "peaking", 230, .85, -.8))
      .connect(F(c, "peaking", 3500, .9, -2.3))
      .connect(F(c, "highshelf", 7500, .707, -2.5));
    this.hallVolume = G(c, HALL_GAIN);
    clarity.connect(this.windowFilter).connect(this.hallVolume).connect(master);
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
    this.windowFilter.frequency.setTargetAtTime(this.inside ? 8600 : 20000, t, .06);
  }

  setTransmitting(active: boolean) {
    if (active === this.transmitting) return;
    this.transmitting = active;
    this.syncOutput();
  }

  update(cam: THREE.Camera, inside: boolean) {
    const L = this.c.listener, p = cam.position, f = cam.getWorldDirection(this.v);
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
