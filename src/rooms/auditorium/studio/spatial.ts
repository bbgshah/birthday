import * as THREE from "three";

import { motionFrame } from "./motion";
import { rails } from "./objects";
import { CENTRE, isSub } from "./channels";
import { safeSample } from "./discrete";
import { G } from "./util";
import { DEFAULT_HALL_VOLUME, HALL_GAIN, distanceProfile, hallVolumeGain } from "./hall-gain";
import { ROOM_WET, roomImpulse,shortRoomImpulse } from "./hall-room";
import { hallListeningProfile,type ListeningZone } from "./listening-zone.ts";
import { audioVolume } from "../../../audio-model.ts";

export { DEFAULT_HALL_VOLUME, MIN_HALL_VOLUME, hallDistanceGain, hallVolumeGain } from "./hall-gain";


function panner(c: AudioContext, p: { x: number; y: number; z: number }, ref: number, rolloff: number) {
  const n = c.createPanner();
  n.panningModel = "equalpower"; n.distanceModel = "inverse"; n.refDistance = ref; n.rolloffFactor = rolloff; n.maxDistance = 200;
  if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z);
  return n;
}


export class Spatial {
  readonly hall: GainNode[];
  readonly preview: GainNode;
  private readonly hallGain: GainNode;
  private readonly subGain: GainNode;
  private readonly roomConv: ConvolverNode;
  private readonly roomWet: GainNode;
  private readonly longTail:GainNode;
  private shortConv?:ConvolverNode;
  private shortTail?:GainNode;
  private roomLinked = false;
  private readonly hallVolume: GainNode;
  private readonly mediaMaster:GainNode;
  private readonly hallFilter:BiquadFilterNode;
  private readonly wetFilter:BiquadFilterNode;
  private readonly panners:PannerNode[]=[];
  private listening=hallListeningProfile("hall",{x:0,y:0,z:0},1);
  private roomLevel=0;
  private roomDisconnect?:ReturnType<typeof setTimeout>;
  private outputSignature="";
  private lastAcoustics=-Infinity;
  private lastZone:ListeningZone|undefined;
  private headphones=false;
  private transmitting = false;
  private inside = false;
  private readonly v = new THREE.Vector3();
  private readonly lastPosition = new THREE.Vector3(Infinity, Infinity, Infinity);
  private readonly lastDirection = new THREE.Vector3();
  private lastMotion=-1;
  private readonly movers: {
    index:number; position:AudioParam; offset:number; previous:number;
  }[]=[];
  constructor(private c: AudioContext) {
    const ceiling = c.createWaveShaper();
    const curve = new Float32Array(8193);
    for (let i = 0; i < curve.length; i++) curve[i] = safeSample(128 * (2 * i / (curve.length - 1) - 1));
    ceiling.curve = curve;
    const master = this.mediaMaster=G(c, audioVolume(window.AV?.mediaVol)/128, 2);
    master.channelInterpretation = "speakers";
    master.connect(ceiling).connect(c.destination);
    this.hallGain = G(c, 0, 2);
    this.hallVolume = G(c, HALL_GAIN * hallVolumeGain(DEFAULT_HALL_VOLUME), 2);
    const biq = (type: BiquadFilterType, f: number, gain = 0, q = .8) => {
      const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; n.Q.value = q; return n;
    };
    this.hallFilter=biq("lowpass",20000,0,.707);
    this.wetFilter=biq("lowpass",6400,0,.707);
    // Ease the upper bass without shelving down the fundamentals.
    this.hallGain.connect(biq("lowshelf", 110, 1.5)).connect(biq("peaking", 180, -.65, .95))
      .connect(biq("peaking", 2800, 2))
      .connect(biq("highshelf", 9000, 1.35)).connect(this.hallFilter).connect(this.hallVolume);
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
    // Optional room tail: a short generated impulse response fed from the main bed only (subs bypass it).
    // It stays disconnected, and costs no CPU, until the Room knob leaves its minimum.
    const ir = roomImpulse(c.sampleRate), tail = c.createBuffer(2, ir[0].length, c.sampleRate);
    ir.forEach((data, ch) => tail.getChannelData(ch).set(data));
    this.roomConv = c.createConvolver(); this.roomConv.buffer = tail;
    this.roomWet = G(c, 0, 2);
    this.longTail=G(c,1,2);
    this.roomConv.connect(this.longTail).connect(this.wetFilter).connect(this.roomWet).connect(this.hallVolume);
    this.preview = G(c, 0, 2);
    this.preview.connect(master);
    this.hall = rails.map(({home,travel,axis,base},index)=>{
      const trim=G(c,1,1), {ref,rolloff}=distanceProfile(index);
      const node=panner(c,home,ref,rolloff);
      this.panners.push(node);
      if(travel){
        // Keep moving and fixed feeds on the same full-band path.
        this.movers.push({
          index, position:axis==="x"?node.positionX:node.positionZ, offset:axis==="x"?0:2,
          previous:base
        });
        trim.connect(node);
      } else if (index === CENTRE) {
        // Add articulation to centre dialogue without emphasizing the entire surround bed.
        trim.connect(biq("peaking",3100,.7,.95)).connect(node);
      } else trim.connect(node);
      node.connect(isSub(index)?this.subGain:this.hallGain);
      return trim;
    });
    this.setHeadphoneMode(Boolean(window.AV?.hrtf&&window.AV?.plat==="pc"));
  }

  setHallLevels(master: number, channels: number[]) {
    const t = this.c.currentTime;
    this.hallVolume.gain.setTargetAtTime(HALL_GAIN * hallVolumeGain(master), t, .025);
    this.hall.forEach((trim, i) => trim.gain.setTargetAtTime(hallVolumeGain(channels[i]), t, .025));
  }

  setMediaVolume(level:number){this.mediaMaster.gain.setTargetAtTime(level/128,this.c.currentTime,.05);}
  setHeadphoneMode(on:boolean){
    if(on===this.headphones)return;
    this.headphones=on;
    // HRTF is opt-in desktop-only; the default equal-power 42-panner graph
    // is preserved for phones. This does not alter virtual speaker routing.
    for(const p of this.panners)p.panningModel=on?"HRTF":"equalpower";
  }
  private blendRoom(){
    if(!this.shortTail)return;
    const mix=this.listening.shortMix,t=this.c.currentTime;
    this.longTail.gain.setTargetAtTime(Math.sqrt(1-mix),t,.16);
    this.shortTail.gain.setTargetAtTime(Math.sqrt(mix),t,.16);
  }
  private prepareShortTail(){
    if(this.shortConv||window.AV?.plat!=="pc")return;
    // The extra convolution is desktop-only and allocated lazily when
    // the player actually enables room ambience. Phones use the same
    // damped wet profile with the existing single convolver.
    const ir=shortRoomImpulse(this.c.sampleRate),tail=this.c.createBuffer(2,ir[0].length,this.c.sampleRate);
    ir.forEach((data,ch)=>tail.getChannelData(ch).set(data));
    const short=this.c.createConvolver();short.buffer=tail;
    this.shortTail=G(this.c,Math.sqrt(this.listening.shortMix),2);
    short.connect(this.shortTail).connect(this.wetFilter);this.shortConv=short;
    this.blendRoom();
  }
  setRoomLevel(db: number) {
    const gain=ROOM_WET*hallVolumeGain(db);
    if(gain===this.roomLevel)return;
    this.roomLevel=gain;
    this.roomWet.gain.setTargetAtTime(gain*this.listening.wet,this.c.currentTime,.05);
    clearTimeout(this.roomDisconnect);
    if(gain>0){
      if(!this.roomLinked){
        try{this.prepareShortTail();}catch{/* preserve existing tail if unavailable */}
        this.hallGain.connect(this.roomConv);
        if(this.shortConv)this.hallGain.connect(this.shortConv);
        this.roomLinked=true;
      }
    }else if(this.roomLinked){
      // Let the existing convolution tail fade, rather than abruptly
      // disconnecting it in the middle of a sample on the release edge.
      this.roomDisconnect=setTimeout(()=>{
        if(this.roomLevel===0&&this.roomLinked){
          try{this.hallGain.disconnect(this.roomConv);}catch{/* already disconnected */}
          if(this.shortConv)try{this.hallGain.disconnect(this.shortConv);}catch{/* already disconnected */}
          this.roomLinked=false;
        }
      },300);
    }
  }

  private syncOutput() {
    const t=this.c.currentTime,profile=this.listening;
    const preview=this.inside&&!this.transmitting?.24:0;
    const hall=this.transmitting?profile.gain:0,sub=this.transmitting?profile.sub:0;
    // Quantize tiny portal motion to avoid queuing new AudioParam events on
    // every render frame. Log cutoffs maintain smooth perceptual damping.
    const signature=[preview,hall,sub,profile.cutoff/20000,profile.wet,profile.wetCutoff/20000,profile.shortMix].map(v=>Math.round(v*200)).join(",");
    if(signature===this.outputSignature)return;
    this.outputSignature=signature;
    this.preview.gain.setTargetAtTime(preview,t,.035);
    this.hallGain.gain.setTargetAtTime(hall,t,.075);
    this.subGain.gain.setTargetAtTime(sub,t,.075);
    this.hallFilter.frequency.setTargetAtTime(profile.cutoff,t,.09);
    this.wetFilter.frequency.setTargetAtTime(profile.wetCutoff,t,.12);
    this.roomWet.gain.setTargetAtTime(this.roomLevel*profile.wet,t,.10);
    this.blendRoom();
  }

  setTransmitting(active: boolean) {
    if (active === this.transmitting) return;
    this.transmitting = active;
    this.syncOutput();
  }

  update(cam: THREE.Camera, inside: boolean,zone:ListeningZone=inside?"studio":"hall",opening=0) {
    const L = this.c.listener, p = cam.position, f = cam.getWorldDirection(this.v);
    if (!Number.isFinite(p.x+p.y+p.z+f.x+f.y+f.z)) return;
    const t=this.c.currentTime;
    if(inside!==this.inside||zone!==this.lastZone||t-this.lastAcoustics>=.08){
      this.inside=inside;this.lastZone=zone;this.lastAcoustics=t;
      this.listening=hallListeningProfile(zone,p,opening);
      this.syncOutput();
    }
    if(t-this.lastMotion>=.015){
      this.lastMotion=t;
      const data=motionFrame();
      for(const mover of this.movers){
        const k=mover.index*3, target=data[k+mover.offset];
        // Each rail only moves on one axis. Don't keep queuing settled targets.
        if(Number.isFinite(target) && Math.abs(target-mover.previous)>.0001){
          mover.position.setTargetAtTime(target,t,.009);
          mover.previous=target;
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
