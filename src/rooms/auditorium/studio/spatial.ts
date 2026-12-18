import * as THREE from "three";

import { HALL } from "../hall-speakers";
import { HEIGHT, TOP, isSub } from "./channels";
import { safeSample } from "./discrete";
import { DB, G } from "./util";

export { HALL };
export const HALL_OFFSET_DB = 3;
const HALL_GAIN = .25 * DB(HALL_OFFSET_DB);
const MAIN_DISTANCE = { ref: 4, rolloff: .6 };
const SUB_DISTANCE = { ref: 8, rolloff: .4 };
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


// Procedural auditorium impulse response: discrete early reflections, then a dense
// tail with three decay bands (long, weighty lows; fuller mids; quickly damped highs).
function hallImpulse(c: AudioContext, seconds = 1.4) {
  const rate = c.sampleRate, len = Math.floor(rate * seconds);
  const ir = c.createBuffer(2, len, rate);
  const taps = [.009, .014, .021, .029, .038, .049, .062, .077, .094, .113];
  let energy = 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let s = ((0x9e3779b9 ^ (ch * 0x85ebca6b)) >>> 0) || 1;
    const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 4294967296) * 2 - 1; };
    let lo = 0, mid = 0;
    for (let i = 0; i < len; i++) {
      const t = i / rate, n = rnd();
      lo += .025 * (n - lo); mid += .3 * (n - mid);
      const late = Math.min(1, Math.max(0, (t - .04) / .06));
      d[i] = late * (1.5 * lo * Math.exp(-6.9 * t / 1.2) + (mid - lo) * Math.exp(-6.9 * t / .8) + .7 * (n - mid) * Math.exp(-6.9 * t / .45));
    }
    taps.forEach((tp, k) => {
      const at = Math.floor((tp + ch * .0023 * (k % 3 + 1)) * rate);
      if (at < len) d[at] += (k % 2 ? -1 : 1) * .9 * Math.exp(-k * .25);
    });
    for (let i = 0; i < len; i++) energy += d[i] * d[i];
  }
  const norm = 1 / Math.sqrt(energy / 2);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] *= norm; }
  return ir;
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
    // Room voicing: bass weight, vocal warmth/presence, air, soft bass harmonics for punch (gentle, low-level), plus a convolution hall send for envelopment.
    const biq = (type: BiquadFilterType, f: number, gain = 0, q = .8) => {
      const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; n.Q.value = q; return n;
    };
    this.hallGain.connect(biq("lowshelf", 110, 4)).connect(biq("peaking", 220, 1, .9))
      .connect(biq("peaking", 2800, 2)).connect(biq("highshelf", 9000, 1.5)).connect(this.hallVolume);
    const punch = c.createWaveShaper();
    const pc = new Float32Array(2049);
    for (let i = 0; i < pc.length; i++) pc[i] = Math.tanh(.9 * (2 * i / (pc.length - 1) - 1));
    punch.curve = pc; punch.oversample = "4x";
    this.hallGain.connect(biq("lowpass", 80, 0, .7)).connect(punch).connect(biq("highpass", 100, 0, .7))
      .connect(G(c, .07, 2)).connect(this.hallVolume);
    const preDelay = c.createDelay(.1); preDelay.delayTime.value = .022;
    const reverb = c.createConvolver(); reverb.normalize = false; reverb.buffer = hallImpulse(c);
    this.hallGain.connect(preDelay).connect(biq("highpass", 90, 0, .7)).connect(reverb).connect(G(c, .09, 2)).connect(this.hallVolume);
    this.hallVolume.connect(master);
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
      const node = panner(c, { x: mean("x"), y: mean("y"), z: mean("z") }, 4, "HRTF", MAIN_DISTANCE.rolloff);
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
