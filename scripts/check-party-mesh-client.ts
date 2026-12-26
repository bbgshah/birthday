import * as THREE from "three";
import {Engine} from "../src/rooms/auditorium/studio/engine";
import {partyAction,sharedPanel} from "../src/party-state";
import {partySeatKey} from "../src/party-revisions";
import {housePower,shareHousePower,type Breaker} from "../src/rooms/mansion/power";
import {buildElevator} from "../src/rooms/mansion/elevator";
import {LIFT,BASEMENT_Y} from "../src/rooms/mansion/basement";
import {UPPER} from "../src/rooms/mansion/layout";
import {buildSlider} from "../src/rooms/auditorium/door";
import type {Kit as CinemaKit} from "../src/rooms/auditorium/kit";
import type {Finish,Interact} from "../src/rooms/mansion/kit";
import {curtainControl} from "../src/rooms/mansion/curtains";
import {createCourtShot} from "../src/rooms/mansion/court-shot";
import {COURT,SHOT} from "../src/rooms/mansion/court-layout";
import {createChessGame,encodeChessMove,parseSquare} from "../src/rooms/mansion/chess-rules";
import {CHESS_TABLE} from "../src/rooms/mansion/chess-layout";
import {sanitizedPhoneCopy} from "../src/phone-snapshot";
import {validPhoneFrame} from "../src/phone-frame";

type WireMessage=Record<string,any>;
type EndpointEvent="open"|"data"|"close"|"error";
type NativeInspection={
 id:string|null;hosting:boolean;members:string[];
 positions:Record<string,{seated?:boolean;phone?:boolean;phoneEpoch?:number}>;
 remote:Record<string,{holding:boolean;epoch:number|null;screen:number[]|null;color:number|null;visible:boolean;seated:boolean}>;
 epoch:number;connections:number;status:string;last:Record<string,any>|null;
};
type TestParty={
 init(id:string,asHost:boolean):void;bind(c:unknown):void;freeze():void;tick():void;render():void;
 capture():Promise<void>;frame(frame:string,epoch?:number):void;hold():void;mediaTick():void;ageAuthority(ms:number):void;publish():void;inspect():NativeInspection;
};
type BridgeWindow=Window & {
  __partyMeshCollect:(from:string,to:string,message:WireMessage)=>void;
  __partyClientReady:(id:string,error?:string)=>void;
};
const bridge=parent as BridgeWindow;
const id=new URLSearchParams(location.search).get("id")??"unknown";
let identity=id;
class Endpoint {
 open=false;
 private listeners=new Map<EndpointEvent,Array<(value?:unknown)=>void>>();
 constructor(readonly peer:string){}
 on(event:EndpointEvent,callback:(value?:unknown)=>void){const list=this.listeners.get(event)??[];list.push(callback);this.listeners.set(event,list);}
 emit(event:EndpointEvent,value?:unknown){for(const fn of this.listeners.get(event)??[])fn(value);}
 send(message:WireMessage){if(!this.open)throw Error("Closed test channel");bridge.__partyMeshCollect(identity,this.peer,message);}
 start(){this.open=true;this.emit("open");}
 close(){if(this.open){this.open=false;this.emit("close");}}
 receive(message:WireMessage){if(this.open)this.emit("data",structuredClone(message));}
}
class TestMedia extends EventTarget {
 src="";currentTime=0;duration=90;readyState=3;paused=true;muted=false;seeking=false;ended=false;playbackRate=1;
 dataset:Record<string,string>={};error:{code:number}|null=null;bufferEnd=90;
 get buffered(){const end=this.bufferEnd;return {length:1,start:(_i:number)=>0,end:(_i:number)=>end};}
 play(){if(this.error)return Promise.reject(Error("Synthetic decoder error"));if(this.paused){this.paused=false;this.dispatchEvent(new Event("play"));}return Promise.resolve();}
 pause(){if(!this.paused){this.paused=true;this.dispatchEvent(new Event("pause"));}}
}
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
camera.position.set(18,1.6,1);
let seated=false,seat:string|undefined,seatReleases=0,phoneClicks=0,pcClicks=0;
const localPrefs={sfx:.7,scale:.8};rootPrefs();
function rootPrefs(){(window as any).AV={...localPrefs};}
const localHouse={lamp:true,settings:{gain:0,mute:false}};
const root=window as any;
root.Room={scene,camera,state:localHouse,refresh(){},partyPose:()=>({seated,...(seat?{seat}:{}),activity:""}),
 releasePartySeat(){if(seated){seated=false;seat=undefined;seatReleases++;}}};
const handset=new THREE.Group();
handset.add(new THREE.Mesh(new THREE.BoxGeometry(.075,.156,.012),new THREE.MeshStandardMaterial({color:0x16181b})));
root.PHN={root:handset,held:0};
shareHousePower();

// Construct the actual native mechanical lift and manual gallery slider
// with simple synthetic materials. No external images, media or scene assets.
const metal=new THREE.MeshStandardMaterial({color:0x899199,roughness:.35,metalness:.6});
const solid=new THREE.MeshStandardMaterial({color:0x7b7066});
const mat={polishedSteel:metal,glass:new THREE.MeshPhysicalMaterial({transparent:true,opacity:.2}),glow:new THREE.MeshBasicMaterial({color:0xffddaa}),
 hardware:metal,iron:metal,limestone:solid,marble:solid,rubber:solid,steel:metal,touchSteel:metal} as unknown as Finish;
const interactions:{label:string;available:Parameters<Interact>[4];action:()=>void}[]=[];
const mechanisms=new THREE.Group();scene.add(mechanisms);
const lift=buildElevator(mechanisms,mat,(_size,_p,label,_range,available,action)=>interactions.push({label,available,action}));
let lazyReady=true;
const slider=buildSlider({parent:mechanisms,mats:{silver:metal}} as unknown as CinemaKit,
 {x:2,z:4,width:1.6,height:2.4,axis:"x",leaves:1,name:"Harness gallery slider",ready:()=>lazyReady,keepOpen:()=>false});
const curtain=curtainControl("harness",false);
const court=createCourtShot({x:0,y:0,z:0});
const shoot=partyAction("west-court-shot",court.launch),resetCourt=partyAction("west-court-reset",court.reset);
sharedPanel("tap:west-court-score",court.score,next=>court.setScore(next,true),"host");
const chess=createChessGame();
const chessMove=partyAction("southeast-chess-move",chess.receive),chessReset=partyAction("southeast-chess-reset",chess.reset);
sharedPanel("tap:southeast-chess-board",chess.state,next=>chess.set(next,true),"host");
let actionCount=0;const pulse=partyAction("harness-pulse",()=>{actionCount++;});

const media=new TestMedia(),controls=document.createElement("div");
controls.innerHTML="<span data-buffer></span><button data-enable hidden>Enable playback</button><button data-play>Play</button>";
document.body.append(controls);
type Movie={id:string;title:string};
let drive:Movie|undefined,transmitting=false;
function selectMovie(movie:Movie){drive=movie;media.src="blob:synthetic-party-fixture";return true;}
root.Cinema={video:media,controls,active:()=>!!drive,transmitting:()=>transmitting,drive:()=>drive,selectDrive:selectMovie,useSharedDrive:selectMovie,
 clearSharedDrive(){drive=undefined;media.src="";media.pause();transmitting=false;},
 readyForDrive:()=>!media.error,output(on:boolean){transmitting=on;}};

const modulePath="/src/net.ts?party-harness";
const testParty=(await import(/* @vite-ignore */ modulePath) as {__testParty:TestParty}).__testParty;
if(!testParty)throw Error("Native test transport adapter missing");
testParty.init(identity,id==="host");
const endpoints=new Map<string,Endpoint>();
const phone=document.querySelector<HTMLElement>("#ph")!,screen=document.querySelector<HTMLElement>("#phscr")!;
screen.addEventListener("click",()=>phoneClicks++);
document.querySelector("#win button")?.addEventListener("click",()=>pcClicks++);
function position(x:number,y:number,z:number){camera.position.set(x,y,z);camera.updateMatrixWorld();}
function step(frames:number,dt=.05){
 for(let i=0;i<frames;i++){
  lift.step(dt);slider.update({x:0,y:1.6,z:0},dt);
  curtain.draw(Number(curtain.open),dt);court.advance(dt);
 }
}
function setPhone(held:boolean,mode:"os"|"pc"|"lock"="os"){
 root.PHN.held=Number(held);phone.classList.toggle("on",held);phone.classList.remove("off");
 screen.classList.toggle("os",mode==="os");screen.classList.toggle("pc",mode==="pc");
}
function makeFrame(color:string){
 const canvas=document.createElement("canvas");canvas.width=144;canvas.height=310;
 const c=canvas.getContext("2d")!;c.fillStyle=color;c.fillRect(0,0,144,310);
 const frame=canvas.toDataURL("image/jpeg",.8);
 if(!validPhoneFrame(frame))throw Error("Fixture JPEG failed native packet validation");return frame;
}
let studio:Engine|undefined;
function studioSnapshot(){return studio&&{patch:studio.cables.map(c=>c.a.key+">"+c.b.key).sort(),context:studio.ctx?.state??null,volume:studio.dev("avp").st.vol};}
const api={
 studioSetup(){if(!studio)studio=new Engine();},
 studioCross(channel:number){if(!studio)throw Error("No studio");const input=studio.port(studio.dev("spk"),"s3"),output=studio.port(studio.dev("pa"),"o"+channel);
  for(const cable of [...input.cables])studio.unplug(cable);
  if(!studio.plug(output,input).ok)throw Error("Native studio cross patch failed");},
 studioVolume(value:number){if(!studio)throw Error("No studio");studio.set(studio.dev("avp"),"vol",value);},

 bind(other:string){
  if(endpoints.get(other)?.open)throw Error("Duplicate fixture endpoint");
  const c=new Endpoint(other);endpoints.set(other,c);testParty.bind(c);c.start();testParty.freeze();
 },
 drop(other:string){endpoints.get(other)?.close();endpoints.delete(other);},
 receive(other:string,message:WireMessage){endpoints.get(other)?.receive(message);},
 reconnect(next:string,host=false){identity=next;endpoints.clear();testParty.init(identity,host);},
 tick(){testParty.tick();},
 render(){testParty.render();},
 advance(frames:number){step(frames);testParty.tick();},
 power(key:Breaker,on:boolean){housePower.set(key,on);},
 preferences(sfx:number,scale:number){Object.assign(localPrefs,{sfx,scale});rootPrefs();},
 slide(){slider.toggle();},
 curtain(open:boolean){curtain.open=open;},
 lazy(on:boolean){lazyReady=on;},
 liftCall(stop:"upper"|"basement"|"ground"){
  const names={upper:"Upper gallery",basement:"Auditorium",ground:"Ground floor"};
  const label="Go to "+names[stop],point={x:LIFT.center,y:lift.height+1.6,z:(LIFT.z1+LIFT.z2)/2};
  const hit=interactions.find(i=>i.label===label&&i.available(point));
  if(!hit)throw Error(identity+" has no valid lift call "+label);hit.action();
 },
 seat(point:{x:number;y:number;z:number}|null){seated=!!point;seat=point?partySeatKey(point):undefined;if(point)position(point.x,point.y,point.z);},
 position,
 setPhone,makeFrame,
 async capture(){await testParty.capture();},
 frame(color:string,epoch?:number){testParty.frame(makeFrame(color),epoch);},
 privateCheck(){
  const copy=sanitizedPhoneCopy(screen);
  const text=copy.textContent??"";
  return {privatePin:!!copy.querySelector("#phpc"),privateToast:!!copy.querySelector("#pho-toast"),privateTitle:!!copy.querySelector("#phisl .mt"),
   typedValue:!!copy.querySelector("input"),publicLabel:text.includes("PUBLIC SCREEN"),secretText:text.includes("PRIVATE")};
 },
 shoot(){position(SHOT.x,1.6,SHOT.z);shoot(.5);},
 resetCourt(){position(-7.1,1.6,COURT.z-.94);resetCourt();},
 chess(from:string,to:string){position(CHESS_TABLE.x,1.6,CHESS_TABLE.z);chessMove(encodeChessMove({from:parseSquare(from),to:parseSquare(to)},chess.state().revision));},
 resetChess(){position(CHESS_TABLE.x,1.6,CHESS_TABLE.z);chessReset(chess.state().revision);},
 pulse(){pulse();},
 mediaStart(){
  selectMovie({id:"fixture-media",title:"Synthetic readiness fixture"});transmitting=true;
  testParty.hold();
 },
 mediaFault(code:number|null){media.error=code===null?null:{code};},
 mediaTick(){testParty.mediaTick();},
 ageAuthority(ms:number){testParty.ageAuthority(ms);},
 holdMedia(){testParty.hold();},
 pauseMedia(){controls.querySelector<HTMLButtonElement>("[data-play]")?.click();},
 publish(){testParty.publish();},
 inspect(){
  return {...testParty.inspect(),studio:studioSnapshot(),power:{foyer:housePower.state.foyer,grounds:housePower.state.grounds,chess:housePower.state.chess},
   slider:slider.open(),curtain:curtain.draw.phase().position,curtainOpen:curtain.open,lazyReady,
   lift:{stop:lift.destinationFloor,height:lift.height,landing:lift.visibleFloor??null,front:lift.frontFraction,
    clearAtBasement:lift.clearPortal(BASEMENT_Y,LIFT.center,.28),clearAtUpper:lift.clearPortal(UPPER,LIFT.center,.28)},
   localSeat:{seated,seat:seat??null,releases:seatReleases},localPrefs:{...(window as any).AV},phoneClicks,pcClicks,dialogOpen:!!document.querySelector<HTMLDialogElement>(".party-dialog")?.open,score:court.score(),chess:chess.state(),actionCount,
   media:{paused:media.paused,muted:media.muted,transmitting,drive:drive?.id??null,status:controls.querySelector("[data-buffer]")?.textContent??""},
   camera:{x:camera.position.x,y:camera.position.y,z:camera.position.z}};
 }
};
root.__partyFixture=api;
bridge.__partyClientReady(id);
export type PartyFixture=typeof api;
