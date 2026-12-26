import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Block,type Interact} from "../src/rooms/mansion/kit";
import {buildCinemaTerrace} from "../src/rooms/mansion/cinema-terrace";
import {TERRACE_ENTRY,TERRACE_SCREEN,TERRACE_CONSOLE} from "../src/rooms/mansion/terrace-layout";
import {screeningCanvasSize} from "../src/rooms/mansion/screening-layout";
import {isMobileScreen} from "../src/video-render";
import {housePower} from "../src/rooms/mansion/power";
import {terracePartySource,terraceAuthorityEpoch,type TerraceSourceState} from "../src/terrace-party-source";
const delay=(ms=0)=>new Promise<void>(r=>setTimeout(r,ms));
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m);};
export async function checkTerraceShared(){
 const root=new THREE.Group(),batch=new Batch(),blocks:Block[]=[],controls=new Map<string,Parameters<Interact>[]>();
 const interact:Interact=(...args)=>{const key=args[2],rows=controls.get(key)??[];rows.push(args);controls.set(key,rows);};
 const existing=window.partyTerracePicture;
 const statePower={master:housePower.state.master,terrace:housePower.state.terrace};
 housePower.set("master",true);housePower.set("terrace",true);
 // Synthetic silent moving color video, created only inside this local
 // test. It represents an already playing authorized party source.
 const source=document.createElement("canvas");source.width=320;source.height=180;
 const ctx=source.getContext("2d")!;ctx.fillStyle="#00d5d5";ctx.fillRect(0,0,320,180);
 const stream=source.captureStream(12),video=document.createElement("video");
 video.muted=true;video.playsInline=true;video.srcObject=stream;await video.play();
 const track=stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
 track.requestFrame?.();
 const mediaReady=performance.now()+3000;while(video.readyState<2&&performance.now()<mediaReady)await delay(20);
 if(video.readyState<2)throw Error("Synthetic party frame did not decode");
 let controlsCalled=0;
 const originalPause=video.pause.bind(video),originalLoad=video.load.bind(video);
 video.pause=()=>{controlsCalled++;throw Error("Shared viewer attempted pause");};
 video.play=()=>{controlsCalled++;throw Error("Shared viewer attempted play");};
 video.load=()=>{controlsCalled++;throw Error("Shared viewer attempted load");};
 const timeDescriptor=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,"currentTime")!;
 Object.defineProperty(video,"currentTime",{configurable:true,get:()=>timeDescriptor.get!.call(video),set(){controlsCalled++;throw Error("Shared viewer attempted seek");}});
 let state:TerraceSourceState={video,stream:{},connection:{},generation:1,connected:true,active:true,transmitting:true,authoritative:true,picture:true};
 const epoch=terraceAuthorityEpoch();epoch.observe("fixture");
 window.partyTerracePicture=terracePartySource(()=>({...state,generation:state.generation+epoch.epoch}));
 let input:HTMLInputElement|null=null;
 try{
  const room=buildCinemaTerrace(root,buildKit(batch,finishes(),blocks),interact);batch.flush(root,"Terrace shared check");
  // The offline compiler constructs the native room without calling
  // step/update. Compare that exact constructed kiosk canvas to the
  // previously published painter, including the original font/positions.
  let kiosk:HTMLCanvasElement|undefined;
  root.traverse(o=>{if(o instanceof THREE.Mesh&&o.geometry instanceof THREE.PlaneGeometry&&Math.abs(o.geometry.parameters.width-(TERRACE_CONSOLE.w-.10))<1e-6&&Math.abs(o.geometry.parameters.height-.40)<1e-6){
   const map=(o.material as THREE.MeshBasicMaterial).map;if(map?.image instanceof HTMLCanvasElement)kiosk=map.image;
  }});
  if(!kiosk)throw Error("Original kiosk canvas missing");
  const old=document.createElement("canvas");old.width=512;old.height=160;const reference=old.getContext("2d")!;
  reference.fillStyle="#0f1c23";reference.fillRect(0,0,512,160);
  reference.textAlign="center";reference.font="bold 27px sans-serif";reference.fillStyle="#d6b78f";reference.fillText("OPEN-AIR CINEMA / LOCAL MEDIA",256,32,480);
  reference.font="bold 25px monospace";reference.fillStyle="#b7e0dc";reference.fillText("NO LOCAL MEDIA",256,80,480);
  reference.font="bold 22px sans-serif";reference.fillStyle="#c3bab0";["OPEN","PLAY","CLEAR","POWER"].forEach((s,i)=>reference.fillText(s,64+i*128,139));
  const before=(kiosk as HTMLCanvasElement).getContext("2d")!.getImageData(0,0,512,160).data,expected=reference.getImageData(0,0,512,160).data;
  assert(before.length===expected.length&&before.every((v,i)=>v===expected[i]),"Offline kiosk pixels changed from published capture painter");
  const digest=async(p:Uint8ClampedArray)=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new Uint8Array(p)))].map(v=>v.toString(16).padStart(2,"0")).join("");
  const offlineKioskHash=await digest(before);
  const camera=new THREE.PerspectiveCamera();
  camera.position.set(TERRACE_CONSOLE.x,1.65,TERRACE_CONSOLE.z+.7);room.step(camera.position);
  const after=(kiosk as HTMLCanvasElement).getContext("2d")!.getImageData(0,0,512,160).data,runtimeKioskHash=await digest(after);
  assert(runtimeKioskHash!==offlineKioskHash,"First native step did not activate shared-view labels");
  function click(label:string){
   const item=controls.get(label)?.find(c=>c[4](camera.position));if(!item)throw Error("Missing or disabled native terrace action "+label);
   item[5]();
  }
  let screen:THREE.Mesh|undefined;
  root.traverse(o=>{if(o instanceof THREE.Mesh&&o.geometry instanceof THREE.PlaneGeometry&&Math.abs(o.geometry.parameters.width-TERRACE_SCREEN.width)<1e-6&&Math.abs(o.geometry.parameters.height-TERRACE_SCREEN.height)<1e-6)screen=o;});
  if(!screen)throw Error("Native terrace screen absent");
  const material=screen.material as THREE.MeshBasicMaterial,budget=screeningCanvasSize(isMobileScreen(navigator));
  const read=()=>{const canvas=material.map?.image as HTMLCanvasElement|undefined;return canvas?[...canvas.getContext("2d")!.getImageData(canvas.width/2,canvas.height/2,1,1).data]:[];};
  const isLocal=()=>{const p=read();return p[0]>170&&p[1]<140;},isShared=()=>{const p=read();return p[0]<25&&p[1]>170&&p[2]>170;};
  async function until(fn:()=>boolean,label:string){
   const deadline=performance.now()+5000;
   while(!fn()&&performance.now()<deadline){room.update(camera);await delay(35);}
   if(!fn())throw Error(label+"; pixel "+read());
  }
  room.update(camera);assert(!material.map,"Party stream was shown prior to explicit opt-in");
  // A private file already selected before entering shared mode must
  // survive the switch, without any automatic playback.
  const clickInput=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){if(this.type!=="file")clickInput.call(this);};
  try{click("Open local terrace media");}finally{HTMLInputElement.prototype.click=clickInput;}
  input=document.querySelector<HTMLInputElement>('input[aria-label="Open local cinema terrace media"]');
  if(!input)throw Error("Private file input missing");
  const local=document.createElement("canvas");local.width=local.height=64;const ink=local.getContext("2d")!;ink.fillStyle="#e07030";ink.fillRect(0,0,64,64);
  const blob=await new Promise<Blob>((resolve,reject)=>local.toBlob(b=>b?resolve(b):reject(Error("Private test image encode")),"image/png"));
  const transfer=new DataTransfer();transfer.items.add(new File([blob],"fixture-private.png",{type:"image/png"}));input.files=transfer.files;input.dispatchEvent(new Event("change"));
  await until(isLocal,"Private local image did not appear");
  const localPixel=read(),toggle="Switch terrace source · private / shared picture";
  click(toggle);await until(isShared,"Authorized shared picture did not appear");
  const sharedPixel=read(),sharedTexture=material.map!,canvas=sharedTexture.image as HTMLCanvasElement;
  assert(canvas.width===budget.w&&canvas.height===budget.h&&!sharedTexture.generateMipmaps,"Shared canvas exceeded device budget");
  assert(!controls.get("Play or pause terrace")?.some(c=>c[4](camera.position)),"Shared view exposed transport");
  assert(!controls.get("Cinema terrace screen · play or pause")?.some(c=>c[4](camera.position)),"Shared screen could control auditorium");
  // Change the already playing source frame, never its playback clock.
  ctx.fillStyle="#00f040";ctx.fillRect(0,0,320,180);track.requestFrame?.();
  await until(()=>{const p=read();return p[0]<30&&p[1]>190&&p[2]<100;},"Shared mirror did not follow native decoded frame");
  state={...state,generation:2};room.update(camera);await until(isLocal,"Party generation replacement did not revert to private local");
  assert(material.map!==sharedTexture,"Old shared raster retained after session replacement");
  ctx.fillStyle="#00d5d5";ctx.fillRect(0,0,320,180);track.requestFrame?.();await delay(100);
  click(toggle);await until(isShared,"Re-enter shared view failed");
  housePower.set("terrace",false);room.update(camera);assert(!material.map,"Power loss did not clear shared texture");
  housePower.set("terrace",true);await until(isLocal,"Power restore unexpectedly kept shared view");
  click(toggle);await until(isShared,"Second explicit opt-in failed");
  state={...state,authoritative:false};room.update(camera);await until(isLocal,"Revoked authority did not restore private local");
  click(toggle);room.update(camera);assert(isLocal(),"Unavailable party source replaced private local");
  state={...state,authoritative:true};click(toggle);await until(isShared,"Fresh authorization explicit opt-in failed");
  click("Return to private terrace media");await until(isLocal,"Explicit mode return failed");
  click(toggle);await until(isShared,"Third explicit opt-in failed");
  // Same title stop/start can be delivered between two render ticks.
  // The native authority epoch must revoke even if the final sampled
  // source/connection/active flag is identical.
  epoch.observe(undefined);epoch.observe("fixture");room.update(camera);
  await until(isLocal,"Same-title authority restart retained stale opt-in");
  click(toggle);await until(isShared,"Fourth explicit opt-in failed");
  const previous=camera.position.clone();camera.position.set(TERRACE_ENTRY.x,1.65,TERRACE_ENTRY.z+1);room.step(camera.position);
  assert(!material.map,"Departure did not release shared view");camera.position.copy(previous);await until(isLocal,"Returning from outside auto-selected shared view");
  click("Clear terrace media");assert(!material.map,"Private clear did not clear image");
  assert(controlsCalled===0&&!video.paused,"Terrace changed already playing party transport");
  return {offlineKioskHash,runtimeKioskHash,offlinePixelsExact:true,mobile:isMobileScreen(navigator),texture:[budget.w,budget.h],privatePixel:localPixel,sharedPixel,controlsCalled,readOnly:true,invalidations:5,localRestored:true};
 }finally{
  input?.remove();window.partyTerracePicture=existing;
  Object.defineProperty(video,"currentTime",timeDescriptor);video.pause=originalPause;video.load=originalLoad;originalPause();
  video.srcObject=null;for(const t of stream.getTracks())t.stop();
  housePower.set("terrace",statePower.terrace);housePower.set("master",statePower.master);
 }
}
