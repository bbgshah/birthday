import * as THREE from "three";
import {createHouse} from "../src/house";
import {createCollisionGrid} from "../src/rooms/collision-grid";
import {floorAt,isBlocked,controlSolid,CONTROL_ROOMS,TIER_Y} from "../src/rooms/auditorium/layout";

export function checkCollisionGrid(){
 const scene=new THREE.Scene(),house=createHouse({root:scene,interact(){}});
 const blocks=house.bakeOccluders,grid=createCollisionGrid(blocks),margin=.28;
 let random=7162;
 const rand=()=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296;};
 function hit(b:typeof blocks[number],x:number,z:number,floor:number){
  return floor+.34>=b.bottom&&floor+.06<b.top&&x>=b.x1-margin&&x<=b.x2+margin&&z>=b.z1-margin&&z<=b.z2+margin&&!b.open?.();
 }
 function measure(count:number,inside:boolean){
  let indexed=0,linear=0,blocked=0;
  for(let i=0;i<count;i++){
   const x=inside?4+rand()*28:rand()*78-21,z=inside?-10+rand()*30:rand()*80-38,floor=i%4===0?4.2:0;
   const list=grid.candidates(x,z,margin);
   const expected=blocks.some(b=>{linear++;return hit(b,x,z,floor);});
   const actual=list.some(b=>{indexed++;return hit(b,x,z,floor);});
   if(expected!==actual)throw Error("Estate collision changed at "+JSON.stringify({x,z,floor}));
   if(actual)blocked++;
  }
  if(indexed>=linear*.1||!blocked)throw Error("Spatial grid did not substantially narrow collision candidates");
  return {queries:count,linear,indexed,ratio:indexed/linear,blocked};
 }
 const estate=measure(30000,false),interior=measure(20000,true);
 // A control-room solid registered after the first query must immediately
 // participate in the real auditorium collision path, not only in the grid.
 const r=CONTROL_ROOMS[0];let found:{x:number;z:number}|undefined;
 for(let x=r.x1+.5;x<r.x2-.5&&!found;x+=.3)for(let z=r.z1+.5;z<r.z2-.5;z+=.3){
  if(Math.abs(floorAt(x,z,TIER_Y)-TIER_Y)<.1&&!isBlocked(x,z,margin)){found={x,z};break;}
 }
 if(!found)throw Error("No clear upper control-room floor available for append regression");
 const {x,z}=found;
 controlSolid({x1:x-.05,x2:x+.05,z1:z-.05,z2:z+.05});
 floorAt(x,z,TIER_Y);
 if(!isBlocked(x,z,margin))throw Error("Late control room obstacle was not indexed");
 return {blocks:blocks.length,estate,interior,appendedControlSolid:true};
}
