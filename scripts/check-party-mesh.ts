import type {PartyFixture} from "./check-party-mesh-client";
type Message=Record<string,any>;
type Packet={from:string;to:string;message:Message};
type TestWindow=Window & {__partyFixture:PartyFixture};
type Inspection=ReturnType<PartyFixture["inspect"]>;
const ids=["host","a","b"];
const delay=(ms=0)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const check=(value:unknown,text:string)=>{if(!value)throw Error(text);};
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const packets:Packet[]=[];
const clients=new Map<string,PartyFixture>();
const frames:HTMLIFrameElement[]=[];
const root=window as any;
let delivered=0,duplicates=0,reordered=0,dropped=0;
root.__partyMeshCollect=(from:string,to:string,message:Message)=>packets.push({from,to,message:structuredClone(message)});
function client(id:string){const c=clients.get(id);if(!c)throw Error("Fixture unavailable: "+id);return c;}
function deliver(p:Packet){client(p.to).receive(p.from,p.message);delivered++;}
function drain(){
 let count=0;
 while(packets.length){if(++count>20000)throw Error("Fixture packet loop");deliver(packets.shift()!);}
}
function take(match:(p:Packet)=>boolean,message:string){
 const i=packets.findIndex(match);if(i<0)throw Error("Missing packet: "+message+"; queued "+packets.map(p=>p.from+">"+p.to+":"+p.message.k).join(","));
 return packets.splice(i,1)[0];
}
function removeIf(match:(p:Packet)=>boolean){for(let i=packets.length-1;i>=0;i--)if(match(packets[i])){packets.splice(i,1);dropped++;}}
function tick(...names:string[]){for(const id of names.length?names:[...clients.keys()])client(id).tick();drain();}
function advance(frames=5){
 for(const id of clients.keys())client(id).advance(frames);
 drain();
}
const inspect=(id:string)=>client(id).inspect();
const all=(fn:(s:Inspection)=>boolean)=>[...clients.keys()].every(id=>fn(inspect(id)));
function receipt(from:string,k:string,key?:string){return (p:Packet)=>p.from===from&&p.to==="host"&&p.message.k===k&&(key===undefined||p.message.key===key);}
const color=(a:number[]|null|undefined,channel:number)=>!!a&&a[channel]>210&&a.every((v,i)=>i===channel||v<45);
async function until(test:()=>boolean,text:string,timeout=6000,retry?:()=>Promise<void>){
 const end=performance.now()+timeout;let lastPose=0,lastCapture=performance.now();
 while(performance.now()<end){
  if(test())return;
  const now=performance.now();
  // The fixture freezes native intervals for deterministic packet delivery.
  // While awaiting asynchronous browser decoding, keep their normal 100ms
  // pose cadence so the native stale-avatar guard doesn't expire a live phone.
  if(now-lastPose>=100){tick();lastPose=now;}
  else {for(const c of clients.values())c.render();drain();}
  // A deliberately disposable JPEG may miss its decode deadline under
  // renderer contention. Model the real sender's 500ms retry cadence when
  // validating an eventual privacy-safe screen, not injected test frames.
  if(retry&&now-lastCapture>=500){await retry();drain();lastCapture=now;}
  await delay(30);
 }
 throw Error(text);
}

export async function checkPartyMesh(){
 const ready=new Map<string,{resolve:()=>void;reject:(error:Error)=>void}>();
 root.__partyClientReady=(id:string,error?:string)=>{
  const waiter=ready.get(id);if(!waiter)return;
  if(error){waiter.reject(Error(id+": "+error));return;}
  const frame=frames[ids.indexOf(id)];
  clients.set(id,(frame.contentWindow as TestWindow).__partyFixture);waiter.resolve();
 };
 try{
  await Promise.all(ids.map(id=>new Promise<void>((resolve,reject)=>{
   ready.set(id,{resolve,reject});
   const frame=document.createElement("iframe");frames.push(frame);
   frame.style.cssText="position:absolute;left:-1000px;top:0;width:460px;height:880px;border:0;";
   frame.src="/__party_mesh_check/client?id="+id;document.body.append(frame);
  })));
  // Bind both directions before delivering native roster and state packets.
  for(const guest of ["a","b"]){client("host").bind(guest);client(guest).bind("host");drain();tick("host",guest);}
  tick();check(all(s=>s.members.length===2&&s.connections===(s.id==="host"?2:1)),"Three-member native roster did not converge");

  // Real native Engine state and existing network channel, with neither
  // media nor AudioContext initialized. B deliberately builds late.
  client("host").studioSetup();client("a").studioSetup();tick();
  const initialPatch=inspect("host").studio!.patch;
  check(initialPatch.length===125&&same(inspect("a").studio?.patch,initialPatch)&&!inspect("b").studio,"Cold studio snapshot unavailable");
  client("a").studioCross(1);client("a").tick();
  const invalidPatch=take(receipt("a","state","studio"),"native studio patch edit");
  // Simulate a corrupt list whose ports all exist: it requests two
  // outputs to one input, then omits every other cable.
  const malformed={...invalidPatch,message:{...invalidPatch.message,v:{...invalidPatch.message.v,c:["pa.o1>spk.s3","pa.o2>spk.s3"]}}};
  deliver(malformed);drain();tick();
  check(same(inspect("host").studio?.patch,initialPatch)&&same(inspect("a").studio?.patch,initialPatch),"Malformed studio patch destroyed or diverged the live cable graph");
  // New legitimate patch must still be accepted after the rejected
  // revision. B receives the latest complete state before constructing.
  client("a").studioCross(1);client("a").tick();
  const validPatch=take(receipt("a","state","studio"),"later valid studio patch");
  deliver(validPatch);drain();tick();
  const crossPatch=inspect("host").studio!.patch;
  check(crossPatch.length===125&&crossPatch.includes("pa.o1>spk.s3")&&!crossPatch.includes("pa.o3>spk.s3"),"Legitimate fanout cross-patch rejected");
  deliver(malformed);duplicates++;reordered++;drain();tick();
  client("b").studioSetup();client("b").studioCross(2);
  check(!same(inspect("b").studio?.patch,crossPatch),"Late guest must have a different local patch before authority");tick();
  check(all(s=>same(s.studio?.patch,crossPatch)&&s.studio?.context===null),"Late native studio failed authoritative convergence or created audio");
  client("a").studioVolume(-34);client("a").tick();const volume=take(receipt("a","state","studio"),"studio gain edit");
  deliver(volume);drain();tick();tick();check(all(s=>s.studio?.volume===-34),"Shared studio control revision didn't converge: "+[...clients.keys()].map(id=>inspect(id).studio?.volume).join(","));
  client("a").studioCross(3);tick();tick();tick();check(all(s=>same(s.studio?.patch,initialPatch)),"Restore native studio patch failed");

  // Guest deltas change separate breaker fields. Deliver later field first,
  // duplicate the older packet, then deliver full host snapshots out of order.
  client("a").power("foyer",false);client("a").tick();
  const old=take(receipt("a","state","housePower"),"first foyer edit");
  client("a").power("grounds",false);client("a").tick();
  const newer=take(receipt("a","state","housePower"),"second grounds edit");
  deliver(newer);deliver(old);deliver(old);reordered++;duplicates++;drain();
  client("host").tick();
  const fullB=take(p=>p.from==="host"&&p.to==="b"&&p.message.k==="state"&&p.message.key==="housePower","authoritative breaker snapshot");
  drain();
  // Drop an intermediate host snapshot for B, deliver only its newer full
  // state, then attempt to replay the older full state.
  client("host").power("chess",false);client("host").tick();
  removeIf(p=>p.from==="host"&&p.to==="b"&&p.message.k==="state"&&p.message.key==="housePower");drain();
  client("host").power("chess",true);client("host").tick();drain();deliver(fullB);reordered++;tick();
  check(all(s=>s.power.foyer===false&&s.power.grounds===false&&s.power.chess===true),"Dropped/reordered breaker snapshots diverged");
  client("a").preferences(.2,.6);client("b").preferences(.9,.95);tick();
  check(inspect("host").localPrefs.sfx===.7&&inspect("a").localPrefs.sfx===.2&&inspect("b").localPrefs.scale===.95,"Local device preferences crossed the party connection");
  const ui={from:"a",to:"host",message:{k:"ui",root:"pc",path:[0],tag:"BUTTON",type:"click",seq:1}};
  deliver(ui);deliver(ui);duplicates++;drain();
  check(inspect("host").pcClicks===1&&inspect("b").pcClicks===1,"Duplicate UI input was replayed");
  deliver({from:"a",to:"host",message:{k:"ui",root:"phone",path:[0],tag:"DIV",type:"click",seq:2}});drain();
  check(all(s=>s.phoneClicks===0),"Remote UI packet attempted to control the phone");

  // Real manual slider motion and native curtain phase. B initially lacks
  // the lazy destination and must not expose it from incoming authority.
  client("b").lazy(false);client("a").slide();client("a").curtain(true);client("a").tick();
  const sliderEdit=take(p=>p.from==="a"&&p.message.k==="state"&&String(p.message.key).startsWith("door:cinema:"),"gallery target");
  const curtainEdit=take(receipt("a","state","curtain:harness"),"curtain target");
  check(!("motion" in sliderEdit.message.v)&&!("motion" in curtainEdit.message.v),"Guest sent its own motion phase");
  deliver(sliderEdit);deliver(sliderEdit);deliver(curtainEdit);duplicates++;drain();tick();
  for(let i=0;i<7;i++)advance(4);
  check(inspect("host").slider>.95&&inspect("a").slider>.95&&inspect("b").slider===0,"Lazy slider opened before geometry ready");
  check(all(s=>s.curtain>.95&&s.curtainOpen),"Shared curtain phase failed");
  client("b").lazy(true);tick();for(let i=0;i<8;i++)advance(4);
  check(all(s=>s.slider>.95),"Deferred gallery motion failed after geometry became ready");

  // Actual elevator requests from the same dock on different guests. The
  // host accepts the final arrival order; every cabin settles at that floor.
  client("a").liftCall("upper");client("a").tick();
  const upper=take(receipt("a","state","lift"),"upper lift call");
  client("b").liftCall("basement");client("b").tick();
  const basement=take(receipt("b","state","lift"),"basement lift call");
  deliver(basement);deliver(upper);reordered++;drain();tick();
  for(let i=0;i<130;i++){
   advance(4);
   for(const name of clients.keys()){
    const l=inspect(name).lift;
    if(l.landing===null)check(!l.clearAtUpper&&!l.clearAtBasement&&l.front<.001,"Lift exposed a portal during travel");
   }
  }
  const target=inspect("host").lift.stop;
  check(target===4.2&&all(s=>s.lift.stop===target&&Math.abs(s.lift.height-target)<.001&&s.lift.clearAtUpper),"Competing native lift requests did not converge");

  // Simultaneous seat claims resolve by stable peer ID. Deliver a stale
  // seated pose after the loser has relinquished the seat.
  const spot={x:42.8,y:1.39,z:16.35};
  client("a").seat(spot);client("b").seat(spot);client("a").tick();client("b").tick();
  const oldSeat=packets.find(p=>p.from==="b"&&p.message.k==="pose"&&p.message.p.seated);
  drain();tick();tick();
  check(inspect("a").localSeat.seated&&!inspect("b").localSeat.seated&&inspect("b").localSeat.releases===1,"Competing seat claims failed");
  if(oldSeat){deliver(oldSeat);reordered++;drain();tick();}
  check(!inspect("host").positions.b.seated,"Delayed seated packet resurrected a released seat");
  client("a").seat(null);tick();

  // Real JPEG capture uses a representative local phone DOM. Verify
  // authentication, toast, dynamic-island title and typed value exclusion.
  client("a").setPhone(true,"os");await delay();
  const redaction=client("a").privateCheck();
  check(redaction.publicLabel&&!redaction.privatePin&&!redaction.privateToast&&!redaction.privateTitle&&!redaction.typedValue&&!redaction.secretText,"Native privacy sanitizer exposed fixture content");
  await client("a").capture();
  const actualFrame=take(receipt("a","phone"),"native handset raster");
  // Frame first, matching pose later. Native host/receiver inboxes must
  // buffer it rather than discard it permanently.
  deliver(actualFrame);drain();tick();
  await until(()=>!!inspect("host").remote.a?.screen&&!!inspect("b").remote.a?.screen,"Actual handset raster did not decode/relay");
  const firstEpoch=inspect("a").epoch;
  await delay(140);client("a").frame("#ff0000");
  const stalePhone=take(receipt("a","phone"),"delayed previous handset frame");
  client("a").setPhone(false);await delay();drain();tick();
  check(inspect("host").remote.a?.color===0x080808&&inspect("b").remote.a?.color===0x080808,"Receiver did not black out closed phone");
  client("a").setPhone(true,"os");await delay();drain();tick();
  await delay(140);client("a").frame("#00ff00");drain();tick();
  await until(()=>color(inspect("host").remote.a?.screen,1)&&color(inspect("b").remote.a?.screen,1),"Fresh handset frame not visible");
  deliver(stalePhone);reordered++;drain();tick();await delay(180);
  check(inspect("a").epoch>firstEpoch&&color(inspect("host").remote.a?.screen,1)&&color(inspect("b").remote.a?.screen,1),"Old phone image leaked into reopened session");
  // Switch to the PIN screen without putting the handset away.
  const beforePin=inspect("a").epoch;client("a").setPhone(true,"pc");await delay();drain();tick();
  check(inspect("a").epoch>beforePin&&inspect("host").remote.a?.color===0x080808,"PIN privacy epoch did not invalidate previous raster");
  await client("a").capture();drain();tick();
  await until(()=>inspect("host").remote.a?.color===0xffffff&&!!inspect("host").remote.a?.screen&&inspect("b").remote.a?.color===0xffffff&&!!inspect("b").remote.a?.screen,"Redacted PIN placeholder did not arrive",12000,()=>client("a").capture());
  client("a").setPhone(false);await delay();drain();tick();
  for(let i=0;i<70;i++)for(const c of clients.values())c.render();
  check(!inspect("host").remote.a?.visible&&!inspect("b").remote.a?.visible,"Received handset remained raised after close");

  // Duplicate momentary actions are not replayed. Real game actions use the
  // host's proximity validation and complete chess/score snapshots.
  client("a").pulse();const action=take(receipt("a","action","harness-pulse"),"pulse");
  deliver(action);deliver(action);duplicates++;drain();tick();
  check(all(s=>s.actionCount===1),"Duplicate momentary action replayed");
  client("a").shoot();drain();tick();for(let i=0;i<35;i++)advance(4);
  check(all(s=>s.score.attempts===1&&s.score.made===1),"Court score authority diverged");
  client("b").resetCourt();drain();tick();
  check(all(s=>s.score.attempts===0&&s.score.made===0),"Shared score reset failed");
  client("a").chess("e2","e4");client("b").chess("d2","d4");
  const chessA=take(receipt("a","action","southeast-chess-move"),"first chess move");
  const chessB=take(receipt("b","action","southeast-chess-move"),"contested chess move");
  // The fresh pose packets precede physical actions so drain only poses first.
  for(const p of packets.slice())if(p.message.k==="pose"){packets.splice(packets.indexOf(p),1);deliver(p);}
  deliver(chessA);deliver(chessB);drain();tick();
  const board=inspect("host").chess;
  check(board.revision===1&&all(s=>same(s.chess,board)),"Contested chess optimistic state did not reconcile");
  client("a").resetChess();drain();tick();
  check(all(s=>s.chess.revision===2&&s.chess.ply===0),"Chess round reset failed");

  // Leave B, drop old transport, join a new identity. Host sends actual
  // authoritative full state on open; no private user data or external peer.
  client("b").tick();const oldRosterPose=take(receipt("b","pose"),"pose from soon-disconnected player");
  client("host").drop("b");client("b").drop("host");drain();deliver(oldRosterPose);reordered++;drain();
  check(inspect("host").members.length===1&&!inspect("host").remote.b,"Disconnected avatar/roster not removed");
  const b=client("b");b.studioCross(2);
  check(!same(inspect("b").studio?.patch,inspect("host").studio?.patch),"Offline guest patch was not distinct before reconnect");clients.delete("b");clients.set("b2",b);b.reconnect("b2");client("host").bind("b2");b.bind("host");drain();tick();
  check(all(s=>s.members.length===2)&&same(inspect("b2").power,inspect("host").power)&&same(inspect("b2").chess,inspect("host").chess)&&same(inspect("b2").studio,inspect("host").studio),"Late reconnect did not restore breaker/game authority");

  // Controlled media decoder (no external file). Native host must remain
  // paused while one participant reports unsupported media, publish aggregate
  // readiness, and start once all three report their buffer.
  client("host").mediaStart();drain();tick();
  client("b2").mediaFault(4);client("a").mediaTick();client("b2").mediaTick();
  const oldReadiness=take(receipt("b2","buffer"),"initial decode fault report");deliver(oldReadiness);drain();client("host").mediaTick();drain();
  check(inspect("host").media.paused&&inspect("host").media.status.includes("cannot decode"),"Host started before group media readiness or omitted decoder failure");
  client("b2").mediaFault(null);client("a").mediaTick();client("b2").mediaTick();drain();
  deliver(oldReadiness);reordered++;duplicates++;drain();client("host").mediaTick();drain();
  await delay();drain();await delay();drain();check(all(s=>!s.media.paused),"Ready synchronized group did not start synthetic media");
  // Simulate a silent but still-open host channel, not an explicit disconnect.
  client("a").ageAuthority(4600);drain();
  check(inspect("a").media.paused&&!inspect("host").media.paused,"Stale heartbeat failed to locally pause guest");
  client("host").publish();drain();await delay();drain();
  check(!inspect("a").media.paused,"Fresh authoritative heartbeat failed to resume aligned guest");
  // A pending asynchronous start must not undo the host's explicit pause.
  client("host").holdMedia();drain();client("a").mediaTick();client("b2").mediaTick();drain();client("host").mediaTick();
  client("host").pauseMedia();drain();await delay();drain();await delay();drain();
  check(all(s=>s.media.paused),"Cancelled host readiness round auto-played after pause");
  client("host").holdMedia();drain();client("a").mediaTick();client("b2").mediaTick();drain();client("host").mediaTick();
  await delay();drain();await delay();drain();check(all(s=>!s.media.paused),"Explicit new host round did not resume");
  client("host").drop("a");client("a").drop("host");drain();check(inspect("a").media.paused&&inspect("a").status?.includes("Reconnecting"),"Host loss did not pause media or show reconnect state");
  const localCamera=inspect("a").camera;client("a").position(localCamera.x+.5,localCamera.y,localCamera.z);
  check(inspect("a").camera.x!==localCamera.x&&!inspect("a").dialogOpen,"Reconnect blocked local camera or opened a modal");
  return {contexts:3,delivered,duplicates,reordered,dropped,studio:"invalid atomic patch rejected, valid fanout and gain converged, deferred load/reconnect, no local audio",breakerSnapshots:"converged",lazySlider:"sealed then converged",curtain:"converged",
   liftFloor:target,seats:"one winner, no stale resurrection",phone:"actual JPEG relay, epoch invalidation, privacy redaction",game:"court and chess authority, reset, late join",media:"controlled decoder readiness, stale report/heartbeat, explicit pause and host-loss pause"};
 }finally{
  delete root.__partyMeshCollect;delete root.__partyClientReady;
  for(const frame of frames)frame.remove();
 }
}
