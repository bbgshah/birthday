import * as THREE from "three";
import {renderer,motionFrame,rendererDiagnostics,demonstration} from "../src/rooms/auditorium/studio/motion";
import {railHealth,railReadout} from "../src/rooms/auditorium/studio/rail-health";
import {movementDisplay} from "../src/rooms/auditorium/studio/movement-display";
import {rails} from "../src/rooms/auditorium/studio/objects";
import {isMobileScreen} from "../src/video-render";
import {homeApp} from "../src/phone-house";
import {buildSwitchgear} from "../src/rooms/auditorium/switchgear";
import type {PlantReflective} from "../src/rooms/auditorium/plant-finishes";
const delay=(ms=0)=>new Promise<void>(r=>setTimeout(r,ms));
const check=(v:unknown,m:string)=>{if(!v)throw Error(m);};
export async function checkRailHealth(){
 const mobile=isMobileScreen(navigator),audio=new AudioContext(),mute=audio.createGain();
 mute.gain.value=0;mute.connect(audio.destination);
 const outputs=Array.from({length:42},()=>{const n=audio.createGain();n.connect(mute);return n;});
 // Actual native AudioWorklet running only a synthetic test source, with
 // all audio output muted. No user media or external source is loaded.
 const left=audio.createGain(),right=audio.createGain();
 const input=audio.createConstantSource();input.offset.value=.015;input.connect(left);input.connect(right);input.start();
 const enable=renderer(audio,[left,right],outputs);await audio.resume();enable(true);
 const wait=async(fn:()=>boolean,text:string)=>{const end=performance.now()+9000;while(!fn()&&performance.now()<end){motionFrame();await delay(35);}if(!fn())throw Error(text);};
 try{
  await wait(()=>rendererDiagnostics().mode==="worklet","Native rail worklet unavailable");
  check(demonstration("Flyover"),"Native synthetic object test unavailable");
  await wait(()=>{const h=railHealth(motionFrame(),rendererDiagnostics());return h.link==="LIVE"&&h.moving!==undefined&&h.moving>0&&!!h.worst&&h.worst.error>.001;},"Rail target/observed telemetry did not move");
  const frame=motionFrame(),health=railHealth(frame,rendererDiagnostics()),target=health.worst!.index,reading=railReadout(frame,target)!;
  check(health.valid===33&&health.drives===33&&reading.error<=2*reading.travel+.001,"Rail travel/error out of bounds");
  // Actual Movement application canvas draws target/actual markers and
  // readout text in the native per-device resolution.
  const ui=movementDisplay(()=>target),canvas=ui.panel.querySelector("canvas")!,ctx=canvas.getContext("2d")!,labels:string[]=[];
  const fill=ctx.fillText.bind(ctx);ctx.fillText=(t,x,y,m)=>{labels.push(String(t));fill(t,x,y,m);};
  document.body.append(ui.panel);ui.draw();
  check(canvas.width===(mobile?420:840)&&canvas.height===(mobile?315:630),"Movement canvas wrong device budget");
  check(labels.some(s=>s.includes("RAIL MODEL / LIVE"))&&labels.some(s=>s.includes("CMD")&&s.includes("ACT")),"Native Movement labels missing");
  // Local Phone Home read-only diagnostics use the same native model.
  const oldRoom=(window as any).Room;
  (window as any).Room={rooms:{current:()=>"speaker-gallery"},camera:{position:{x:0,y:0,z:0}},state:{},toggle(){}};
  const phone=document.createElement("div");document.body.append(phone);const home=homeApp(phone);
  const status=phone.querySelector<HTMLElement>(".home-rail-health");
  check(status&&!status.hidden&&status.hasAttribute("data-no-share")&&status.textContent?.includes("Rail model")&&status.textContent.includes("33"),"Phone rail readout missing/private flag absent");
  const phoneText=status?.textContent;home.destroy();phone.remove();(window as any).Room=oldRoom;
  // Existing native switchgear atlas, not the complete world. Intercept
  // actual servo-footer text paint without a geometry or render rebake.
  const root=new THREE.Group(),reflectives:PlantReflective[]=[];
  const tick=buildSwitchgear(root,()=>{},mobile,reflectives);
  const atlas=reflectives.map(m=>(m.map??(m as THREE.MeshPhysicalMaterial).emissiveMap)?.image).find((image):image is HTMLCanvasElement=>image instanceof HTMLCanvasElement&&image.width===1024&&image.height===768);
  if(!atlas)throw Error("Native gallery meter atlas unavailable");
  const ink=atlas.getContext("2d")!,servo:string[]=[];const draw=ink.fillText.bind(ink);
  ink.fillText=(t,x,y,m)=>{servo.push(String(t));draw(t,x,y,m);};
  tick(performance.now()+2000,motionFrame(),false);
  check(servo.some(s=>s.includes("RAIL MODEL"))&&servo.some(s=>s.includes(" CMD ")&&s.includes(" ACT ")),"Native gallery rail footer did not paint");
  // Real AudioContext suspension must not report cached rail positions as live.
  await audio.suspend();const suspended=railHealth(motionFrame(),rendererDiagnostics());
  check(suspended.link==="SUSPENDED"&&suspended.moving===undefined&&suspended.worst===undefined,"Suspended graph misreported live motion");
  return {mobile,texture:[canvas.width,canvas.height],mode:diagnosticsMode(),railCount:rails.filter(r=>r.travel).length,
    setpointOffset:reading.commandOffset,observedOffset:reading.observedOffset,errorMetres:reading.error,speedMetresPerSecond:reading.speed,
    movementLabels:labels.filter(t=>t.includes("RAIL MODEL")||t.includes("CMD")),phoneText,servo:servo.filter(t=>t.includes("RAIL MODEL")||t.includes(" CMD ")||t.includes("MAX Δ")),suspended:suspended.link};
 }finally{input.stop();await audio.close();}
 function diagnosticsMode(){return rendererDiagnostics().mode;}
}
