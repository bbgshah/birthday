import * as THREE from "three";

import { AUDITORIUM, HEIGHT_SPEAKERS, SCREEN, SUBS } from "../layout";
import { DB, F, G } from "./util";

// The eight amplifier channels drive the front arrays, center, subwoofer and side/rear speaker pairs.
const A = AUDITORIUM, Z = A.z;
const HALL_GAIN = DB(12);
export const SPEAKER_GAINS = [2, 2, 6, -3, -2, -2, -3, -3, -3, -3, -3, -3].map(DB);
export const MIN_HALL_VOLUME = -60;
export const hallVolumeGain = (db: number) => db <= MIN_HALL_VOLUME ? 0 : DB(db);
export const HALL = [   // FL FR C LFE SL SR BL BR TFL TFR TRL TRR, matching the line arrays and wall surrounds in speakers.ts (left = +z facing the screen)
  { x: A.x - 3.8, y: 8.3, z: A.z + 8.9 }, { x: A.x - 3.8, y: 8.3, z: A.z - 8.9 }, { x: SCREEN.apex + 1, y: SCREEN.bottom - .4, z: Z },
  { x: SUBS[0].x, y: SUBS[0].y, z: Z },   // LFE: midpoint of the two subwoofer towers
  { x: A.x - 1.2, y: 8, z: A.z + 9.3 }, { x: A.x - 1.2, y: 8, z: A.z - 9.3 },
  { x: A.x + 4.55, y: 8, z: A.z + 9.3 }, { x: A.x + 4.55, y: 8, z: A.z - 9.3 },
  ...HEIGHT_SPEAKERS,   // ceiling heights, shared with the cabinets drawn in speakers.ts
];
// Room ambience per speaker, as [tail seconds, decay, pre-delay, wet level]. It is added on top of the dry feed, so the direct sound is not delayed.
// The bass is kept dry and the ambience plays from the speaker's own position.
type Space = [number, number, number, number];
const FRONT: Space = [.22, 6, .012, .08], CENTRE: Space = [.15, 7, .01, .04], SURROUND: Space = [.6, 4, .02, .55], HEIGHT: Space = [.4, 5, .015, .3];
const SPACE: (Space | undefined)[] = [FRONT, FRONT, CENTRE, undefined, SURROUND, SURROUND, SURROUND, SURROUND, HEIGHT, HEIGHT, HEIGHT, HEIGHT];   // FL FR C LFE SL SR BL BR TFL TFR TRL TRR
function space(c: AudioContext, [len, decay, pre, wet]: Space, from: AudioNode, to: AudioNode) {
  const size = Math.round(c.sampleRate * len), buf = c.createBuffer(1, size, c.sampleRate), d = buf.getChannelData(0), conv = c.createConvolver();
  for (let i = Math.round(c.sampleRate * pre); i < size; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-decay * i / size);
  conv.buffer = buf;
  from.connect(F(c, "highpass", 300)).connect(conv).connect(F(c, "lowpass", 6500)).connect(G(c, wet)).connect(to);
}
function panner(c: AudioContext, p: { x: number; y: number; z: number }, ref: number, binaural: boolean) {
  const n = c.createPanner();
  n.panningModel = binaural ? "HRTF" : "equalpower"; n.distanceModel = "inverse"; n.refDistance = ref; n.rolloffFactor = .9; n.maxDistance = 200;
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
  constructor(private c: AudioContext) {
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .14;
    const master = G(c, 3); master.connect(lim);
    lim.connect(c.destination);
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
      const subwoofer = index === 3;
      // Keep the front stage free of HRTF coloration and retain binaural cues behind it.
      const n = panner(c, p, subwoofer ? 6 : 4, index >= 4);
      const trim = G(c, 1, 1);
      let bass: AudioNode | undefined;
      if (subwoofer) {
        // Both towers share one filtered feed, so their polarity and timing are identical.
        bass = trim.connect(F(c, "highpass", 34)).connect(F(c, "lowpass", 85))
          .connect(F(c, "peaking", 54, 1.1, 2.5));
      } else if (index === 2) {
        trim.connect(F(c, "highshelf", 9000, .707, 2)).connect(n);   // a little air on the centre
      } else trim.connect(n);
      if (subwoofer) for (const s of SUBS) bass!.connect(G(c, .75)).connect(panner(c, s, 6, false)).connect(G(c, SPEAKER_GAINS[index])).connect(this.hallGain);
      const ambience = SPACE[index];
      if (ambience) space(c, ambience, trim, n);
      n.connect(G(c, SPEAKER_GAINS[index])).connect(this.hallGain);
      return trim;
    });

    // Short reflections for a sense of space, with the low mids and bass kept dry.
    const room = c.createConvolver(), size = Math.round(c.sampleRate * .18);
    const impulse = c.createBuffer(2, size, c.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = impulse.getChannelData(channel);
      for (let i = Math.round(c.sampleRate * .018); i < size; i++) {
        samples[i] = (Math.random() * 2 - 1) * Math.exp(-7 * i / size);
      }
    }
    room.buffer = impulse;
    clarity.connect(F(c, "highpass", 450)).connect(room).connect(F(c, "lowpass", 5300))
      .connect(G(c, .045)).connect(this.windowFilter);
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
