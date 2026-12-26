import * as THREE from "three";
import {cylG} from "../auditorium/prop";
import {paint} from "../auditorium/tex";
import {hingedDoor} from "./architecture";
import {bakeFixture} from "./light-fixtures";
import {circuitGlow,type Interact,type Kit,type Seating} from "./kit";
import {housePower} from "./power";
import {EYE,within,type Point} from "./layout";
import {wettableSurface} from "./wet-surfaces";
import {createContactShadows} from "./contact-shadows";
import {createMusicSession} from "./music-session";
import {MUSIC as B,MUSIC_ENTRY as ENTRY,MUSIC_PATHS,MUSIC_BOOTH_Z,MUSIC_REHEARSAL_Z,MUSIC_INNER_DOOR,MUSIC_DESK as DESK,MUSIC_KEYS as KEYS,MUSIC_MIC as MIC,MUSIC_LIGHTS,musicOuterWalls,musicRoomAt} from "./music-layout.ts";

export function buildMusicPavilion(root:THREE.Group,kit:Kit,interact:Interact,sit?: (spot:Seating)=>void){
 const {batch,block,box,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1;
 const shadow=createContactShadows(batch);
 const wood=m.walnut.clone();wood.color.setHex(0x9b724e);wood.roughness=.61;
 const felt=m.linen.clone();felt.color.setHex(0x394d50);felt.roughness=.94;
 const warm=m.linen.clone();warm.color.setHex(0x6b5041);warm.roughness=.96;
 const dark=m.iron.clone();dark.color.setHex(0x292d32);dark.roughness=.68;dark.metalness=.15;
 const black=m.rubber,glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe2bc}),"music");
 const inside=(p:Point)=>p.y<EYE+.6&&p.y>.6&&within(B,p.x,p.z,-.08);
 const room=(id:string)=>(p:Point)=>inside(p)&&musicRoomAt(p.x,p.z)===id;
 const session=createMusicSession();
 // Flush slab, continuous timber floor and small threshold; no floor-height
 // changes or steps are needed to enter from the existing garden paths.
 box(W,.15,D,[B.x,-.065,B.z],m.limestone,.025);
 box(W-.20,.020,D-.20,[B.x,.008,B.z],wood,.006);
 for(const p of MUSIC_PATHS)box(p.width,.053,p.depth,[p.x,-.011,p.z],wettableSurface(m.stone),.023);
 // Exterior rainscreen, a dark plinth and narrow vertical timber fins.
 for(const wall of musicOuterWalls()){
  const along=wall.axis==="x",span=wall.to-wall.from,mid=(wall.from+wall.to)/2;
  const pos:[number,number,number]=[along?mid:wall.at,B.height/2,along?wall.at:mid];
  box(along?span:.24,B.height,along?.24:span,pos,m.limestone,.012);
  block(pos[0],pos[2],along?span:.24,along?.24:span,0,B.height);
  box(along?span:.31,.18,along?.31:span,[pos[0],.15,pos[2]],dark,.008);
  const face=along?(wall.at<B.z?-.142:.142):(wall.at<B.x?-.142:.142);
  const n=Math.floor(span/.56);
  for(let i=0;i<n;i++){
   const q=wall.from+(i+.5)*span/n;
   box(along?.045:.050,B.height-.56,along?.050:.045,
      [along?q:wall.at+face,(B.height+.2)/2,along?wall.at+face:q],wood,.008);
  }
 }
 const entry=hingedDoor(root,kit,interact,"z",ENTRY.x,ENTRY.z,ENTRY.width,0,"Music pavilion entrance",-1,false,true);
 for(const z of [ENTRY.z-ENTRY.width/2,ENTRY.z+ENTRY.width/2])box(.16,2.78,.14,[ENTRY.x,1.39,z],m.hardware,.012);
 box(.25,B.height-2.76,ENTRY.width,[ENTRY.x,(B.height+2.76)/2,ENTRY.z],dark,.012);
 block(ENTRY.x,ENTRY.z,.24,ENTRY.width,2.77,B.height);
 box(W+.28,.16,D+.28,[B.x,B.height+.035,B.z],dark,.035);
 box(W+.44,.08,D+.44,[B.x,B.height+.15,B.z],m.stone,.02);
 // Engraved bronze/black nameplate facing the connector path.
 const sign=paint(512,116,(c,w,h)=>{
  c.fillStyle="#18282c";c.fillRect(0,0,w,h);c.strokeStyle="#bd9962";c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);
  c.textAlign="center";c.fillStyle="#f3e3c4";c.font="bold 28px sans-serif";c.fillText("MUSIC PAVILION",w/2,49);
  c.font="18px monospace";c.fillText("REHEARSAL / STUDIO A",w/2,84);
 });
 box(.12,.38,2.75,[ENTRY.x+.07,3.20,ENTRY.z],dark,.025);
 batch.add(new THREE.PlaneGeometry(2.60,.31),new THREE.MeshBasicMaterial({map:sign}),[ENTRY.x+.135,3.20,ENTRY.z],[0,Math.PI/2,0]);

 // Two isolated rooms each have a real hinged door and laminated observation
 // window. The glass is collision-solid; only door motion releases passage.
 function partition(z:number,label:string){
  const x0=B.x1+.12,x1=B.x2-.12,door=MUSIC_INNER_DOOR;
  const left=door.x-door.width/2,right=door.x+door.width/2;
  const vx1=B.x1+1.4,vx2=B.x1+4.22,viewMid=(vx1+vx2)/2;
  const full=(a:number,b:number)=>{
   if(b<=a)return;box(b-a,B.height,.24,[(a+b)/2,B.height/2,z],wood,.01);
   block((a+b)/2,z,b-a,.24,0,B.height);
  };
  full(x0,vx1);full(vx2,left);full(right,x1);
  box(vx2-vx1,.96,.24,[viewMid,.48,z],wood,.01);
  box(vx2-vx1,B.height-2.62,.24,[viewMid,(B.height+2.62)/2,z],wood,.01);
  box(door.width,B.height-2.76,.24,[door.x,(B.height+2.76)/2,z],wood,.01);
  // Tall acoustic glazing panes use two physical faces with an air gap.
  for(const d of [-1,1]){
   batch.add(new THREE.PlaneGeometry(vx2-vx1-.10,1.58),m.visionGlass,[viewMid,1.79,z+d*.063],[0,d>0?0:Math.PI,0]);
   for(const y of [1.01,2.57])box(vx2-vx1,.065,.08,[viewMid,y,z+d*.075],m.hardware,.012);
  }
  for(const x of [vx1+.025,vx2-.025])box(.06,1.65,.20,[x,1.79,z],dark,.008);
  block(viewMid,z,vx2-vx1,.24,0,B.height);
  block(door.x,z,door.width,.24,2.77,B.height);
  return hingedDoor(root,kit,interact,"x",z,door.x,door.width,0,label,1,true);
 }
 const boothDoor=partition(MUSIC_BOOTH_Z,"Recording booth acoustic door");
 const rehearsalDoor=partition(MUSIC_REHEARSAL_Z,"Rehearsal acoustic door");

 // Real timber-backed acoustic absorbers and alternating fabric panels
 // run along solid walls without projecting into the instrument aisle.
 for(const z of [-28.6,-27.3,-26.0,-23.9,-22.6,-21.3,-19.35,-18.1,-16.85]){
  box(.105,2.24,1.10,[B.x1+.135,1.65,z],wood,.025);
  box(.050,2.15,1.01,[B.x1+.208,1.65,z],z<-24.6?felt:warm,.020);
 }
 for(const x of [-18.9,-17.65,-16.4,-15.15,-13.9,-12.65]){
  for(const z of [B.z1+.16,B.z2-.16]){
   box(1.11,2.06,.11,[x,1.60,z],wood,.02);
   box(1.03,1.97,.05,[x,1.60,z+(z<B.z?.08:-.08)],felt,.02);
  }
 }
 // Ceiling clouds reveal the bronze downlight hardware; the fixtures
 // contribute only to the existing directional bake at runtime.
 for(const z of [-27.9,-26.0,-23.6,-22.3,-19.1,-17.4]){
  for(const x of [-18.1,-15.8,-13.5]){
   box(1.84,.11,1.21,[x,B.height-.25,z],dark,.025);
   box(1.72,.045,1.10,[x,B.height-.32,z],felt,.016);
   for(const d of [-1,1])batch.rod([x+d*.62,B.height-.02,z],[x+d*.62,B.height-.19,z],.013,m.hardware,6);
  }
 }
 for(const p of MUSIC_LIGHTS){
  batch.add(cylG(.15,.18,.09,20),dark,[p.x,p.y+.06,p.z]);
  batch.add(cylG(.113,.113,.027,20),m.brass,[p.x,p.y+.015,p.z]);
  batch.add(cylG(.095,.095,.019,20),glow,[p.x,p.y,p.z]);
  const light=bakeFixture(new THREE.SpotLight(0xffe6c6,10.4,4.5,.94,.65,2),"fixed");
  light.position.set(p.x,p.y-.035,p.z);light.target.position.set(p.x,.36,p.z);
  light.userData.music=true;root.add(light,light.target);
 }
 const switchPoint={x:ENTRY.x-.20,y:1.24,z:ENTRY.z+ENTRY.width/2+.31};
 box(.055,.27,.19,[switchPoint.x,switchPoint.y,switchPoint.z],m.hardware,.016);
 box(.041,.075,.07,[switchPoint.x-.037,switchPoint.y,switchPoint.z],glow,.01);
 interact([.30,.38,.32],switchPoint,"Music pavilion power",2.6,inside,()=>housePower.toggle("music"));

 // Studio console, balanced nearfield pair and a patch/transport display.
 box(DESK.width,.11,DESK.depth,[DESK.x,.84,DESK.z],wood,.035);
 for(const x of [DESK.x-DESK.width*.41,DESK.x+DESK.width*.41]){
   box(.45,.77,.76,[x,.39,DESK.z],dark,.026);
   for(let y=.22;y<.72;y+=.09)box(.36,.012,.012,[x,y,DESK.z+.386],black,.002);
 }
 box(1.97,.095,.50,[DESK.x,.95,DESK.z+.08],dark,.029);
 for(let i=0;i<16;i++){
  const x=DESK.x-.85+i*.112;
  box(.016,.010,.34,[x,1.005,DESK.z+.08],black,.002);
  box(.047,.019,.058,[x,1.017,DESK.z+.04+.10*Math.sin(i*1.71)],m.hardware,.007);
  batch.add(cylG(.022,.024,.025,10),dark,[x,1.024,DESK.z-.13]);
 }
 // Physical speakers with visible cones, surrounds and a brass shadowline.
 for(const x of [DESK.x-1.28,DESK.x+1.28]){
  box(.36,.48,.32,[x,1.13,DESK.z-.20],dark,.025);
  for(const [y,r] of [[1.06,.117],[1.27,.052]]){
   batch.add(cylG(r+.012,r+.012,.023,24),black,[x,y,DESK.z-.026],[Math.PI/2,0,0]);
   batch.add(cylG(r*.83,r,.026,24),m.hardware,[x,y,DESK.z-.009],[Math.PI/2,0,0]);
   batch.add(cylG(r*.30,r*.37,.012,20),dark,[x,y,DESK.z+.008],[Math.PI/2,0,0]);
  }
 }
 box(.84,.47,.075,[DESK.x,1.31,DESK.z-.25],dark,.028);
 const panel=paint(512,288,(c,w,h)=>{
  c.fillStyle="#09171d";c.fillRect(0,0,w,h);c.fillStyle="#79cfba";c.font="bold 23px monospace";c.fillText("STUDIO A  /  LOCAL SESSION",22,48);
  c.fillStyle="#dce9df";c.font="20px sans-serif";c.fillText("VIRTUAL INSTRUMENT INPUT",22,104);c.fillText("MICROPHONE: NOT REQUESTED",22,143);
  c.fillText("OPEN SESSION TO RECORD",22,208);
 });
 batch.add(new THREE.PlaneGeometry(.79,.42),new THREE.MeshBasicMaterial({map:panel}),[DESK.x,1.31,DESK.z-.207]);
 shadow(DESK.x,.021,DESK.z,DESK.width+.2,DESK.depth+.2,0,"base");
 block(DESK.x,DESK.z,DESK.width,DESK.depth,0,1.56);
 interact([2.1,.65,.70],{x:DESK.x,y:1.12,z:DESK.z+.18},"Open recording session",2.8,room("control"),()=>session.open({x:DESK.x,y:1.2,z:DESK.z}));

 // Booth microphone, stand, pop filter and stool are physical props only.
 // The playable session records virtual note events, not a real microphone.
 batch.add(cylG(.21,.23,.042,24),dark,[MIC.x,.04,MIC.z]);
 batch.rod([MIC.x,.06,MIC.z],[MIC.x,1.48,MIC.z],.020,m.hardware,12);
 batch.rod([MIC.x,1.48,MIC.z],[MIC.x+.30,1.64,MIC.z],.018,m.hardware,12);
 batch.add(cylG(.045,.045,.18,20),dark,[MIC.x+.30,1.64,MIC.z],[0,0,Math.PI/2]);
 batch.add(cylG(.044,.044,.048,20),m.hardware,[MIC.x+.39,1.64,MIC.z],[0,0,Math.PI/2]);
 batch.add(new THREE.TorusGeometry(.095,.012,6,23),dark,[MIC.x+.50,1.64,MIC.z],[0,Math.PI/2,0]);
 block(MIC.x,MIC.z,.48,.48,0,1.65);
 interact([.65,1.4,.55],{x:MIC.x+.22,y:1.12,z:MIC.z},"Booth virtual instrument session",2.5,room("booth"),()=>session.open({x:MIC.x,y:1.4,z:MIC.z}));

 // Rehearsal keyboard, pedals and stand. The overlay provides responsive
 // playable keys and stores original note events in a local session.
 box(KEYS.width,.13,KEYS.depth,[KEYS.x,.90,KEYS.z],dark,.034);
 for(const x of [KEYS.x-.92,KEYS.x+.92]){box(.07,.83,.57,[x,.42,KEYS.z],m.hardware,.012);box(.19,.046,.64,[x,.026,KEYS.z],black,.009);}
 const ivory=m.trim;
 for(let i=0;i<28;i++){
  const x=KEYS.x-1.04+i*.077;
  box(.073,.026,.37,[x,.983,KEYS.z-.07],ivory,.003);
  if([0,1,3,4,5].includes(i%7))box(.038,.038,.22,[x+.039,1.006,KEYS.z+.005],black,.003);
 }
 for(let i=0;i<9;i++)batch.add(cylG(.026,.028,.027,10),m.hardware,[KEYS.x-.83+i*.10,.997,KEYS.z+.25]);
 box(.33,.048,.12,[KEYS.x,.037,KEYS.z-.19],black,.012);
 shadow(KEYS.x,.020,KEYS.z,KEYS.width+.17,KEYS.depth+.16,0,"base");
 block(KEYS.x,KEYS.z,KEYS.width,KEYS.depth,0,1.06);
 interact([KEYS.width,.35,KEYS.depth],{x:KEYS.x,y:.98,z:KEYS.z},"Play rehearsal keyboard",2.5,room("rehearsal"),()=>session.open({x:KEYS.x,y:.95,z:KEYS.z}));

 // Two practical seating points in the acoustically treated rooms.
 for(const [x,z,label,zone] of [[-16.7,-22.40,"Studio bench","control"],[-17.1,-17.98,"Rehearsal bench","rehearsal"]] as const){
  box(1.20,.13,.49,[x,.44,z],felt,.04);
  for(const dx of [-.47,.47])box(.06,.41,.40,[x+dx,.205,z],dark,.012);
  block(x,z,1.2,.49,0,.53);
  if(sit)interact([1.22,.55,.50],{x,y:.48,z},label,2.4,room(zone),()=>sit({
   k:"bench",n:label,x,y:1.16,z,yaw:0,pitch:0,out:{x:x+1.0,z,yaw:0}
  }));
 }
 return (p:Point,dt:number)=>{entry(p,dt);boothDoor(p,dt);rehearsalDoor(p,dt);};
}
