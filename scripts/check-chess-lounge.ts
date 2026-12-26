import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Seating,type Block} from "../src/rooms/mansion/kit";
import {buildChessLounge} from "../src/rooms/mansion/chess-lounge";
import {CHESS,CHESS_TABLE as T,CHESS_LIGHTS,CHESS_ENTRY} from "../src/rooms/mansion/chess-layout";
import {type ChessState,encodeChessMove,parseSquare,PAWN,legalChessMoves,initialChess} from "../src/rooms/mansion/chess-rules";
import {receiveAction} from "../src/party-state";
import {housePower,breakerFeed} from "../src/rooms/mansion/power";

export function checkChessLounge(){
 const root=new THREE.Group(),batch=new Batch(),seats:Seating[]=[],blocks:Block[]=[];
 type Hit={mesh:THREE.Mesh;label:string;range:number;available:(p:THREE.Vector3)=>boolean;action:()=>void};
 const controls:Hit[]=[];
 const step=buildChessLounge(root,buildKit(batch,finishes(),blocks),(size,p,label,range,available,action)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial());
  mesh.position.set(p.x,p.y,p.z);mesh.updateMatrixWorld();controls.push({mesh,label,range,available,action});
 },s=>seats.push(s));
 batch.flush(root,"Chess verification architecture");
 const chair=controls.find(c=>c.label==="Sit · White chess")!;
 chair.action();const seated=seats[0];if(!seated)throw Error("White chess seat missing");
 const camera=new THREE.PerspectiveCamera(70,460/320,.1,100);
 camera.position.set(seated.x,seated.y,seated.z);camera.rotation.order="YXZ";camera.rotation.set(seated.pitch,seated.yaw,0);camera.updateMatrixWorld();
 const ray=new THREE.Raycaster();
 const host=window as unknown as {SyncShared:Record<string,{get():ChessState;set(v:ChessState):void}>};
 const state=host.SyncShared["tap:southeast-chess-board"];
 function hit(square:string,y:number){
  const i=parseSquare(square);
  const p=new THREE.Vector3(T.x+(i%8-3.5)*T.cell,y,T.z+(Math.floor(i/8)-3.5)*T.cell).project(camera);
  if(Math.abs(p.x)>1||Math.abs(p.y)>1)throw Error("Board target outside seated view: "+square);
  ray.setFromCamera(new THREE.Vector2(p.x,p.y),camera);
  const active=controls.filter(h=>h.available(camera.position));
  const nearest=ray.intersectObjects(active.map(h=>h.mesh),false)[0];
  const target=active.find(h=>h.mesh===nearest?.object);
  if(!target||nearest.distance>target.range)throw Error("No visible chess target: "+square);
  target.action();return target.label;
 }
 const piece=hit("e2",T.y+.085),destination=hit("e4",T.y+.012),first=state.get();
 if(piece!=="Chess e2"||destination!=="Move to e4"||first.board[parseSquare("e4")]!==PAWN||first.revision!==1||first.turn!==-1)
  throw Error("Seated chess ray selected an incorrect square");
 const response=legalChessMoves(first).find(m=>m.from===parseSquare("e7")&&m.to===parseSquare("e5"))!;
 if(!receiveAction("southeast-chess-move",encodeChessMove(response,first.revision)))throw Error("Remote chess action rejected");
 const second=state.get();
 if(second.revision!==2||second.board[parseSquare("e5")]!==-PAWN||second.turn!==1)throw Error("Remote chess move did not apply");
 if(receiveAction("southeast-chess-move",encodeChessMove(response,first.revision))!==false)throw Error("Stale action replayed");
 receiveAction("southeast-chess-reset",second.revision);
 const reset=state.get();if(reset.revision!==3||reset.board[parseSquare("e2")]!==PAWN)throw Error("Chess reset failed");
 state.set(initialChess(4));if(state.get().revision!==4)throw Error("Authoritative late join snapshot failed");
 const lights:THREE.PointLight[]=[];root.traverse(o=>{if(o instanceof THREE.PointLight&&o.userData.chess)lights.push(o);});
 if(lights.length!==CHESS_LIGHTS.length||lights.some(l=>!l.userData.bakeLayer))throw Error("Chess fixture coverage or bake markers missing");
 const master=housePower.state.master,other=housePower.state.atelier,enabled=housePower.state.chess;
 housePower.set("master",true);housePower.set("atelier",true);housePower.set("chess",false);step(camera.position,.02);
 if(housePower.on("chess")||!housePower.on("atelier")||breakerFeed("chess")!=="master")throw Error("Chess branch power is not independent");
 housePower.set("chess",enabled);housePower.set("atelier",other);housePower.set("master",master);
 const entrance=controls.find(c=>c.label==="Southeast chess lounge entrance")!;
 if(!entrance)throw Error("No native chess door control");
 entrance.action();for(let i=0;i<100;i++)step(new THREE.Vector3(CHESS_ENTRY.x-.5,1.6,CHESS_ENTRY.z),1/60);
 const blocked=(x:number,z:number)=>blocks.some(b=>1.0>=b.bottom&&.06<b.top&&withinBlock(b,x,z,.27)&&!b.open?.());
 if(blocked(CHESS_ENTRY.x,CHESS_ENTRY.z)||!blocked(CHESS.x2-.01,CHESS.z))throw Error("Chess entrance/wall collision mismatch");
 const visiblePieces:number[]=[];root.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.name.includes(" chess "))visiblePieces.push(o.count);});
 if(visiblePieces.reduce((a,b)=>a+b,0)!==32)throw Error("Chess instanced models missing on reset");
 return {piece,destination,localRevision:first.revision,remoteRevision:second.revision,resetRevision:reset.revision,
  controls:controls.length,pieces:32,fixtures:lights.length,blockCount:blocks.length,nativeDoor:true};
}
function withinBlock(b:Block,x:number,z:number,margin:number){return x>=b.x1-margin&&x<=b.x2+margin&&z>=b.z1-margin&&z<=b.z2+margin;}
