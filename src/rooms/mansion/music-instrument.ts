// Playable original electronic instrument. It contains no songs, samples,
// preset sequences, or microphone access; a recording is entirely the
// notes the player actually strikes in this session.
export const INSTRUMENTS=["felt","mallet","synth"] as const;
export type Instrument=typeof INSTRUMENTS[number];
export type PerformanceNote={note:number;at:number;duration:number;velocity:number;instrument:Instrument};
export const SESSION_SECONDS=60,SESSION_NOTES=256,MAX_NOTE_SECONDS=5;
export const frequency=(note:number)=>440*Math.pow(2,(note-69)/12);
const validNote=(n:number)=>Number.isInteger(n)&&n>=36&&n<=96;
const clamp=(n:number,low:number,high:number)=>Math.max(low,Math.min(high,n));
export class NoteRecorder{
 private startAt=0;
 private active=new Map<string,Omit<PerformanceNote,"duration">>();
 private notes:PerformanceNote[]=[];
 recording=false;
 start(now:number){this.startAt=now;this.notes=[];this.active.clear();this.recording=true;}
 press(key:string,note:number,velocity:number,instrument:Instrument,now:number){
  if(!this.recording||this.active.has(key)||!validNote(note)||!Number.isFinite(now+velocity)||!INSTRUMENTS.includes(instrument))return;
  if(this.notes.length+this.active.size>=SESSION_NOTES||now-this.startAt>=SESSION_SECONDS)return;
  this.active.set(key,{note,at:clamp(now-this.startAt,0,SESSION_SECONDS),velocity:clamp(velocity,.1,1),instrument});
 }
 release(key:string,now:number){
  const n=this.active.get(key);if(!n)return;this.active.delete(key);
  const duration=Math.min(Math.max(.025,now-this.startAt-n.at),MAX_NOTE_SECONDS,SESSION_SECONDS-n.at);
  if(Number.isFinite(duration)&&duration>0)this.notes.push({...n,duration});
 }
 stop(now:number){for(const key of this.active.keys())this.release(key,now);this.recording=false;}
 clear(){this.active.clear();this.notes=[];this.recording=false;}
 elapsed(now:number){return this.recording?clamp(now-this.startAt,0,SESSION_SECONDS):this.duration();}
 duration(){return this.notes.reduce((max,n)=>Math.max(max,n.at+n.duration),0);}
 get count(){return this.notes.length;}
 take(){return this.notes.map(n=>({...n})).sort((a,b)=>a.at-b.at);}
}
const harmonics:Record<Instrument,number[]>={felt:[0,1,.42,.21,.09,.055,.026],mallet:[0,1,.06,.32,.02,.18],synth:[0,1,.27,.18,.095,.054]};
const waves=new WeakMap<BaseAudioContext,Map<Instrument,PeriodicWave>>();
function wave(ctx:BaseAudioContext,instrument:Instrument){
 let map=waves.get(ctx);if(!map){map=new Map();waves.set(ctx,map);}
 let item=map.get(instrument);if(!item){const h=harmonics[instrument];item=ctx.createPeriodicWave(new Float32Array(h.length),Float32Array.from(h));map.set(instrument,item);}
 return item;
}
// Same note timbre on the physical keyboard and the exported performance.
export function playInstrumentNote(ctx:BaseAudioContext,destination:AudioNode,note:number,instrument:Instrument,velocity:number,at=ctx.currentTime,duration?:number){
 const osc=ctx.createOscillator(),env=ctx.createGain(),filter=ctx.createBiquadFilter();
 const hz=frequency(note),level=.075*clamp(velocity,.1,1);
 osc.setPeriodicWave(wave(ctx,instrument));osc.frequency.setValueAtTime(hz,at);
 filter.type="lowpass";filter.Q.value=.707;
 filter.frequency.setValueAtTime(Math.min(16000,hz*(instrument==="synth"?9:12)+1600),at);
 filter.frequency.exponentialRampToValueAtTime(Math.min(16000,hz*3+550),at+.24);
 const attack=instrument==="synth"?.018:.007;
 env.gain.setValueAtTime(.0001,at);env.gain.linearRampToValueAtTime(level,at+attack);
 const sustain=level*(instrument==="mallet"?.13:instrument==="felt"?.40:.70);
 env.gain.exponentialRampToValueAtTime(sustain,at+.23);
 env.gain.exponentialRampToValueAtTime(.0001,at+MAX_NOTE_SECONDS+.1);
 osc.connect(filter).connect(env).connect(destination);osc.start(at);osc.stop(at+MAX_NOTE_SECONDS+.25);
 let releaseAt=at+MAX_NOTE_SECONDS+.25;
 const release=(when=ctx.currentTime)=>{
  if(when>=releaseAt)return;releaseAt=when;
  if(when<at){env.gain.cancelScheduledValues(when);env.gain.setValueAtTime(0,when);try{osc.stop(when);}catch{/* already stopped */}return;}
  const t=Math.max(at+.025,when);
  if(typeof env.gain.cancelAndHoldAtTime==="function")env.gain.cancelAndHoldAtTime(t);
  else{
    // Older WebAudio implementations have no cancelAndHoldAtTime. Sample
    // the authored envelope analytically, including future offline notes.
    const elapsed=t-at;
    const value=elapsed<attack?.0001+(level-.0001)*elapsed/attack:elapsed<.23?level*Math.pow(sustain/level,(elapsed-attack)/(.23-attack)):sustain*Math.pow(.0001/sustain,clamp((elapsed-.23)/(MAX_NOTE_SECONDS+.1-.23),0,1));
    env.gain.cancelScheduledValues(t);env.gain.setValueAtTime(Math.max(.0001,value),t);
  }
  env.gain.setTargetAtTime(.0001,t,.035);
  try{osc.stop(Math.min(at+MAX_NOTE_SECONDS+.25,t+.24));}catch{/* already stopped */}
 };
 if(duration!==undefined)release(at+clamp(duration,.025,MAX_NOTE_SECONDS));
 osc.onended=()=>{osc.disconnect();filter.disconnect();env.disconnect();};
 return release;
}
export function encodeMusicWav(channels:readonly Float32Array[],rate:number){
 if(!channels.length||channels.length>2||!Number.isInteger(rate)||rate<8000||rate>96000)throw Error("Invalid WAV layout");
 const frames=channels[0].length,count=channels.length;
 if(channels.some(c=>c.length!==frames)||frames>rate*(SESSION_SECONDS+1))throw Error("Invalid WAV length");
 const bytes=new ArrayBuffer(44+frames*count*2),v=new DataView(bytes);
 const tag=(at:number,text:string)=>{for(let i=0;i<text.length;i++)v.setUint8(at+i,text.charCodeAt(i));};
 tag(0,"RIFF");v.setUint32(4,bytes.byteLength-8,true);tag(8,"WAVE");tag(12,"fmt ");
 v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,count,true);v.setUint32(24,rate,true);
 v.setUint32(28,rate*count*2,true);v.setUint16(32,count*2,true);v.setUint16(34,16,true);tag(36,"data");v.setUint32(40,frames*count*2,true);
 for(let frame=0;frame<frames;frame++)for(let ch=0;ch<count;ch++){
  const sample=Number.isFinite(channels[ch][frame])?clamp(channels[ch][frame],-.98,.98):0;
  v.setInt16(44+(frame*count+ch)*2,Math.round(sample*32767),true);
 }
 return bytes;
}
let offlineRenderBusy=false;
export async function renderMusicTake(notes:readonly PerformanceNote[]){
 if(offlineRenderBusy)throw Error("A local take is still rendering");
 if(!notes.length||notes.length>SESSION_NOTES)throw Error("No recorded notes");
 const length=Math.min(SESSION_SECONDS+.5,Math.max(...notes.map(n=>n.at+n.duration))+.32);
 const rate=44100,offline=new OfflineAudioContext(2,Math.ceil(length*rate),rate);
 const comp=offline.createDynamicsCompressor();comp.threshold.value=-12;comp.ratio.value=5;comp.connect(offline.destination);
 for(const n of notes)if(validNote(n.note)&&INSTRUMENTS.includes(n.instrument))playInstrumentNote(offline,comp,n.note,n.instrument,n.velocity,n.at,n.duration);
 const rendering=offline.startRendering();offlineRenderBusy=true;
 // The browser may suspend an offline audio render during backgrounding
 // or a device error. Restore the UI after a deadline while retaining
 // ownership of the one native job until it actually settles.
 void rendering.then(()=>{offlineRenderBusy=false;},()=>{offlineRenderBusy=false;});
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  const result=await Promise.race([rendering,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error("Local WAV render timed out")),20_000);})]);
  return encodeMusicWav([result.getChannelData(0),result.getChannelData(1)],rate);
 }finally{clearTimeout(timer);}
}
