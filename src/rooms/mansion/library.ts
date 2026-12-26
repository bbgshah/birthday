import {confirmGameReset} from "../../game-feedback.ts";
import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import * as THREE from "three";
import {createContactShadows} from "./contact-shadows";
import {boxG,cylG,rboxG} from "../auditorium/prop";
import {paint,rng} from "../auditorium/tex";
import {partyAction,sharedPanel} from "../../party-state";
import {hingedDoor} from "./architecture";
import {bakeFixture} from "./light-fixtures";
import {circuitGlow,type Interact,type Kit,type Seating} from "./kit";
import {housePower} from "./power";
import {wettableSurface} from "./wet-surfaces";
import {EYE,within,type Point} from "./layout";
import {createDraughtsGame} from "./draughts.ts";
import {LIBRARY as B,LIBRARY_ENTRY as ENTRY,LIBRARY_PATH as PATH,DRAUGHTS_TABLE as TABLE,LIBRARY_LIGHTS,LIBRARY_SEATS,libraryWalls} from "./library-layout.ts";

export function buildLibrary(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
 const {batch,box,block,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1;
 const shadow=createContactShadows(batch);
 const inside=(p:Point)=>Math.abs(p.y-EYE)<.65&&within(B,p.x,p.z);
 // A stone plinth and original marble finish, with a flush connection
 // to the existing north walkway and quiet walnut interior.
 box(W+.28,.07,D+.28,[B.x,-.017,B.z],m.limestone);
 const floor=new THREE.PlaneGeometry(W,D),uv=floor.getAttribute("uv");
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/28,uv.getY(i)*D/30);
 batch.add(floor,m.marble,[B.x,.025,B.z],[-Math.PI/2,0,0]);
 box(PATH.width,.054,PATH.depth,[PATH.x,-.01,PATH.z],wettableSurface(m.stone),.025);
 for(const side of [-1,1]){
  box(PATH.width,.024,.07,[PATH.x,.017,PATH.z+side*(PATH.depth/2-.055)],m.trim,.009);
  box(W-.36,.013,.085,[B.x,.033,B.z+side*(D/2-.28)],m.brass);
  box(.085,.013,D-.36,[B.x+side*(W/2-.28),.033,B.z],m.brass);
 }
 for(const wall of libraryWalls()){
  const along=wall.axis==="x",span=wall.to-wall.from,mid=(wall.from+wall.to)/2;
  const f=batch.frame(along?0:wall.at,0,along?wall.at:0,along?0:-Math.PI/2);
  if(wall.solid){f.add(boxG(span,B.height,.25),m.limestone,[mid,B.height/2,0]);f.add(boxG(span-.22,3.6,.075),m.walnut,[mid,2,.165]);}
  else{
   f.add(boxG(span,.44,.23),m.stone,[mid,.22,0]);
   for(const y of [.47,B.height-.08])f.add(boxG(span,.075,.14),m.hardware,[mid,y,0]);
   const count=Math.ceil(span/2.2),step=span/count;
   for(let i=0;i<count;i++){
    const at=wall.from+i*step;
    f.add(rainGlassPane(step-.041,B.height-.56,at+wall.at),rainExposedGlass(m.visionGlass),[at+step/2,(B.height+.42)/2,0]);
    f.add(boxG(.055,B.height-.42,.14),m.iron,[at+.028,(B.height+.42)/2,0]);
   }
   f.add(boxG(.055,B.height-.42,.14),m.iron,[wall.to-.028,(B.height+.42)/2,0]);
  }
  block(along?mid:wall.at,along?wall.at:mid,along?span:.25,along?.25:span,0,B.height);
 }
 const door=hingedDoor(root,kit,interact,"z",ENTRY.x,ENTRY.z,ENTRY.width,0,"Library entrance",-1,false,true);
 box(.13,B.height-2.76,ENTRY.width,[ENTRY.x,(B.height+2.76)/2,ENTRY.z],m.visionGlass);
 for(const z of [ENTRY.z-ENTRY.width/2,ENTRY.z+ENTRY.width/2])box(.14,B.height,.11,[ENTRY.x,B.height/2,z],m.iron);
 const sign=paint(512,112,(c,w,h)=>{
  c.fillStyle="#252a28";c.fillRect(0,0,w,h);c.strokeStyle="#b9a078";c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);
  c.fillStyle="#f2e7d4";c.textAlign="center";c.font="600 29px system-ui";c.fillText("NORTH  ·  READING ROOM",w/2,67);
 });
 box(.12,.38,2.84,[ENTRY.x-.065,3.32,ENTRY.z],m.iron,.025);
 batch.add(new THREE.PlaneGeometry(2.72,.31),new THREE.MeshBasicMaterial({map:sign}),[ENTRY.x-.133,3.32,ENTRY.z],[0,-Math.PI/2,0]);

 // A walnut coffered ceiling with a long narrow central glass strip.
 for(const side of [-1,1]){
  box(3.77,.17,D+.2,[B.x+side*3.12,B.height+.035,B.z],m.limestone,.035);
  for(let z=B.z1+.23;z<B.z2-.15;z+=.43)box(3.72,.08,.155,[B.x+side*3.12,B.height-.105,z],m.walnut,.012);
  box(.16,.17,D+.2,[B.x+side*1.28,B.height+.025,B.z],m.hardware);
 }
 for(let i=0;i<7;i++){
  const z=B.z1+(i+.5)*D/7;
  box(2.5,.026,D/7-.04,[B.x,B.height+.055,z],m.glass);
  box(2.62,.12,.092,[B.x,B.height+.08,z-D/14],m.iron);
 }
 box(2.62,.12,.092,[B.x,B.height+.08,B.z2],m.iron);
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe1bc}),"library");
 for(const p of LIBRARY_LIGHTS){
  batch.rod([p.x,B.height-.1,p.z],[p.x,p.y+.22,p.z],.018,m.brass,10);
  batch.add(cylG(.13,.28,.22,28),m.hardware,[p.x,p.y+.12,p.z]);
  batch.add(cylG(.25,.25,.032,24),glow,[p.x,p.y+.006,p.z]);
  const light=bakeFixture(new THREE.PointLight(0xffdec0,10,5.0),"fixed");
  light.position.set(p.x,p.y-.14,p.z);light.userData.library=true;root.add(light);
 }
 const switchZ=ENTRY.z+ENTRY.width/2+.24;
 box(.09,.27,.2,[ENTRY.x+.16,1.27,switchZ],m.hardware,.018);
 box(.029,.072,.07,[ENTRY.x+.22,1.27,switchZ],glow,.007);
 interact([.28,.37,.30],{x:ENTRY.x+.18,y:1.27,z:switchZ},"Library lights",2.6,inside,()=>housePower.toggle("library"));

 // Five tall, real 3D bookcases. Varied binding sizes, cloth colors and
 // restrained gilt bands make the shelves legible from reading distance.
 const spines=[0x645d47,0x4e4e3b,0x344a54,0x7c4338,0x684e3b,0x8a6b48,0x263c42,0x5d474b,0x9b835b]
  .map(color=>new THREE.MeshStandardMaterial({color,roughness:.77}));
 const random=rng(411),shelfZ=B.z1+.36;
 for(let bay=0;bay<5;bay++){
  const x=B.x-3.6+bay*1.8;
  box(1.72,3.5,.09,[x,1.78,shelfZ-.13],m.walnut,.025);
  for(const side of [-1,1])box(.095,3.56,.49,[x+side*.81,1.78,shelfZ+.06],m.walnut,.016);
  for(let level=0;level<6;level++){
   const y=.20+level*.55;
   box(1.61,.065,.49,[x,y,shelfZ+.08],m.walnut,.012);
   let cursor=x-.74,index=0;
   while(cursor<x+.68){
    const widths=[.085,.105,.125,.145,.165],heights=[.29,.34,.39,.43];
    const w=widths[Math.floor(random()*widths.length)],h=heights[Math.floor(random()*heights.length)];
    if(cursor+w>x+.75)break;
    const cx=cursor+w/2,py=y+.034+h/2,z=shelfZ+.15;
    box(w-.008,h,.27,[cx,py,z],spines[Math.floor(random()*spines.length)],.006);
    if(index%3===0){for(const yoff of [.07,h-.06])box(w-.022,.009,.006,[cx,y+.034+yoff,z+.138],m.brass);}
    cursor+=w+.012+(index%5===4?.055:0);index++;
   }
  }
  box(1.61,.09,.47,[x,3.51,shelfZ+.06],m.brass,.012);
  shadow(x,.025,shelfZ+.1,1.91,.83,0,"base");
  block(x,shelfZ+.1,1.76,.64,0,3.55);
 }
 // Two reading chairs and low tables look toward the glazing.
 for(const [i,s] of LIBRARY_SEATS.entries()){
  const f=batch.frame(s.x,.025,s.z,s.yaw);
  f.add(rboxG(.94,.16,.93,.07),m.walnut,[0,.31,0]);
  f.add(rboxG(.83,.20,.83,.08),m.linen,[0,.47,.01]);
  f.add(rboxG(.91,.86,.18,.06),m.linen,[0,.9,.39],[.12,0,0]);
  for(const a of [-1,1]){
   f.add(rboxG(.13,.20,.83,.035),m.walnut,[a*.455,.69,0]);
   for(const z of [-.32,.32])f.add(cylG(.03,.04,.27,12),m.brass,[a*.34,.135,z]);
  }
  shadow(s.x,.025,s.z,1.20,1.20,s.yaw,"soft");
  for(const a of [-1,1])for(const z of [-.32,.32])shadow.foot(s.x,.025,s.z,s.yaw,a*.34,z,.21);
  block(s.x,s.z,1.0,1.0,0,1.35);
  if(sit)interact([1.05,1.25,1.05],{x:s.x,y:.66,z:s.z},"Read in armchair",2.5,inside,()=>sit({
   k:"bench",n:"Library reading chair "+(i+1),x:s.x,y:1.18,z:s.z,yaw:s.yaw,pitch:-.04,
   out:{x:s.x-Math.sin(s.yaw)*1.25,z:s.z,yaw:s.yaw},
  }));
  const x=s.x+(i===0?1.22:-1.22),z=s.z+.75;
  batch.add(cylG(.34,.39,.065,32),m.stone,[x,.61,z]);
  batch.add(cylG(.048,.085,.57,20),m.brass,[x,.31,z]);
  batch.add(cylG(.27,.29,.055,24),m.iron,[x,.032,z]);
  shadow(x,.025,z,.79,.79,0,"base");
  block(x,z,.72,.72,0,.67);
 }

 // A physical, playable draughts table with an atomic board state shared
 // through the native party mesh. Piece buffers change only on a move.
 const boardW=8*TABLE.cell;
 box(1.70,.124,1.87,[TABLE.x,TABLE.y-.087,TABLE.z],m.walnut,.045);
 for(const sx of [-1,1])for(const sz of [-1,1])box(.13,.70,.13,[TABLE.x+sx*.66,.36,TABLE.z+sz*.74],m.walnut,.018);
 shadow(TABLE.x,.025,TABLE.z,1.96,2.10,0,"soft");
 for(const sx of [-1,1])for(const sz of [-1,1])shadow.foot(TABLE.x,.025,TABLE.z,0,sx*.66,sz*.74,.27);
 block(TABLE.x,TABLE.z,1.7,1.87,0,TABLE.y);
 box(boardW+.065,.035,boardW+.065,[TABLE.x,TABLE.y-.017,TABLE.z],m.brass,.012);
 const white=new THREE.MeshStandardMaterial({color:0xdfc69b,roughness:.55}),dark=new THREE.MeshStandardMaterial({color:0x48372e,roughness:.48});
 const red=new THREE.MeshPhysicalMaterial({color:0x942e28,roughness:.32,clearcoat:.38}),ivory=new THREE.MeshPhysicalMaterial({color:0xece2c7,roughness:.34,clearcoat:.25});
 const cellPos=(i:number)=>[TABLE.x+(i%8-3.5)*TABLE.cell,TABLE.y,TABLE.z+(Math.floor(i/8)-3.5)*TABLE.cell] as [number,number,number];
 const selectable=new Set<number>(),destinations=new Set<number>();
 const game=createDraughtsGame(),pieceGeometry=cylG(.052,.057,.038,24),ringGeometry=new THREE.TorusGeometry(.041,.007,8,24);
 const pieces=[red,ivory,red,ivory].map((material,i)=>{
  const mesh=new THREE.InstancedMesh(pieceGeometry,material,12);mesh.name="Draughts piece "+(i+1);mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(TABLE.x,TABLE.y+.06,TABLE.z),1.1);root.add(mesh);return mesh;
 });
 const crowns=new THREE.InstancedMesh(ringGeometry,m.brass,24);crowns.count=0;crowns.instanceMatrix.setUsage(THREE.DynamicDrawUsage);crowns.boundingSphere=new THREE.Sphere(new THREE.Vector3(TABLE.x,TABLE.y+.06,TABLE.z),1.1);root.add(crowns);
 const selected=new THREE.Mesh(new THREE.TorusGeometry(.065,.010,8,32),new THREE.MeshBasicMaterial({color:0xf7d38c}));selected.rotation.x=-Math.PI/2;selected.visible=false;root.add(selected);
 const legal=new THREE.InstancedMesh(cylG(.035,.035,.004,16),new THREE.MeshBasicMaterial({color:0x73cfa2}),24);legal.count=0;legal.instanceMatrix.setUsage(THREE.DynamicDrawUsage);legal.boundingSphere=new THREE.Sphere(new THREE.Vector3(TABLE.x,TABLE.y+.06,TABLE.z),1.1);root.add(legal);
 const dummy=new THREE.Object3D();
 const status=paint(480,128,(c)=>{c.fillStyle="#152027";c.fillRect(0,0,480,128);});
 const statusMaterial=new THREE.MeshBasicMaterial({map:status});
 for(const side of [-1,1]){
  box(1.15,.024,.265,[TABLE.x,TABLE.y-.009,TABLE.z+side*.77],m.iron,.008);
  batch.add(new THREE.PlaneGeometry(1.12,.24),statusMaterial,[TABLE.x,TABLE.y+.003,TABLE.z+side*.77],[-Math.PI/2,0,side<0?Math.PI:0]);
  const z=TABLE.z+side*1.06,yaw=side<0?Math.PI:0;
  box(.68,.12,.64,[TABLE.x,.43,z],m.walnut,.04);box(.64,.13,.60,[TABLE.x,.54,z],m.linen,.05);
  for(const a of [-1,1])for(const b of [-1,1])box(.07,.40,.07,[TABLE.x+a*.24,.22,z+b*.21],m.walnut,.012);
  shadow(TABLE.x,.025,z,.91,.88,0,"soft");
  for(const a of [-1,1])for(const b of [-1,1])shadow.foot(TABLE.x,.025,z,0,a*.24,b*.21,.16);
  block(TABLE.x,z,.70,.66,0,.63);
  if(sit)interact([.72,.62,.69],{x:TABLE.x,y:.46,z},"Sit at draughts table",2.3,inside,()=>sit({
   k:"bench",n:side<0?"Red side draughts seat":"Ivory side draughts seat",x:TABLE.x,y:1.18,z,yaw,pitch:-.32,
   out:{x:TABLE.x+1.16,z,yaw},
  }));
  const resetX=TABLE.x+.72,resetZ=TABLE.z+side*.69;
  batch.add(cylG(.047,.051,.018,20),m.brass,[resetX,TABLE.y+.012,resetZ]);
  interact([.14,.10,.14],{x:resetX,y:TABLE.y+.045,z:resetZ},"Reset draughts board",2.4,inside,()=>confirmGameReset("draughts board",()=>reset()));
 }
 for(let i=0;i<64;i++){
  const [x,y,z]=cellPos(i),isDark=((Math.floor(i/8)+i%8)&1)===1;
  box(TABLE.cell-.001,.012,TABLE.cell-.001,[x,y,z],isDark?dark:white);
  if(isDark){
   const label="Draughts "+String.fromCharCode(65+i%8)+(8-Math.floor(i/8));
   const act=()=>{const move=game.target(i);if(move)send(move.from*64+move.to);else{game.select(i);refresh();}};
   // A seated eye sees the board at a shallow angle. Tall adjacent
   // hitboxes intercept rays aimed at distant pieces. Only legal pieces
   // and marked destinations participate, at their own visible heights.
   interact([TABLE.cell-.020,.028,TABLE.cell-.020],{x,y:y+.052,z},label,2.5,p=>inside(p)&&selectable.has(i),act);
   interact([TABLE.cell-.012,.014,TABLE.cell-.012],{x,y:y+.010,z},label,2.5,p=>inside(p)&&destinations.has(i),act);
  }
 }
 let last="",powered=housePower.on("library");
 function instance(mesh:THREE.InstancedMesh,index:number,x:number,y:number,z:number,rot=0){
  dummy.position.set(x,y,z);dummy.rotation.set(rot,0,0);dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);
 }
 function refresh(){
  const state=game.state(),selection=game.selected(),signature=state.revision+":"+state.board.join("")+":"+state.turn+":"+state.chain+":"+state.winner+":"+state.quiet+":"+selection+":"+powered;
  if(last===signature)return;last=signature;
  const counts=[0,0,0,0];let crown=0;
  for(let i=0;i<64;i++){
   const p=state.board[i];if(!p)continue;
   const [x,y,z]=cellPos(i);
   instance(pieces[p-1],counts[p-1]++,x,y+(p>=3?.04:.025),z);
   if(p>=3)instance(crowns,crown++,x,y+.064,z,-Math.PI/2);
  }
  pieces.forEach((mesh,i)=>{mesh.count=counts[i];mesh.instanceMatrix.needsUpdate=true;});
  crowns.count=crown;crowns.instanceMatrix.needsUpdate=true;
  selected.visible=selection>=0;
  if(selection>=0){const [x,y,z]=cellPos(selection);selected.position.set(x,y+.007,z);}
  const moves=game.legal(),targets=moves.filter(move=>move.from===selection);
  selectable.clear();for(const move of moves)selectable.add(move.from);
  destinations.clear();for(const move of targets)destinations.add(move.to);
  targets.forEach((move,i)=>{const [x,y,z]=cellPos(move.to);instance(legal,i,x,y+.009,z);});
  legal.count=targets.length;legal.instanceMatrix.needsUpdate=true;
  const c=status.image.getContext("2d") as CanvasRenderingContext2D;
  c.fillStyle=powered?"#18252d":"#0b1114";c.fillRect(0,0,480,128);
  if(powered){
   const side=state.turn===1?"RED":"IVORY",win=state.winner===3?"DRAW":state.winner===1?"RED WINS":state.winner===2?"IVORY WINS":"";
   c.textAlign="center";c.fillStyle="#d4bc87";c.font="600 18px system-ui";c.fillText("NORTH  ·  DRAUGHTS",240,24);
   c.fillStyle=state.winner?"#d8bc83":state.turn===1?"#dc8c80":"#ece4d1";c.font="600 33px system-ui";c.fillText(win||side+" TO MOVE",240,68);
   c.fillStyle="#bdc7cc";c.font="17px system-ui";c.fillText(state.winner?"Tap the brass reset button":state.chain>=0?"Continue the capture":game.legal().some(m=>m.capture>=0)?"Capture required":"Select a piece, then a round marker",240,103);
  }
  status.needsUpdate=true;
 }
 const send=partyAction("north-library-draughts",value=>{const accepted=game.receive(value);refresh();return accepted;});
 const reset=partyAction("north-library-draughts-reset",()=>{game.reset();refresh();});
 sharedPanel("tap:north-library-board",game.state,next=>{game.set(next,true);refresh();},"host");
 refresh();
 return (p:Point,dt:number)=>{
  door(p,dt);
  const next=housePower.on("library");if(next!==powered){powered=next;refresh();}
 };
}
