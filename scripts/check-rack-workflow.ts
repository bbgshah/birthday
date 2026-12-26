import * as THREE from "three";
import {Engine} from "../src/rooms/auditorium/studio/engine";
import {routingPanel} from "../src/rooms/auditorium/studio/console/routing";
import {createRackWorkspace} from "../src/rooms/auditorium/studio/console/workspace";
import {mountEquipmentControls} from "../src/rooms/auditorium/studio/console/equipment";
import {createCinemaPlayer} from "../src/rooms/auditorium/movie";
import {createStemTransport} from "../src/rooms/auditorium/studio/stem-transport";
import {CHANNELS} from "../src/rooms/auditorium/studio/channels";
import {isMobileScreen} from "../src/video-render";
const assert=(ok:unknown,message:string)=>{if(!ok)throw Error(message);};
const delay=(ms=80)=>new Promise<void>(r=>setTimeout(r,ms));
export async function checkRackWorkflow(){
 // New isolated browser origin/profile, actual game engine and native UI.
 // Audio output is muted by Chromium --mute-audio; no file, account or
 // network source is opened. Native calibration noise is procedural.
 const e=new Engine(),power=e.dev("pow"),avp=e.dev("avp"),amp=e.dev("pa"),speaker=e.port(e.dev("spk"),"s3");
 const movie=createCinemaPlayer(new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial()));
 const stems=createStemTransport(e),workspace=createRackWorkspace(false,e.devs.map(d=>d.def.id),["routing"]);
 const ui=routingPanel(e,movie,stems,workspace,()=>{});
 const equipment=document.createElement("div");
 document.body.append(ui.panel,equipment);
 const status=()=>ui.panel.querySelector("[role=status]")!.textContent??"";
 const deviceStatus=(d:typeof amp)=>ui.panel.querySelectorAll<HTMLElement>(".rack-ready-grid>div")[e.devs.indexOf(d)].dataset.status;
 const diagnostics=()=>ui.panel.querySelector(".rack-diagnostics")!.textContent??"";
 const signal=()=>ui.panel.querySelector(".rack-signal-path li:last-child span")?.textContent??"";
 const refresh=()=>{e.meterBudget=12;ui.refresh(true);};
 const wait=async(fn:()=>boolean,message:string,ms=12000)=>{
  const limit=performance.now()+ms;
  while(performance.now()<limit){refresh();if(fn())return;await delay();}
  throw Error(message+" | "+JSON.stringify({status:status(),signal:signal(),amp:deviceStatus(amp),avp:deviceStatus(avp),ctx:e.ctx?.state,diag:diagnostics()}));
 };
 const select=(parent:HTMLElement,label:string,value:string)=>{const s=parent.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;assert(s,"Missing select "+label);if(parent===equipment)s.selectedIndex=Number(value);else s.value=value;s.dispatchEvent(new Event("change",{bubbles:true}));};
 const button=(text:string)=>Array.from(ui.panel.querySelectorAll<HTMLButtonElement>("button")).find(b=>b.textContent===text)!;
 const patchCount=e.cables.length,results:Record<string,unknown>={mobile:isMobileScreen(navigator),virtualChannels:CHANNELS.length,defaultPatchCount:patchCount};
 try{
  ui.show();
  select(ui.panel,"Inspect speaker","2");
  assert(deviceStatus(amp)==="no-supply"&&deviceStatus(avp)==="no-supply"&&!e.ctx&&deviceStatus(power)==="off","Cold local readiness must not fabricate audio");results.cold=deviceStatus(amp);
  assert(diagnostics().includes("No browser media selected"),"Unexpected media source");
  // Master power via native equipment button, same gesture as studio
  // monitor header. Engine creates its context only on this step.
  mountEquipmentControls(e,power,equipment);
  const context=e.ensure();await context.resume();
  equipment.querySelector<HTMLButtonElement>('[aria-label="MAIN BREAKER"]')!.click();
  await wait(()=>deviceStatus(avp)==="ready"&&deviceStatus(amp)==="starting","Processor startup / protective delay not visible");
  results.protect=deviceStatus(amp);assert(deviceStatus(power)==="ready","Requested master power not displayed");
  await wait(()=>deviceStatus(amp)==="ready","Amplifier never ready");results.running=deviceStatus(amp);
  await wait(()=>String(avp.n.workState).startsWith("LOCKED"),"Discrete worklet failed to lock");
  mountEquipmentControls(e,avp,equipment);
  select(equipment,"Input","1");
  await wait(()=>status().includes("Nothing patched to avp.h2")&&signal()==="Measured silence","Unpatched selected HDMI source falsely shows signal");
  select(equipment,"Input","0");
  await wait(()=>status().includes("Source ms.hdmi")&&signal()==="Measured silence","Restored default unloaded source falsely shows signal");
  results.sourceSelection="HDMI 2 unpatched → HDMI 1 connected, neither loaded";
  // AV processor's native original calibration source, center channel.
  select(equipment,"Test tone","4");
  await wait(()=>signal().startsWith("Signal")&&e.meter(speaker).state==="signal","Center calibration never reached its physical speaker");
  const center=e.meter(speaker);results.centerPeak=center.peak;
  assert(!center.clip&&center.peak<0,"Calibration must remain bounded");
  assert(status().includes("matched")&&status().includes("calibration tone"),"True center route not shown");
  // Native patch editor defaults read-only. Explicit user enable, disconnect,
  // then cross-patch center speaker from left amp output, on the same engine.
  const inspect=ui.panel.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  select(ui.panel,"Patch input port","spk.s3");
  select(ui.panel,"Patch output port","pa.o1");
  assert(inspect.checked&&button("Disconnect input").disabled,"Default inspection must prevent patch edits");
  inspect.click();button("Disconnect input").click();
  await wait(()=>status().includes("Nothing patched")&&e.meter(speaker).state==="silent","Disconnected center retained a phantom signal");
  assert(e.cables.length===patchCount-1,"Disconnect did not mutate actual cable graph");
  button("Connect").click();
  await wait(()=>status().includes("CROSS-PATCHED")&&e.meter(speaker).state==="silent","Cross patch wrongly delivered center calibration");
  results.crossPatch=status();results.crossSilent=e.meter(speaker).state;
  // Fixed C source is currently selected, but the traced renderer channel
  // is L. The route label must not imply the calibration is active here.
  assert(status().includes("not selected"),"Inactive fixed-channel calibration mislabeled as active: "+status());
  select(equipment,"Test tone","2");
  await wait(()=>e.meter(speaker).state==="signal"&&signal().startsWith("Signal"),"Left calibration never reached cross-patched center");
  results.crossPeak=e.meter(speaker).peak;
  // Audio context suspension is local, not a shared requested-power change.
  const requested=JSON.stringify(e.devs.map(d=>d.st));
  await context.suspend();refresh();
  assert(deviceStatus(amp)==="waiting-context"&&signal()==="Inactive"&&JSON.stringify(e.devs.map(d=>d.st))===requested,"Suspended guest state fabricated a live meter or changed power");
  results.suspended=deviceStatus(amp);
  await context.resume();
  await wait(()=>deviceStatus(amp)==="ready"&&e.meter(speaker).state==="signal","Local resume did not restore selected signal");
  // Restore initial patch via the same native controls while still running.
  button("Disconnect input").click();select(ui.panel,"Patch output port","pa.o3");button("Connect").click();
  assert(e.cables.length===patchCount&&speaker.cables[0]?.a.key==="pa.o3","Original patch was not restored");
  // Power down through the UI, ensuring calibration source is retired and
  // no stale meter or surprise test starts after shutdown.
  mountEquipmentControls(e,power,equipment);
  equipment.querySelector<HTMLButtonElement>('[aria-label="MAIN BREAKER"]')!.click();
  await wait(()=>deviceStatus(amp)==="no-supply"&&signal()==="Inactive"&&avp.st.tt===0&&!avp.n.noise&&deviceStatus(power)==="off","Shutdown left stale live calibration or readiness");
  results.shutdown=deviceStatus(amp);results.finalPatchCount=e.cables.length;
  assert(e.dev("sg").st.pwr===0&&e.mains.slice(1).every(x=>!x),"Shutdown left powered sequence or test signal");
  return results;
 }finally{
  e.set(power,"main",0);stems.pause();movie.pause();await e.ctx?.close().catch(()=>{});
 }
}
