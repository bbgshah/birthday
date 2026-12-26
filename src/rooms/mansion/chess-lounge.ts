import * as THREE from "three";
import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import {createContactShadows} from "./contact-shadows";
import {boxG,cylG,rboxG} from "../auditorium/prop";
import {paint} from "../auditorium/tex";
import {partyAction,sharedPanel} from "../../party-state";
import {hingedDoor} from "./architecture";
import {bakeFixture} from "./light-fixtures";
import {circuitGlow,type Interact,type Kit,type Seating} from "./kit";
import {housePower} from "./power";
import {wettableSurface} from "./wet-surfaces";
import {EYE,within,type Point} from "./layout";
import {isMobileScreen} from "../../video-render";
import {CHESS as B,CHESS_ENTRY as ENTRY,CHESS_PATHS,CHESS_TABLE as T,CHESS_LIGHTS,CHESS_SEATS,chessWalls} from "./chess-layout.ts";
import {createChessGame,encodeChessMove,chessCheck,squareName,type ChessMove,type Promotion,QUEEN,ROOK,BISHOP,KNIGHT} from "./chess-rules.ts";
import {chessPieceGeometry,PIECE_HEIGHTS} from "./chess-pieces.ts";

export function buildChessLounge(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
 const {batch,box,block,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1;
 const shadow=createContactShadows(batch),inside=(p:Point)=>Math.abs(p.y-EYE)<.71&&within(B,p.x,p.z);
 const mobile=isMobileScreen(navigator);
 // Quiet club-room palette: stone foundation, bronze frames, walnut
 // coffers, deep blue woven upholstery and warm brass work.
 const leather=m.linen.clone();leather.color.setHex(0x263c4e);leather.roughness=.78;
 const darkTimber=m.walnut.clone();darkTimber.color.setHex(0x382920);
 const bronze=new THREE.MeshStandardMaterial({color:0x766044,roughness:.39,metalness:.72,envMap:m.steel.envMap,envMapIntensity:.8,userData:{estateReflection:"finish"}});
 const path=wettableSurface(m.stone);
 for(const p of CHESS_PATHS)box(p.width,.05,p.depth,[p.x,-.013,p.z],path,.025);
 // Flush joints overlap along the existing atelier walkway with no extra
 // step or barrier. Thin inset lines delineate the new walkway only.
 const straight=CHESS_PATHS[0];
 for(const x of [straight.x-straight.width/2+.10,straight.x+straight.width/2-.10])
  box(.045,.012,straight.depth-2.65,[x,.016,straight.z+.90],m.trim,.006);
 box(W+.25,.074,D+.25,[B.x,-.019,B.z],m.limestone,.025);
 const floor=new THREE.PlaneGeometry(W,D),uv=floor.getAttribute("uv");
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/28,uv.getY(i)*D/30);
 batch.add(floor,m.marble,[B.x,.025,B.z],[-Math.PI/2,0,0]);
 for(const sign of [-1,1]){
  box(W-.48,.012,.065,[B.x,.033,B.z+sign*(D/2-.32)],bronze,.004);
  box(.065,.012,D-.48,[B.x+sign*(W/2-.32),.033,B.z],bronze,.004);
 }
 for(const wall of chessWalls()){
  const along=wall.axis==="x",span=wall.to-wall.from,mid=(wall.from+wall.to)/2;
  const f=batch.frame(along?0:wall.at,0,along?wall.at:0,along?0:-Math.PI/2);
  if(wall.solid){
   f.add(boxG(span,B.height,.26),m.limestone,[mid,B.height/2,0]);
   for(let u=wall.from+.15;u<wall.to-.04;u+=.32)f.add(boxG(.25,3.2,.075),darkTimber,[u,1.92,.17]);
  }else{
   f.add(boxG(span,.43,.24),m.limestone,[mid,.215,0]);
   for(const y of [.49,B.height-.16])f.add(boxG(span,.095,.16),bronze,[mid,y,0]);
   const n=Math.ceil(span/2.25),step=span/n;
   for(let i=0;i<n;i++){
    const at=wall.from+i*step;
    f.add(rainGlassPane(step-.085,B.height-.71,at+wall.at),rainExposedGlass(m.visionGlass),[at+step/2,B.height/2+.17,0]);
    f.add(boxG(.095,B.height-.55,.17),bronze,[at,B.height/2+.24,0]);
   }
   f.add(boxG(.095,B.height-.55,.17),bronze,[wall.to,B.height/2+.24,0]);
  }
  block(along?mid:wall.at,along?wall.at:mid,along?span:.25,along?.25:span,0,B.height);
 }
 const door=hingedDoor(root,kit,interact,"z",ENTRY.x,ENTRY.z,ENTRY.width,0,"Southeast chess lounge entrance",-1,false,true);
 for(const side of [-1,1])box(.14,B.height,.12,[ENTRY.x,B.height/2,ENTRY.z+side*ENTRY.width/2],bronze,.013);
 box(.16,B.height-2.76,ENTRY.width,[ENTRY.x,(B.height+2.76)/2,ENTRY.z],m.visionGlass);
 const sign=paint(512,128,(c,w,h)=>{
  c.fillStyle="#1e2e37";c.fillRect(0,0,w,h);c.strokeStyle="#ab976b";c.lineWidth=4;c.strokeRect(7,7,w-14,h-14);
  c.fillStyle="#eadbc0";c.textAlign="center";c.font="700 29px system-ui";c.fillText("SOUTHEAST · CHESS LOUNGE",w/2,57);
  c.font="500 20px system-ui";c.fillText("ESTATE CLUB",w/2,95);
 });
 box(.15,.40,2.8,[ENTRY.x-.06,3.32,ENTRY.z],darkTimber,.022);
 batch.add(new THREE.PlaneGeometry(2.68,.34),new THREE.MeshBasicMaterial({map:sign}),[ENTRY.x-.137,3.32,ENTRY.z],[0,-Math.PI/2,0]);
 // Alternating walnut coffers, a continuous central glazed skylight
 // and deep bronze suspended fixtures. Roof blocks direct noon leakage.
 for(const side of [-1,1]){
  box(4.70,.19,D+.32,[B.x+side*3.65,B.height+.02,B.z],m.limestone,.035);
  for(let z=B.z1+.23;z<B.z2;z+=.52)box(4.60,.11,.145,[B.x+side*3.62,B.height-.115,z],darkTimber,.015);
  box(.17,.17,D+.25,[B.x+side*1.28,B.height+.045,B.z],bronze,.012);
 }
 for(let i=0;i<7;i++){
  const z=B.z1+(i+.5)*D/7;
  box(2.42,.035,D/7-.065,[B.x,B.height+.07,z],m.glass);
  box(2.60,.105,.09,[B.x,B.height+.09,z-D/14],bronze);
 }
 box(2.60,.105,.09,[B.x,B.height+.09,B.z2],bronze);
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe3bc}),"chess");
 for(const p of CHESS_LIGHTS){
  batch.rod([p.x,B.height-.13,p.z],[p.x,p.y+.22,p.z],.019,bronze,compactSegments(mobile));
  batch.add(cylG(.14,.27,.21,mobile?14:24),bronze,[p.x,p.y+.12,p.z]);
  batch.add(cylG(.242,.242,.027,mobile?14:24),glow,[p.x,p.y+.008,p.z]);
  const light=bakeFixture(new THREE.PointLight(0xffdbb3,18.5,5.3),"fixed");
  light.position.set(p.x,p.y-.03,p.z);light.userData.chess=true;root.add(light);
 }
 // A wall switch beside the entrance shares the native house breaker.
 const switchZ=ENTRY.z+1.77;
 box(.095,.30,.22,[ENTRY.x+.17,1.16,switchZ],darkTimber,.02);
 box(.101,.12,.12,[ENTRY.x+.18,1.16,switchZ],glow,.012);
 interact([.35,.45,.35],{x:ENTRY.x+.19,y:1.16,z:switchZ},"Chess lounge lights",2.6,inside,()=>housePower.toggle("chess"));
 // Spectator banquettes around a separate low club table, leaving generous
 // circulation around the chess board and the entrance.
 for(const side of [-1,1]){
  const x=B.x+side*3.9,z=B.z+1.92,yaw=0;
  const frame=batch.frame(x,.025,z,yaw);
  frame.add(rboxG(2.52,.22,.79,.055),darkTimber,[0,.30,0]);
  frame.add(rboxG(2.40,.18,.70,.035),leather,[0,.48,-.02]);
  frame.add(rboxG(2.42,.78,.19,.065),leather,[0,.86,.35],[.14,0,0]);
  for(const sx of [-1,1])frame.add(rboxG(.13,.28,.64,.035),bronze,[sx*1.19,.67,0]);
  block(x,z,2.57,.87,0,1.20);shadow(x,.025,z,2.8,1.15,yaw,"soft");
  if(sit)for(const offset of [-.60,.60])interact([.9,.72,.72],{x:x+offset,y:.55,z},"Chess lounge spectator seat",2.6,inside,()=>sit({
   k:"bench",n:"Chess spectator seat",x:x+offset,y:1.17,z,yaw:0,pitch:0,out:{x:x+offset,z:z-1.15,yaw:0}}));
 }
 // Eastern display wall: original chess diagrams, horizontal chiselled trim,
 // low cabinet, game manuals and realistic concealed shelf joints.
 const displayX=B.x2-.57;
 box(.72,.83,4.42,[displayX,.44,B.z],darkTimber,.035);
 box(.86,.075,4.58,[displayX,.89,B.z],m.marble,.025);
 for(let i=0;i<6;i++){
  const z=B.z-1.86+i*.74;
  box(.052,.62,.65,[displayX-.377,.48,z],m.walnut,.013);
  batch.rod([displayX-.429,.63,z-.16],[displayX-.429,.63,z+.16],.012,bronze,8);
 }
 block(displayX,B.z,.88,4.65,0,.97);shadow(displayX,.025,B.z,1.07,4.92,Math.PI/2,"base");
 const art=paint(512,384,(c,w,h)=>{
  c.fillStyle="#d7c8ab";c.fillRect(0,0,w,h);
  c.fillStyle="#39332e";c.fillRect(12,12,w-24,h-24);
  const size=33,cx=(w-8*size)/2,cy=46;
  for(let r=0;r<8;r++)for(let col=0;col<8;col++){c.fillStyle=(r+col)%2?"#645347":"#cdb98f";c.fillRect(cx+col*size,cy+r*size,size,size);}
  c.fillStyle="#d9c6a2";c.textAlign="center";c.font="600 20px serif";c.fillText("THE ROYAL GAME",w/2,h-35);
  c.fillStyle="#252c31";c.beginPath();c.arc(cx+4.5*size,cy+4.5*size,9,0,Math.PI*2);c.fill();
  c.strokeStyle="#253440";c.lineWidth=3;c.beginPath();c.moveTo(cx+4.5*size,cy+4.5*size);c.lineTo(cx+4.5*size,cy+.5*size);c.stroke();
 });
 box(.10,1.39,1.84,[B.x2-.21,2.32,B.z],bronze,.035);
 batch.add(new THREE.PlaneGeometry(1.71,1.27),new THREE.MeshBasicMaterial({map:art}),[B.x2-.268,2.32,B.z],[0,-Math.PI/2,0]);

 const step=buildChessTable(root,kit,interact,inside,sit,shadow,mobile,bronze,darkTimber,leather);
 return (p:Point,dt:number)=>{door(p,dt);step();};
}
function compactSegments(mobile:boolean){return mobile?6:12;}

function buildChessTable(root:THREE.Group,kit:Kit,interact:Interact,inside:(p:Point)=>boolean,sit:((spot:Seating)=>void)|undefined,
 shadow:ReturnType<typeof createContactShadows>,mobile:boolean,bronze:THREE.Material,timber:THREE.Material,leather:THREE.Material){
 const {batch,box,block,materials:m}=kit;
 const game=createChessGame(),W=T.cell*8;
 box(2.02,.125,2.14,[T.x,T.y-.087,T.z],timber,.057);
 box(W+.099,.035,W+.099,[T.x,T.y-.021,T.z],bronze,.012);
 for(const sx of [-1,1])for(const sz of [-1,1]){
  box(.125,.72,.125,[T.x+sx*.79,.36,T.z+sz*.84],timber,.015);
  box(.15,.055,.15,[T.x+sx*.79,.05,T.z+sz*.84],bronze,.011);
  shadow.foot(T.x,.025,T.z,0,sx*.79,sz*.84,.24);
 }
 shadow(T.x,.025,T.z,2.16,2.28,0,"soft");block(T.x,T.z,2.02,2.14,0,T.y);
 const lightSquare=new THREE.MeshStandardMaterial({color:0xdfcba0,roughness:.54}),darkSquare=new THREE.MeshStandardMaterial({color:0x423128,roughness:.49});
 const xyz=(i:number)=>[T.x+(i%8-3.5)*T.cell,T.y,T.z+(Math.floor(i/8)-3.5)*T.cell] as [number,number,number];
 const boardLabels=paint(512,64,(c,w,h)=>{
  c.fillStyle="#292521";c.fillRect(0,0,w,h);c.fillStyle="#dfc99e";c.font="600 32px serif";c.textAlign="center";
  for(let i=0;i<8;i++)c.fillText(String.fromCharCode(97+i),(i+.5)*w/8,44);
 });
 const ranks=paint(512,64,(c,w,h)=>{
  c.fillStyle="#292521";c.fillRect(0,0,w,h);c.fillStyle="#dfc99e";c.font="600 32px serif";c.textAlign="center";
  for(let i=0;i<8;i++)c.fillText(String(8-i),(i+.5)*w/8,44);
 });
 const fileMat=new THREE.MeshBasicMaterial({map:boardLabels}),rankMat=new THREE.MeshBasicMaterial({map:ranks});
 for(const sign of [-1,1]){
  batch.add(new THREE.PlaneGeometry(W,.055),fileMat,[T.x,T.y+.002,T.z+sign*(W/2+.05)],[-Math.PI/2,0,0]);
  batch.add(new THREE.PlaneGeometry(W,.055),rankMat,[T.x+sign*(W/2+.050),T.y+.002,T.z],[-Math.PI/2,0,Math.PI/2]);
 }
 for(let i=0;i<64;i++){
  const [x,y,z]=xyz(i);box(T.cell-.001,.012,T.cell-.001,[x,y-.006,z],(Math.floor(i/8)+i%8)%2?darkSquare:lightSquare);
 }
 // Two compact detailed PBR materials and six shared instanced geometries.
 const white=new THREE.MeshPhysicalMaterial({color:0xe8d8b4,roughness:.27,clearcoat:.36,envMap:m.steel.envMap,envMapIntensity:.55,userData:{estateReflection:"finish"}});
 const black=new THREE.MeshPhysicalMaterial({color:0x382b25,roughness:.32,clearcoat:.38,envMap:m.steel.envMap,envMapIntensity:.68,userData:{estateReflection:"finish"}});
 const pieces=Array.from({length:6},(_,kind)=>{
  const geometry=chessPieceGeometry(kind+1,mobile);
  return [white,black].map((mat,side)=>{
   const mesh=new THREE.InstancedMesh(geometry,mat,16);mesh.name=(side?"Black":"White")+" chess "+(kind+1);mesh.count=0;
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(T.x,T.y+.14,T.z),1.13);
   root.add(mesh);return mesh;
  });
 });
 const shade=new THREE.InstancedMesh(new THREE.CircleGeometry(.064,mobile?9:16).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x251913,transparent:true,opacity:.23,depthWrite:false}),32);
 shade.count=0;shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage);shade.boundingSphere=new THREE.Sphere(new THREE.Vector3(T.x,T.y+.004,T.z),1.1);root.add(shade);
 const selection=new THREE.Mesh(new THREE.TorusGeometry(.068,.007,6,mobile?16:28).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xf6c974}));selection.visible=false;root.add(selection);
 const targetMaterial=new THREE.MeshBasicMaterial({color:0x76d7ae});
 const targetMarker=new THREE.InstancedMesh(new THREE.TorusGeometry(.066,.006,5,mobile?12:20).rotateX(-Math.PI/2),targetMaterial,32);
 targetMarker.count=0;targetMarker.instanceMatrix.setUsage(THREE.DynamicDrawUsage);targetMarker.boundingSphere=new THREE.Sphere(new THREE.Vector3(T.x,T.y+.014,T.z),1.1);root.add(targetMarker);
 const dummy=new THREE.Object3D(),selectable=new Set<number>(),targets=new Set<number>();
 let pending:ChessMove[]=[];
 const promotionPanels:THREE.Group[]=[];
 const status=paint(512,144,c=>{c.fillStyle="#18252b";c.fillRect(0,0,512,144);});
 const statusMat=new THREE.MeshBasicMaterial({map:status});
 for(const seat of CHESS_SEATS){
  const z=seat.z,side=seat.side,yaw=seat.yaw;const f=batch.frame(seat.x,.025,z,yaw);
  f.add(rboxG(.84,.12,.79,.04),timber,[0,.43,0]);
  f.add(rboxG(.76,.14,.72,.045),leather,[0,.55,0]);
  f.add(rboxG(.78,.72,.16,.065),leather,[0,.88,.35],[.12,0,0]);
  for(const a of [-1,1])for(const b of [-1,1])f.add(boxG(.075,.43,.075),bronze,[a*.31,.245,b*.29]);
  block(T.x,z,.85,.80,0,1.26);shadow(T.x,.025,z,1.06,1.07,yaw,"soft");
  if(sit)interact([.86,.80,.80],{x:T.x,y:.64,z},"Sit · "+(side===1?"White":"Black")+" chess",2.6,inside,()=>sit({
   k:"bench",n:side===1?"White chess seat":"Black chess seat",x:T.x,y:1.39,z,yaw,pitch:-.51,out:{x:T.x+1.36,z,yaw}}));
  box(1.12,.026,.31,[T.x,T.y-.015,T.z+side*.902],timber,.009);
  batch.add(new THREE.PlaneGeometry(1.08,.27),statusMat,[T.x,T.y+.006,T.z+side*.905],[-Math.PI/2,0,side<0?Math.PI:0]);
  for(const i of [-1,1]){
   const x=T.x+i*.85,rz=T.z+side*.89;
   if(i===1){
    batch.add(cylG(.049,.052,.024,16),bronze,[x,T.y+.013,rz]);
    interact([.14,.12,.14],{x,y:T.y+.04,z:rz},"Reset chess round",2.7,inside,()=>{reset(game.state().revision);refresh();});
   }else{
    // Four native physical promotion buttons appear only on the active
    // player's edge. They allow underpromotion, not automatic queen-only.
    const group=new THREE.Group();group.visible=false;root.add(group);promotionPanels.push(group);
    const kinds:Promotion[]=[QUEEN,ROOK,BISHOP,KNIGHT],names=["Queen","Rook","Bishop","Knight"];
    kinds.forEach((kind,k)=>{
     const px=T.x-.76+(k%2)*.15,pz=T.z+side*(.79+Math.floor(k/2)*.15);
     const cap=new THREE.Mesh(rboxG(.135,.059,.135,.018),bronze);cap.position.set(px,T.y+.029,pz);group.add(cap);
     const tex=paint(96,96,(c,w,h)=>{c.fillStyle="#25313a";c.fillRect(0,0,w,h);c.fillStyle="#f5dcad";c.font="700 48px serif";c.textAlign="center";c.fillText(["Q","R","B","N"][k],w/2,55);});
     const label=new THREE.Mesh(new THREE.PlaneGeometry(.111,.111),new THREE.MeshBasicMaterial({map:tex}));label.rotation.x=-Math.PI/2;label.position.set(px,T.y+.060,pz);group.add(label);
     interact([.13,.065,.13],{x:px,y:T.y+.035,z:pz},"Promote to "+names[k],2.7,p=>inside(p)&&group.visible,()=>{
      const move=pending.find(v=>v.promotion===kind);if(move)send(encodeChessMove(move,game.state().revision));pending=[];refresh();
     });
    });
   }
  }
 }
 function updateInstance(mesh:THREE.InstancedMesh,i:number,x:number,y:number,z:number,yaw=0){
  dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
 }
 function tap(i:number){
  if(pending.length){pending=[];game.select(i);refresh();return;}
  const moves=game.targets(i);
  if(moves.length>1){pending=moves;refresh();return;}
  if(moves.length===1){send(encodeChessMove(moves[0],game.state().revision));pending=[];}
  else game.select(i);
  refresh();
 }
 for(let i=0;i<64;i++){
  const [x,y,z]=xyz(i),name=squareName(i);
  // Height-aware piece hitboxes only for current legal selectable pieces.
  // Destination rings are independent shallow hitboxes so even a row at
  // the far edge remains selectable from a seated perspective.
  const groups=[[1],[2,3,4],[5,6]];
  for(const kinds of groups){
   const h=Math.max(...kinds.map(kind=>PIECE_HEIGHTS[kind]));
   interact([T.cell-.035,h+.013,T.cell-.035],{x,y:y+h/2,z},"Chess "+name,2.9,
    p=>inside(p)&&(selectable.has(i)||targets.has(i))&&kinds.includes(Math.abs(boardCache[i])),()=>tap(i));
  }
  interact([T.cell-.018,.025,T.cell-.018],{x,y:y+.018,z},"Move to "+name,2.9,p=>inside(p)&&targets.has(i),()=>tap(i));
 }
 let signature="",boardCache=game.state().board;
 function refresh(){
  const state=game.state(),selected=game.selected(),powered=housePower.on("chess"),key=state.revision+"/"+state.board.join(",")+"/"+state.result+"/"+selected+"/"+pending.length+"/"+powered;
  if(key===signature)return;signature=key;boardCache=state.board;
  const counts=Array.from({length:6},()=>[0,0]);let n=0;
  for(let i=0;i<64;i++){
   const piece=state.board[i];if(!piece)continue;
   const kind=Math.abs(piece)-1,side=Number(piece<0),[x,y,z]=xyz(i);
   updateInstance(pieces[kind][side],counts[kind][side]++,x,y,z,side?Math.PI:0);updateInstance(shade,n++,x,y+.005,z);
  }
  pieces.forEach((pair,kind)=>pair.forEach((mesh,side)=>{mesh.count=counts[kind][side];mesh.instanceMatrix.needsUpdate=true;}));
  shade.count=n;shade.instanceMatrix.needsUpdate=true;
  selectable.clear();targets.clear();
  for(const move of game.legal()){selectable.add(move.from);if(move.from===selected)targets.add(move.to);}
  selection.visible=selected>=0;
  if(selected>=0){const [x,y,z]=xyz(selected);selection.position.set(x,y+.009,z);}
  n=0;for(const i of targets){const [x,y,z]=xyz(i);updateInstance(targetMarker,n++,x,y+.012,z);}
  targetMarker.count=n;targetMarker.instanceMatrix.needsUpdate=true;
  for(const [i,group] of promotionPanels.entries())group.visible=pending.length>0&&(state.turn===1?i===1:i===0);
  const c=status.image.getContext("2d") as CanvasRenderingContext2D;
  c.fillStyle=powered?"#1a2930":"#0d1012";c.fillRect(0,0,512,144);
  if(powered){
   const label=state.result==="white-mate"?"WHITE WINS · CHECKMATE":state.result==="black-mate"?"BLACK WINS · CHECKMATE":state.result!=="playing"?"DRAW · "+state.result.toUpperCase().replace("-"," "):pending.length?"CHOOSE PROMOTION":(state.turn===1?"WHITE":"BLACK")+" TO MOVE"+(chessCheck(state)?" · CHECK":"");
   c.fillStyle="#f1d5a5";c.font="700 25px system-ui";c.textAlign="center";c.fillText(label,256,46);
   c.fillStyle="#c0d1c7";c.font="17px system-ui";c.fillText("Move "+(Math.floor(state.ply/2)+1)+"   ·   "+(state.result==="playing"?"Select piece, then ring":"Use the brass reset control"),256,88);
   c.font="13px system-ui";c.fillText("ESTATE TABLETOP CHESS CLUB",256,120);
  }
  status.needsUpdate=true;
 }
 const send=partyAction("southeast-chess-move",value=>{const accepted=game.receive(value);if(accepted)pending=[];refresh();return accepted;});
 const reset=partyAction("southeast-chess-reset",value=>{const accepted=game.reset(value);if(accepted)pending=[];refresh();return accepted;});
 sharedPanel("tap:southeast-chess-board",game.state,next=>{const before=game.state().revision;const accepted=game.set(next,true);if(accepted&&game.state().revision!==before)pending=[];refresh();return accepted;},"host");
 refresh();
 let power=housePower.on("chess");
 return ()=>{const next=housePower.on("chess");if(next!==power){power=next;refresh();}};
}
