import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Seating} from "../src/rooms/mansion/kit";
import {buildLibrary} from "../src/rooms/mansion/library";
import {DRAUGHTS_TABLE as T} from "../src/rooms/mansion/library-layout";
import {legalDraughtsMoves,type BoardState} from "../src/rooms/mansion/draughts";
import {receiveAction} from "../src/party-state";

export function checkLibraryDraughts(){
 const root=new THREE.Group(),batch=new Batch(),seats:Seating[]=[];
 type Hit={mesh:THREE.Mesh;label:string;range:number;available:(p:THREE.Vector3)=>boolean;action:()=>void};
 const controls:Hit[]=[];
 buildLibrary(root,buildKit(batch,finishes(),[]),(size,p,label,range,available,action)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial());
  mesh.position.set(p.x,p.y,p.z);mesh.updateMatrixWorld();
  controls.push({mesh,label,range,available,action});
 },s=>seats.push(s));
 const chair=controls.find(c=>c.label==="Sit at draughts table"&&c.mesh.position.z>T.z)!;chair.action();
 const seated=seats[0];if(!seated)throw Error("Missing south draughts seat");
 const camera=new THREE.PerspectiveCamera(70,460/320,.1,100);
 camera.position.set(seated.x,seated.y,seated.z);camera.rotation.order="YXZ";camera.rotation.set(seated.pitch,seated.yaw,0);camera.updateMatrixWorld();
 const ray=new THREE.Raycaster();
 const host=window as unknown as {SyncShared:Record<string,{get():BoardState;set(v:BoardState):void}>};
 const state=host.SyncShared["tap:north-library-board"];
 function hit(i:number,y:number){
  const p=new THREE.Vector3(T.x+(i%8-3.5)*T.cell,y,T.z+(Math.floor(i/8)-3.5)*T.cell).project(camera);
  ray.setFromCamera(new THREE.Vector2(p.x,p.y),camera);
  const active=controls.filter(h=>h.available(camera.position));
  const nearest=ray.intersectObjects(active.map(h=>h.mesh),false)[0];
  const target=active.find(h=>h.mesh===nearest?.object);
  if(!target||nearest.distance>target.range)throw Error("No visible board piece or destination at "+i);
  target.action();return target.label;
 }
 const piece=hit(17,T.y+.05),destination=hit(24,T.y+.01),first=state.get();
 if(piece!=="Draughts B6"||destination!=="Draughts A5"||first.board[24]!==1||first.revision!==1||first.turn!==2)throw Error("Shallow seated board ray picked the wrong cell");
 const move=legalDraughtsMoves(first)[0];receiveAction("north-library-draughts",move.from*64+move.to);
 const second=state.get();if(second.revision!==2||second.turn!==1)throw Error("Remote move did not apply");
 receiveAction("north-library-draughts-reset",0);
 state.set(second);
 if(state.get().revision!==3||state.get().board[17]!==1)throw Error("Stale snapshot overwrote reset");
 return {piece,destination,localRevision:first.revision,remoteRevision:second.revision,resetRevision:state.get().revision,controls:controls.length};
}
