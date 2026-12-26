import {AU} from "../../audio";
import {housePower} from "./power";
import {NoteRecorder,playInstrumentNote,renderMusicTake,SESSION_SECONDS,SESSION_NOTES,type Instrument} from "./music-instrument.ts";

const keys="awsedftgyhujkolp;";
const names=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
const white=(n:number)=>![1,3,6,8,10].includes(n%12);
type Point={x:number;y:number;z:number};
type AudioHost=typeof AU & {out(p?:Point,category?:string):GainNode|null;release?(node:GainNode):void};

export function createMusicSession(){
 const audio=AU as AudioHost;
 const screen=document.createElement("section");screen.hidden=true;screen.tabIndex=-1;
 screen.id="music-pavilion-session";screen.setAttribute("role","dialog");screen.setAttribute("aria-modal","true");screen.setAttribute("aria-label","Music pavilion recording session");
 screen.innerHTML=`<style>
 #music-pavilion-session{position:fixed;inset:0;z-index:2147483640;display:grid;place-items:center;background:#07111ce8;color:#e9f5e7;font:16px system-ui;overflow:auto;overscroll-behavior:contain;padding:12px;box-sizing:border-box}
 #music-pavilion-session[hidden]{display:none!important}#music-pavilion-session article{width:min(880px,100%);padding:16px;background:#182630;border:1px solid #59746f;border-radius:12px;box-sizing:border-box}
 #music-pavilion-session header,#music-pavilion-session .tools{display:flex;flex-wrap:wrap;gap:9px;align-items:center}
 #music-pavilion-session header h2{flex:1;margin:0;color:#d9c89c;font-size:21px}
 #music-pavilion-session button,#music-pavilion-session select{background:#273d47;color:#f5f6e8;border:1px solid #687e7c;border-radius:6px;padding:10px;min-height:42px;font:inherit}
 #music-pavilion-session button:focus-visible,#music-pavilion-session select:focus-visible{outline:3px solid #8bd7bf}
 #music-pavilion-session button[disabled]{opacity:.5}
 #music-pavilion-session button[aria-pressed=true]{background:#915748;color:white}
 #music-pavilion-session [data-keys]{display:flex;align-items:flex-start;gap:2px;overflow-x:auto;padding:5px 0;touch-action:pan-x}
 #music-pavilion-session [data-note]{min-width:42px;flex:1;min-height:125px;background:linear-gradient(#fff9e8,#d2c7ab);color:#333;touch-action:none;user-select:none;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;font:14px system-ui;gap:4px}
 #music-pavilion-session [data-note].black{background:linear-gradient(#3c4650,#080d13);color:white;margin:0 -9px;min-height:86px;min-width:28px;flex:.62;z-index:1}
 #music-pavilion-session [data-note][aria-pressed=true]{background:#8dc9b5;color:#10251e}
 #music-pavilion-session [role=status]{min-height:2.4em;color:#add6c5;line-height:1.45}
 #music-pavilion-session small{display:block;color:#bdc9c6;line-height:1.5;margin:12px 0}
 </style><article><header><h2>Music Pavilion · Session A</h2><button data-close aria-label="Close recording session">Close</button></header>
 <small>Virtual instruments only. No microphone is requested or recorded. Play your own notes, make a local take, and export it as a WAV file.</small>
 <div class="tools"><label>Instrument <select data-instrument><option value="felt">Felt keys</option><option value="mallet">Mallet</option><option value="synth">Soft synth</option></select></label>
 <label>Register <select data-register><option value="48">Low C3</option><option value="60" selected>Middle C4</option><option value="72">High C5</option></select></label></div>
 <div data-keys aria-label="Playable chromatic keyboard"></div>
 <p class="tools"><button data-record>Record</button><button data-stop disabled>Stop</button><button data-play disabled>Play take</button><button data-clear disabled>Clear</button><button data-export disabled>Export WAV</button></p>
 <p role="status" aria-live="polite">Ready — play keys with your fingers or keyboard.</p>
 <small>To hear your take in the existing auditorium, export WAV, visit the AV Control Room, choose the file in the local media server, and select Transmit yourself. Export never starts or changes auditorium playback.</small></article>`;
 document.body.append(screen);
 const q=<T extends HTMLElement=HTMLElement>(sel:string)=>screen.querySelector<T>(sel)!;
 const keysPane=q("[data-keys]"),instrument=q<HTMLSelectElement>("[data-instrument]"),register=q<HTMLSelectElement>("[data-register]"),status=q("[role=status]");
 const buttons=Object.fromEntries(["record","stop","play","clear","export"].map(name=>[name,q<HTMLButtonElement>("[data-"+name+"]")]));
 const recorder=new NoteRecorder();
 const active=new Map<string,{note:number;release:()=>void}>();
 let ctx:AudioContext|undefined,source:GainNode|null=null,master:DynamicsCompressorNode|undefined,position:Point,playing:(()=>void)[]=[];
 let playbackTimer=0,recordTimer=0,exporting=false,priorFull=false,generation=0;
 const now=()=>performance.now()/1000;
 const line=(text:string)=>{if(status.textContent!==text)status.textContent=text;};
 const paint=()=>{
  buttons.record.disabled=recorder.recording||playing.length>0||exporting;
  buttons.stop.disabled=!recorder.recording&&!playing.length;
  buttons.play.disabled=!recorder.count||recorder.recording||playing.length>0||exporting;
  buttons.clear.disabled=!recorder.count||recorder.recording||playing.length>0||exporting;
  buttons.export.disabled=buttons.play.disabled;
  buttons.record.setAttribute("aria-pressed",String(recorder.recording));
 };
 function init(){
  if(!housePower.on("music")){line("Music pavilion breaker is off.");return false;}
  if(ctx&&master)return true;
  try{
   ctx=audio.ctx()??audio.init()??undefined;
   if(!ctx){line("Web Audio is unavailable on this device.");return false;}
   if(ctx.state!=="running")void ctx.resume().catch(()=>{line("Tap a key again to activate audio.");});
   source=audio.out(position,"media");
   if(!source){line("The instrument output is unavailable.");return false;}
   master=ctx.createDynamicsCompressor();master.threshold.value=-12;master.ratio.value=5;master.connect(source);
   return true;
  }catch{line("Could not start the virtual instrument.");return false;}
 }
 function keyState(note:number,on:boolean){keysPane.querySelector<HTMLElement>('[data-note="'+note+'"]')?.setAttribute("aria-pressed",String(on));}
 function release(token:string){
  const voice=active.get(token);if(!voice)return;
  active.delete(token);voice.release();recorder.release(token,now());
  if(!Array.from(active.values()).some(v=>v.note===voice.note))keyState(voice.note,false);
 }
 function releaseAll(){for(const token of [...active.keys()])release(token);}
 function strike(token:string,note:number){
  if(active.has(token)||playing.length||exporting||!init())return;
  if(active.size>=12)release(active.keys().next().value!);
  const tone=instrument.value as Instrument,velocity=.72;
  const stop=playInstrumentNote(ctx!,master!,note,tone,velocity);
  active.set(token,{note,release:stop});recorder.press(token,note,velocity,tone,now());keyState(note,true);
 }
 function rebuild(){
  releaseAll();keysPane.replaceChildren();
  for(let i=0;i<keys.length;i++){
   const note=Number(register.value)+i,button=document.createElement("button");
   button.type="button";button.dataset.note=String(note);button.classList.toggle("black",!white(note));
   button.textContent=names[note%12]+" "+keys[i].toUpperCase();button.setAttribute("aria-label",names[note%12]+" "+(Math.floor(note/12)-1));button.setAttribute("aria-pressed","false");
   button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);strike("p"+e.pointerId,note);};
   button.onpointerup=e=>release("p"+e.pointerId);button.onpointercancel=e=>release("p"+e.pointerId);button.onlostpointercapture=e=>release("p"+e.pointerId);
   button.onclick=e=>{if(e.detail===0){const token="a"+note;strike(token,note);setTimeout(()=>release(token),180);}};
   keysPane.append(button);
  }
 }
 register.onchange=rebuild;instrument.onchange=releaseAll;rebuild();
 function stopRecording(){
  clearInterval(recordTimer);releaseAll();recorder.stop(now());line("Take: "+recorder.count+" notes · "+recorder.duration().toFixed(1)+" seconds. Play or export locally.");paint();
 }
 function stopPlayback(){
  clearTimeout(playbackTimer);
  for(const stop of playing)stop();playing=[];paint();
 }
 buttons.record.onclick=()=>{
  if(!init())return;
  releaseAll();recorder.start(now());paint();line("Recording virtual notes · 0.0 s");
  recordTimer=window.setInterval(()=>{
   const elapsed=recorder.elapsed(now());
   if(elapsed>=SESSION_SECONDS||recorder.count>=SESSION_NOTES)stopRecording();
   else line("Recording virtual notes · "+elapsed.toFixed(1)+" / "+SESSION_SECONDS+" s");
  },200);
 };
 buttons.stop.onclick=()=>{if(recorder.recording)stopRecording();else{stopPlayback();line("Playback stopped.");}};
 buttons.play.onclick=()=>{
  if(!recorder.count||!init())return;
  releaseAll();const start=ctx!.currentTime+.08;
  playing=recorder.take().map(n=>playInstrumentNote(ctx!,master!,n.note,n.instrument,n.velocity,start+n.at,n.duration));
  line("Playing your recorded take locally. Auditorium playback is unchanged.");paint();
  playbackTimer=window.setTimeout(()=>{playing=[];line("Take complete.");paint();},(recorder.duration()+.45)*1000);
 };
 buttons.clear.onclick=()=>{releaseAll();stopPlayback();recorder.clear();line("Take cleared.");paint();};
 buttons.export.onclick=async()=>{
  if(!recorder.count||exporting)return;
  exporting=true;const id=++generation;paint();line("Rendering your original notes as PCM WAV…");
  try{
   const data=await renderMusicTake(recorder.take());
   if(id!==generation||screen.hidden)return;
   const url=URL.createObjectURL(new Blob([data],{type:"audio/wav"})),a=document.createElement("a");
   a.href=url;a.download="music-pavilion-take.wav";a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
   line("WAV exported locally. Select it manually in the auditorium's AV media server.");
  }catch{if(id===generation)line("Could not render a WAV on this device. The take is still available.");}
  finally{if(id===generation){exporting=false;paint();}}
 };
 function close(){
  if(screen.hidden)return;
  generation++;exporting=false;
  if(recorder.recording)stopRecording();releaseAll();stopPlayback();
  master?.disconnect();if(source){if(audio.release)audio.release(source);else source.disconnect();}
  master=undefined;source=null;ctx=undefined;screen.hidden=true;
  (window as any).WINFULL=priorFull;window.dispatchEvent(new Event("room:computer"));paint();
 }
 q("[data-close]").onclick=close;
 screen.addEventListener("keydown",e=>{
  e.stopPropagation();
  if(e.key==="Escape"){e.preventDefault();close();return;}
  if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLButtonElement)return;
  const key=e.key.toLowerCase(),i=keys.indexOf(key);
  if(i>=0&&!e.repeat){e.preventDefault();strike("k"+key,Number(register.value)+i);}
 });
 screen.addEventListener("keyup",e=>{e.stopPropagation();release("k"+e.key.toLowerCase());});
 window.addEventListener("blur",releaseAll);
 document.addEventListener("visibilitychange",()=>{if(document.hidden){releaseAll();if(recorder.recording)stopRecording();stopPlayback();}});
 housePower.listen(()=>{if(!housePower.on("music"))close();});
 return {open(p:Point){
  if(!housePower.on("music")||(window as any).WINFULL||!screen.hidden)return;
  position=p;priorFull=Boolean((window as any).WINFULL);
  (window as any).WINFULL=true;window.dispatchEvent(new Event("room:computer"));
  if(document.pointerLockElement)document.exitPointerLock();
  screen.hidden=false;screen.focus();paint();line(recorder.count?"Take ready. Play, clear, or export.":"Ready — play keys with your fingers or keyboard.");
 }};
}
