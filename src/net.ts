import {AU} from "./audio";
import {RemoteFootsteps,remotePoseJump,pickRemoteSteps} from "./party-footsteps.ts";
import {lightingSceneGuestPatch} from "./rooms/mansion/lighting-scene-model.ts";
import { partyChat } from "./party-chat";
import {installPartyLink} from "./party-link.ts";
import { playheadAt } from "./playback-clock.ts";
import { capturePhone } from "./phone-view";
import { changes, applySharedBatch, receiveAction,motionRequest } from "./party-state";
import { validPartyPacket, sendPartyPacket,validSharedState } from "./party-wire.ts";
import {mediaFault,readinessFaultCount,readinessFaultLabel,type ReadinessFault} from "./party-media-status.ts";
import {physicalActionAllowed,authoritativeGameChannel,hostGameChannel} from "./party-action-policy.ts";
import {revisionGate,fieldRevisions,coalesceDelta,phoneEpoch,mirrorInbox,partySeatKey,partySeatWinner,type SeatPoint} from "./party-revisions.ts";
import {terracePartySource,terraceAuthorityEpoch} from "./terrace-party-source.ts";
import {driveNetworkRecovery,freshHostHeartbeat,resumeGate,permissionProbe} from "./party-drive-recovery.ts";
import { PRELOAD_SECONDS, guestPreload, playbackGuard, bufferPercent, groupProgress, tryMediaSeek } from "./drive-buffer";
import { cinemaLocal } from "./rooms/mansion/basement";
import { TIER_Y } from "./rooms/auditorium/layout";
import { isDriveMovie, type DriveMovie } from "./rooms/auditorium/drive/source";
import * as THREE from 'three';
import { receive, snapshot as ytState, startYouTubeSync, type YtMsg } from './yt-sync';
import { replay, startUiSync, type UiMsg } from './ui-sync';
import { viewPhone, createAvatar, disposeAvatar, moveAvatar, stepAvatar, settleAvatar, type Pose } from './party-avatars';

// Load PeerJS asynchronously so signaling never blocks the mansion.
import type {DataConnection,Peer as PartyPeer} from "peerjs";
let Peer:typeof import("peerjs").Peer;
// Metered TURN relay for players whose networks block a direct link. These values are public in the built game.
const relay=(urls:string)=>({urls,username:'98cdae8fc4fd091f69a29636',credential:'pPKLqCVy/W4qa+sJ'});
const PEER_OPTIONS={config:{iceServers:[{urls:"stun:stun.l.google.com:19302"},
  relay('turn:global.relay.metered.ca:80'),
  relay('turn:global.relay.metered.ca:80?transport=tcp'),
  relay('turn:global.relay.metered.ca:443'),
  relay('turns:global.relay.metered.ca:443?transport=tcp'),
] as RTCIceServer[]}};
async function loadPeer(){
  Peer=(await import("peerjs")).Peer;
}
async function refreshRelay(){
  PEER_OPTIONS.config.iceServers.length=5;
  const endpoint=import.meta.env.VITE_TURN_ENDPOINT;
  if(!endpoint)return;
  try{
    const url=new URL(endpoint,location.href);
    if(url.protocol!=="https:")return;
    const res=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(4000)});
    if(!res.ok)return;
    const servers:unknown=await res.json();
    if(Array.isArray(servers))for(const server of servers){
      if(typeof server?.urls==="string" && /^turns?:/.test(server.urls) &&
         typeof server.username==="string" && typeof server.credential==="string")
        PEER_OPTIONS.config.iceServers.push(server);
    }
  }catch{ /* Direct ICE remains available without a relay. */ }
}
type Cine = { faults?: {decode:number;network:number;gesture:number}; round?: number; waiting?: boolean; minimum?: number; ready?: number; total?: number; drive?: DriveMovie; demo?: boolean; transmitting?: boolean; paused: boolean; t: number; at: number };
type Msg = ({k:"transport";command:string;value?:unknown;id?:string} | {k:"chat"; id:string; text:string} | {k:"phone"; id:string; frame:string;epoch?:number} | { k:"action"; key:string; value:number } | {k:"buffer"; id:string; round:number; percent:number;fault?:ReadinessFault} | UiMsg | YtMsg | { k: 'state'; key: string; v: any } | { k: 'pose'; p: Pose } | { k: 'hello'; id: string; name: string } | { k: 'cine'; s: Cine } | { k: 'bye'; id: string }) & {seq?:number};
const ROOM = 'bbg-birthday-party-of-six', MAX = 6;
const room = () => (window as any).Room;
const conns = new Set<DataConnection>();
const disconnectors = new WeakMap<DataConnection,()=>void>();
const positions = new Map<string,Pose>();
const positionAt=new Map<string,number>();
const poseRevisions=revisionGate(),phoneRevisions=revisionGate();
const dirtyPoses=new Set<string>(),stalePoses=new Set<string>();
const phoneInbox=new Map<string,ReturnType<typeof mirrorInbox>>();
let sendRevision=0,joinGeneration=0;
const localPhone=phoneEpoch();
const phoneHeld=()=>{
  const panel=document.querySelector("#ph");
  return Boolean((window as any).PHN?.held)&&(!panel||panel.classList.contains("on")&&!panel.classList.contains("off"));
};
const ownSequence=(m:Msg):Msg=>["pose","phone","state","action","transport","cine","ui","buffer"].includes(m.k)?{...m,seq:++sendRevision}:m;
const footsteps=new Map<string,RemoteFootsteps>();
let remoteStepDue=0;
const freshPose=(id:string,now=performance.now())=>now-(positionAt.get(id)??-Infinity)<3000;
const seatClaims=()=>{
  const claims:{id:string;seat?:string}[]=[];
  for(const [id,p] of positions)if(freshPose(id)&&p.seated)
    claims.push({id,seat:p.seat??partySeatKey(p)});
  return claims;
};
(window as any).partySeatTaken=(point:SeatPoint|string)=>{
  const key=typeof point==="string"?point:partySeatKey(point);return key!==undefined&&!!partySeatWinner(key,seatClaims());
};
const doorPoint=new THREE.Vector3();
(window as any).partyNearEstateDoor=(near:(p:Pose)=>boolean)=>{
  for(const [id,p] of positions)if(freshPose(id)&&near(p))return true;
  return false;
};
(window as any).partyNearDoor = (near:(p:THREE.Vector3)=>boolean, floor=TIER_Y) => {
  if (!positions.size) return false;
  for (const [id,p] of positions) {
    if(!freshPose(id))continue;
    const local=cinemaLocal(p);
    if (near(doorPoint.set(local.x,local.y-floor,local.z))) return true;
  }
  return false;
};
const avatars = new Map<string, ReturnType<typeof createAvatar>>();
const members = new Map<string, string>();
let myName = '';
let peer: PartyPeer|undefined, hosting = false, last: Cine | null = null;


const partyDialog = document.querySelector<HTMLDialogElement>('.party-dialog')!;
installPartyLink(partyDialog);
const partyStatus = partyDialog.querySelector<HTMLElement>('[data-party-status]')!;
const status = (text: string) => { partyStatus.textContent = text; };
const notices = document.querySelector<HTMLElement>("#party-notices")!;
function notice(text: string) {
  const item = document.createElement("div");
  item.textContent = text;
  while (notices.childElementCount >= 3) notices.firstElementChild?.remove();
  notices.append(item);
  window.setTimeout(() => item.remove(), 4000);
}

function sendOne(c:DataConnection,m:Msg) {
  return sendPartyPacket(c,m,()=>{
    // Closing one failed connection triggers its own roster cleanup only.
    if(conns.has(c)){
      try{c.close();}catch{ /* the connection is already unusable */ }
      finally{disconnectors.get(c)?.();}
    }
  });
}
function send(m: Msg, except?: DataConnection, relay=false) {
  let sent=false;
  if(!relay)m=ownSequence(m);
  for (const c of conns) if (c !== except) sent=sendOne(c,m)||sent;
  return sent;
}

const chat=partyChat(text=>{
  if(!peer?.id || !Array.from(conns).some(c=>c.open))return false;
  return send({k:"chat",id:peer.id,text});
});

function trackMember(id: string, name: string) {
  const displayName = typeof name === "string" ? name.trim().slice(0, 16) : "";
  if (!id || id === peer?.id || !displayName || members.has(id)) return;
  members.set(id, displayName);
  notice(displayName + " joined");
}

function drop(id: string, announce = true) {
  const name = members.get(id);
  if (name && announce) notice(name + " left");
  members.delete(id);
  footsteps.delete(id);positions.delete(id);positionAt.delete(id);dirtyPoses.delete(id);stalePoses.delete(id);
  phoneInbox.delete(id);poseRevisions.forget(id);phoneRevisions.forget(id);
  const avatar = avatars.get(id);
  if (!avatar) return;
  disposeAvatar(avatar);
  avatars.delete(id);
}

function clearPlayers() {
  for (const avatar of avatars.values()) disposeAvatar(avatar);
  avatars.clear();footsteps.clear();remoteStepDue=0;
  members.clear();
  positions.clear();positionAt.clear();dirtyPoses.clear();stalePoses.clear();
  phoneInbox.clear();poseRevisions.clear();phoneRevisions.clear();
}

function pose(p: Pose) {
  if (!p || p.id === peer?.id || ![p.x, p.y, p.z, p.ry].every(Number.isFinite)) return;
  positions.set(p.id,p);positionAt.set(p.id,performance.now());dirtyPoses.add(p.id);stalePoses.delete(p.id);
  trackMember(p.id,p.n);
}

function inbox(id:string){
  let box=phoneInbox.get(id);
  if(!box){box=mirrorInbox();phoneInbox.set(id,box);}
  return box;
}

// Keep one accepted pose and one frame per member. Network bursts do not
// build a transform/decode backlog or require more than one avatar update
// per rendered frame. Room changes do not change party membership.
(window as Window & { updatePartyAvatars?: (dt: number) => void }).updatePartyAvatars = dt => {
  const game=room(),now=performance.now();
  if(game)for(const id of dirtyPoses){
    const p=positions.get(id),name=members.get(id);
    if(!p||!name){dirtyPoses.delete(id);continue;}
    let avatar=avatars.get(id);
    if(!avatar){
      avatar=createAvatar({...p,n:name});
      avatars.set(id,avatar);game.scene.add(avatar.model);
    }else {
      if(remotePoseJump(avatar.goal,{x:p.x,y:p.y-1.6,z:p.z}))footsteps.get(id)?.reset();
      moveAvatar(avatar,p);
    }
    dirtyPoses.delete(id);
  }
  const stepCandidates:NonNullable<ReturnType<RemoteFootsteps["sample"]>>[]=[];
  for(const [id,avatar] of avatars){
    const fresh=freshPose(id,now);
    if(!fresh){
      if(!stalePoses.has(id)){settleAvatar(avatar);stalePoses.add(id);phoneInbox.get(id)?.clear();}
    }else {
      const p=positions.get(id);
      if(p&&avatar.phone){
        const frame=phoneInbox.get(id)?.take(p.phone===true,p.phoneEpoch,now);
        if(frame)viewPhone(avatar,frame,p.phoneEpoch);
      }
    }
    stepAvatar(avatar,Math.min(Math.max(dt,0),.1));
    if(game?.camera){
      let tracker=footsteps.get(id);if(!tracker){tracker=new RemoteFootsteps();footsteps.set(id,tracker);}
      if(!fresh)tracker.reset();
      const sample=tracker.sample(avatar.model.position,avatar.model.rotation.y,game.camera.position,dt,fresh&&!avatar.seated&&!document.hidden);
      if(sample)stepCandidates.push(sample);
    }
  }
  if(now>=remoteStepDue&&stepCandidates.length){
    remoteStepDue=now+115;
    for(const step of pickRemoteSteps(stepCandidates,window.AV?.plat==="pc"?2:1))AU.step(step.material,step.position,step.gain);
  }
};

const cinema = () => (window as any).Cinema as {
  selectDrive(movie:DriveMovie):boolean; readyForDrive():boolean; video: HTMLVideoElement; controls: HTMLElement; active(): boolean; transmitting(): boolean;
  output(on: boolean): void; drive(): DriveMovie | undefined; useSharedDrive(movie: DriveMovie): boolean; clearSharedDrive(): void;
} | undefined;
// The outdoor terrace may locally view only this already-authorized
// active party Drive picture. Private files, previews, solo playback and
// stale/disconnected guest sessions are excluded. No transport is invoked.
const terraceEpoch=terraceAuthorityEpoch();
function noteTerraceAuthority(s:Cine|null){terraceEpoch.observe(s?.transmitting?s.drive?.id:undefined);}
window.partyTerracePicture=terracePartySource(()=>{
  const c=cinema(),movie=c?.drive(),s=last;
  return {video:c?.video,stream:movie,connection:peer,generation:joinGeneration+terraceEpoch.epoch,
    connected:!!peer?.id&&!peer.destroyed&&!peer.disconnected&&conns.size>0,
    active:!!c?.active(),transmitting:!!c?.transmitting()&&s?.transmitting===true,
    authoritative:!!movie&&s?.drive?.id===movie.id&&(hosting||freshHostHeartbeat(s,performance.now())),
    picture:!!movie&&movie.kind!=="audio"};
});
const snapshot = (): Cine => {
  const c = cinema()!, transmitting = c.transmitting();
  return { ...group, round, waiting, transmitting, drive: hosting ? c.drive() : undefined,
    paused: waiting||unlock.active()||c.video.paused, t: heldPosition??networkRecovery.position()??unlock.position()??c.video.currentTime, at: performance.now() };
};
const target = (s: Cine) => playheadAt(s,performance.now());

const preload=guestPreload(), guard=playbackGuard(), networkRecovery=driveNetworkRecovery(), resume=resumeGate(),unlock=permissionProbe();
let heldPosition:number|undefined,hostWantsPlayback=false,resumeFailures=0,resumeAfter=0;
function cancelResume(){resume.invalidate();resumeFailures=0;resumeAfter=0;}
let guestAligned="",guestSeekRequested="";
function apply() {
  const c = cinema(), s = last;
  if (!c || !s) return;
  if(!hosting&&s.drive&&!freshHostHeartbeat(s,performance.now())){unlock.stop();preload.reset();guestAligned=guestSeekRequested="";if(!c.video.paused)c.video.pause();return;}
  if (!hosting) {
    if (s.drive && !c.useSharedDrive(s.drive)) return;
    if (!s.drive) c.clearSharedDrive();
  }
  if(!hosting&&s.drive&&!s.waiting&&!s.paused)unlock.stop();
  if (!hosting && s.drive && s.waiting && s.transmitting) {
    // Identical host heartbeats must not cancel a pending decoder warm-up.
    if(preload.align(s.drive.id+"/"+s.round+"/"+s.t))return;
  } else preload.reset();
  if (s.demo || !c.active()) return;
  const v = c.video;
  if (!v.src) return;
  if(!hosting&&s.drive&&(s.paused||s.waiting)&&!v.paused&&!unlock.active())v.pause();
  if (s.drive && !hosting && s.transmitting && !c.transmitting()) c.output(true);
  const go = () => {
    if (last !== s || !c.active() || networkRecovery.active() || unlock.active()) return;
    if (s.transmitting !== undefined && c.transmitting() !== s.transmitting) c.output(s.transmitting);
    const position = Math.max(0,Math.min(Number.isFinite(v.duration) ? v.duration : Infinity,target(s)));
    const held=s.paused || s.waiting;
    if(held)guard.reset();
    const delta=position-v.currentTime;
    // A newly joined source/round must align before any audible playback.
    // The normal drift guard deliberately tolerates drift; it is for
    // established playback, not a new decoder positioned at time zero.
    const joinKey=!hosting&&s.drive?s.drive.id+"/"+(s.round??0):"";
    if(joinKey&&!held&&guestAligned!==joinKey){
      if(v.seeking||v.readyState<2||v.error){if(!v.paused)v.pause();return;}
      const tolerance=guestSeekRequested===joinKey?.8:.15;
      if(Math.abs(delta)>tolerance){
        if(!v.paused)v.pause();
        if(tryMediaSeek(v,position))guestSeekRequested=joinKey;
        return;
      }
      guestAligned=joinKey;
    }
    const realign=held ? Math.abs(delta)>.06 :
      !s.drive ? Math.abs(delta)>.45 :
      !v.seeking && v.readyState>=2 && guard.seek(delta,performance.now());
    const aligned=!realign||tryMediaSeek(v,position);
    if(!aligned&&!held)guard.reset(); // retry a temporarily rejected correction

    // A slightly faster guest can reach EOF before the final host pause arrives.
    if (!held && v.ended && position>=v.duration-2) return;
    if (s.paused || s.waiting) { if (!v.paused) v.pause(); }
    else if (v.paused && !blocked && aligned){
      const rejected=(error:unknown)=>{
        if(last?.drive?.id===s.drive?.id&&last?.round===s.round&&!last?.paused&&(error as {name?:string})?.name==="NotAllowedError"){
          blocked=true;
          notice("Open Phone → Home and tap Enable playback");
        }
      };
      try{void Promise.resolve(v.play()).catch(rejected);}catch(error){rejected(error);}
    }
  };
  if (v.readyState) go();
}

function publish() {
  const c = cinema();
  if (!c || (!hosting && (last?.drive || c.drive()))) return;
  // Stamp times on receipt, so differing device clocks do not matter.
  last = snapshot();noteTerraceAuthority(last);
  send({ k: 'cine', s: last });
}

// The host freezes the shared playhead for each seek, join or underrun.
let round=0, waiting=false, blocked=false, heartbeat=0;
let group={minimum:0,ready:0,total:1,faults:{decode:0,network:0,gesture:0}};
const reports=new Map<DataConnection,{percent:number;at:number;fault?:ReadinessFault}>();
function hold(position?:number) {
  const c=cinema();
  if (!hosting || !c?.drive() || !c.transmitting()) return;
  unlock.stop();guard.reset();cancelResume();hostWantsPlayback=true;
  heldPosition=position??heldPosition??c.video.currentTime;
  round++;
  reports.clear();
  group={minimum:0,ready:0,total:conns.size+1,faults:{decode:0,network:0,gesture:0}};
  waiting=true;
  c.video.pause();
  publish();
}
function driveTick() {
  const c=cinema(), movie=c?.drive();
  if (!c || !movie) return;
  const v=c.video, now=performance.now();
  const sharedGuest=!hosting&&last?.drive?.id===movie.id;
  const authorityFresh=!sharedGuest||freshHostHeartbeat(last,now);
  if(!authorityFresh&&!hosting){
    unlock.stop();preload.reset();guestAligned=guestSeekRequested="";
    if(!v.paused)v.pause();
  }
  // A streaming decoder network error is recoverable without reselecting
  // the movie. Freeze the host's intended playhead before load() resets it.
  if(hosting&&v.error?.code===2&&hostWantsPlayback&&!waiting&&c.transmitting())hold(v.currentTime);
  const recoveryTarget=hosting?heldPosition??networkRecovery.position()??v.currentTime:
    authorityFresh&&last?.drive?.id===movie.id?target(last):v.currentTime;
  const recovering=networkRecovery.tick(v,movie.id,recoveryTarget,now,!document.hidden&&authorityFresh);
  if(hosting&&heldPosition!==undefined&&Number.isFinite(v.duration))heldPosition=Math.min(heldPosition,v.duration);
  if(hosting&&waiting&&heldPosition!==undefined&&Number.isFinite(v.duration)&&v.duration>0&&heldPosition>=v.duration-.01){
    waiting=false;heldPosition=undefined;hostWantsPlayback=false;cancelResume();v.pause();publish();
  }
  if(recovering){unlock.stop();preload.reset();}
  const hostMisaligned=hosting&&waiting&&heldPosition!==undefined&&Math.abs(v.currentTime-heldPosition)>.06;
  if(hostMisaligned&&!recovering&&!resume.pending()&&!v.seeking&&!seekTimer)tryMediaSeek(v,heldPosition!);
  const misaligned=hostMisaligned||!hosting && last?.waiting && Math.abs(v.currentTime-last.t)>.06;
  const guestHold=!hosting && authorityFresh && !recovering && last?.drive?.id===movie.id && last.waiting && c.transmitting();
  const stalled=v.src!=="" && guestHold && !blocked && preload.tick(v,last!.t,now);
  const local=!authorityFresh || recovering || unlock.active() || !v.src || preload.running() || blocked || misaligned || (c.transmitting()&&!c.readyForDrive()) ? 0 : bufferPercent(v);
  if (hosting) {
    group={...groupProgress(conns,reports,local,now),faults:readinessFaultCount(conns,reports,mediaFault(v.error,blocked),now)};
    if (!c.transmitting()) {waiting=false;heldPosition=undefined;hostWantsPlayback=false;cancelResume();}
    else if (!v.seeking && !seekTimer) {
      if(resume.expired(now)){resume.invalidate();v.pause();resumeFailures++;resumeAfter=now+2000;if(resumeFailures>=3)blocked=true;}
      if (waiting && hostWantsPlayback && !blocked && group.minimum===100 && now>=resumeAfter && !resume.pending()) {
        const token=resume.begin(now)!,startRound=round;
        const fail=(error:unknown)=>{
          if(!resume.finish(token)||c.drive()!==movie||round!==startRound||!hostWantsPlayback||!waiting)return;
          v.pause();resumeFailures++;resumeAfter=performance.now()+2000;
          if((error as {name?:string})?.name==="NotAllowedError"||resumeFailures>=3)blocked=true;
          publish();
        };
        try{void Promise.resolve(v.play()).then(()=>{
          if(!resume.finish(token)||c.drive()!==movie||round!==startRound||!hostWantsPlayback||!waiting||!c.transmitting())return;
          const ready=groupProgress(conns,reports,bufferPercent(v)>=95?100:0,performance.now()).minimum===100;
          if(!ready||!c.readyForDrive()){v.pause();resumeAfter=performance.now()+500;return;}
          waiting=false;heldPosition=undefined;resumeFailures=0;resumeAfter=0;publish();
        },fail);}catch(error){fail(error);}
      } else if (!waiting && hostWantsPlayback && !v.paused && guard.rebuffer(group.minimum,now)) hold(v.currentTime);
      if(now>=heartbeat) { heartbeat=now+1000; publish(); }
    }
  } else if (last?.drive?.id===movie.id) {
    send({k:"buffer",id:movie.id,round:last.round??0,percent:local,fault:mediaFault(v.error,blocked)});
  }
  const summary=hosting ? group : last;
  const label=c.controls.querySelector<HTMLElement>("[data-buffer]");
  if (label) {
    const message=v.dataset.download!==undefined ? "Downloading "+v.dataset.download+"%" :
      v.src.startsWith("blob:") && !v.error && !blocked ? "Downloaded · "+local+"% ready" : networkRecovery.exhausted()?"Network unavailable · retry connection":recovering&&!v.error?"Recovering selected source · "+networkRecovery.attempts()+"/3":v.error ? (mediaFault(v.error,false)==="decode"?"This device cannot decode the selected source":networkRecovery.exhausted()?"Network unavailable · retry connection":recovering?"Recovering selected source · "+networkRecovery.attempts()+"/3":"Server unavailable") : blocked ? "Tap Enable playback" :
      "Preload "+local+"% · " + PRELOAD_SECONDS + "s target";
    const text=message+(c.transmitting() ? " · Party "+(summary?.minimum??0)+"% · "+(summary?.ready??0)+"/"+(summary?.total??1)+" ready"+readinessFaultLabel(summary?.faults) : "");
    if (label.textContent!==text) label.textContent=text;
  }
  const button=c.controls.querySelector<HTMLButtonElement>("[data-enable]");
  const retryNetwork=networkRecovery.exhausted();
  const enable=v.dataset.download===undefined && (retryNetwork || blocked || stalled || (!preload.running() && local===0 && !v.error && v.readyState<3 && v.paused));
  if (button) {
    if (enable && button.hidden && c.transmitting() && !blocked && !hosting)
      notice("Server buffering. Open Phone → Home and tap Enable playback if needed.");
    button.hidden=!enable;
    const actionLabel=retryNetwork?"Retry connection":"Enable playback";if(button.textContent!==actionLabel)button.textContent=actionLabel;
  }
  if (hosting && waiting) {
    const play=c.controls.querySelector<HTMLButtonElement>("[data-play]");
    if (play) { play.disabled=false; play.textContent="Pause"; }
  }
}

// Shared state is compared a few times a second; only changes are sent.
// Doors and the lift register themselves on window.SyncShared.
const shared: Record<string, { get(): any; set(v: any): boolean | void;guestPatch?(delta:Record<string,unknown>):Record<string,unknown> }> = {
  house: {
    get: () => room()?.state,
    set: v => {
      const game = room();
      if (!game) return false;
      Object.assign(game.state, v);
      game.refresh();
    },
  },
  studio: {
    get: () => {
      const e = (window as any).StudioEngine;
      return e && { patch: e.patchVersion, s: Object.fromEntries(e.devs.map((d: any) => [d.def.id, d.def.id === 'ms' ? { pwr: d.st.pwr, loop: d.st.loop } : d.st])), c: e.cables.map((c: any) => c.a.key + '>' + c.b.key).sort() };
    },
    set: v => {
      const e = (window as any).StudioEngine;
      if (!e) return false;
      if (v?.patch !== e.patchVersion || !Array.isArray(v.c) || !v.s || typeof v.s !== 'object') return;
      const patch=e.cables.map((c:any)=>c.a.key+">"+c.b.key).sort();
      if (JSON.stringify(patch)!==JSON.stringify(v.c)) e.syncPatch(v.c);
      for (const d of e.devs) for (const [id, n] of Object.entries(v.s[d.def.id] ?? {})) {
        if (d.def.id === 'ms' && id === 'play') continue;
        if (d.st[id] !== n) e.set(d, id, n);
      }
    },
  },
};
const known: Record<string, string> = Object.create(null), pending: Record<string, Record<string,unknown>> = Object.create(null);
const sharedWarningAt=new Map<string,number>();
function warnShared(key:string,error:unknown){
  const now=performance.now();
  if(now-(sharedWarningAt.get(key)??-Infinity)<5000)return;
  sharedWarningAt.set(key,now);
  console.warn("Party shared object rejected an update",key,error);
}
function syncShared() {
  if (!conns.size) return;
  Object.assign(shared,(window as any).SyncShared);
  for (const [key,channel] of Object.entries(shared)) {
    try{
      const state=channel.get();
      if (!state) continue;
      const now=JSON.stringify(state), before=known[key];
      if (hosting && before===undefined) send({k:"state",key,v:state});
      if (before!==undefined && before!==now) {
        const changed=changes(JSON.parse(before),state);
        const delta=!hosting&&channel.guestPatch?channel.guestPatch(changed):changed;
        if (Object.keys(delta).length) send({k:"state",key,v:hosting?state:delta});
      }
      known[key]=now;
      const updates=pending[key];
      if (!updates) continue;
      const applied=applySharedBatch(channel,state,[updates]);
      if(applied.status==="deferred")continue;
      delete pending[key];
      if(applied.status==="rejected")warnShared(key,applied.error);
      const accepted=channel.get();
      if(!accepted)continue;
      known[key]=JSON.stringify(accepted);
      if (hosting) {
        // Every host revision is a full authoritative snapshot. A later
        // revision safely supersedes even a delayed or dropped earlier one.
        send({k:"state",key,v:accepted});
      }
    }catch(error){warnShared(key,error);}
  }
}

let cinemaHooked = false, seekTimer=0;
function cancelScrub(){
  clearTimeout(seekTimer);
  seekTimer=0;
}
function hookRoom() {
  Object.assign(shared, (window as any).SyncShared);
  if (hosting && conns.size) for (const [key, channel] of Object.entries(shared)) {
    try {
      const value = channel.get();
      if (!value) continue;
      known[key] = JSON.stringify(value);
      send({ k: "state", key, v: value });
    }catch(error){warnShared(key,error);}
  }
  const c = cinema();
  if (!c || cinemaHooked) return;
  cinemaHooked = true;
  // A local file or an empty player needs no Server clock.
  let driveTimer=0;
  function startClock(){
    if(c?.drive()&&!driveTimer)driveTimer=window.setInterval(driveTick,250);
  }
  c.controls.addEventListener("cinema-drive-load",startClock);
  startClock();
  if (last&&!hosting) apply();
  c.video.addEventListener("loadedmetadata",()=>{if(!hosting)apply();});
  c.controls.addEventListener("cinema-drive-clear",()=>{
    clearInterval(driveTimer);
    driveTimer=0;
    cancelScrub();
    guard.reset();
    preload.reset();
    guestAligned=guestSeekRequested="";
    round++;
    group={minimum:0,ready:0,total:conns.size+1,faults:{decode:0,network:0,gesture:0}};
    unlock.stop();blocked=waiting=false;heldPosition=undefined;hostWantsPlayback=false;cancelResume();networkRecovery.reset();
    reports.clear();
  });
  c.controls.addEventListener("party-drive-start",event=>{
    if (!hosting || !c.drive() || !c.transmitting()) return;
    event.preventDefault();
    hold();
  });
  c.controls.addEventListener("click",event=>{
    const el=event.target as Element;
    if (!c.drive()) return;
    if (el.closest("[data-enable]")) {
      if(c.video.error?.code===2||networkRecovery.exhausted()){networkRecovery.restart(performance.now());return;}
      if(!hosting && last?.waiting && !blocked && bufferPercent(c.video)<100) {
        preload.prime(c.video,last.t,performance.now());
        return;
      }
      blocked=false;resumeFailures=0;resumeAfter=0;
      const paused=hosting?waiting||!hostWantsPlayback:!last||last.waiting||last.paused||!freshHostHeartbeat(last,performance.now());
      if(paused){
        // Local authorization only; no audible playback or host Play
        // publication while the permission probe is active.
        unlock.start(c.video,()=>{blocked=true;});
      }else if(!hosting)apply();
      return;
    }

    if (hosting && waiting && el.closest("[data-play]")) {
      unlock.stop();cancelScrub();
      event.stopImmediatePropagation();waiting=false;heldPosition=undefined;hostWantsPlayback=false;cancelResume();c.video.pause();el.textContent="Play";publish();
    }
  },true);
  c.controls.addEventListener("party-command",event=>{
    if(hosting||!conns.size)return;
    event.preventDefault();
    const {command,value}=(event as CustomEvent).detail;
    send({k:"transport",command,value,id:c.drive()?.id});
  });
  let wasPaused = true;
  c.controls.addEventListener('click', () => { wasPaused = c.video.paused; }, true);
  c.controls.addEventListener('click', e => {
    const el = e.target as HTMLElement;
    if (!peer) return;
    // A blocked or lagging guest catches up instead of rewinding everyone.
    if (el.matches('[data-play=video]') && wasPaused && last && !last.paused) apply();
    else if (el.matches('[data-play=video],[data-preview-mode],[data-transmit]') && c.active()) publish();
  });
  c.controls.addEventListener('input', e => { if (!peer || !(e.target as HTMLElement).matches('[data-seek]') || !c.controls.querySelector('[data-play=video]')) return;
    if (!c.drive()) publish();
  });
  c.controls.addEventListener("cinema-drive-state", () => {
    if (!hosting) return;
    if (c.transmitting() && c.drive() && !c.video.paused) hold();
    else { waiting=false;heldPosition=undefined;hostWantsPlayback=false;cancelResume();reports.clear();publish(); }
  });
  // Both the field monitor and the phone can seek. Collapse a slider drag
  // into one new readiness round instead of repeatedly seeking every guest.
  const scrub=()=>{
    if (!hosting || !c.drive()||networkRecovery.active()||unlock.active()||(waiting&&heldPosition!==undefined&&Math.abs(c.video.currentTime-heldPosition)<.06))return;
    cancelScrub();
    seekTimer=window.setTimeout(()=>{
      seekTimer=0;
      if(c.video.seeking || !c.drive())return;
      if(c.transmitting()&&(waiting || !c.video.paused))hold(c.video.currentTime);
      else publish();
    },150);
  };
  c.video.addEventListener("seeking",scrub);
  c.video.addEventListener("seeked",()=>{if(hosting)scrub();else apply();});
  for (const event of ["play","pause","ended"])
    c.video.addEventListener(event, () => {
      if (hosting && c.drive() && !seekTimer && !c.video.seeking && !unlock.active()) {
        if(event==="play"&&!waiting&&!networkRecovery.active())hostWantsPlayback=true;
        if(event==="ended"||event==="pause"&&!waiting&&!networkRecovery.active()&&!c.video.error){hostWantsPlayback=false;heldPosition=undefined;cancelResume();}
        if(c.video.paused)guard.reset();
        publish();
      }
    });
  c.video.addEventListener('loadeddata', () => { if (!hosting) apply(); });
}

function wire(c: DataConnection) {
  let lastChat=-Infinity,lastPhone=-Infinity,closed=false;
  const eventRevisions=revisionGate(512),patchRevisions=fieldRevisions();
  const owner = peer;
  const timer = hosting ? 0 : window.setTimeout(() => { if (peer === owner && !c.open) retry(); }, 20000);
  c.on('open', () => {
    clearTimeout(timer);
    if (closed || peer !== owner) { c.close(); return; }
    if (hosting && (conns.size >= MAX - 1 || [...conns].some(existing=>existing.peer===c.peer))) { c.close(); return; }
    conns.add(c);joinGeneration++;
    updateTimers();
    if (peer?.id) sendOne(c,{ k: "hello", id: peer.id, name: myName });
    if (hosting) for (const [id, name] of members) sendOne(c,{ k: "hello", id, name });
    if (hosting) for (const m of ytState()) sendOne(c,m);
    if(hosting)Object.assign(shared,(window as any).SyncShared);
    if (hosting) for (const [key, channel] of Object.entries(shared)) {
      try {
        const v = channel.get();
        if (!v) continue;
        if (conns.size === 1) known[key] = JSON.stringify(v);
        sendOne(c,ownSequence({ k: 'state', key, v }));
      }catch(error){warnShared(key,error);}
    }
    if (!conns.has(c))return;
    status(hosting ? `Friends ${conns.size + 1}/${MAX}` : 'Joined');
    if (hosting && cinema()?.active()) {
      const active=cinema()!;
      if (active.drive() && active.transmitting() && (!active.video.paused||waiting)) hold();
      else sendOne(c,ownSequence({ k: 'cine', s: snapshot() }));
    }
  });
  c.on('data', (d: unknown) => {
    if (!conns.has(c)||!validPartyPacket(d,hosting,c.peer)) return;
    const m = d as Msg;
    if (m.k==="chat") {
      const name=members.get(m.id), now=performance.now();
      if(!name || (hosting && (m.id!==c.peer || now-lastChat<200)) ||
        typeof m.text!=="string" || m.text.length>400 || !m.text.trim())return;
      lastChat=now;
      chat.add(name,m.text.trim());
      if(hosting)send({k:"chat",id:c.peer,text:m.text.trim()},c);
      return;
    }
    if(m.k==="transport"){
      const player=cinema();
      if(!hosting||!player||!eventRevisions.accept("transport",m.seq))return;
      if(m.command==="select"){
        if(isDriveMovie(m.value)&&player.selectDrive(m.value))publish();
        return;
      }
      if(!m.id||player.drive()?.id!==m.id)return;
      const v=player.video;
      if(m.command==="seek"&&typeof m.value==="number"&&Number.isFinite(m.value)&&Number.isFinite(v.duration)){
        tryMediaSeek(v,Math.min(v.duration,Math.max(0,m.value)));
      }else if(m.command==="toggle"||m.command==="transmit"||m.command==="preview"){
        const control=m.command==="toggle"?"play":m.command==="preview"?"preview-mode":"transmit";
        player.controls.querySelector<HTMLButtonElement>("[data-"+control+"]")?.click();
      }
      return;
    }
    if (m.k==="buffer") {
      if (hosting && m.round===round && m.id===cinema()?.drive()?.id && Number.isInteger(m.percent) && m.percent>=0 && m.percent<=100 && eventRevisions.accept("buffer",m.seq))
        reports.set(c,{percent:m.percent,at:performance.now(),fault:m.fault});
      return;
    }
    if (m.k==="phone") {
      if(m.id===peer?.id||!members.has(m.id)||!phoneRevisions.accept(m.id,m.seq))return;
      const now=performance.now(),p=positions.get(m.id);
      if(hosting&&now-lastPhone<100)return; // the native sender is 2 fps
      lastPhone=now;
      if(m.epoch===undefined&&(!p?.phone||!freshPose(m.id,now)))return;
      if(p?.phoneEpoch!==undefined&&(m.epoch===undefined||m.epoch<p.phoneEpoch||(!p.phone&&m.epoch===p.phoneEpoch)))return;
      inbox(m.id).offer({frame:m.frame,epoch:m.epoch,receivedAt:now});
      if(hosting)send(m,c,true);
      return;
    }
    else if (m.k==="action") {
      if(!eventRevisions.accept("action",m.seq))return;
      const allowed=!hosting||physicalActionAllowed(m.key,m.value,freshPose(c.peer)?positions.get(c.peer):undefined,cinemaLocal);
      const accepted=allowed&&receiveAction(m.key,m.value)!==false;
      if(hosting){
        if(accepted)send({k:"action",key:m.key,value:m.value},c);
        const key=authoritativeGameChannel(m.key);
        if(key){
          Object.assign(shared,(window as any).SyncShared);
          try{
            const value=shared[key]?.get();
            if(value){known[key]=JSON.stringify(value);send({k:"state",key,v:value});}
          }catch(error){warnShared(key,error);}
        }
      }
      return;
    }
    else if (m.k === 'pose') {
      if(m.p.id===peer?.id||(!hosting&&!members.has(m.p.id))||!poseRevisions.accept(m.p.id,m.seq))return;
      pose(m.p);
      if(hosting)send(m,c,true);
      return;
    }
    else if (m.k === 'hello') { if(hosting && m.id!==c.peer)return; trackMember(m.id, m.name); }
    else if (m.k === 'bye') drop(m.id);
    else if (m.k === 'state') {
      if (typeof m.key!=="string" || (!Object.hasOwn(shared,m.key) && !/^(cake:|curtain:|door:|hinge:|drawer:|cabinet:|desktop:|desk:|tap:|lift$|housePower$)/.test(m.key)) || !m.v || typeof m.v!=="object") return;
      if (!Object.hasOwn(shared,m.key)&&!Object.hasOwn(pending,m.key)&&Object.keys(pending).length>=256)return;
      // A host revision is a complete state; guest revisions are sparse
      // edits and require independent field clocks to retain disjoint changes.
      if(hosting&&hostGameChannel(m.key))return;
      const motion=m.key.startsWith("curtain:")||m.key.startsWith("door:cinema:");
      const edit=hosting&&motion?motionRequest(m.v):hosting&&m.key==="housePower"?lightingSceneGuestPatch(m.v):m.v;
      const accepted=hosting?patchRevisions.accept(m.key,edit,m.seq):
        eventRevisions.accept("state:"+m.key,m.seq)?m.v:undefined;
      if(!accepted)return;
      const next=(!hosting&&m.seq!==undefined)?accepted:coalesceDelta(pending[m.key]??{},accepted);
      if(validSharedState(next))pending[m.key]=next;
      return;
    }
    else if (m.k === 'yid' || m.k === 'yt') receive(m);
    else if (m.k === 'ui') {
      if(!eventRevisions.accept("ui",m.seq))return;
      replay(m);
      if(hosting)send(m,c);
      return;
    }
    else if (m.k === 'cine') {
      if (!m.s || typeof m.s.paused !== "boolean" || !Number.isFinite(m.s.t)) return;
      if ((hosting && (m.s.drive || cinema()?.drive())) || !eventRevisions.accept("cine",m.seq)) return;
      const now=performance.now();
      if(!hosting&&last?.drive&&!freshHostHeartbeat(last,now))terraceEpoch.invalidate();
      last = {...m.s,at:now};noteTerraceAuthority(last);apply();
      if(hosting)send({k:"cine",s:last},c);
      return;
    }
    if (hosting) send(m, c);
  });
  function disconnected() {
    if(closed)return;
    closed=true;
    disconnectors.delete(c);
    clearTimeout(timer);
    if(peer!==owner)return;
    if (!conns.delete(c)) {
      // PeerJS can close or error before the open event. Retry immediately.
      if(!hosting)retry();
      return;
    }
    updateTimers();
    reports.delete(c);
    drop(c.peer);
    if (hosting) { send({ k: 'bye', id: c.peer }); status(`Friends ${conns.size + 1}/${MAX}`); }
    else retry();
  }
  disconnectors.set(c,disconnected);
  c.on('close',disconnected);
  c.on('error',()=>{try{c.close();}catch{ /* still clean up the roster */ }finally{disconnected();}});
}

let again = 0;
const direction = new THREE.Vector3();

function resetShared() {
  preload.reset();
  chat.clear();
  guard.reset();
  guestAligned=guestSeekRequested="";
  cancelScrub();
  for (const key of Object.keys(known)) delete known[key];
  for (const key of Object.keys(pending)) delete pending[key];
  sharedWarningAt.clear();
  unlock.stop();waiting=blocked=false;heldPosition=undefined;hostWantsPlayback=false;cancelResume();networkRecovery.reset();reports.clear();
  if(last?.drive)cinema()?.video.pause();
  last = null;noteTerraceAuthority(null);
  cinema()?.clearSharedDrive();
}

function tickPose() {
  if (!peer?.id || !conns.size) return;
  const cam = room()?.camera;
  if (!cam) return;
  cam.getWorldDirection(direction);
  const held=phoneHeld(),epoch=localPhone.observe(held),local=room()?.partyPose?.();
  const seat=local?.seat;
  if(local?.seated&&typeof seat==="string"&&partySeatWinner(seat,[...seatClaims(),{id:peer.id,seat}])!==peer.id)
    room()?.releasePartySeat?.();
  send({ k: 'pose', p: { id: peer.id, n: myName, x: cam.position.x, y: cam.position.y, z: cam.position.z, ry: Math.atan2(-direction.x, -direction.z), phone:held,phoneEpoch:epoch, ...local } });
}

let partyStarted=false;
export function startParty(name: string) {
  myName = name;
  partyDialog.querySelector('[data-party-name]')!.textContent = name;
  if(partyStarted)return;
  partyStarted=true;
  window.addEventListener("party:action",e=>{tickPose();send({k:"action",...(e as CustomEvent).detail});});
  // Observe every DOM visibility edge, including a close/reopen within one
  // network tick. Invalidate any in-flight raster from the earlier session.
  const panel=document.querySelector("#ph");
  if(panel){
    const isOpen=(classes:string|null)=>{
      const values=classes?.split(/\s+/)??[];
      return values.includes("on")&&!values.includes("off");
    };
    const observer=new MutationObserver(records=>{
      for(let i=0;i<records.length;i++){
        const next=i+1<records.length?records[i+1].oldValue:panel.getAttribute("class");
        localPhone.observe(isOpen(records[i].oldValue));
        localPhone.observe(isOpen(next));
      }
      if(conns.size)tickPose();
    });
    observer.observe(panel,{attributes:true,attributeFilter:["class"],attributeOldValue:true});
    const screen=panel.querySelector("#phscr");
    if(screen){
      const mode=(s:string|null)=>/(^|\s)pc(\s|$)/.test(s??"")?"pin":/(^|\s)os(\s|$)/.test(s??"")?"os":"lock";
      new MutationObserver(records=>{
        let changed=false;
        for(let i=0;i<records.length;i++){
          const next=i+1<records.length?records[i+1].oldValue:screen.getAttribute("class");
          if(mode(records[i].oldValue)!==mode(next)){localPhone.advance();changed=true;}
        }
        if(changed&&conns.size)tickPose();
      }).observe(screen,{attributes:true,attributeFilter:["class"],attributeOldValue:true});
    }
  }

  void connect();
}

let stopYT:(()=>void)|undefined, stopUI:(()=>void)|undefined;
let syncTimer=0, phoneTimer=0;
function updateTimers() {
  if (!conns.size) {
    stopYT?.();stopUI?.();
    clearInterval(syncTimer);
    clearInterval(phoneTimer);
    syncTimer=phoneTimer=0;
    return;
  }
  if (syncTimer) return;
  stopYT=startYouTubeSync(send);stopUI=startUiSync(send);
  syncTimer=window.setInterval(()=>{ syncShared(); tickPose(); },100);
  phoneTimer=window.setInterval(()=>{
    if (document.hidden) return;
    const owner=peer;
    if (!owner?.id || !conns.size || !phoneHeld()) return;
    const epoch=localPhone.observe(true);
    void capturePhone(frame=>{
      if(peer===owner&&phoneHeld()&&localPhone.epoch===epoch)
        send({k:"phone",id:owner.id,frame,epoch});
    },epoch+"/"+joinGeneration);
  },500);
}

async function connect() {
  status('Connecting…');
  try {
    if (!Peer) await loadPeer();
    await refreshRelay();
    // The first player takes the room ID. Subsequent players connect to that host.
    open(true);
  } catch {
    status('Party connection unavailable. Retrying…');
    again = window.setTimeout(() => void connect(), 5000);
  }
}

function open(asHost: boolean) {
  hosting = asHost;
  const p = peer = asHost ? new Peer(ROOM, PEER_OPTIONS) : new Peer(PEER_OPTIONS);
  p.on('open', () => {
    if (p !== peer) return;
    if (asHost) status(`Friends 1/${MAX}`);
    else { try { wire(p.connect(ROOM, { reliable: true })); } catch { retry(); } }
  });
  if (asHost) p.on('connection', wire);
  // Without the signaling server nobody new can reach this player.
  p.on('disconnected', () => {
    if (p !== peer || p.destroyed) return;
    try { p.reconnect(); } catch { retry(); }
  });
  p.on('error', (e) => {
    if (p !== peer) return;
    if (asHost && e.type === 'unavailable-id') { p.destroy(); open(false); }
    else retry();
  });
}

// If the host leaves, one of the remaining players takes over.
function retry() {
  clearTimeout(again);
  status('Reconnecting…');
  if(peer&&(!hosting||conns.size))notice('Party connection interrupted · reconnecting');
  const previous = peer;
  peer = undefined;
  conns.clear();
  updateTimers();
  previous?.destroy();
  resetShared();
  clearPlayers();
  again = window.setTimeout(() => open(true), 500 + Math.random() * 2500);
}

hookRoom();
window.addEventListener("mansion:room-ready", hookRoom);
partyDialog.addEventListener('keydown', event => event.stopPropagation());
window.addEventListener('mansion:party-settings', () => {
  if (!partyDialog.open) partyDialog.showModal();
});

// iPhones drop connections in the background.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && peer && (peer.destroyed || peer.disconnected || (!hosting && !conns.size))) retry();
});
