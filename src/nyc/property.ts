import * as THREE from "three";
import type { CityMaterials } from "./materials.ts";
import { CITY_SITE, MANSION_LOT } from "./site.ts";
import { Batch } from "../rooms/auditorium/prop";
import { buildKit, finishes } from "../rooms/mansion/kit";
import { mansionShell } from "../rooms/mansion/architecture";
import { slidingGlassDoor } from "../rooms/mansion/sliding-door";
import { FRONT } from "../rooms/mansion/layout";

function propertyFrame(){
  const group=new THREE.Group();group.name="Fictional glass mansion parcel, Charles Street";
  group.position.set(CITY_SITE.x,CITY_SITE.y,CITY_SITE.z);group.rotation.y=CITY_SITE.theta;
  return group;
}
export function createPropertyGround(m:CityMaterials){
  const g=propertyFrame();
  // A shallow fictional foundation under the parcel perimeter bridges the
  // decimetre-quantized clipping seam without changing the actual street line.
  const foundation=new THREE.Mesh(new THREE.BoxGeometry(46,.2,54),m.driveway);
  foundation.position.set(0,-.16,2.5);foundation.name="Custom parcel continuous foundation";g.add(foundation);
  const land=new THREE.Mesh(new THREE.BoxGeometry(MANSION_LOT.x2-MANSION_LOT.x1+.22,1.5,MANSION_LOT.z2-MANSION_LOT.z1+.22),m.driveway);
  land.position.set(0,-.75,2);land.name="Custom urban parcel paving";g.add(land);
  const approach=new THREE.Mesh(new THREE.BoxGeometry(4.6,1.5,5.4),m.walkway);
  approach.position.set(0,-.75,25.55);g.add(approach);
  for(const x of [-2.68,2.68]){
    const pier=new THREE.Mesh(new THREE.BoxGeometry(.5,1.8,.5),m.curb);
    pier.position.set(x,.9,22.6);g.add(pier);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(.64,.1,.64),m.railing);cap.position.set(x,1.84,22.6);g.add(cap)
  }
  // Preserve the parcel and the walkable plane. Keep stone cuts at metre
  // scale even on the long approach and give drainage covers real depth.
  for(const slab of [land,approach,foundation]){
    const {position,uv}=slab.geometry.attributes;
    for(let i=0;i<position.count;i++)uv.setXY(i,(position.getX(i)+slab.position.x)/3,(position.getZ(i)+slab.position.z)/3);
    slab.receiveShadow=true;
  }
  const metal=new Batch(),unit=new THREE.BoxGeometry();
  for(const side of [-1,1]){
    const x=side*2.09;
    metal.add(unit,m.darkTrim,[x,.004,21.6],[0,0,0],[.135,.008,12.8]);
    for(let i=0;i<80;i++)metal.add(unit,m.railing,[x,.012,15.3+i*.16],[0,0,0],[.145,.01,.034]);
    for(let i=0;i<4;i++)metal.add(unit,m.darkTrim,[side*2.68,1.37+i*.085,22.6],[0,0,0],[.512,.017,.512]);
  }
  unit.dispose();metal.flush(g,"Slotted approach drains");
  return g;
}
// The original core shell is rendered at exactly the same transform in street
// view. The actual estate interior remains in its own existing renderer.
export function createMansionPreview(){
  const group=propertyFrame(),shell=new THREE.Group();
  shell.position.set(-18,0,-5);group.add(shell);
  const materials=finishes(),batch=new Batch(),kit=buildKit(batch,materials,[]);
  mansionShell(kit);
  // Dimensioned bronze fascia, entrance soffit and narrow pressure caps.
  // Keep every pane, door opening and column of the original shell.
  kit.box(6.32,.12,2.07,[18,3.83,21.04],materials.iron);
  kit.box(6.38,.035,.09,[18,3.86,22.09],materials.brass);
  for(let i=0;i<32;i++)kit.box(.104,.035,1.94,[15.055+i*.19,3.75,21.04],materials.walnut);
  for(const side of [-1,1]){
    kit.box(.065,2.86,.083,[18+side*1.74,1.43,20.12],materials.brass);
    for(let i=0;i<5;i++){
      const x=18+side*(4.55+i*1.99);
      kit.box(.065,8.59,.10,[x,4.31,20.12],materials.iron);
      kit.box(.019,8.59,.013,[x,4.31,20.175],materials.brass);
    }
  }
  kit.box(28.28,.13,.31,[18,8.77,20],materials.iron);
  kit.box(28.27,.034,.33,[18,8.68,20],materials.brass);
  batch.flush(shell,"Original glass mansion shell",20);
  shell.traverse(o=>{if(o instanceof THREE.Mesh&&!o.material.transparent)o.castShadow=o.receiveShadow=true});
  slidingGlassDoor(shell,kit,()=>{},FRONT.x,FRONT.z,FRONT.width,"Grand entrance");
  return group;
}
