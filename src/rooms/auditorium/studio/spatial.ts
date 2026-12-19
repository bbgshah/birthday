import * as THREE from "three";

import { motionFrame, mobile } from "./motion";
import { rails } from "./objects";
import { CENTRE, HEIGHT, isSub } from "./channels";
import { safeSample } from "./discrete";
import { DB, G } from "./util";

// Hall calibration only. The rack master and all channel trims remain at unity.
const HALL_OFFSET_DB = 12;
const HALL_GAIN = .25 * DB(HALL_OFFSET_DB);
const MAIN_DISTANCE = { ref: 4, rolloff: .85 };
const SUB_DISTANCE = { ref: 8, rolloff: .7 };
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


// Cinema-room impulse response: a few early side-wall reflections inside the Haas window
// (width without audible echo), then a short, heavily damped tail (highs die almost at once).
function hallImpulse(c: AudioContext, seconds = .55) {
  const rate = c.sampleRate, len = Math.floor(rate * seconds);
  const ir = c.createBuffer(2, len, rate);
  const taps = [.006, .011, .017, .024, .032, .041];
  let energy = 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let s = ((0x9e3779b9 ^ (ch * 0x85ebca6b)) >>> 0) || 1;
    const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 4294967296) * 2 - 1; };
    let lo = 0, mid = 0;
    for (let i = 0; i < len; i++) {
      const t = i / rate, n = rnd();
      lo += .03 * (n - lo); mid += .3 * (n - mid);
      const late = Math.min(1, Math.max(0, (t - .03) / .04));
      d[i] = late * (lo * Math.exp(-6.9 * t / .5) + (mid - lo) * Math.exp(-6.9 * t / .3) + .4 * (n - mid) * Math.exp(-6.9 * t / .12));
    }
    taps.forEach((tp, k) => {
      const at = Math.floor((tp + ch * .0017 * (k % 3 + 1)) * rate);
      if (at < len) d[at] += (k % 2 ? -1 : 1) * .8 * Math.exp(-k * .35);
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
  private readonly subGain: GainNode;
  private readonly hallVolume: GainNode;
  private transmitting = false;
  private inside = false;
  private readonly v = new THREE.Vector3();
  private readonly lastPosition = new THREE.Vector3(Infinity, Infinity, Infinity);
  private readonly lastDirection = new THREE.Vector3();
  private lastMotion=-1;
  private readonly movers: {
    index:number; position:AudioParam; offset:number; previous:number;
    filter:AudioParam; cutoff:number;
  }[]=[];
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
    const biq = (type: BiquadFilterType, f: number, gain = 0, q = .8) => {
      const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; n.Q.value = q; return n;
    };
    // Ease the upper bass without shelving down the fundamentals.
    this.hallGain.connect(biq("lowshelf", 110, 1.5)).connect(biq("peaking", 180, -.65, .95))
      .connect(biq("peaking", 2800, 2))
      .connect(biq("highshelf", 9000, 1.35)).connect(this.hallVolume);
    // Cinema room: short and dry. The wet send is band-limited (220 Hz to 4.5 kHz) so hats and
    // snares keep their crack instead of echoing, while the early reflections give width.
    const preDelay = c.createDelay(.1); preDelay.delayTime.value = .008;
    const reverb = c.createConvolver(); reverb.normalize = false; reverb.buffer = hallImpulse(c);
    this.hallGain.connect(preDelay).connect(biq("highpass", 220, 0, .7)).connect(biq("lowpass", 4500, 0, .7))
      .connect(reverb).connect(G(c, .06, 2)).connect(this.hallVolume);
    // LFE bus: the 4 sub feeds stay positioned (own panners), bypass the room, are band-limited
    // and compressed with a slow attack (transient passes = punch, sustain is clamped = no boom).
    this.subGain = G(c, 0, 2);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 6; comp.ratio.value = 4; comp.attack.value = .03; comp.release.value = .12;
    this.subGain.connect(biq("highpass", 28, 0, .7)).connect(biq("lowpass", 110, 0, .7)).connect(biq("lowpass", 110, 0, .7))
      .connect(comp).connect(biq("peaking", 55, 1.5, 1.2)).connect(this.hallVolume);
    // Punch layer: 140–305 Hz harmonics of the sub feeds (localisable, so bass has direction).
    const sat = c.createWaveShaper();
    const sc = new Float32Array(2049);
    for (let i = 0; i < sc.length; i++) sc[i] = Math.tanh(2.2 * (2 * i / (sc.length - 1) - 1));
    sat.curve = sc; sat.oversample = "4x";
    this.subGain.connect(biq("lowpass", 90, 0, .7)).connect(G(c, .5, 2)).connect(sat)
      .connect(biq("highpass", 140, 0, .7)).connect(biq("lowpass", 305, 0, .7)).connect(G(c, .18, 2)).connect(this.hallVolume);
    this.hallVolume.connect(master);
    this.preview = G(c, 0, 2);
    this.preview.connect(master);
    this.hall = rails.map(({home,travel,axis,base},index)=>{
      const trim=G(c,1,1), {ref,rolloff}=distanceProfile(index);
      const node=panner(c,home,ref,index>=HEIGHT&&!mobile?"HRTF":"equalpower",rolloff);
      if(travel){
        const filter=biq("lowpass",8400,0,.7);
        this.movers.push({
          index, position:axis==="x"?node.positionX:node.positionZ, offset:axis==="x"?0:2,
          previous:base, filter:filter.frequency, cutoff:8400
        });
        trim.connect(filter).connect(node);
      } else if (index === CENTRE) {
        // Add articulation to centre dialogue without emphasizing the entire surround bed.
        trim.connect(biq("peaking",3100,.7,.95)).connect(node);
      } else trim.connect(node);
      node.connect(isSub(index)?this.subGain:this.hallGain);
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
    const g = this.transmitting ? (this.inside ? .4 : 1) : 0;
    this.hallGain.gain.setTargetAtTime(g, t, .045);
    this.subGain.gain.setTargetAtTime(g, t, .045);
  }

  setTransmitting(active: boolean) {
    if (active === this.transmitting) return;
    this.transmitting = active;
    this.syncOutput();
  }

  update(cam: THREE.Camera, inside: boolean) {
    const L = this.c.listener, p = cam.position, f = cam.getWorldDirection(this.v);
    if (!Number.isFinite(p.x+p.y+p.z+f.x+f.y+f.z)) return;
    if (inside !== this.inside) {
      this.inside = inside;
      this.syncOutput();
    }
    const t=this.c.currentTime;
    if(t-this.lastMotion>=.015){
      this.lastMotion=t;
      const data=motionFrame(),outside=p.z<-4||p.z>15||p.x>-4.3||p.y>12;
      for(const mover of this.movers){
        const k=mover.index*3, target=data[k+mover.offset];
        // Each rail only moves on one axis. Don't keep queuing settled targets.
        if(Number.isFinite(target) && Math.abs(target-mover.previous)>.0001){
          mover.position.setTargetAtTime(target,t,.009);
          mover.previous=target;
        }
        const dx=p.x-data[k],dy=p.y-data[k+1],dz=p.z-data[k+2];
        const cutoff=outside?22000:6400+14500/(1+.22*(dx*dx+dy*dy+dz*dz));
        if(Math.abs(cutoff-mover.cutoff)>1){
          mover.filter.setTargetAtTime(cutoff,t,.018);
          mover.cutoff=cutoff;
        }
      }
    }
    if (this.lastPosition.distanceToSquared(p)<1e-6 && this.lastDirection.distanceToSquared(f)<1e-6) return;
    this.lastPosition.copy(p);
    this.lastDirection.copy(f);
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  }
}
